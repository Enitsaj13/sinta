import CoreImage
import UniformTypeIdentifiers
import XCTest

@testable import SintaCore

final class StudioTests: XCTestCase {
  let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  lazy var vault = Vault(directory: directory)
  lazy var renderer = Renderer(vault, context: CIContext(options: [.cacheIntermediates: false]))
  override func setUpWithError() throws { try vault.prepare() }
  override func tearDownWithError() throws { try FileManager.default.removeItem(at: directory) }
  func file(
    _ type: UTType = .png, orientation: Int = 1, width: Int = 400,
    space: CFString = CGColorSpace.sRGB
  ) throws -> URL {
    let url = directory.appendingPathComponent(
      UUID().uuidString + "." + type.preferredFilenameExtension!)
    let bitmap = try XCTUnwrap(
      CGContext(
        data: nil, width: width, height: 300, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpace(name: space)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
    bitmap.setFillColor(red: 0.9, green: 0.1, blue: 0.1, alpha: 1)
    bitmap.fill(CGRect(x: 0, y: 0, width: width, height: 300))
    bitmap.setFillColor(red: 0.05, green: 0.1, blue: 0.94, alpha: 1)
    bitmap.fill(CGRect(x: 0, y: 0, width: width / 2, height: 300))
    let target = try XCTUnwrap(
      CGImageDestinationCreateWithURL(url as CFURL, type.identifier as CFString, 1, nil))
    CGImageDestinationAddImage(
      target, try XCTUnwrap(bitmap.makeImage()),
      [kCGImagePropertyOrientation: orientation] as CFDictionary)
    guard CGImageDestinationFinalize(target) else { throw Fault.photo }
    return url
  }
  func testImportsRespectOrientationAndNeverSegment() throws {
    for (format, orientation) in [(UTType.jpeg, 6), (.jpeg, 2), (.png, 1), (.heic, 1)] {
      try autoreleasepool {
        let url = try file(format, orientation: orientation, space: CGColorSpace.displayP3)
        let shot = try renderer.importPhoto(url)
        XCTAssertEqual(shot.width, orientation == 6 ? 300 : 400)
        XCTAssertTrue(shot.fromPhotos)
        XCTAssertFalse(shot.mirrored)
        XCTAssertEqual(try Data(contentsOf: vault.url(shot.original)), try Data(contentsOf: url))
        let pose = try renderer.pose(shot)
        var bytes = [UInt8](repeating: 0, count: 4)
        renderer.context.render(
          pose, toBitmap: &bytes, rowBytes: 4, bounds: CGRect(x: 100, y: 900, width: 1, height: 1),
          format: .RGBA8, colorSpace: Renderer.rgb)
        if orientation == 2 {
          XCTAssertGreaterThan(bytes[0], bytes[2])
        } else {
          XCTAssertGreaterThan(bytes[2], bytes[0])
        }
        try renderer.develop(shot, draft: Draft()) { XCTFail("Import reached Vision") }
        XCTAssertFalse(FileManager.default.fileExists(atPath: vault.url(shot.mask).path))
        XCTAssertTrue(renderer.validComposite(Draft(), shot))
      }
    }
  }
  func testDownsamplingAndUnavailableFiles() throws {
    let source = try file(.jpeg, width: 6500)
    let shot = try renderer.importPhoto(source)
    XCTAssertEqual(shot.width, 6500)
    XCTAssertEqual(try renderer.pose(shot).extent.width, 900)
    XCTAssertEqual(vault.image(shot.thumbnail)?.height, 240)
    try Data([0, 1, 2]).write(to: source)
    XCTAssertThrowsError(try renderer.importPhoto(source))
    try FileManager.default.removeItem(at: source)
    XCTAssertThrowsError(try renderer.importPhoto(source))
  }
  func testLayoutExtrasEditsAndRecovery() throws {
    var draft = Draft()
    draft.shots = try (0..<4).map { _ in try renderer.importPhoto(file()) }
    draft.ready = true
    let saved = draft.shots
    draft.selected = 3
    draft.move()
    XCTAssertEqual(draft.used.last?.id, saved[3].id)
    draft.layoutID = .duo
    draft.move()
    XCTAssertEqual(draft.used.last?.id, saved[3].id)
    XCTAssertEqual(draft.shots.count, 4)
    draft.studioTab = "paper"
    draft.editor = Edits(paper: .ivory)
    draft.stamp = "19 DEC 2026"
    for shot in draft.shots { try renderer.develop(shot, draft: draft) { XCTFail() } }
    let output = try renderer.printStrip(draft)
    try vault.save(Ledger(draft: draft))
    let restored = try vault.load().draft
    XCTAssertEqual(restored, draft)
    XCTAssertEqual(
      try Data(contentsOf: vault.url(output)),
      try Data(contentsOf: vault.url(renderer.printStrip(restored))))
    let replaced = try restored.replacing(renderer.importPhoto(file()), at: 1)
    XCTAssertEqual(replaced.edits, restored.edits)
    XCTAssertEqual(replaced.dateLabel, restored.dateLabel)
    XCTAssertEqual(replaced.shots[0], restored.shots[0])
    XCTAssertEqual(replaced.shots.suffix(2), restored.shots.suffix(2))
    for layout in BoothLayout.allCases {
      draft.layoutID = layout
      draft.editor = Edits(
        paper: .blush, strength: 55, grain: 35, warmth: -50,
        caption: String(repeating: "👩🏽‍💻", count: 30), date: true)
      XCTAssertTrue(draft.permits(pro: true))
      XCTAssertFalse(draft.permits(pro: false))
      let trial = try renderer.printStrip(draft, trial: true)
      XCTAssertEqual(vault.image(trial)?.width, Int(draft.printSize(longEdge: 600).width))
      draft.editor = Edits(signature: false)
      XCTAssertEqual(draft.footer, 17)
      let clean = try renderer.printStrip(draft)
      XCTAssertEqual(vault.image(clean)?.height, Int(draft.printSize().height))
    }
  }
  func testLimitsAndEntitlements() throws {
    for edits in [
      Edits(strength: -1), Edits(grain: 36), Edits(warmth: 51),
      Edits(caption: String(repeating: "x", count: 31)), Edits(caption: "one\ntwo"),
    ] {
      XCTAssertFalse(edits.permits(pro: true))
    }
    for edits in [
      Edits(paper: .cherry), Edits(paper: .blush), Edits(warmth: 1), Edits(caption: "x"),
      Edits(date: true), Edits(signature: false),
    ] {
      XCTAssertTrue(edits.permits(pro: true))
      XCTAssertFalse(edits.permits(pro: false))
    }
    XCTAssertTrue(Edits(paper: .ivory).permits(pro: false))
  }

  func testOrderedProviderFailureAndCancellationKeepOriginalDraft() throws {
    var recipe = Draft()
    recipe.layoutID = .duo
    recipe.shots = try [renderer.importPhoto(file()), renderer.importPhoto(file(.jpeg))]
    recipe.ready = true
    recipe.editor = Edits(paper: .ivory)
    recipe.stamp = "19 DEC 2026"
    recipe.selected = 1
    try vault.save(Ledger(draft: recipe))
    let session = Session(vault: vault, authorization: { .denied }, photos: { .denied })
    var revision = -1
    var next: [NSItemProvider] = []
    var ready: XCTestExpectation?
    session.emit = { event in
      revision = event["revision"] as? Int ?? -1
      if event["stage"] as? String == "review" { ready?.fulfill() }
    }
    session.pick = { limit, callback in
      XCTAssertEqual(limit, 1)
      callback(next)
    }
    session.command("open")
    session.queue.sync {}
    func replace(_ providers: [NSItemProvider]) {
      next = providers
      let completed = expectation(description: "Returned to Review")
      ready = completed
      session.command("photos", value: "replace", at: revision)
      wait(for: [completed], timeout: 15)
      session.queue.sync {}
      ready = nil
    }
    replace([])
    XCTAssertEqual(try vault.load().draft, recipe)
    let bad = NSItemProvider()
    bad.registerFileRepresentation(
      forTypeIdentifier: UTType.jpeg.identifier, fileOptions: [], visibility: .all
    ) { callback in
      callback(nil, false, CocoaError(.fileNoSuchFile))
      return nil
    }
    replace([bad])
    XCTAssertEqual(try vault.load().draft, recipe)
    let source = try file(.png)
    let good = NSItemProvider()
    good.registerFileRepresentation(
      forTypeIdentifier: UTType.png.identifier, fileOptions: [], visibility: .all
    ) { callback in
      callback(source, true, nil)
      return nil
    }
    replace([good])
    let restored = try vault.load()
    XCTAssertEqual(restored.draft.shots[0], recipe.shots[0])
    XCTAssertNotEqual(restored.draft.shots[1].id, recipe.shots[1].id)
    XCTAssertEqual(restored.draft.edits, recipe.edits)
    XCTAssertTrue(restored.exportedDays.isEmpty)
  }
}
