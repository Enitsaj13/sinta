import CoreImage
import Photos
import XCTest

@testable import SintaCore

extension CoreTests {
  private func readyDraft(_ count: Int = 2) throws -> Draft {
    var recipe = Draft()
    recipe.layoutID = count == 2 ? .duo : .four
    recipe.shots = try (0..<count).map { _ in try fixture() }
    recipe.ready = true
    recipe.stamp = "21 DEC 2026"
    for shot in recipe.shots {
      try renderer.develop(shot, draft: recipe) { XCTFail("Output must not run Vision") }
    }
    return recipe
  }

  func testAllPrintDimensionsPaperAndFooter() throws {
    let cases: [(BoothLayout, [(Int, Int)])] = [
      (.trio, [(361, 1080), (721, 2160), (376, 1080), (752, 2160)]),
      (.duo, [(421, 1080), (842, 2160), (442, 1080), (884, 2160)]),
      (.instant, [(1080, 776), (2160, 1553), (1080, 708), (2160, 1415)]),
      (.four, [(815, 1080), (1630, 2160), (856, 1080), (1711, 2160)]),
    ]
    var draft = try readyDraft(4)
    for (layout, dimensions) in cases {
      draft.layoutID = layout
      for (index, size) in dimensions.enumerated() {
        try autoreleasepool {
          let marked = index < 2
          let quality: PrintQuality = index.isMultiple(of: 2) ? .standard : .hd
          let paper = Paper.allCases[index]
          draft.editor = Edits(
            paper: paper, caption: marked ? "A little print" : "", date: marked, signature: marked)
          let image = try XCTUnwrap(vault.image(renderer.printStrip(draft, quality: quality)))
          XCTAssertEqual(image.width, size.0)
          XCTAssertEqual(image.height, size.1)
          XCTAssertEqual(image.colorSpace?.name, CGColorSpace.sRGB)
          // Sample separately on each side of the footer, below the photos.
          let scale = quality.edge / max(layout.width, draft.printHeight)
          let height = Int((draft.footer - 2) * scale)
          let width = image.width
          let bitmap = try XCTUnwrap(
            CGContext(
              data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
              space: Renderer.rgb, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
          bitmap.draw(image, in: CGRect(x: 0, y: 0, width: width, height: image.height))
          let bytes = try XCTUnwrap(bitmap.data).assumingMemoryBound(to: UInt8.self)
          let (r, g, b) = paper.color
          XCTAssertEqual([bytes[0], bytes[1], bytes[2]], [UInt8(r), UInt8(g), UInt8(b)])
          var text = false
          var signature = false
          for pixel in 0..<(width * height) where abs(Int(bytes[4 * pixel]) - Int(r)) > 35 {
            if pixel % width < width / 2 { text = true } else { signature = true }
          }
          XCTAssertEqual(text, marked)
          XCTAssertEqual(signature, marked)
        }
      }
    }
  }

  func testLocalDayAndAttemptBoundaries() throws {
    let instant = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-12-20T16:00:00Z"))
    let manila = try XCTUnwrap(TimeZone(identifier: "Asia/Manila"))
    let day = Ledger.day(instant, zone: manila)
    XCTAssertEqual(day, "2026-12-21")
    XCTAssertEqual(Ledger.day(instant.addingTimeInterval(-1), zone: manila), "2026-12-20")
    XCTAssertEqual(Ledger.day(instant, zone: .gmt), "2026-12-20")
    var ledger = Ledger()
    let item = LocalPrint(draft: Draft(), quality: .standard)
    func attempt(_ day: String, repeatPrint: Bool = false) -> ExportAttempt {
      ExportAttempt(
        id: UUID(), print: item, destination: .share, repeatPrint: repeatPrint, archive: true,
        freeDay: day)
    }
    let first = attempt(day)
    try ledger.begin(first, pro: false, day: day)
    XCTAssertThrowsError(try ledger.begin(attempt(day), pro: false, day: day))
    XCTAssertFalse(ledger.finish(UUID(), success: true))
    XCTAssertTrue(ledger.finish(first.id, success: false))
    XCTAssertTrue(ledger.exportedDays.isEmpty)
    let next = attempt(day)
    try ledger.begin(next, pro: false, day: day)
    XCTAssertTrue(ledger.finish(next.id, success: true))
    XCTAssertFalse(ledger.finish(next.id, success: true))
    XCTAssertThrowsError(try ledger.begin(attempt(day, repeatPrint: true), pro: false, day: day))
    let repeatAttempt = attempt("tomorrow", repeatPrint: true)
    try ledger.begin(repeatAttempt, pro: false, day: "tomorrow")
    XCTAssertTrue(ledger.finish(repeatAttempt.id, success: true))
    XCTAssertEqual(ledger.exportedDays, [day, "tomorrow"])
    XCTAssertEqual(ledger.history.repairs.count, 1)
    XCTAssertFalse(LocalPrint(draft: Draft(), quality: .hd).permitted(pro: false))
    var premium = Draft()
    premium.editor = Edits(signature: false)
    XCTAssertFalse(LocalPrint(draft: premium, quality: .standard).permitted(pro: false))
  }

  func testCrashRecoveryAndOrphanCleanup() throws {
    let draft = try readyDraft()
    var ledger = Ledger(draft: draft)
    let item = LocalPrint(draft: draft, quality: .standard)
    let attempt = ExportAttempt(
      id: UUID(), print: item, destination: .save, repeatPrint: false, archive: true,
      freeDay: "today")
    try vault.stage(item, from: renderer.printStrip(draft))
    try ledger.begin(attempt, pro: false, day: "today")
    try vault.save(ledger)
    var restored = try vault.load()
    XCTAssertEqual(try vault.recover(&restored)?.id, attempt.id)
    XCTAssertNil(try vault.load().history.pending)
    XCTAssertTrue(restored.exportedDays.isEmpty)
    XCTAssertNil(vault.image(item.file))
    XCTAssertEqual(restored.draft, draft)
    XCTAssertNil(try vault.recover(&restored))
  }

  func testNativeShareRaceCancellationAndRecovery() throws {
    let draft = try readyDraft()
    try vault.save(Ledger(draft: draft))
    let session = Session(vault: vault, authorization: { .denied }, photos: { .denied })
    var revision = -1
    var outcomes = [(TransferResult) -> Void]()
    var output = [String: Any]()
    session.emit = { event in
      revision = event["revision"] as! Int
      output = event["output"] as! [String: Any]
    }
    session.share = { url, callback in
      XCTAssertEqual(url.lastPathComponent, "Sinta.png")
      XCTAssertTrue(FileManager.default.fileExists(atPath: url.path))
      outcomes.append(callback)
    }
    func run(_ command: String, _ value: String = "") {
      session.command(command, value: value, at: revision)
      session.queue.sync {}
    }
    run("open")
    run("share", "hd")
    XCTAssertEqual(output["status"] as? String, "locked")
    run("share", "standard")
    run("share", "standard")
    XCTAssertEqual(outcomes.count, 1)
    outcomes[0](.cancelled)
    session.queue.sync {}
    XCTAssertFalse(FileManager.default.fileExists(atPath: vault.url("Sharing").path))
    XCTAssertTrue(try vault.load().exportedDays.isEmpty)
    run("share", "standard")
    outcomes[0](.completed)
    run("stopWaiting")
    outcomes[1](.completed)
    session.queue.sync {}
    XCTAssertEqual(output["status"] as? String, "interrupted")
    XCTAssertTrue(try vault.load().exportedDays.isEmpty)
    run("copies")
    run("share", "standard")
    outcomes[2](.completed)
    outcomes[2](.completed)
    session.queue.sync {}
    let saved = try vault.load()
    XCTAssertEqual(saved.exportedDays.count, 1)
    XCTAssertTrue(saved.history.prints.isEmpty)
    XCTAssertTrue(saved.history.repairs.isEmpty)
    XCTAssertEqual(saved.draft, draft)
    XCTAssertEqual(output["status"] as? String, "shared")
  }

  func testPhotosDenialStorageAndArchiveRepair() throws {
    let draft = try readyDraft()
    try vault.save(Ledger(draft: draft))
    let session = Session(vault: vault, authorization: { .denied }, photos: { .denied })
    var revision = -1
    var output = [String: Any]()
    var permission = PHAuthorizationStatus.denied
    var writes = 0
    var result = TransferResult.storage
    session.requestPhotos = { $0(permission) }
    session.writePhoto = { _, finish in
      writes += 1
      finish(result)
    }
    session.emit = { event in
      revision = event["revision"] as! Int
      output = event["output"] as! [String: Any]
    }
    func run(_ command: String) {
      session.command(command, at: revision)
      for _ in 0..<3 { session.queue.sync {} }
    }
    run("open")
    run("save")
    XCTAssertEqual(output["status"] as? String, "denied")
    XCTAssertEqual(writes, 0)
    permission = .authorized
    run("save")
    XCTAssertEqual(output["status"] as? String, "storage")
    XCTAssertTrue(try vault.load().exportedDays.isEmpty)
    result = .completed
    // Force just the thumbnail write to fail after the simulated Photos success.
    session.writePhoto = { [vault] _, finish in
      writes += 1
      let record = try! vault.load().history.pending!.print
      try! FileManager.default.createDirectory(
        at: vault.url(record.thumbnail), withIntermediateDirectories: true)
      finish(result)
    }
    run("save")
    XCTAssertEqual(output["status"] as? String, "repair")
    let confirmed = try vault.load()
    let item = try XCTUnwrap(confirmed.history.repairs.first)
    XCTAssertEqual(confirmed.exportedDays.count, 1)
    XCTAssertTrue(confirmed.history.prints.isEmpty)
    try FileManager.default.removeItem(at: vault.url(item.thumbnail))
    run("repair")
    var saved = try vault.load()
    XCTAssertEqual(saved.history.prints.first?.id, item.id)
    XCTAssertEqual(vault.image(item.thumbnail)?.height, 420)
    XCTAssertEqual(saved.exportedDays, confirmed.exportedDays)
    XCTAssertEqual(writes, 2)
    try vault.deletePrints([item.id], in: &saved)
    XCTAssertNil(vault.image(item.thumbnail))
    XCTAssertNil(vault.image(item.file))
    XCTAssertTrue(try vault.load().history.prints.isEmpty)
    XCTAssertEqual(try vault.load().draft, draft)
  }
}

extension CoreTests {
  func testVerifiedOutputAndRevokedDraftRecovery() throws {
    var draft = try readyDraft(4)
    draft.editor = Edits(paper: .cherry, caption: "Testing", signature: false)
    draft.stamp = "21 DEC 2026"
    draft.film = .honey
    draft.wall = .stars
    draft.selected = 3
    for shot in draft.shots { try renderer.develop(shot, draft: draft) { XCTFail() } }
    var ledger = Ledger(draft: draft, exportedDays: [Ledger.day()])
    ledger.preferences = BoothPreferences(introduced: true)
    try vault.save(ledger)
    var access = true
    let session = Session(
      vault: vault, access: { access }, authorization: { .denied }, photos: { .denied })
    var revision = -1
    var event = [String: Any]()
    var deliveries = 0
    session.emit = { snapshot in
      event = snapshot
      revision = snapshot["revision"] as! Int
    }
    session.share = { [vault] url, finish in
      deliveries += 1
      let image = vault.image("Sharing/Sinta.png")
      XCTAssertEqual(image?.height, 2160)
      XCTAssertEqual(image?.width, 1630)
      finish(.completed)
    }
    func run(_ command: String, _ value: String = "") {
      session.command(command, value: value, at: revision)
      session.queue.sync {}
      session.queue.sync {}
    }
    run("open")
    run("share", "hd")
    let print = try XCTUnwrap(vault.load().history.prints.first)
    XCTAssertEqual(deliveries, 1)
    XCTAssertTrue(print.premium)
    XCTAssertEqual(try vault.load().exportedDays, [Ledger.day()])
    run("dismissExport")
    access = false
    run("entitlement")
    XCTAssertEqual(event["restricted"] as? Bool, true)
    XCTAssertEqual(try vault.load().draft, draft)
    run("collection", "open")
    run("selectPrint", print.id.uuidString)
    run("share", "standard")
    XCTAssertEqual((event["output"] as? [String: Any])?["status"] as? String, "locked")
    XCTAssertEqual(deliveries, 1)
    XCTAssertNotNil(vault.image(print.file))
    run("collection", "close")
    run("useFree")
    let free = try vault.load().draft
    XCTAssertTrue(free.permits(pro: false))
    XCTAssertEqual(free.shots, draft.shots)
    XCTAssertEqual(free.layout, .trio)
    XCTAssertEqual(free.selected, 2)
    XCTAssertTrue(free.edits.signature)
    XCTAssertEqual(free.edits.caption, "")
    for shot in free.shots {
      XCTAssertNotNil(vault.image(shot.original))
      XCTAssertNotNil(vault.image(shot.mask))
    }
    session.queue.sync {}
  }
}
