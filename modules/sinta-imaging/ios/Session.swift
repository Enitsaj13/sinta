import AVFoundation
import Photos
import QuartzCore

struct DevelopmentJob {
  let recipe: Draft
  let slots: [Int]
  var done = 0
  var current: Int { slots[done] }
  var finished: Bool { done == slots.count }
  let visionAllowed: Bool
  func authorizeVision(stage: Stage, cameraRunning: Bool) throws {
    guard stage == .developing, !cameraRunning, !finished, visionAllowed else { throw Fault.mask }
  }
  init(_ recipe: Draft, replacement: Int?, allowVision: Bool) throws {
    guard recipe.valid, recipe.shots.count == 3 else { throw Fault.draft }
    if let slot = replacement, !recipe.shots.indices.contains(slot) { throw Fault.draft }
    self.recipe = recipe
    self.slots = replacement.map { [$0] } ?? [0, 1, 2]
    self.visionAllowed = allowVision
  }
}

// All mutable session data lives on this serial queue. Each asynchronous callback
// must still belong to the active generation before it may publish or persist.
final class Session {
  let queue = DispatchQueue(label: "sinta.session", qos: .userInitiated)
  let vault = Vault()
  private let camera = Camera()
  private lazy var renderer = Renderer(vault, context: Preview.shared.context)
  private var state = Ledger()
  private var draft: Draft { state.draft }
  private var stage = Stage.paused
  private var loaded = false
  private var active = true
  private var generation = 0
  private var revision = 0
  private var cancelFromRevision = 0
  private var seconds = 0
  private var replacement: Int?
  private var job: DevelopmentJob?
  private var proof = ""
  private var reveal = ""
  private var strip = ""
  private var message = ""
  private var requests = [String: Int]()
  private var lastExposure: Double?
  private var pendingSave = false
  var emit: (([String: Any]) -> Void)?

  private func uri(_ path: String) -> String { path.isEmpty ? "" : vault.url(path).absoluteString }
  private func publish(_ note: String = "") {
    revision += 1
    message = note
    let recipe = job?.recipe ?? draft
    let failed = job.flatMap { $0.finished ? nil : $0.current }
    let reviewing = [.review, .saving, .saved].contains(stage)
    emit?([
      "revision": revision, "session": draft.session, "stage": stage.rawValue,
      "seconds": seconds, "timer": draft.timer, "mirror": draft.mirror,
      "film": recipe.film.rawValue, "wall": recipe.wall.rawValue, "count": draft.shots.count,
      "slot": failed ?? replacement ?? min(2, draft.shots.count), "selected": draft.selected,
      "replacing": replacement != nil, "done": job?.done ?? 0, "total": job?.slots.count ?? 3,
      "proof": uri(proof), "reveal": uri(reveal), "message": note,
      "strip": reviewing ? uri(strip) : "",
      "allowanceUsed": state.exportedDays.contains(Ledger.day()),
      "shots": reviewing ? draft.shots.map { ["id": $0.id, "uri": uri(draft.composite($0))] } : [],
      "requests": requests, "loaded": loaded,
    ])
  }

  private func commit(_ draft: Draft) throws {
    var next = state
    next.draft = draft
    try vault.save(next)
    state = next
  }
  func command(_ action: String, value: String = "", at revision: Int = -1) {
    queue.async { self.handle(action, value: value, at: revision) }
  }
  private func handle(_ action: String, value: String, at revision: Int) {
    if action == "visible", revision == self.revision, let start = lastExposure, stage == .review {
      #if DEBUG
        print("Sinta willCapture to Review image loaded ms", (CACurrentMediaTime() - start) * 1000)
      #endif
      lastExposure = nil
      return
    }
    if action == "background" || action == "exit" {
      active = false
      pause()
      return
    }
    if action == "foreground" {
      active = true
      if stage == .denied && AVCaptureDevice.authorizationStatus(for: .video) == .authorized {
        openCamera()
      } else if stage == .review {
        publish(message)
      }
      return
    }
    if action == "open" {
      active = true
      if loaded { publish(message) } else { restore() }
      return
    }
    let currentCancel =
      (action == "cancel" || action == "stop") && revision >= cancelFromRevision
      && revision <= self.revision
    guard active, revision == self.revision || currentCancel, !pendingSave else { return }
    guard loaded else {
      if action == "retry" { restore() }
      return
    }
    do {
      var next = draft
      switch (action, stage) {
      case ("start", .camera):
        guard draft.shots.count < 3 || replacement != nil else { return }
        cancelFromRevision = self.revision
        stage = .countdown
        tick(draft.timer, token: generation)
      case ("discard", .camera) where draft.shots.count > 0:
        try commit(Draft())
        vault.clean(except: draft)
        Preview.shared.configure(draft.film, draft.mirror)
        publish()
      case ("timer", .camera):
        next.timer = draft.timer == 1 ? 3 : draft.timer == 3 ? 5 : 1
        try commit(next)
        publish()
      case ("mirror", .camera) where replacement == nil:
        next.mirror.toggle()
        try commit(next)
        Preview.shared.configure(next.film, next.mirror)
        publish()
      case ("film", .camera) where replacement == nil:
        guard let film = Film(rawValue: value) else { return }
        next.film = film
        try commit(next)
        Preview.shared.configure(film, draft.mirror)
        publish()
      case ("film", .review), ("wall", .review):
        if action == "film", let film = Film(rawValue: value) { next.film = film }
        if action == "wall", let wall = Wall(rawValue: value) { next.wall = wall }
        if next != draft { try startJob(next, allowVision: false) }
      case ("select", .review):
        guard let slot = next.shots.firstIndex(where: { $0.id == value }) else { return }
        next.selected = slot
        try commit(next)
        publish()
      case ("move", .review):
        next.move()
        try review(next)
      case ("retake", .review), ("retake", .failed):
        replacement = job.flatMap { $0.finished ? nil : $0.current } ?? draft.selected
        job = nil
        openCamera()
      case ("cancel", _) where replacement != nil && stage != .saving:
        generation += 1
        camera.stop()
        replacement = nil
        job = nil
        restoreStage()
      case ("stop", .countdown):
        pause()
      case ("retry", .failed):
        if job?.finished == true {
          finishJob()
        } else if let task = job, !task.visionAllowed {
          try startJob(task.recipe, allowVision: true)
        } else if job != nil {
          stage = .developing
          publish()
          scheduleStep()
        } else {
          restoreStage()
        }
      case ("resume", .paused), ("retry", .unavailable), ("retry", .denied):
        if draft.shots.count == 3 && replacement == nil {
          if draft.ready { restoreStage() } else { try startJob(draft, allowVision: true) }
        } else {
          openCamera()
        }
      case ("discard", .paused), ("discard", .review), ("discard", .saved), ("discard", .failed):
        try commit(Draft())
        job = nil
        replacement = nil
        strip = ""
        vault.clean(except: draft)
        openCamera()
      case ("save", .review):
        try saveToPhotos()
      case ("back", .saved):
        stage = .review
        publish()
      default: break
      }
    } catch { publish((error as? Fault ?? .storage).localizedDescription) }
  }

  private func restore() {
    do {
      state = try vault.load()
      loaded = true
      restoreStage()
    } catch {
      stage = .unavailable
      publish(Fault.draft.localizedDescription)
    }
  }
  private func restoreStage() {
    vault.clean(except: draft)
    proof = ""
    reveal = ""
    if draft.ready {
      if let bad = draft.shots.firstIndex(where: { !renderer.validComposite(draft, $0) }) {
        job = try? DevelopmentJob(draft, replacement: bad, allowVision: true)
        stage = .failed
        publish(Fault.mask.localizedDescription)
      } else {
        do { try review(draft) } catch {
          stage = .paused
          publish(Fault.output.localizedDescription)
        }
      }
    } else if draft.shots.isEmpty {
      openCamera()
    } else {
      stage = .paused
      publish()
    }
  }
  private func pause() {
    guard !pendingSave else { return }
    generation += 1
    camera.stop()
    if [.camera, .countdown, .developing].contains(stage) {
      replacement = nil
      job = nil
      stage = .paused
      publish()
    }
  }
  private func openCamera() {
    generation += 1
    let token = generation
    cancelFromRevision = revision + 1
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      do {
        Preview.shared.configure(draft.film, draft.mirror, reset: true)
        try camera.start { [weak self] in
          guard let self else { return }
          self.queue.async {
            if self.generation == token { self.pause() }
          }
        }
        stage = .camera
        publish()
      } catch {
        camera.stop()
        stage = .unavailable
        publish(Fault.camera.localizedDescription)
      }
    case .notDetermined:
      AVCaptureDevice.requestAccess(for: .video) { _ in
        self.queue.async { if self.active && self.generation == token { self.openCamera() } }
      }
    default:
      stage = .denied
      publish("Allow camera access in Settings to step inside the booth.")
    }
  }
  private func tick(_ remaining: Int, token: Int) {
    guard generation == token, stage == .countdown else { return }
    seconds = remaining
    publish()
    if remaining > 0 {
      queue.asyncAfter(deadline: .now() + 1) { self.tick(remaining - 1, token: token) }
      return
    }
    let requestedAt = CACurrentMediaTime()
    camera.capture { data, delay in
      self.queue.async {
        guard token == self.generation, self.stage == .countdown else { return }
        do {
          guard let data else { throw Fault.photo }
          #if DEBUG
            print("Sinta shutter to willCapture ms", delay * 1000)
          #endif
          self.lastExposure = requestedAt + delay
          let shot = try self.renderer.capture(data, mirror: self.draft.mirror)
          if let slot = self.replacement {
            try self.startJob(self.draft.replacing(shot, at: slot), allowVision: true)
          } else {
            var updated = self.draft
            updated.shots.append(shot)
            try self.commit(updated)
            if updated.shots.count == 3 {
              try self.startJob(updated, allowVision: true)
            } else {
              self.tick(updated.timer, token: token)
            }
          }
        } catch {
          self.camera.stop()
          self.stage = .paused
          self.publish((error as? Fault ?? .photo).localizedDescription)
        }
      }
    }
  }
  private func startJob(_ recipe: Draft, allowVision: Bool) throws {
    generation += 1
    camera.stop()
    job = try DevelopmentJob(recipe, replacement: replacement, allowVision: allowVision)
    stage = .developing
    reveal = ""
    proof = draft.ready && !allowVision ? draft.composite(draft.shots[0]) : ""
    publish()
    if allowVision, let first = job?.current,
      let name = try? renderer.proof(recipe.shots[first], recipe.film)
    {
      proof = name
    }
    publish()
    scheduleStep()
  }
  private func scheduleStep() {
    let token = generation
    queue.async {
      guard self.generation == token, self.stage == .developing, var task = self.job else { return }
      if task.finished {
        self.finishJob()
        return
      }
      let shot = task.recipe.shots[task.current]
      do {
        let started = CACurrentMediaTime()
        try autoreleasepool {
          try self.renderer.develop(shot, draft: task.recipe) {
            try task.authorizeVision(stage: self.stage, cameraRunning: self.camera.session != nil)
            self.requests[self.stage.rawValue, default: 0] += 1
            #if DEBUG
              print("Sinta Vision requests by stage", self.requests)
            #endif
          }
        }
        #if DEBUG
          print("Sinta development ms", (CACurrentMediaTime() - started) * 1000)
        #endif
        if task.done == 0 { self.reveal = task.recipe.composite(shot) }
        task.done += 1
        self.job = task
        self.publish()
        self.scheduleStep()
      } catch {
        self.stage = .failed
        self.publish((error as? Fault ?? .mask).localizedDescription)
      }
    }
  }
  private func finishJob() {
    guard let task = job else { return }
    var result = task.recipe
    // A replacement may repair a failed shot before the remaining shots have been processed.
    if let missing = result.shots.firstIndex(where: { !renderer.validComposite(result, $0) }) {
      if draft.ready {
        job = try? DevelopmentJob(result, replacement: missing, allowVision: true)
        stage = .failed
        publish(Fault.mask.localizedDescription)
      } else {
        do {
          try commit(result)
          replacement = nil
          try startJob(result, allowVision: true)
        } catch {
          stage = .failed
          publish(Fault.storage.localizedDescription)
        }
      }
      return
    }
    result.ready = true
    do { try review(result) } catch {
      stage = .failed
      publish((error as? Fault ?? .output).localizedDescription)
    }
  }
  private func review(_ recipe: Draft) throws {
    let rendered = try renderer.printStrip(recipe)
    try commit(recipe)
    vault.clean(except: recipe, strip: rendered)
    strip = rendered
    stage = .review
    job = nil
    replacement = nil
    proof = ""
    reveal = ""
    publish()
  }

  private func saveToPhotos() throws {
    guard !state.exportedDays.contains(Ledger.day()) else { throw Fault.quota }
    guard draft.ready, draft.valid, !strip.isEmpty else { throw Fault.output }
    pendingSave = true
    stage = .saving
    publish()
    PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
      self.queue.async {
        guard status == .authorized || status == .limited else {
          self.saveFailed(.access)
          return
        }
        let day = Ledger.day()
        guard !self.state.exportedDays.contains(day) else {
          self.saveFailed(.quota)
          return
        }
        // Phase 1 permits only the Free enum values, fixed Ink Trio and signed Standard size.
        guard self.active,
          self.draft.shots.allSatisfy({ self.renderer.validComposite(self.draft, $0) }),
          let image = self.vault.image(self.strip), image.width == 361, image.height == 1080
        else {
          self.saveFailed(.output)
          return
        }
        let file = self.vault.url(self.strip)
        PHPhotoLibrary.shared().performChanges {
          PHAssetCreationRequest.forAsset().addResource(with: .photo, fileURL: file, options: nil)
        } completionHandler: { success, error in
          self.queue.async {
            guard self.pendingSave else { return }
            guard success && error == nil else {
              self.saveFailed(.storage)
              return
            }
            self.pendingSave = false
            self.state.confirm(day: day, success: true)
            self.stage = .saved
            do {
              try self.vault.save(self.state)
              self.publish()
            } catch { self.publish("Saved to Photos. Couldn’t update the local allowance.") }
          }
        }
      }
    }
  }
  private func saveFailed(_ error: Fault) {
    stage = .review
    pendingSave = false
    publish(error.localizedDescription)
  }
}
