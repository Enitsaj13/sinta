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
  init(
    _ vault: Vault, context: CIContext,
    grade: @escaping (CIImage, Film) -> CIImage = FilmLooks.grade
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
    let exif = properties[kCGImagePropertyExifDictionary] as? [CFString: Any]
    let brightness = exif?[kCGImagePropertyExifBrightnessValue] as? NSNumber
    var shot = Shot(
      id: UUID().uuidString, orientation: properties[kCGImagePropertyOrientation] as? UInt32 ?? 1,
      mirrored: mirror, width: Int(image.extent.width), height: Int(image.extent.height),
      crop: Self.crop(image.extent))
    // EXIF brightness is optional. This advisory never gates a shot.
    shot.lowLight = brightness.map { $0.doubleValue < Shot.lowLightThreshold }
    try vault.write(data, shot.original)
    guard vault.image(shot.original) != nil else { throw Fault.photo }
    return shot
  }
  // Decode through Image I/O at bounded resolution. Keep the exact provider bytes
  // and normalize EXIF rotation/reflection only on the derived image.
  private func importedPose(_ url: URL) throws -> (
    image: CIImage, orientation: UInt32, bounds: CGRect
  ) {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
      let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
      let width = properties[kCGImagePropertyPixelWidth] as? Int,
      let height = properties[kCGImagePropertyPixelHeight] as? Int,
      width > 0, height > 0, width <= 120_000_000 / height,
      let cg = CGImageSourceCreateThumbnailAtIndex(
        source, 0,
        [
          kCGImageSourceCreateThumbnailFromImageAlways: true,
          kCGImageSourceCreateThumbnailWithTransform: true,
          kCGImageSourceThumbnailMaxPixelSize: min(3000, max(width, height)),
          kCGImageSourceShouldCacheImmediately: true,
        ] as CFDictionary),
      CGImageSourceGetStatusAtIndex(source, 0) == .statusComplete
    else { throw Fault.photo }
    let orientation = properties[kCGImagePropertyOrientation] as? UInt32 ?? 1
    let rotated = orientation >= 5
    let bounds = CGRect(
      x: 0, y: 0, width: rotated ? height : width, height: rotated ? width : height)
    let image = CIImage(cgImage: cg)
    return (
      image.composited(over: CIImage(color: .white).cropped(to: image.extent)), orientation, bounds
    )
  }

  static func providerBytes(_ url: URL) throws -> Data {
    guard let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize, size > 0,
      size <= 96 * 1024 * 1024
    else { throw Fault.photo }
    return try Data(contentsOf: url, options: .mappedIfSafe)
  }

  func importPhoto(_ url: URL) throws -> Shot {
    try importPhoto(Self.providerBytes(url))
  }

  func importPhoto(_ bytes: Data) throws -> Shot {
    let id = UUID().uuidString
    let name = id + ".photo"
    try vault.write(bytes, name)
    let input = try importedPose(vault.url(name))
    let shot = Shot(
      id: id, orientation: input.orientation, mirrored: false, width: Int(input.bounds.width),
      height: Int(input.bounds.height), crop: Self.crop(input.bounds), imported: true)
    try writePNG(input.image.fitPose(mirror: false, width: 180), name: shot.thumbnail)
    return shot
  }

  func pose(_ shot: Shot, width: CGFloat = 900) throws -> CIImage {
    if shot.fromPhotos {
      let input = try importedPose(vault.url(shot.original))
      guard input.orientation == shot.orientation, Self.crop(input.bounds) == shot.crop,
        Int(input.bounds.width) == shot.width, Int(input.bounds.height) == shot.height
      else { throw Fault.photo }
      return input.image.fitPose(mirror: false, width: width)
    }
    guard
      let raw = CIImage(
        contentsOf: vault.url(shot.original), options: [.applyOrientationProperty: true]),
      Int(raw.extent.width) == shot.width, Int(raw.extent.height) == shot.height,
      Self.crop(raw.extent) == shot.crop
    else { throw Fault.photo }
    return raw.fitPose(mirror: shot.mirrored, width: width)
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
    try writePNG(FilmLooks.grade(natural, film), name: name)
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
    do {
      try VNImageRequestHandler(ciImage: image, orientation: .up).perform([request])
    } catch let error as NSError
      where error.domain == VNErrorDomain
      && [
        VNErrorCode.unsupportedRequest, .unsupportedRevision, .unsupportedComputeDevice,
        .unsupportedComputeStage,
      ].contains(where: { $0.rawValue == error.code })
    {
      throw Fault.unsupported
    }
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
      (try? pose(shot)) != nil
    else { return false }
    if shot.fromPhotos { return true }
    guard let mask = vault.image(shot.mask) else { return false }
    return (try? Self.checkMask(mask)) != nil
  }

  static func coverage(_ stored: CGImage) -> CIImage {
    // writePNG encodes linear Vision coverage as device gray. Honor that profile on
    // read, or a half-covered pixel becomes ~74% opaque and brings back the room.
    CIImage(cgImage: stored)
  }

  static func composite(_ image: CIImage, over background: CIImage, mask: CIImage) -> CIImage {
    // A mixed edge pixel already contains some of the old background. Estimate
    // nearby subject color using only high-confidence pixels, weighted by distance.
    let clear = CIImage(color: .clear).cropped(to: image.extent)
    let core = mask.applyingFilter("CIGammaAdjust", parameters: ["inputPower": 12.0])
    let weighted = image.applyingFilter(
      "CIBlendWithMask",
      parameters: [
        kCIInputBackgroundImageKey: clear, kCIInputMaskImageKey: core,
      ])
    let local = weighted.clampedToExtent().applyingGaussianBlur(sigma: 3)
      .cropped(to: image.extent)
    // Increase the estimate's opacity where there is nearby support. An isolated
    // strand with no solid neighbor keeps its own color.
    let fill = local.applyingFilter(
      "CIColorMatrix",
      parameters: [
        "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 4)
      ]
    ).applyingFilter("CIColorClamp").composited(over: image)
    let retain = mask.applyingFilter("CIGammaAdjust", parameters: ["inputPower": 3.0])
    let foreground = image.applyingFilter(
      "CIBlendWithMask",
      parameters: [
        kCIInputBackgroundImageKey: fill, kCIInputMaskImageKey: retain,
      ])
    // Only the color estimate is blurred. Use the original soft silhouette.
    return foreground.applyingFilter(
      "CIBlendWithMask",
      parameters: [
        kCIInputBackgroundImageKey: background, kCIInputMaskImageKey: mask,
      ])
  }

  func develop(_ shot: Shot, draft: Draft, requested: () throws -> Void) throws {
    if validComposite(draft, shot) { return }
    let image = try pose(shot)
    if shot.fromPhotos {
      let graded = FilmLooks.grade(image, draft.film, edits: draft.edits)
      try writePNG(graded.fitPose(mirror: false, width: 600), name: draft.composite(shot))
      return
    }
    if let mask = vault.image(shot.mask), (try? Self.checkMask(mask)) != nil {
      // Reuse the aligned mask across all recipe changes.
    } else {
      try segment(image, shot: shot, requested: requested)
    }
    guard let stored = vault.image(shot.mask) else { throw Fault.mask }
    try Self.checkMask(stored)
    let background = try FilmLooks.backdrop(draft.wall)
    let composite = Self.composite(image, over: background, mask: Self.coverage(stored))
    let graded =
      draft.edits.tuned
      ? FilmLooks.grade(composite, draft.film, edits: draft.edits) : grade(composite, draft.film)
    try writePNG(graded.fitPose(mirror: false, width: 600), name: draft.composite(shot))
  }

  // Materialize one aligned ungraded cutout per picker. Variants share its pixels,
  // even while comparing two different backdrops. No segmentation fallback here.
  func cutout(_ shot: Shot, width: CGFloat) throws -> CIImage {
    if shot.fromPhotos { return try pose(shot).fitPose(mirror: false, width: width) }
    guard let stored = vault.image(shot.mask) else { throw Fault.mask }
    try Self.checkMask(stored)
    let natural = try pose(shot)
    let clear = CIImage(color: .clear).cropped(to: natural.extent)
    let subject = Self.composite(natural, over: clear, mask: Self.coverage(stored))
      .fitPose(mirror: false, width: width)
    guard
      let bitmap = context.createCGImage(
        subject, from: subject.extent, format: .RGBA8, colorSpace: Self.rgb)
    else { throw Fault.output }
    return CIImage(cgImage: bitmap)
  }

  func thumbnail(_ subject: CIImage, shot: Shot, film: Film, wall: Wall) throws -> String {
    let width = subject.extent.width
    let name =
      "\(shot.id)-thumb-v\(Draft.currentCompositeRevision)-\(Int(width))-\(film.rawValue)-\(wall.rawValue).png"
    if let cached = vault.image(name), cached.width == Int(width),
      cached.height == Int(subject.extent.height)
    {
      return name
    }
    let composite =
      try shot.fromPhotos
      ? subject
      : subject.composited(over: FilmLooks.backdrop(wall, width: width)).cropped(to: subject.extent)
    try writePNG(grade(composite, film), name: name)
    return name
  }

  private var trialFrames = [String: CIImage]()
  func clearTrials() { trialFrames.removeAll() }

  private func frame(_ draft: Draft, _ shot: Shot, trial: Bool, hd: Bool) throws -> CGImage {
    if !trial {
      guard validComposite(draft, shot) else { throw Fault.output }
      if hd {
        // Render from the source at a scale that also covers the wide Instant layout.
        let width: CGFloat = 1080
        var input = try pose(shot, width: width)
        if !shot.fromPhotos {
          guard let mask = vault.image(shot.mask) else { throw Fault.mask }
          try Self.checkMask(mask)
          let coverage = Self.coverage(mask).transformed(
            by: .init(scaleX: width / 900, y: width / 900))
          input = Self.composite(
            input, over: try FilmLooks.backdrop(draft.wall, width: width), mask: coverage)
        }
        guard
          let result = context.createCGImage(
            FilmLooks.grade(input, draft.film, edits: draft.edits), from: input.extent,
            format: .RGBA8, colorSpace: Self.rgb)
        else { throw Fault.output }
        return result
      }
      guard let image = vault.image(draft.composite(shot)) else {
        throw Fault.output
      }
      return image
    }
    let key = shot.id + draft.wall.rawValue
    if trialFrames[key] == nil {
      if trialFrames.count >= 4 { clearTrials() }
      let subject = try cutout(shot, width: 300)
      let raw =
        try shot.fromPhotos
        ? subject : subject.composited(over: FilmLooks.backdrop(draft.wall, width: 300))
      guard
        let image = context.createCGImage(
          raw, from: subject.extent, format: .RGBA8, colorSpace: Self.rgb)
      else { throw Fault.output }
      trialFrames[key] = CIImage(cgImage: image)
    }
    guard let input = trialFrames[key],
      let image = context.createCGImage(
        FilmLooks.grade(input, draft.film, edits: draft.edits), from: input.extent, format: .RGBA8,
        colorSpace: Self.rgb)
    else { throw Fault.output }
    return image
  }

  func printStrip(_ draft: Draft, trial: Bool = false, quality: PrintQuality = .standard) throws
    -> String
  {
    let edge: CGFloat = trial ? 600 : quality.edge
    let size = draft.printSize(longEdge: edge)
    let edits = draft.edits
    let layout = draft.layout
    guard draft.valid, draft.ready,
      let canvas = CGContext(
        data: nil, width: Int(size.width), height: Int(size.height), bitsPerComponent: 8,
        bytesPerRow: 0, space: Self.rgb, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
    else { throw Fault.output }
    let (r, g, b) = edits.paper.color
    canvas.setFillColor(red: r / 255, green: g / 255, blue: b / 255, alpha: 1)
    canvas.fill(CGRect(origin: .zero, size: size))
    let scale = edge / max(layout.width, draft.printHeight)
    canvas.scaleBy(x: scale, y: scale)
    canvas.interpolationQuality = .high
    for (index, shot) in draft.used.enumerated() {
      try autoreleasepool {
        let source = try frame(draft, shot, trial: trial, hd: quality == .hd)
        let factor = CGFloat(source.width) / 360
        guard
          let image = source.cropping(
            to: CGRect(
              x: 0, y: ((480 - layout.frameHeight) * factor / 2).rounded(),
              width: CGFloat(source.width), height: (layout.frameHeight * factor).rounded()))
        else { throw Fault.output }
        let x = 17 + CGFloat(index % layout.columns) * (360 + layout.gap)
        let y =
          draft.footer + CGFloat(layout.rows - 1 - index / layout.columns)
          * (layout.frameHeight + layout.gap)
        canvas.draw(image, in: CGRect(x: x, y: y, width: 360, height: layout.frameHeight))
      }
    }
    let dark = edits.paper == .ink || edits.paper == .cherry
    let ink =
      dark
      ? CGColor(red: 243 / 255, green: 212 / 255, blue: 167 / 255, alpha: 1)
      : CGColor(red: 66 / 255, green: 37 / 255, blue: 30 / 255, alpha: 1)
    func text(_ value: String, _ face: String, _ size: CGFloat, _ y: CGFloat, right: Bool = false) {
      guard !value.isEmpty else { return }
      let font = CTFontCreateWithName(face as CFString, size, nil)
      let line = CTLineCreateWithAttributedString(
        NSAttributedString(
          string: value,
          attributes: [
            NSAttributedString.Key(kCTFontAttributeName as String): font,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): ink,
          ]))
      let width = CTLineGetTypographicBounds(line, nil, nil, nil)
      let available = right ? 86 : layout.width - 34 - (edits.signature ? 94 : 0)
      let shrink = min(1, available / max(1, width))
      canvas.saveGState()
      canvas.translateBy(x: right ? layout.width - 17 - width * shrink : 17, y: y)
      canvas.scaleBy(x: shrink, y: 1)
      canvas.textPosition = .zero
      CTLineDraw(line, canvas)
      canvas.restoreGState()
    }
    if edits.signature { text("Sinta", "PlayfairDisplay-BoldItalic", 32, 21, right: true) }
    text(edits.caption, "Georgia-Italic", 23, edits.date ? 34 : 22)
    if edits.date { text(draft.dateLabel, "Menlo-Regular", 14, edits.caption.isEmpty ? 23 : 12) }
    guard let output = canvas.makeImage() else { throw Fault.output }
    let name = UUID().uuidString + "-strip.png"
    try writePNG(CIImage(cgImage: output), name: name)
    return name
  }
}
