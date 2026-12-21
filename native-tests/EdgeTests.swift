import CoreImage
import XCTest

@testable import SintaCore

final class EdgeTests: XCTestCase {
  let context = CIContext(options: [.cacheIntermediates: false])

  func sample(_ image: CIImage, at x: Int = 0) -> Float {
    var pixel = [Float](repeating: 0, count: 4)
    context.render(
      image, toBitmap: &pixel, rowBytes: 16,
      bounds: CGRect(x: x, y: 0, width: 1, height: 1), format: .RGBAf, colorSpace: nil)
    return pixel[0]
  }

  func testCoverageRoundTrip() throws {
    let vault = Vault(
      directory: FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString))
    try vault.prepare()
    defer { try? FileManager.default.removeItem(at: vault.root) }
    let renderer = Renderer(vault, context: context)
    let values: [UInt8] = [0, 16, 64, 128, 192, 240, 255]
    let mask = CIImage(
      bitmapData: Data(values), bytesPerRow: values.count,
      size: CGSize(width: values.count, height: 1), format: .L8, colorSpace: nil)
    try renderer.writePNG(mask, name: "mask.png", mask: true)
    let stored = try XCTUnwrap(vault.image("mask.png"))
    let decoded = Renderer.coverage(stored)
    for (x, value) in values.enumerated() {
      XCTAssertEqual(sample(decoded, at: x), Float(value) / 255, accuracy: 0.008)
    }
  }

  // Vertical strips with linear light intensities. The mix simulates a
  // partially covered hair pixel from a camera pointed at a contrasting wall.
  func strips(_ values: [UInt8]) -> CIImage {
    CIImage(
      bitmapData: Data(Array(repeating: values, count: 24).flatMap { $0 }),
      bytesPerRow: values.count, size: CGSize(width: values.count, height: 24),
      format: .L8, colorSpace: nil)
  }

  func testMixedEdgesOnLightAndDarkRooms() {
    for lightRoom in [true, false] {
      let foreground: UInt8 = lightRoom ? 12 : 243
      let room: UInt8 = 255 - foreground
      let alpha: [UInt8] =
        Array(repeating: 255, count: 16) + [192, 128, 64] + Array(repeating: 0, count: 16)
      let source = strips(
        alpha.map { UInt8((Int($0) * Int(foreground) + (255 - Int($0)) * Int(room)) / 255) })
      let background = strips(Array(repeating: 55, count: alpha.count))
      let result = Renderer.composite(source, over: background, mask: strips(alpha))
      for x in [0, 15, 16, 17, 18, 19, 34] {
        let a = Float(alpha[x]) / 255
        let expected = a * Float(foreground) / 255 + (1 - a) * 55 / 255
        let untreated = a * sample(source, at: x) + (1 - a) * 55 / 255
        let error = abs(sample(result, at: x) - expected)
        if a == 0 || a == 1 {
          XCTAssertLessThan(error, 0.006)
        } else {
          XCTAssertLessThan(error, 0.6 * abs(untreated - expected))
        }
      }
    }
  }

  func testDetachedFineStrandRetainsFractionalCoverage() {
    var values = [UInt8](repeating: 0, count: 41)
    values[20] = 96
    let image = strips(Array(repeating: 255, count: 41))
    let black = strips(Array(repeating: 0, count: 41))
    let result = Renderer.composite(image, over: black, mask: strips(values))
    XCTAssertEqual(sample(result, at: 20), 96.0 / 255, accuracy: 0.006)
    XCTAssertEqual(sample(result, at: 19), 0, accuracy: 0.006)
    XCTAssertEqual(sample(result, at: 21), 0, accuracy: 0.006)
  }
}
