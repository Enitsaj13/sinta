import CoreImage
import UIKit
import XCTest

@testable import SintaCore

final class CoreTests: XCTestCase {
  let vault = Vault(
    directory: FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString))
  lazy var renderer = Renderer(vault, context: CIContext())
  override func setUpWithError() throws { try vault.prepare() }
  override func tearDownWithError() throws { try FileManager.default.removeItem(at: vault.root) }

  // Only geometric test patterns are written to the simulator.
  func fixture() throws -> Shot {
    let bounds = CGRect(x: 0, y: 0, width: 900, height: 1200)
    let input = CIImage(color: CIColor(red: 0.2, green: 0.5, blue: 0.6)).cropped(to: bounds)
    let data = try XCTUnwrap(
      renderer.context.pngRepresentation(of: input, format: .RGBA8, colorSpace: Renderer.rgb))
    let shot = try renderer.capture(data, mirror: true)
    let mask = CIImage(color: .white).cropped(to: bounds.insetBy(dx: 100, dy: 200))
      .composited(over: CIImage(color: .black).cropped(to: bounds))
    try renderer.writePNG(mask, name: shot.mask, mask: true)
    return shot
  }
  func testGeometry() {
    XCTAssertEqual(
      Renderer.crop(CGRect(x: 0, y: 0, width: 1600, height: 1200)),
      CGRect(x: 350, y: 0, width: 900, height: 1200))
    XCTAssertEqual(Renderer.crop(CGRect(x: 0, y: 0, width: 900, height: 1800)).minY, 300)
  }
  func testEmptyAndMisalignedMasks() throws {
    for side in [97, 900] {
      let black = CIImage(color: .black).cropped(to: CGRect(x: 0, y: 0, width: side, height: 1200))
      try renderer.writePNG(black, name: "empty.png", mask: true)
      XCTAssertThrowsError(try Renderer.checkMask(XCTUnwrap(vault.image("empty.png"))))
    }
  }
  func testRecoveryReplacementAndProgress() throws {
    var draft = Draft()
    draft.shots = try [fixture(), fixture()]
    XCTAssertThrowsError(try DevelopmentJob(draft, replacement: nil, allowVision: true))
    try vault.save(Ledger(draft: draft))
    XCTAssertEqual(try vault.load().draft, draft)
    draft.shots.append(try fixture())
    draft.ready = true
    draft.wall = .walnut
    draft.move()
    XCTAssertEqual(draft.selected, 1)
    let staged = try draft.replacing(fixture(), at: 1)
    XCTAssertNotEqual(staged.shots[1].id, draft.shots[1].id)
    XCTAssertEqual(staged.shots[0], draft.shots[0])
    XCTAssertEqual(staged.shots[2], draft.shots[2])
    XCTAssertEqual(staged.wall, .walnut)
    XCTAssertEqual(try DevelopmentJob(staged, replacement: 1, allowVision: true).slots, [1])
    XCTAssertThrowsError(try renderer.printStrip(staged))
  }
  func testMasksReusedAndSignedPNG() throws {
    var draft = Draft()
    draft.shots = try [fixture(), fixture(), fixture()]
    draft.ready = true
    for film in [Film.noir, .velvet] {
      draft.film = film
      for shot in draft.shots {
        try renderer.develop(shot, draft: draft) { XCTFail("Cached masks must bypass Vision") }
      }
    }
    let path = try renderer.printStrip(draft)
    let png = try XCTUnwrap(vault.image(path))
    XCTAssertEqual(png.width, 361)
    XCTAssertEqual(png.height, 1080)
    try vault.write(Data([0]), draft.shots[0].mask)
    XCTAssertThrowsError(try renderer.printStrip(draft))
  }

  func testLegacyDraftRefreshesCompositesWithoutNewMasksOrExports() throws {
    var old = Draft()
    old.shots = try [fixture(), fixture(), fixture()]
    old.film = .sepia
    old.selected = 2
    old.ready = true
    old.compositeRevision = nil  // Pre-update JSON has no revision key.
    for shot in old.shots {
      try renderer.develop(shot, draft: old) { XCTFail("Unexpected Vision request") }
    }
    try vault.save(Ledger(draft: old, exportedDays: ["today"]))
    var restored = try vault.load()
    XCTAssertNil(restored.draft.compositeRevision)
    let job = try DevelopmentJob(restored.draft, replacement: nil, allowVision: false)
    XCTAssertEqual(job.slots, [0, 1, 2])
    XCTAssertFalse(job.visionAllowed)
    for shot in old.shots {
      XCTAssertTrue(old.composite(shot).hasSuffix("-v1.png"))
      XCTAssertFalse(renderer.validComposite(job.recipe, shot))
      let files = [shot.original, shot.mask].map { vault.url($0) }
      let before = try files.map { try Data(contentsOf: $0) }
      try renderer.develop(shot, draft: job.recipe) { XCTFail("Unexpected Vision request") }
      XCTAssertTrue(renderer.validComposite(old, shot))
      XCTAssertTrue(renderer.validComposite(job.recipe, shot))
      XCTAssertEqual(try files.map { try Data(contentsOf: $0) }, before)
    }
    let strip = try renderer.printStrip(job.recipe)
    restored.draft = job.recipe
    try vault.save(restored)
    vault.clean(except: job.recipe, strip: strip)
    old.compositeRevision = Draft.currentCompositeRevision
    XCTAssertEqual(try vault.load().draft, old)
    XCTAssertEqual(try vault.load().exportedDays, ["today"])
  }
  func testDuoRecoveryAndSignedOutput() throws {
    var draft = Draft()
    draft.layoutID = .duo
    draft.wall = .walnut
    draft.shots = try [fixture()]
    try vault.save(Ledger(draft: draft))
    var saved = try vault.load().draft
    XCTAssertFalse(saved.complete)
    XCTAssertThrowsError(try renderer.printStrip(saved))
    saved.shots.append(try fixture())
    saved.ready = true
    for shot in saved.shots {
      try renderer.develop(shot, draft: saved) { XCTFail("Cached masks must bypass Vision") }
    }
    let png = try XCTUnwrap(vault.image(renderer.printStrip(saved)))
    XCTAssertEqual(png.width, 421)
    XCTAssertEqual(png.height, 1080)
    XCTAssertEqual(saved.wall, .walnut)
  }

  func testAllowance() {
    var state = Ledger()
    state.confirm(day: "today", success: false)
    XCTAssertTrue(state.exportedDays.isEmpty)
    state.confirm(day: "today", success: true)
    state.confirm(day: "today", success: true)
    XCTAssertEqual(state.exportedDays.count, 1)
  }

  func testVisionBoundaryAndLateWork() throws {
    var draft = Draft()
    draft.shots = try [fixture(), fixture(), fixture()]
    var job = try DevelopmentJob(draft, replacement: nil, allowVision: true)
    for stage in [Stage.camera, .countdown, .paused, .review] {
      XCTAssertThrowsError(try job.authorizeVision(stage: stage, cameraRunning: false))
    }
    XCTAssertThrowsError(try job.authorizeVision(stage: .developing, cameraRunning: true))
    XCTAssertNoThrow(try job.authorizeVision(stage: .developing, cameraRunning: false))
    job.done = 3
    XCTAssertThrowsError(try job.authorizeVision(stage: .developing, cameraRunning: false))
    let edit = try DevelopmentJob(draft, replacement: nil, allowVision: false)
    XCTAssertThrowsError(try edit.authorizeVision(stage: .developing, cameraRunning: false))
  }

  func testWalnutReusesMaskAndLeavesCleanSourceUntouched() throws {
    var draft = Draft()
    let shot = try fixture()
    let source = try Data(contentsOf: vault.url(shot.original))
    let mask = try Data(contentsOf: vault.url(shot.mask))
    try renderer.develop(shot, draft: draft) { XCTFail("Unexpected request") }
    let velvet = try Data(contentsOf: vault.url(draft.composite(shot)))
    draft.wall = .walnut
    try renderer.develop(shot, draft: draft) { XCTFail("Unexpected request") }
    XCTAssertNotEqual(try Data(contentsOf: vault.url(draft.composite(shot))), velvet)
    XCTAssertEqual(try Data(contentsOf: vault.url(shot.mask)), mask)
    XCTAssertEqual(try Data(contentsOf: vault.url(shot.original)), source)
  }

  func testOneGradePerNewCompositeAndNoLiveRequest() throws {
    let shot = try fixture()
    var passes = 0
    let engine = Renderer(vault, context: CIContext()) { image, film in
      passes += 1
      return FilmLooks.grade(image, film)
    }
    let draft = Draft()
    try engine.develop(shot, draft: draft) { XCTFail("Unexpected Vision request") }
    try engine.develop(shot, draft: draft) { XCTFail("Unexpected Vision request") }
    XCTAssertEqual(passes, 1)
    try FileManager.default.removeItem(at: vault.url(shot.mask))
    var calls = 0
    XCTAssertThrowsError(
      try engine.develop(shot, draft: draft) {
        calls += 1
        throw Fault.mask
      })
    XCTAssertEqual(calls, 1)
    XCTAssertFalse(engine.validComposite(draft, shot))
  }
}
