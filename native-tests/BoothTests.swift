import AVFoundation
import Photos
import UIKit
import XCTest

@testable import SintaCore

private final class TestCamera: CameraSource {
  var sceneBrightness: Double?
  var session: AVCaptureSession?
  var supportsRearFlash = true
  var rearFlashAvailable = true
  var flashRequests = [Bool]()
  var interrupt: (() -> Void)?
  var pending: ((Data?, Double) -> Void)?
  var exposures = 0
  var onCapture: (() -> Void)?
  var starts = [AVCaptureDevice.Position]()
  var unavailable: AVCaptureDevice.Position?
  func start(position: AVCaptureDevice.Position, interrupted: @escaping () -> Void) throws {
    starts.append(position)
    if unavailable == position { throw Fault.camera }
    interrupt = interrupted
  }
  func capture(rearFlash: Bool, _ callback: @escaping (Data?, Double) -> Void) {
    flashRequests.append(rearFlash)
    exposures += 1
    pending = callback
    onCapture?()
  }
  func stop() { interrupt = nil }
}

final class BoothTests: XCTestCase {
  let vault = Vault(
    directory: FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString))
  override func setUpWithError() throws { try vault.prepare() }
  override func tearDownWithError() throws { try FileManager.default.removeItem(at: vault.root) }

  func testFirstRunRequiresExplicitPermissionActionAndSettingsGuard() throws {
    let session = Session(
      vault: vault, camera: TestCamera(), authorization: { .denied }, photos: { .notDetermined })
    var events = [[String: Any]]()
    session.emit = { events.append($0) }
    func perform(_ command: String, _ value: String = "") {
      session.command(command, value: value, at: events.last?["revision"] as? Int ?? -1)
      session.queue.sync {}
    }
    perform("open")
    XCTAssertEqual(events.last?["stage"] as? String, "welcome")
    perform("start")
    XCTAssertEqual(events.count, 1)
    perform("enter")
    XCTAssertEqual(events.last?["stage"] as? String, "denied")
    perform("settings")
    perform("remember")
    perform("film", "noir")
    perform("mirror")
    perform("flash")
    perform("timer", "5")
    perform("timer", "2")
    perform("closeSettings")
    let saved = try vault.load()
    XCTAssertEqual(saved.newSession().film, .noir)
    XCTAssertEqual(saved.newSession().timer, 5)
    XCTAssertTrue(saved.settings.flash && saved.draft.mirror)
    XCTAssertEqual(events.last?["stage"] as? String, "denied")
    perform("settings")
    perform("remember")
    let disabled = try vault.load()
    XCTAssertNil(disabled.settings.lastFilm)
    XCTAssertEqual(disabled.newSession().film, .velvet)
    XCTAssertEqual(disabled.newSession().wall, .velvet)
  }

  func testCameraSwitchProtectsTheActiveCaptureAndFrontPreferences() throws {
    let camera = TestCamera()
    let session = Session(vault: vault, camera: camera, authorization: { .authorized })
    var snapshot = [String: Any]()
    session.emit = { snapshot = $0 }
    func send(_ action: String, _ value: String = "") {
      session.command(action, value: value, at: snapshot["revision"] as? Int ?? -1)
      session.queue.sync {}
    }
    send("open")
    send("enter")
    send("settings")
    send("mirror")
    send("flash")
    send("closeSettings")
    let oldInterrupt = camera.interrupt
    let revision = try XCTUnwrap(snapshot["revision"] as? Int)
    send("switchCamera")
    session.command("switchCamera", at: revision)
    oldInterrupt?()
    session.queue.sync {}
    XCTAssertEqual(camera.starts, [.front, .front, .back])
    XCTAssertEqual(snapshot["cameraPosition"] as? String, "rear")
    XCTAssertEqual(snapshot["flash"] as? Bool, false)
    XCTAssertEqual(snapshot["stage"] as? String, "camera")
    send("settings")
    send("closeSettings")
    XCTAssertEqual(camera.starts.last, .back)
    send("switchCamera")
    XCTAssertEqual(camera.starts.last, .front)
    camera.unavailable = .back
    send("switchCamera")
    XCTAssertEqual(Array(camera.starts.suffix(2)), [.back, .front])
    XCTAssertEqual(snapshot["stage"] as? String, "camera")
    XCTAssertEqual(snapshot["cameraPosition"] as? String, "front")
    XCTAssertFalse(try XCTUnwrap(snapshot["message"] as? String).isEmpty)
    camera.unavailable = nil
    send("switchCamera")
    send("timer", "1")
    let captured = expectation(description: "rear exposure")
    camera.onCapture = { captured.fulfill() }
    send("start")
    send("switchCamera")
    XCTAssertEqual(camera.starts.last, .back)
    wait(for: [captured], timeout: 4)
    session.queue.sync {}
    let png = UIGraphicsImageRenderer(size: CGSize(width: 90, height: 120)).pngData { _ in }
    try XCTUnwrap(camera.pending)(png, 0)
    session.queue.sync {}
    send("stop")
    let saved = try vault.load()
    XCTAssertTrue(saved.draft.mirror && saved.settings.flash)
    XCTAssertEqual(camera.flashRequests, [false])
    XCTAssertFalse(try XCTUnwrap(saved.draft.shots.first).mirrored)
    XCTAssertEqual(snapshot["requests"] as? [String: Int], [:])
  }

  func testRearFlashIsIndependentAndRequestedForEachStill() throws {
    let camera = TestCamera()
    let session = Session(vault: vault, camera: camera, authorization: { .authorized })
    var snapshot = [String: Any]()
    session.emit = { snapshot = $0 }
    func send(_ action: String, _ value: String = "") {
      session.command(action, value: value, at: snapshot["revision"] as? Int ?? -1)
      session.queue.sync {}
    }
    send("open")
    send("enter")
    send("switchCamera")
    XCTAssertEqual(snapshot["flash"] as? Bool, false)
    send("settings")
    send("flash")
    send("closeSettings")
    XCTAssertEqual(try vault.load().settings.rearFlash, true)
    send("switchCamera")
    XCTAssertEqual(snapshot["flash"] as? Bool, false)
    send("switchCamera")
    XCTAssertEqual(snapshot["flash"] as? Bool, true)
    send("timer", "1")
    let first = expectation(description: "first flash")
    camera.onCapture = { first.fulfill() }
    send("start")
    send("flash")
    wait(for: [first], timeout: 4)
    session.queue.sync {}
    let second = expectation(description: "second flash")
    camera.onCapture = { second.fulfill() }
    let png = UIGraphicsImageRenderer(size: CGSize(width: 90, height: 120)).pngData { _ in }
    try XCTUnwrap(camera.pending)(png, 0)
    wait(for: [second], timeout: 4)
    send("stop")
    XCTAssertEqual(camera.flashRequests, [true, true])
    XCTAssertEqual(snapshot["requests"] as? [String: Int], [:])
    XCTAssertEqual(try vault.load().draft.shots.count, 1)
  }

  func testUnavailableRearFlashCanBeTurnedOffBeforeRetry() throws {
    let camera = TestCamera()
    camera.supportsRearFlash = false
    let session = Session(vault: vault, camera: camera, authorization: { .authorized })
    var snapshot = [String: Any]()
    let unavailable = expectation(description: "back to Booth")
    session.emit = { next in
      snapshot = next
      if (next["message"] as? String)?.contains("temporarily unavailable") == true {
        unavailable.fulfill()
      }
    }
    func send(_ action: String, _ value: String = "") {
      session.command(action, value: value, at: snapshot["revision"] as? Int ?? -1)
      session.queue.sync {}
    }
    send("open")
    send("enter")
    send("switchCamera")
    send("flash")
    XCTAssertEqual(snapshot["supportsRearFlash"] as? Bool, false)
    XCTAssertEqual(snapshot["flash"] as? Bool, false)
    camera.supportsRearFlash = true
    send("switchCamera")
    send("switchCamera")
    send("flash")
    camera.rearFlashAvailable = false
    send("timer", "1")
    send("start")
    wait(for: [unavailable], timeout: 4)
    session.queue.sync {}
    XCTAssertEqual(snapshot["stage"] as? String, "camera")
    XCTAssertTrue(camera.flashRequests.isEmpty)
    send("flash")
    let retry = expectation(description: "capture without flash")
    camera.onCapture = { retry.fulfill() }
    send("start")
    wait(for: [retry], timeout: 4)
    send("stop")
    XCTAssertEqual(camera.flashRequests, [false])
  }

  func testDoubleTapStopInterruptionAndLateExposure() throws {
    let camera = TestCamera()
    let session = Session(
      vault: vault, camera: camera, authorization: { .authorized }, photos: { .notDetermined })
    let captured = expectation(description: "one exposure")
    camera.onCapture = { captured.fulfill() }
    var snapshot = [String: Any]()
    session.emit = { snapshot = $0 }
    func perform(_ action: String, _ value: String = "") {
      session.command(action, value: value, at: snapshot["revision"] as? Int ?? -1)
      session.queue.sync {}
    }
    perform("open")
    perform("enter")
    perform("layout", "four")
    XCTAssertEqual(snapshot["layout"] as? String, "trio")
    perform("layout", "duo")
    XCTAssertEqual(snapshot["total"] as? Int, 2)
    perform("timer", "1")
    let revision = try XCTUnwrap(snapshot["revision"] as? Int)
    session.command("start", at: revision)
    session.command("start", at: revision)
    wait(for: [captured], timeout: 4)
    session.queue.sync {}
    XCTAssertEqual(camera.exposures, 1)
    perform("stop")
    camera.pending?(nil, 0)
    session.queue.sync {}
    XCTAssertEqual(snapshot["stage"] as? String, "paused")
    perform("resume")
    perform("start")
    camera.interrupt?()
    session.queue.sync {}
    XCTAssertEqual(snapshot["stage"] as? String, "paused")
    XCTAssertTrue(try vault.load().draft.shots.isEmpty)
    XCTAssertEqual(snapshot["requests"] as? [String: Int], [:])
  }

  func testLayoutRulesAndLastSlot() throws {
    for (layout, count, w, h) in [
      (BoothLayout.trio, 3, 361, 1080), (.duo, 2, 421, 1080), (.instant, 2, 1080, 776),
      (.four, 4, 815, 1080),
    ] {
      XCTAssertTrue(layout.permits(pro: true))
      XCTAssertEqual(layout.permits(pro: false), layout == .trio || layout == .duo)
      XCTAssertEqual(layout.size, CGSize(width: w, height: h))
      var draft = Draft()
      draft.layoutID = layout
      for _ in 0..<count {
        XCTAssertThrowsError(try DevelopmentJob(draft, replacement: nil, allowVision: true))
        draft.shots.append(
          Shot(
            id: UUID().uuidString, orientation: 1, mirrored: false, width: 900, height: 1200,
            crop: .zero))
      }
      draft.ready = true
      XCTAssertTrue(draft.valid)
      XCTAssertEqual(
        try DevelopmentJob(draft, replacement: nil, allowVision: true).slots, Array(0..<count))
      draft.selected = count - 1
      draft.move()
      XCTAssertEqual(draft.selected, count - 2)
      draft.shots.removeLast()
      XCTAssertFalse(draft.valid)
    }
  }

  func testScreenLightRemovalOnInterruptionAndRepeatedStop() async {
    await MainActor.run {
      let light = ScreenLight()
      let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 200, height: 400))
      let original = window.subviews.count
      light.illuminate(in: window)
      light.illuminate(in: window)
      XCTAssertEqual(window.subviews.count, original + 1)
      NotificationCenter.default.post(name: UIApplication.willResignActiveNotification, object: nil)
      XCTAssertEqual(window.subviews.count, original)
      light.restore()
      XCTAssertEqual(window.subviews.count, original)
    }
  }
}

extension BoothTests {
  func testLightMeterRejectsTransientChangesAndInvalidExposure() throws {
    var light = BoothLighting()
    let dim = try XCTUnwrap(BoothLighting.brightness(aperture: 2, seconds: 1.0 / 30, iso: 800))
    let bright = try XCTUnwrap(BoothLighting.brightness(aperture: 2, seconds: 1.0 / 125, iso: 100))
    XCTAssertNil(BoothLighting.brightness(aperture: 2, seconds: 0, iso: 50))
    for value in [dim, bright, dim, nil, dim] { XCTAssertFalse(light.changed(value)) }
    XCTAssertTrue(light.changed(dim))
    XCTAssertTrue(light.dim)
    for value in [1.1, 1.3, bright] { XCTAssertFalse(light.changed(value)) }
    XCTAssertTrue(light.changed(bright))
    XCTAssertFalse(light.dim)
  }

  func testLiveHintDoesNotDropCameraTapAndResetsOnLensSwitch() throws {
    let camera = TestCamera()
    camera.sceneBrightness = 0.1
    let session = Session(vault: vault, camera: camera, authorization: { .authorized })
    var snapshot = [String: Any]()
    let hint = expectation(description: "Low light advisory")
    hint.assertForOverFulfill = false
    session.emit = { next in
      snapshot = next
      if next["lowLight"] as? Bool == true { hint.fulfill() }
    }
    session.command("open")
    session.queue.sync {}
    session.command("enter", at: try XCTUnwrap(snapshot["revision"] as? Int))
    session.queue.sync {}
    let before = try XCTUnwrap(snapshot["revision"] as? Int)
    wait(for: [hint], timeout: 4)
    session.command("flash", at: before)
    session.queue.sync {}
    XCTAssertEqual(snapshot["flash"] as? Bool, true)
    session.command("switchCamera", at: try XCTUnwrap(snapshot["revision"] as? Int))
    session.queue.sync {}
    XCTAssertEqual(snapshot["lowLight"] as? Bool, false)
    XCTAssertEqual(snapshot["requests"] as? [String: Int], [:])
    session.command("exit")
    session.queue.sync {}
  }
}

extension CoreTests {
  func testLightingKeepMoveCancelAndReplacementByID() throws {
    var draft = Draft()
    draft.shots = try [fixture(), fixture(), fixture()]
    draft.shots[0].lowLight = true
    draft.shots[2].lowLight = true
    for shot in draft.shots {
      try renderer.develop(shot, draft: draft) { XCTFail("Unexpected Vision") }
    }
    draft.ready = true
    try vault.save(Ledger(draft: draft))
    let session = Session(vault: vault, camera: TestCamera(), authorization: { .authorized })
    var snapshot = [String: Any]()
    session.emit = { snapshot = $0 }
    func send(_ action: String, _ value: String = "") {
      session.command(action, value: value, at: snapshot["revision"] as? Int ?? -1)
      session.queue.sync {}
    }
    func flags() -> [Bool] {
      (snapshot["shots"] as? [[String: Any]])?.compactMap { $0["lowLight"] as? Bool } ?? []
    }
    send("open")
    XCTAssertEqual(flags(), [true, false, true])
    send("move")
    XCTAssertEqual(flags(), [false, true, true])
    send("flash")
    XCTAssertEqual(snapshot["flash"] as? Bool, true)
    send("retake", draft.shots[1].id)
    XCTAssertEqual(snapshot["stage"] as? String, "review")
    send("retake", draft.shots[2].id)
    XCTAssertEqual(snapshot["slot"] as? Int, 2)
    send("cancel")
    XCTAssertEqual(flags(), [false, true, true])
    XCTAssertEqual(snapshot["selected"] as? Int, 1)
    send("keepLighting", draft.shots[0].id)
    XCTAssertEqual(flags(), [false, false, true])
    let saved = try vault.load().draft
    XCTAssertEqual(saved.shots[1].lowLight, true)
    XCTAssertEqual(saved.shots[1].lightingAccepted, true)
    var replacement = try fixture()
    replacement.lowLight = true
    XCTAssertTrue(try saved.replacing(replacement, at: 2).shots[2].needsLightTip)
    replacement.lowLight = false
    let brighter = try saved.replacing(replacement, at: 2)
    XCTAssertFalse(brighter.shots.contains(where: { $0.needsLightTip }))
    XCTAssertEqual(brighter.selected, 2)
    XCTAssertEqual(try vault.load().draft, saved)
  }
}

extension CoreTests {
  func testCachedCaptureFinishesBeforeProofCleanupWithoutRunningVision() throws {
    var draft = Draft()
    draft.shots = try [fixture(), fixture(), fixture()]
    try vault.save(Ledger(draft: draft))
    let session = Session(
      vault: vault, camera: TestCamera(), authorization: { .authorized }, photos: { .denied })
    let ready = expectation(description: "cached Trio ready")
    var snapshot = [String: Any]()
    session.emit = { next in
      snapshot = next
      if next["stage"] as? String == "review" { ready.fulfill() }
    }
    session.command("open")
    session.queue.sync {}
    session.command("resume", at: try XCTUnwrap(snapshot["revision"] as? Int))
    wait(for: [ready], timeout: 10)
    session.queue.sync {}
    XCTAssertEqual(snapshot["captureReveal"] as? Bool, true)
    XCTAssertEqual(snapshot["done"] as? Int, 3)
    XCTAssertEqual(snapshot["requests"] as? [String: Int], [:])
    let proof = try XCTUnwrap(URL(string: try XCTUnwrap(snapshot["proof"] as? String)))
    let reveal = try XCTUnwrap(URL(string: try XCTUnwrap(snapshot["reveal"] as? String)))
    XCTAssertTrue(FileManager.default.fileExists(atPath: proof.path))
    session.command("visible", at: try XCTUnwrap(snapshot["revision"] as? Int))
    session.queue.sync {}
    XCTAssertFalse(FileManager.default.fileExists(atPath: proof.path))
    XCTAssertTrue(FileManager.default.fileExists(atPath: reveal.path))
  }
}
