import CoreImage.CIFilterBuiltins
import CoreText
import UIKit
import Vision

extension CIImage {
  func fitPose(mirror: Bool, width: CGFloat) -> CIImage {
    let source = mirror ? oriented(.upMirrored) : self
    let box = Renderer.crop(source.extent)
    let zeroed = source.cropped(to: box).transformed(
      by: .init(translationX: -box.minX, y: -box.minY))
    let scale = width / box.width
    return zeroed.transformed(by: .init(scaleX: scale, y: scale))
      .cropped(to: CGRect(x: 0, y: 0, width: width, height: width * 4 / 3))
  }
}

final class Renderer {
  let vault: Vault
  let context: CIContext
  private let grade: (CIImage, Film) -> CIImage
  static let rgb = CGColorSpace(name: CGColorSpace.sRGB)!
  static let size = CGSize(width: 361, height: 1080)
  init(
    _ vault: Vault, context: CIContext,
    grade: @escaping (CIImage, Film) -> CIImage = DevelopmentLooks.grade
  ) {
    self.grade = grade
    self.vault = vault
    self.context = context
  }
  static func crop(_ bounds: CGRect) -> CGRect {
    let w = min(bounds.width, bounds.height * 0.75)
    return CGRect(x: bounds.midX - w / 2, y: bounds.midY - w * 2 / 3, width: w, height: w * 4 / 3)
  }
  func capture(_ data: Data, mirror: Bool) throws -> Shot {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
      let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
      let image = CIImage(data: data, options: [.applyOrientationProperty: true])
    else { throw Fault.photo }
    let shot = Shot(
      id: UUID().uuidString, orientation: properties[kCGImagePropertyOrientation] as? UInt32 ?? 1,
      mirrored: mirror, width: Int(image.extent.width), height: Int(image.extent.height),
      crop: Self.crop(image.extent))
    try vault.write(data, shot.original)
    guard vault.image(shot.original) != nil else { throw Fault.photo }
    return shot
  }
  func pose(_ shot: Shot) throws -> CIImage {
    guard
      let raw = CIImage(
        contentsOf: vault.url(shot.original), options: [.applyOrientationProperty: true]),
      Int(raw.extent.width) == shot.width, Int(raw.extent.height) == shot.height,
      Self.crop(raw.extent) == shot.crop
    else { throw Fault.photo }
    return raw.fitPose(mirror: shot.mirrored, width: 900)
  }
  func writePNG(_ image: CIImage, name: String, mask: Bool = false) throws {
    let space = mask ? CGColorSpaceCreateDeviceGray() : Self.rgb
    guard
      let data = context.pngRepresentation(
        of: image, format: mask ? .L8 : .RGBA8, colorSpace: space)
    else { throw Fault.output }
    try vault.write(data, name)
    guard let result = vault.image(name), result.width == Int(image.extent.width),
      result.height == Int(image.extent.height)
    else { throw Fault.output }
  }
  func proof(_ shot: Shot, _ film: Film) throws -> String {
    let name = shot.id + "-natural.png"
    let natural = try pose(shot).fitPose(mirror: false, width: 450)
    try writePNG(DevelopmentLooks.grade(natural, film), name: name)
    return name
  }
  static func checkMask(_ mask: CGImage) throws {
    guard mask.width == 900, mask.height == 1200 else { throw Fault.mask }
    var samples = [UInt8](repeating: 0, count: 90 * 120)
    try samples.withUnsafeMutableBytes { pixels in
      guard
        let bitmap = CGContext(
          data: pixels.baseAddress, width: 90, height: 120, bitsPerComponent: 8,
          bytesPerRow: 90, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0)
      else { throw Fault.mask }
      bitmap.interpolationQuality = .medium
      bitmap.draw(mask, in: CGRect(x: 0, y: 0, width: 90, height: 120))
    }
    guard samples.filter({ $0 > 128 }).count > 54 else { throw Fault.empty }
    guard samples.contains(where: { $0 < 64 }) else { throw Fault.mask }
  }
  private func segment(_ image: CIImage, shot: Shot, requested: () throws -> Void) throws {
    let request = VNGeneratePersonSegmentationRequest()
    request.qualityLevel = .accurate
    request.outputPixelFormat = kCVPixelFormatType_OneComponent8
    try requested()
    try VNImageRequestHandler(ciImage: image, orientation: .up).perform([request])
    guard let buffer = request.results?.first?.pixelBuffer else { throw Fault.mask }
    let small = CIImage(cvPixelBuffer: buffer, options: [.colorSpace: NSNull()])
    let upsample = CIFilter.edgePreserveUpsample()
    upsample.inputImage = image
    upsample.smallImage = small
    upsample.lumaSigma = 0.12
    upsample.spatialSigma = 3
    guard let soft = upsample.outputImage, soft.extent.contains(image.extent) else {
      throw Fault.mask
    }
    // Keep fractional coverage at hair and fingers. Thresholds only validate the saved mask.
    try writePNG(soft.cropped(to: image.extent), name: shot.mask, mask: true)
  }
  func validComposite(_ draft: Draft, _ shot: Shot) -> Bool {
    guard let result = vault.image(draft.composite(shot)), result.width == 600,
      result.height == 800,
      let mask = vault.image(shot.mask), (try? Self.checkMask(mask)) != nil,
      (try? pose(shot)) != nil
    else { return false }
    return true
  }
  func develop(_ shot: Shot, draft: Draft, requested: () throws -> Void) throws {
    if validComposite(draft, shot) { return }
    let image = try pose(shot)
    if let mask = vault.image(shot.mask), (try? Self.checkMask(mask)) != nil {
      // Reuse the aligned mask across all recipe changes.
    } else {
      try segment(image, shot: shot, requested: requested)
    }
    guard let stored = vault.image(shot.mask) else { throw Fault.mask }
    try Self.checkMask(stored)
    let mask = CIImage(cgImage: stored, options: [.colorSpace: NSNull()])
    let background = DevelopmentLooks.backdrop(draft.wall)
    let composite = image.applyingFilter(
      "CIBlendWithMask",
      parameters: [
        kCIInputBackgroundImageKey: background, kCIInputMaskImageKey: mask,
      ])
    let graded = grade(composite, draft.film)
    try writePNG(graded.fitPose(mirror: false, width: 600), name: draft.composite(shot))
  }

  func printStrip(_ draft: Draft) throws -> String {
    guard draft.valid, draft.ready,
      let canvas = CGContext(
        data: nil, width: 361, height: 1080,
        bitsPerComponent: 8, bytesPerRow: 0, space: Self.rgb,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
    else { throw Fault.output }
    canvas.setFillColor(red: 17 / 255, green: 16 / 255, blue: 15 / 255, alpha: 1)
    canvas.fill(CGRect(origin: .zero, size: Self.size))
    let scale: CGFloat = 1080 / 1180
    canvas.scaleBy(x: scale, y: scale)
    canvas.interpolationQuality = .high
    for (index, shot) in draft.shots.enumerated() {
      guard validComposite(draft, shot), let image = vault.image(draft.composite(shot)),
        let square = image.cropping(to: CGRect(x: 0, y: 100, width: 600, height: 600))
      else { throw Fault.output }
      canvas.draw(square, in: CGRect(x: 17, y: 65 + (2 - index) * 369, width: 360, height: 360))
    }
    let font = CTFontCreateWithName("PlayfairDisplay-BoldItalic" as CFString, 32, nil)
    let label = NSAttributedString(
      string: "Sinta",
      attributes: [
        NSAttributedString.Key(kCTFontAttributeName as String): font,
        NSAttributedString.Key(kCTForegroundColorAttributeName as String): CGColor(
          red: 243 / 255, green: 212 / 255, blue: 167 / 255, alpha: 1),
      ])
    let line = CTLineCreateWithAttributedString(label)
    canvas.textPosition = CGPoint(x: 377 - CTLineGetTypographicBounds(line, nil, nil, nil), y: 21)
    CTLineDraw(line, canvas)
    guard let output = canvas.makeImage() else { throw Fault.output }
    let name = UUID().uuidString + "-strip.png"
    try writePNG(CIImage(cgImage: output), name: name)
    return name
  }
}
