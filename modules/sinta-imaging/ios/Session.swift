import AVFoundation
import Photos
import QuartzCore
import SintaPurchases
import UniformTypeIdentifiers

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
    guard recipe.valid, recipe.complete else { throw Fault.draft }
    if let slot = replacement, !recipe.shots.indices.contains(slot) { throw Fault.draft }
    var updated = recipe
    updated.compositeRevision = Draft.currentCompositeRevision
    self.recipe = updated
    let all = Array(recipe.shots.indices)
    self.slots =
      recipe.compositeRevision == updated.compositeRevision
      ? (replacement.map { [$0] } ?? all) : all
    self.visionAllowed = allowVision
  }
}

// All mutable session data lives on this serial queue. Each asynchronous callback
// must still belong to the active generation before it may publish or persist.
final class Session {
  let queue = DispatchQueue(label: "sinta.session", qos: .userInitiated)
  let vault: Vault
  private let camera: CameraSource
  private var position: AVCaptureDevice.Position = .front
  private var mirrorPreview: Bool { position == .front && draft.mirror }
  // Remember hardware support while Settings has stopped the camera.
  private var supportsRearFlash = false
  private var flashEnabled: Bool {
    position == .front
      ? state.settings.flash : supportsRearFlash && state.settings.rearFlash == true
  }
  private let authorization: () -> AVAuthorizationStatus
  private let photos: () -> PHAuthorizationStatus
  init(
    vault: Vault = Vault(), camera: CameraSource = Camera(),
    access: @escaping () -> Bool = { VerifiedAccess.shared.pro },
    authorization: @escaping () -> AVAuthorizationStatus = {
      AVCaptureDevice.authorizationStatus(for: .video)
    },
    photos: @escaping () -> PHAuthorizationStatus = {
      PHPhotoLibrary.authorizationStatus(for: .addOnly)
    }
  ) {
    self.access = access
    self.vault = vault
    self.camera = camera
    self.authorization = authorization
    self.photos = photos
  }
  private lazy var renderer = Renderer(vault, context: Preview.shared.context)
  private var state = Ledger()
  private var draft: Draft { state.draft }
  private var stage = Stage.paused
  private var loaded = false
  private var active = true
  private var settingsOrigin = Stage.camera
  // Only native verified access can enable paid recipes.
  private var pro: Bool { access() }
  private let access: () -> Bool
  private var restricted = false
  private var extras = [Shot]()
  private func stopCamera() {
    DispatchQueue.main.async { ScreenLight.shared.restore() }
    camera.stop()
  }
  private var cameraAccess: String {
    switch authorization() {
    case .authorized: return "Allowed"
    case .denied: return "Denied"
    case .restricted: return "Restricted"
    default: return "Not requested"
    }
  }
  private var photoAccess: String {
    switch photos() {
    case .authorized, .limited: return "Add only"
    case .denied: return "Denied"
    case .restricted: return "Restricted"
    default: return "Not requested"
    }
  }
  private var generation = 0
  private var revision = 0
  private var cameraRevision = 0
  private var lighting = BoothLighting()
  private var cancelFromRevision = 0
  private var seconds = 0
  private var replacement: Int?
  private var job: DevelopmentJob?
  private var proof = ""
  private var retainedProof = ""
  private var reveal = ""
  private var strip = ""
  private var message = ""
  private var requests = [String: Int]()
  private var lastExposure: Double?
  private var transfer: UUID?
  private var pendingSave: Bool { transfer != nil }
  private var collection = false
  private var selectedPrint: LocalPrint?
  private var status = ExportStatus.idle
  private var destination = Destination.save
  private var lastPrint: LocalPrint?
  private var exportQuality = PrintQuality.standard
  private var syncFailed = false
  var requestPhotos: (@escaping (PHAuthorizationStatus) -> Void) -> Void = {
    PHPhotoLibrary.requestAuthorization(for: .addOnly, handler: $0)
  }
  var writePhoto: (URL, @escaping (TransferResult) -> Void) -> Void = { file, finish in
    PHPhotoLibrary.shared().performChanges {
      PHAssetCreationRequest.forAsset().addResource(with: .photo, fileURL: file, options: nil)
    } completionHandler: { success, error in
      finish(success && error == nil ? .completed : .storage)
    }
  }
  var share: ((URL, @escaping (TransferResult) -> Void) -> Void)?
  private var fillLayout: BoothLayout?
  private var origin: Stage = .welcome
  private var ordered = [Shot]()
  private var focused = 0
  private var trialFiles = [String]()
  var pick: ((Int, @escaping ([NSItemProvider]) -> Void) -> Void)?
  var emit: (([String: Any]) -> Void)?

  private func uri(_ path: String) -> String { path.isEmpty ? "" : vault.url(path).absoluteString }
  private func publish(
    _ note: String = "", lightingOnly: Bool = false, completedCapture: DevelopmentJob? = nil
  ) {
    revision += 1
    if !lightingOnly { cameraRevision = revision }
    message = note
    let recipe = job?.recipe ?? draft
    let failed = job.flatMap { $0.finished ? nil : $0.current }
    let reviewing = stage == .review
    let progress = job ?? completedCapture
    let shots: [[String: Any]]
    if reviewing {
      shots = draft.shots.map {
        ["id": $0.id, "uri": uri(draft.composite($0)), "lowLight": $0.needsLightTip]
      }
    } else if stage == .ordering {
      shots = ordered.map { ["id": $0.id, "uri": uri($0.thumbnail)] }
    } else {
      shots = []
    }
    let now = Date()
    let calendar = Calendar.autoupdatingCurrent
    let midnight = calendar.dateInterval(of: .day, for: now)!.end
    let quality = pro ? exportQuality : .standard
    let size = recipe.printSize(longEdge: quality.edge)
    let copies = state.settings.keepCopies ?? true
    let history = state.history
    let items = collection ? history.prints.map { $0.snapshot(vault) } : []
    let output: [String: Any] = [
      "status": status.rawValue, "destination": destination.rawValue,
      "quality": quality.rawValue, "pro": pro,
      "width": Int(size.width), "height": Int(size.height),
      "kept": lastPrint.map { item in history.prints.contains { $0.id == item.id } } ?? false,
      "repairCount": history.repairs.count, "keepCopies": copies,
      "printCount": history.prints.count, "collection": collection, "prints": items,
      "selected": selectedPrint?.id.uuidString ?? "",
      "resetAt": midnight.timeIntervalSince1970 * 1000,
    ]
    emit?([
      "restricted": restricted,
      "revision": revision, "session": draft.session, "stage": stage.rawValue,
      "imported": draft.imported, "tab": draft.studioTab ?? "", "edits": draft.edits.dictionary,
      "dateLabel": draft.dateLabel,
      "adding": fillLayout != nil,
      "layout": (fillLayout ?? draft.layout).rawValue, "flash": flashEnabled,
      "supportsRearFlash": supportsRearFlash,
      "rememberFilm": state.settings.rememberFilm, "cameraAccess": cameraAccess,
      "photoAccess": (stage == .settings || stage == .welcome) ? photoAccess : "Not requested",
      "seconds": seconds, "timer": draft.timer, "mirror": draft.mirror,
      "cameraPosition": position == .front ? "front" : "rear",
      "film": recipe.film.rawValue, "wall": recipe.wall.rawValue, "count": draft.shots.count,
      "slot": failed ?? replacement ?? min(draft.layout.count - 1, draft.shots.count),
      "selected": stage == .ordering ? focused : draft.selected,
      "lowLight": stage == .camera ? lighting.dim : recipe.shots.contains { $0.needsLightTip },
      "replacing": replacement != nil, "done": progress?.done ?? 0,
      "total": progress?.slots.count ?? draft.layout.count,
      "captureReveal": progress?.visionAllowed == true && !proof.isEmpty,
      "proof": uri(proof), "reveal": uri(reveal), "message": note,
      "strip": reviewing ? uri(strip) : "",
      "allowanceUsed": !pro && state.exportedDays.contains(Ledger.day(now)), "output": output,
      "shots": shots,
      "requests": requests, "loaded": loaded,
    ])
  }

  private func commit(_ draft: Draft, preferences: BoothPreferences? = nil) throws {
    var next = state
    var updated = draft
    updated.version = 2
    if updated.stamp == nil, let first = updated.shots.first {
      updated.stamp = Draft.dateLabel(first.capturedAt)
    }
    next.update(updated, preferences: preferences)
    try vault.save(next)
    state = next
  }
  private var previewTokens = [String: Int]()
  func previews(
    kind: String, film: String, shotID: String, revision: Int,
    reply: @escaping ([String: String]) -> Void
  ) {
    queue.async {
      guard self.active, self.stage == .review, self.revision == revision,
        kind == "films" || (kind == "walls" && !self.draft.imported),
        let trial = Film(rawValue: film),
        self.draft.shots[self.draft.selected].id == shotID
      else {
        reply([:])
        return
      }
      let shot = self.draft.shots[self.draft.selected]
      let token = (self.previewTokens[kind] ?? 0) + 1
      self.previewTokens[kind] = token
      let films = kind == "films"
      guard let subject = try? self.renderer.cutout(shot, width: films ? 180 : 360)
      else {
        reply([:])
        return
      }
      let wall = self.draft.wall
      let variants: [(String, Film, Wall)] =
        films
        ? Film.allCases.map { ($0.rawValue, $0, wall) }
        : Wall.allCases.map { ($0.rawValue, trial, $0) }
      // Yield between variants so a new selection, exit or interruption wins.
      @Sendable func render(_ files: [String: String]) {
        guard self.active, self.stage == .review, revision == self.revision,
          self.previewTokens[kind] == token
        else {
          reply([:])
          return
        }
        guard files.count < variants.count else {
          reply(files)
          return
        }
        let (id, look, background) = variants[files.count]
        guard
          let path = autoreleasepool(invoking: {
            try? self.renderer.thumbnail(subject, shot: shot, film: look, wall: background)
          })
        else {
          reply([:])
          return
        }
        var next = files
        next[id] = self.uri(path)
        let result = next
        self.queue.async { render(result) }
      }
      render([:])
    }
  }

  func command(_ action: String, value: String = "", at revision: Int = -1) {
    queue.async { self.handle(action, value: value, at: revision) }
  }
  private func handle(_ action: String, value: String, at revision: Int) {
    if action == "visible", stage == .review, revision == self.revision, !retainedProof.isEmpty {
      try? FileManager.default.removeItem(at: vault.url(retainedProof))
      retainedProof = ""
    }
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
    if action == "entitlement" {
      guard loaded else { return }
      if !pro && !pendingSave { exportQuality = .standard }
      if !pendingSave
        && (!draft.permits(pro: pro) || job?.recipe.permits(pro: pro) == false
          || fillLayout?.permits(pro: pro) == false)
      {
        generation += 1
        stopCamera()
        replacement = nil
        job = nil
        fillLayout = nil
        extras = []
        ordered = []
        restricted = !draft.permits(pro: pro)
        stage = .paused
        vault.clean(except: draft)
        if !restricted && active { restoreStage() } else { publish() }
      } else if restricted && pro {
        restricted = false
        if !collection && active { restoreStage() } else { publish() }
      } else {
        publish(message)
      }
      return
    }
    if action == "clock" {
      if loaded && [.settings, .review, .welcome].contains(stage) { publish(message) }
      return
    }
    if action == "foreground" {
      active = true
      if stage == .denied && authorization() == .authorized {
        openCamera()
      } else if loaded {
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
    // A light hint arriving during a tap must not invalidate that camera command.
    let cameraTap = stage == .camera && (cameraRevision...self.revision).contains(revision)
    guard active, revision == self.revision || currentCancel || cameraTap else { return }
    if pendingSave {
      if action == "stopWaiting", let token = transfer { finishTransfer(token, .unknown) }
      return
    }
    guard loaded else {
      if action == "retry" { restore() }
      return
    }
    do {
      var next = draft
      var prefs = state.settings
      if [
        "save", "share", "dismissExport", "repair", "collection", "selectPrint", "deletePrints",
        "copies",
      ].contains(action) {
        guard [.review, .settings, .welcome].contains(stage) || restricted || collection else {
          return
        }
        try outputAction(action, value)
        return
      }
      if restricted {
        guard action == "useFree" else { return }
        let free = draft.freeVersion
        try commit(free)
        restricted = false
        exportQuality = .standard
        status = .idle
        if free.imported || !free.complete {
          restoreStage()
        } else {
          try startJob(free, allowVision: true)
        }
        return
      }
      switch (action, stage) {
      case ("photos", .settings) where draft.shots.isEmpty:
        collection = false
        choosePhotos("")
      case ("discard", .settings):
        try commit(state.newSession(pro: pro))
        collection = false
        vault.clean(except: draft)
        openCamera()
      case ("photos", .welcome), ("photos", .denied), ("photos", .unavailable), ("photos", .camera),
        ("photos", .review), ("photos", .failed), ("photos", .ordering):
        guard replacement == nil, stage != .camera || draft.shots.isEmpty,
          stage != .review || draft.imported
        else { return }
        choosePhotos(value)
      case ("select", .ordering):
        if let index = ordered.firstIndex(where: { $0.id == value }) {
          focused = index
          publish()
        }
      case ("move", .ordering):
        guard ordered.count > 1 else { return }
        let to = focused == ordered.count - 1 ? focused - 1 : focused + 1
        ordered.swapAt(focused, to)
        focused = to
        publish()
      case ("cancelImport", .picking):
        generation += 1
        if ordered.isEmpty {
          cancelImport()
        } else {
          stage = .ordering
          publish()
        }
      case ("cancelImport", .ordering):
        cancelImport()
      case ("create", .ordering):
        guard (2...4).contains(ordered.count) else { return }
        if !draft.imported {
          next = state.newSession(pro: pro)
          if draft.shots.isEmpty { next.film = draft.film }
        }
        next.shots = ordered
        next.selected = focused
        if !draft.imported || next.layout.count > ordered.count {
          next.layoutID = ordered.count == 2 ? .duo : .trio
        }
        next.ready = true
        next.studioTab = nil
        try importReview(next)
      case ("studio", .review):
        guard ["", "layout", "paper", "film", "adjust", "text"].contains(value) else { return }
        next.studioTab = value.isEmpty ? nil : value
        try commit(next)
        renderer.clearTrials()
        publish()
      case ("edit", .review):
        let edits = try Edits.parse(value)
        guard edits.permits(pro: pro) else { return }
        next.editor = edits
        if next.imported {
          try importReview(next)
        } else if next.edits.key != draft.edits.key {
          try startJob(next, allowVision: false)
        } else {
          try review(next)
        }
      case ("layout", .review):
        guard let layout = BoothLayout(rawValue: value), layout.permits(pro: pro) else { return }
        if layout.count <= next.shots.count {
          next.layoutID = layout
          next.selected = min(next.selected, layout.count - 1)
          try review(next)
        } else if next.imported {
          choosePhotos("fill", layout: layout)
        } else {
          extras = []
          fillLayout = layout
          replacement = next.shots.count
          openCamera()
        }
      case ("enter", .welcome):
        prefs.introduced = true
        try commit(draft, preferences: prefs)
        openCamera()
      case ("settings", .camera), ("settings", .denied), ("settings", .unavailable),
        ("settings", .paused):
        guard replacement == nil else { return }
        settingsOrigin = stage
        generation += 1
        stopCamera()
        stage = .settings
        publish()
      case ("closeSettings", .settings):
        if settingsOrigin == .paused {
          stage = .paused
          publish()
        } else {
          openCamera()
        }
      case ("remember", .settings), ("remember", .welcome):
        prefs.rememberFilm.toggle()
        try commit(next, preferences: prefs)
        publish()
      case ("switchCamera", .camera):
        let previous = position
        stopCamera()
        position = previous == .front ? .back : .front
        openCamera(fallback: previous)
      case ("flash", .camera), ("flash", .settings), ("flash", .review):
        if stage == .review && !draft.shots.contains(where: { $0.needsLightTip }) { return }
        if position == .back {
          guard supportsRearFlash else { return }
          prefs.rearFlash = !flashEnabled
        } else {
          prefs.flash.toggle()
        }
        try commit(next, preferences: prefs)
        publish()
      case ("layout", .camera):
        guard replacement == nil, draft.shots.isEmpty, let layout = BoothLayout(rawValue: value),
          layout.permits(pro: pro)
        else { return }
        next.layoutID = layout
        try commit(next)
        publish()
      case ("start", .camera):
        guard draft.permits(pro: pro), !draft.complete || replacement != nil else { return }
        cancelFromRevision = self.revision
        stage = .countdown
        tick(draft.timer, token: generation)
      case ("discard", .camera) where draft.shots.count > 0:
        guard replacement == nil else { return }
        try commit(state.newSession(pro: pro))
        vault.clean(except: draft)
        Preview.shared.configure(draft.film, mirrorPreview)
        publish()
      case ("timer", .camera), ("timer", .settings):
        guard let seconds = Int(value), [1, 3, 5].contains(seconds) else { return }
        next.timer = seconds
        try commit(next)
        publish()
      case ("mirror", .camera), ("mirror", .settings):
        guard replacement == nil else { return }
        next.mirror.toggle()
        try commit(next)
        Preview.shared.configure(next.film, mirrorPreview)
        publish()
      case ("film", .camera), ("film", .settings):
        guard replacement == nil, draft.shots.isEmpty else { return }
        guard let film = Film(rawValue: value), film.permits(pro: pro) else { return }
        next.film = film
        try commit(next)
        Preview.shared.configure(film, mirrorPreview)
        publish()
      case ("film", .review), ("wall", .review), ("recipe", .review):
        if next.imported && action != "film" { return }
        if action == "recipe" {
          let parts = value.components(separatedBy: ":")
          guard parts.count == 2, let wall = Wall(rawValue: parts[0]),
            let film = Film(rawValue: parts[1])
          else { return }
          next.wall = wall
          next.film = film
        }
        if action == "film", let film = Film(rawValue: value) { next.film = film }
        if action == "wall", let wall = Wall(rawValue: value) { next.wall = wall }
        if next != draft, next.permits(pro: pro) {
          if next.imported {
            try importReview(next)
          } else {
            try startJob(next, allowVision: false)
          }
        }
      case ("select", .review):
        guard let slot = next.shots.firstIndex(where: { $0.id == value }) else { return }
        next.selected = slot
        try commit(next)
        publish()
      case ("move", .review):
        next.move()
        try review(next)
      case ("keepLighting", .review):
        guard let slot = next.shots.firstIndex(where: { $0.id == value && $0.needsLightTip }) else {
          return
        }
        next.shots[slot].lightingAccepted = true
        try commit(next)
        publish()
      case ("retake", .review), ("retake", .failed):
        guard !draft.imported else { return }
        if !value.isEmpty {
          guard stage == .review,
            let slot = draft.shots.firstIndex(where: { $0.id == value && $0.needsLightTip })
          else { return }
          replacement = slot
        } else {
          replacement = job.flatMap { $0.finished ? nil : $0.current } ?? draft.selected
        }
        job = nil
        openCamera()
      case ("cancel", _) where replacement != nil:
        extras = []
        generation += 1
        stopCamera()
        replacement = nil
        fillLayout = nil
        job = nil
        restoreStage()
      case ("stop", .countdown):
        pause()
      case ("retry", .failed):
        if draft.imported {
          try importReview(draft)
          return
        }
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
        if draft.complete && replacement == nil {
          if draft.ready { restoreStage() } else { try startJob(draft, allowVision: true) }
        } else {
          openCamera()
        }
      case ("discard", .paused), ("discard", .review), ("discard", .failed):
        try commit(state.newSession(pro: pro))
        job = nil
        replacement = nil
        fillLayout = nil
        strip = ""
        collection = false
        selectedPrint = nil
        status = .idle
        exportQuality = .standard
        vault.clean(except: draft)
        openCamera()
      default: break
      }
    } catch { publish((error as? Fault ?? .storage).localizedDescription) }
  }

  private func restore() {
    do {
      state = try vault.load()
      if let lost = try vault.recover(&state) {
        destination = lost.destination
        exportQuality = lost.print.quality
        if lost.repeatPrint {
          selectedPrint = state.history.prints.first { $0.id == lost.print.id }
          collection = selectedPrint != nil
        }
        if !lost.repeatPrint || collection { status = .interrupted }
      }
      if collection && !draft.ready {
        loaded = true
        settingsOrigin = draft.shots.isEmpty ? .camera : .paused
        stage = .settings
        publish()
        return
      }
      if !draft.permits(pro: pro) && !draft.shots.isEmpty {
        loaded = true
        restricted = true
        stage = .paused
        publish()
        return
      }
      if draft.shots.isEmpty {
        if !state.settings.introduced {
          loaded = true
          stage = .welcome
          publish()
          return
        }
        try commit(state.newSession(pro: pro))
      } else if !state.settings.introduced {
        var prefs = state.settings
        prefs.introduced = true
        try commit(draft, preferences: prefs)
      }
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
      if draft.imported {
        do { try importReview(draft) } catch {
          stage = .failed
          publish("Couldn’t reopen the imported photos. Choose photos to repair this strip.")
        }
        return
      }
      if draft.compositeRevision != Draft.currentCompositeRevision {
        do { try startJob(draft, allowVision: false) } catch {
          stage = .paused
          publish(Fault.output.localizedDescription)
        }
      } else if let bad = draft.shots.firstIndex(where: { !renderer.validComposite(draft, $0) }) {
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
    stopCamera()
    renderer.clearTrials()
    if stage == .picking {
      vault.clean(except: draft, strip: strip, staging: ordered)
      stage = ordered.isEmpty ? origin : .ordering
      if stage == .camera { stage = .paused }
      publish()
    }
    if [.camera, .countdown, .developing, .requesting].contains(stage) {
      fillLayout = nil
      extras = []
      replacement = nil
      job = nil
      stage = .paused
      publish()
    }
  }
  private func openCamera(fallback: AVCaptureDevice.Position? = nil, notice: String = "") {
    generation += 1
    let token = generation
    cancelFromRevision = revision + 1
    switch authorization() {
    case .authorized:
      do {
        Preview.shared.configure(draft.film, mirrorPreview, reset: true)
        try camera.start(position: position) { [weak self] in
          guard let self else { return }
          self.queue.async {
            if self.generation == token { self.pause() }
          }
        }
        supportsRearFlash = position == .back && camera.supportsRearFlash
        lighting = BoothLighting()
        stage = .camera
        publish(notice)
        monitorLight(token)
      } catch {
        stopCamera()
        if let fallback {
          position = fallback
          openCamera(notice: "Couldn’t switch cameras. The previous camera is still active.")
          return
        }
        stage = .unavailable
        publish(Fault.camera.localizedDescription)
      }
    case .notDetermined:
      stage = .requesting
      publish()
      AVCaptureDevice.requestAccess(for: .video) { _ in
        self.queue.async { if self.active && self.generation == token { self.openCamera() } }
      }
    default:
      stage = .denied
      publish("Allow camera access in Settings to step inside the booth.")
    }
  }
  private func monitorLight(_ token: Int) {
    queue.asyncAfter(deadline: .now() + 0.35) { [weak self] in
      guard let self, self.generation == token, self.active,
        self.stage == .camera || self.stage == .countdown
      else { return }
      if self.stage == .camera && self.lighting.changed(self.camera.sceneBrightness) {
        self.publish(self.message, lightingOnly: true)
      }
      self.monitorLight(token)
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
    if position == .front && flashEnabled {
      DispatchQueue.main.async {
        ScreenLight.shared.illuminate()
        self.queue.asyncAfter(deadline: .now() + 0.16) { self.expose(token) }
      }
    } else {
      expose(token)
    }
  }
  private func expose(_ token: Int) {
    guard generation == token, active, stage == .countdown else { return }
    let rearFlash = position == .back && flashEnabled
    if rearFlash && !camera.rearFlashAvailable {
      stage = .camera
      publish("Rear flash is temporarily unavailable. Try again or turn off flash.")
      return
    }
    let requestedAt = CACurrentMediaTime()
    let brightness = camera.sceneBrightness
    camera.capture(rearFlash: rearFlash) { data, delay in
      self.queue.async {
        guard token == self.generation, self.stage == .countdown else { return }
        DispatchQueue.main.async { ScreenLight.shared.restore() }
        do {
          guard let data else { throw Fault.photo }
          #if DEBUG
            print("Sinta shutter to willCapture ms", delay * 1000)
          #endif
          self.lastExposure = requestedAt + delay
          var shot = try self.renderer.capture(data, mirror: self.mirrorPreview)
          if shot.lowLight == nil, let brightness, !rearFlash {
            shot.lowLight = brightness < Shot.lowLightThreshold
          }
          if let slot = self.replacement {
            if let layout = self.fillLayout, slot == self.draft.shots.count + self.extras.count {
              self.extras.append(shot)
              if self.draft.shots.count + self.extras.count < layout.count {
                self.replacement = slot + 1
                self.tick(self.draft.timer, token: token)
                return
              }
              var expanded = self.draft
              expanded.layoutID = layout
              expanded.shots += self.extras
              expanded.selected = slot
              self.extras = []
              try self.startJob(expanded, allowVision: true)
            } else {
              try self.startJob(self.draft.replacing(shot, at: slot), allowVision: true)
            }
          } else {
            var updated = self.draft
            updated.shots.append(shot)
            try self.commit(updated)
            if updated.complete {
              try self.startJob(updated, allowVision: true)
            } else {
              self.tick(updated.timer, token: token)
            }
          }
        } catch {
          self.stopCamera()
          self.stage = self.replacement == nil ? .paused : .unavailable
          self.publish((error as? Fault ?? .photo).localizedDescription)
        }
      }
    }
  }
  private func startJob(_ recipe: Draft, allowVision: Bool) throws {
    generation += 1
    stopCamera()
    job = try DevelopmentJob(
      recipe, replacement: fillLayout == nil ? replacement : nil, allowVision: allowVision)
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
    guard recipe.permits(pro: pro) else { throw Fault.draft }
    let rendered = try renderer.printStrip(recipe)
    try commit(recipe)
    // A fast job can finish before React has displayed its first composite.
    // Preserve the bounded proof through the final reveal, never for editor re-renders.
    let capture = job?.visionAllowed == true && job?.finished == true ? job : nil
    retainedProof = capture == nil ? "" : proof
    vault.clean(except: recipe, strip: rendered, proof: retainedProof)
    renderer.clearTrials()
    trialFiles = []
    ordered = []
    fillLayout = nil
    strip = rendered
    stage = .review
    job = nil
    replacement = nil
    publish(completedCapture: capture)
    proof = ""
    reveal = ""
  }

  private func outputAction(_ action: String, _ value: String) throws {
    switch action {
    case "copies":
      var prefs = state.settings
      prefs.keepCopies = !(prefs.keepCopies ?? true)
      try commit(draft, preferences: prefs)
    case "collection":
      collection = value == "open"
      selectedPrint = nil
      status = .idle
    case "selectPrint" where collection:
      selectedPrint = state.history.prints.first { $0.id.uuidString == value }
      status = .idle
    case "deletePrints" where collection:
      let ids = Set(value.split(separator: ",").compactMap { UUID(uuidString: String($0)) })
      try vault.deletePrints(ids, in: &state)
      if let item = selectedPrint, ids.contains(item.id) { selectedPrint = nil }
      status = .idle
    case "dismissExport":
      status = .idle
    case "repair":
      do {
        if syncFailed {
          try vault.save(state)
          syncFailed = false
        }
        for item in state.history.repairs { try vault.archive(item, in: &state) }
        status = .idle
      } catch { status = syncFailed ? .unsynced : .repair }
    case "save", "share":
      guard let target = Destination(rawValue: action),
        let quality = PrintQuality(rawValue: value.isEmpty ? "standard" : value),
        collection ? selectedPrint != nil : stage == .review
      else { return }
      startTransfer(target, quality)
      return
    default: return
    }
    publish()
  }

  private func startTransfer(_ target: Destination, _ quality: PrintQuality) {
    destination = target
    lastPrint = nil
    if !pro && (quality == .hd || selectedPrint?.permitted(pro: false) == false) {
      status = .locked
      publish()
      return
    }
    if !pro && state.exportedDays.contains(Ledger.day()) {
      status = .limit
      publish()
      return
    }
    if selectedPrint == nil { exportQuality = quality }
    let token = UUID()
    transfer = token
    status = .working
    publish()
    if target == .save {
      requestPhotos { permission in
        self.queue.async {
          guard self.transfer == token, self.state.history.pending == nil else { return }
          if permission == .authorized || permission == .limited {
            self.handoff(token)
          } else {
            self.finishTransfer(token, .denied)
          }
        }
      }
    } else {
      handoff(token)
    }
  }

  private func handoff(_ token: UUID) {
    do {
      guard active else { throw Fault.output }
      let item: LocalPrint
      if let existing = selectedPrint {
        item = existing
        try vault.validate(item)
      } else {
        guard stage == .review, draft.valid, draft.ready, draft.complete,
          draft.permits(pro: pro), draft.compositeRevision == Draft.currentCompositeRevision,
          exportQuality == .standard || pro
        else { throw Fault.output }
        if let bad = draft.used.firstIndex(where: { !renderer.validComposite(draft, $0) }) {
          transfer = nil
          status = .idle
          job = try DevelopmentJob(draft, replacement: bad, allowVision: true)
          stage = .failed
          publish(
            draft.imported ? Fault.photo.localizedDescription : Fault.mask.localizedDescription)
          return
        }
        item = LocalPrint(draft: draft, quality: exportQuality)
        let file = try renderer.printStrip(draft, quality: exportQuality)
        defer { try? FileManager.default.removeItem(at: vault.url(file)) }
        try vault.stage(item, from: file)
      }
      let file = try destination == .share ? vault.sharingFile(item) : vault.url(item.file)
      let day = Ledger.day()
      let entitled = pro
      guard selectedPrint != nil || draft.permits(pro: entitled) else { throw Fault.output }
      let attempt = ExportAttempt(
        id: token, print: item, destination: destination,
        repeatPrint: selectedPrint != nil, archive: state.settings.keepCopies ?? true,
        freeDay: entitled ? nil : day)
      var next = state
      try next.begin(attempt, pro: entitled, day: day)
      try vault.save(next)
      state = next
      let finish: (TransferResult) -> Void = { result in
        self.queue.async { self.finishTransfer(token, result) }
      }
      if destination == .save {
        writePhoto(file, finish)
      } else if let share {
        share(file, finish)
      } else {
        finish(.failed)
      }
    } catch Fault.quota {
      transfer = nil
      status = .limit
      vault.cleanPrints(state)
      publish()
    } catch { finishTransfer(token, (error as? Fault) == .storage ? .storage : .failed) }
  }

  private func finishTransfer(_ token: UUID, _ result: TransferResult) {
    guard transfer == token else { return }
    transfer = nil
    switch result {
    case .completed: status = destination == .save ? .saved : .shared
    case .cancelled: status = .idle
    case .denied: status = .denied
    case .storage: status = .storage
    case .failed: status = .failed
    case .unknown: status = .interrupted
    }
    if let pending = state.history.pending, state.finish(token, success: result == .completed) {
      if result == .completed { lastPrint = pending.print }
      do {
        try vault.save(state)
        syncFailed = false
        if result == .completed && pending.archive && !pending.repeatPrint {
          do { try vault.archive(pending.print, in: &state) } catch { status = .repair }
        }
      } catch {
        syncFailed = true
        if result == .completed { status = .unsynced }
      }
    }
    vault.cleanPrints(state)
    publish()
    if !draft.permits(pro: pro) { command("entitlement") }
  }
}

extension Session {
  // A trial has its own files, never an export URL. Keep only the two latest
  // results so the previous preview stays readable during an image swap.
  func studioPreview(
    _ json: String, layout: String, revision: Int, reply: @escaping (String) -> Void
  ) {
    queue.async {
      guard self.active, self.stage == .review, self.revision == revision,
        let edits = try? Edits.parse(json), let layout = BoothLayout(rawValue: layout),
        self.draft.shots.count >= layout.count
      else {
        reply("")
        return
      }
      var trial = self.draft
      trial.editor = edits
      trial.layoutID = layout
      guard let file = try? self.renderer.printStrip(trial, trial: true) else {
        reply("")
        return
      }
      self.trialFiles.append(file)
      if self.trialFiles.count > 2 {
        try? FileManager.default.removeItem(at: self.vault.url(self.trialFiles.removeFirst()))
      }
      reply(self.uri(file))
    }
  }

  private func importReview(_ next: Draft) throws {
    var recipe = next
    recipe.compositeRevision = Draft.currentCompositeRevision
    guard recipe.imported, recipe.ready, recipe.valid, recipe.permits(pro: pro) else {
      throw Fault.draft
    }
    for shot in recipe.shots {
      try autoreleasepool {
        try renderer.develop(shot, draft: recipe) { throw Fault.mask }
      }
    }
    try review(recipe)
  }

  private func cancelImport(_ note: String = "") {
    ordered = []
    focused = 0
    vault.clean(except: draft, strip: strip)
    if origin == .camera && active {
      openCamera()
      if !note.isEmpty { publish(note) }
    } else {
      stage = origin == .camera ? .paused : origin
      publish(note)
    }
  }

  private func choosePhotos(_ action: String, layout: BoothLayout? = nil) {
    let previous = stage
    let limit: Int
    switch action {
    case "replace" where previous == .review && draft.imported: limit = 1
    case "fill" where previous == .review && draft.imported:
      limit = (layout?.count ?? 0) - draft.shots.count
    case "add" where previous == .ordering: limit = 4 - ordered.count
    case "": limit = 4
    default: return
    }
    guard (1...4).contains(limit), let pick else { return }
    if previous != .ordering { origin = previous }
    stopCamera()
    generation += 1
    let token = generation
    stage = .picking
    publish()
    pick(limit) { providers in
      self.queue.async {
        guard self.generation == token, self.stage == .picking else { return }
        guard !providers.isEmpty, providers.count <= limit else {
          if previous == .ordering {
            self.stage = .ordering
            self.publish()
          } else {
            self.cancelImport()
          }
          return
        }
        self.loadProviders(providers, token: token, shots: []) { fresh in
          do {
            guard let fresh else { throw Fault.photo }
            if action == "replace" {
              try self.importReview(self.draft.replacing(fresh[0], at: self.draft.selected))
            } else if action == "fill", let layout {
              guard fresh.count == limit else { throw Fault.photo }
              var next = self.draft
              next.layoutID = layout
              next.shots += fresh
              try self.importReview(next)
            } else {
              self.ordered = action == "add" ? self.ordered + fresh : fresh
              self.focused = 0
              self.stage = .ordering
              self.vault.clean(except: self.draft, strip: self.strip, staging: self.ordered)
              self.publish()
            }
          } catch {
            let note =
              "Couldn’t load the selection. Choose available photos or download the originals in Photos and try again."
            if previous == .ordering {
              self.vault.clean(except: self.draft, strip: self.strip, staging: self.ordered)
              self.stage = .ordering
              self.publish(note)
            } else {
              self.cancelImport(note)
            }
          }
        }
      }
    }
  }

  // Read each provider's temporary URL inside its callback, in picker order.
  // The session queue owns staging and validates the generation before each write.
  private func loadProviders(
    _ providers: [NSItemProvider], token: Int, shots: [Shot], done: @escaping ([Shot]?) -> Void
  ) {
    if shots.count == providers.count {
      done(shots)
      return
    }
    let provider = providers[shots.count]
    guard
      let type = provider.registeredTypeIdentifiers.first(where: {
        UTType($0)?.conforms(to: .image) == true
      })
    else {
      done(nil)
      return
    }
    provider.loadFileRepresentation(forTypeIdentifier: type) { url, error in
      // The provider may remove its URL on return. Retain just this file's bytes.
      let bytes = error == nil ? url.flatMap { try? Renderer.providerBytes($0) } : nil
      self.queue.async {
        guard self.stage == .picking, self.generation == token else { return }
        guard let bytes,
          let result = try? autoreleasepool(invoking: { try self.renderer.importPhoto(bytes) })
        else {
          done(nil)
          return
        }
        self.loadProviders(providers, token: token, shots: shots + [result], done: done)
      }
    }
  }
}
