import CoreImage
import XCTest

@testable import SintaCore

final class LooksTests: XCTestCase {
  let vault = Vault(
    directory: FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString))
  lazy var renderer = Renderer(vault, context: CIContext(options: [.cacheIntermediates: false]))
  override func setUpWithError() throws { try vault.prepare() }
  override func tearDownWithError() throws { try FileManager.default.removeItem(at: vault.root) }

  // Asymmetric overlapping shapes, with known linear coverage. This checks compositing,
  // not Vision's ability to find two actual people.
  func fixture() throws -> Shot {
    let bounds = CGRect(x: 0, y: 0, width: 900, height: 1200)
    let left = CGRect(x: 120, y: 180, width: 380, height: 780)
    let right = CGRect(x: 430, y: 230, width: 360, height: 600)
    let source = CIImage(color: CIColor(red: 0.72, green: 0.37, blue: 0.21)).cropped(to: right)
      .composited(
        over: CIImage(color: CIColor(red: 0.22, green: 0.086, blue: 0.047)).cropped(to: left)
      )
      .composited(over: CIImage(color: .green).cropped(to: bounds))
    let png = try XCTUnwrap(
      renderer.context.pngRepresentation(of: source, format: .RGBA8, colorSpace: Renderer.rgb))
    let shot = try renderer.capture(png, mirror: false)
    let mask = CIImage(color: .white).cropped(to: right).composited(
      over: CIImage(color: .white).cropped(to: left)
    ).composited(over: CIImage(color: .black).cropped(to: bounds))
    try renderer.writePNG(mask, name: shot.mask, mask: true)
    return shot
  }

  func sample(_ image: CGImage, _ x: Double, _ y: Double) -> [UInt8] {
    var pixel = [UInt8](repeating: 0, count: 4)
    let region = CGRect(
      x: Int(Double(image.width) * x) - 3, y: Int(Double(image.height) * y) - 3, width: 6, height: 6
    )
    let average = CIImage(cgImage: image).applyingFilter(
      "CIAreaAverage", parameters: [kCIInputExtentKey: CIVector(cgRect: region)])
    renderer.context.render(
      average, toBitmap: &pixel, rowBytes: 4, bounds: CGRect(x: 0, y: 0, width: 1, height: 1),
      format: .RGBA8, colorSpace: Renderer.rgb)
    return Array(pixel.prefix(3))
  }

  func testAllLooksReuseOnePoseAndSeparateCoverage() throws {
    let shot = try fixture()
    let sources = [shot.original, shot.mask].map(vault.url)
    let before = try sources.map { try Data(contentsOf: $0) }
    let cutout = try renderer.cutout(shot, width: 180)
    var variants = Set<Data>()
    var free = 0
    XCTAssertEqual(Film.allCases.filter { $0.permits(pro: false) }, [.velvet, .sepia, .noir])
    XCTAssertEqual(Wall.allCases.filter { $0.permits(pro: false) }, [.velvet, .walnut, .onyx])
    for film in Film.allCases {
      var reference = [UInt8]()
      for wall in Wall.allCases {
        try autoreleasepool {
          var draft = Draft()
          draft.film = film
          draft.wall = wall
          if draft.permits(pro: false) { free += 1 }
          XCTAssertTrue(draft.permits(pro: true))
          let path = try renderer.thumbnail(cutout, shot: shot, film: film, wall: wall)
          let image = try XCTUnwrap(vault.image(path))
          XCTAssertEqual(image.width, 180)
          XCTAssertEqual(image.height, 240)
          let a = sample(image, 0.3, 0.5)
          let b = sample(image, 0.7, 0.5)
          XCTAssertGreaterThan(Int(b[1]) - Int(a[1]), 30)
          if reference.isEmpty { reference = a + b }
          XCTAssertEqual(reference, a + b)
          if film == .noir || film == .pearl {
            for p in [a, b, sample(image, 0.48, 0.92)] {
              XCTAssertLessThanOrEqual(Int(p.max()!) - Int(p.min()!), 1)
            }
          }
          variants.insert(try Data(contentsOf: vault.url(path)))
        }
      }
    }
    XCTAssertEqual(variants.count, 72)
    XCTAssertEqual(free, 9)
    XCTAssertEqual(before, try sources.map { try Data(contentsOf: $0) })
    try vault.write(Data([0]), shot.mask)
    XCTAssertThrowsError(try renderer.cutout(shot, width: 180))
  }

  func testReviewRejectsLockedRecipesAndStalePreviewRequests() throws {
    var draft = Draft()
    draft.layoutID = .duo
    draft.shots = try [fixture(), fixture()]
    draft.ready = true
    for shot in draft.shots {
      try renderer.develop(shot, draft: draft) { XCTFail("Unexpected Vision request") }
    }
    draft.stamp = draft.dateLabel
    try vault.save(Ledger(draft: draft))
    let session = Session(vault: vault, authorization: { .denied }, photos: { .denied })
    let completed = expectation(description: "Atomic update applied to both shots")
    var event = [String: Any]()
    session.emit = { next in
      event = next
      if next["stage"] as? String == "review" && next["wall"] as? String == "onyx" {
        completed.fulfill()
      }
    }
    session.command("open")
    session.queue.sync {}
    let revision = try XCTUnwrap(event["revision"] as? Int)
    for value in ["mocha:noir", "walnut:pearl", "walnut:sepia:invalid", "wrong:velvet"] {
      session.command("recipe", value: value, at: revision)
      session.queue.sync {}
      XCTAssertEqual(event["revision"] as? Int, revision)
      XCTAssertEqual(try vault.load().draft, draft)
    }
    session.command("recipe", value: "onyx:sepia", at: revision)
    wait(for: [completed], timeout: 20)
    session.queue.sync {}
    let stale = expectation(description: "Stale previews return no files")
    session.previews(kind: "walls", film: "velvet", shotID: draft.shots[0].id, revision: revision) {
      files in
      XCTAssertTrue(files.isEmpty)
      stale.fulfill()
    }
    wait(for: [stale], timeout: 3)
    draft.wall = .onyx
    draft.film = .sepia
    let saved = try vault.load()
    XCTAssertEqual(saved.draft, draft)
    XCTAssertTrue(saved.exportedDays.isEmpty)
    XCTAssertEqual(event["requests"] as? [String: Int], [:])
    for shot in draft.shots { XCTAssertTrue(renderer.validComposite(draft, shot)) }
  }

  func testStagedThumbnailMatchesEditedPrintAndCrop() throws {
    var draft = Draft()
    draft.wall = .onyx
    draft.film = .sepia
    draft.shots = try [fixture(), fixture(), fixture()]
    draft.ready = true
    for shot in draft.shots {
      try renderer.develop(shot, draft: draft) { XCTFail("Must reuse cached mask") }
    }
    let shot = draft.shots[0]
    let thumb = try renderer.thumbnail(
      renderer.cutout(shot, width: 360), shot: shot, film: draft.film, wall: draft.wall)
    let preview = try XCTUnwrap(vault.image(thumb))
    let review = try XCTUnwrap(vault.image(draft.composite(shot)))
    let printImage = try XCTUnwrap(vault.image(renderer.printStrip(draft)))
    XCTAssertEqual(preview.width, 360)
    XCTAssertEqual(preview.height, 480)
    for x in [0.3, 0.7] {
      let target = sample(review, x, 0.5)
      for test in [
        sample(preview, x, 0.5),
        sample(printImage, (17 + x * 360) / 394, 1 - 197 / draft.layout.height),
      ] {
        for i in 0...2 { XCTAssertEqual(Int(test[i]), Int(target[i]), accuracy: 5) }
      }
    }
  }
}
