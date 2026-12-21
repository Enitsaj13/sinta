import CoreImage
import Foundation

// Revision 3. Input is linear sRGB after compositing. Author the tone response in
// display sRGB, then return to linear light for scaling and tagged PNG output.
enum FilmLooks {
  private struct Recipe {
    let saturation, contrast, lift: CGFloat
    let gain: (CGFloat, CGFloat, CGFloat)
    let vignette: CGFloat

    init(
      _ saturation: CGFloat, _ contrast: CGFloat, _ lift: CGFloat,
      _ red: CGFloat, _ green: CGFloat, _ blue: CGFloat, _ vignette: CGFloat
    ) {
      self.saturation = saturation
      self.contrast = contrast
      self.lift = lift
      gain = (red, green, blue)
      self.vignette = vignette
    }
  }

  private static func recipe(_ film: Film) -> Recipe {
    switch film {
    case .velvet: return Recipe(1.09, 1.05, 0.008, 1.045, 1, 0.956, 0.24)
    case .sepia: return Recipe(0, 1.035, 0.018, 1.18, 0.965, 0.695, 0.36)
    case .noir: return Recipe(0, 1.245, 0.006, 1, 1, 1, 0.46)
    case .instant: return Recipe(0.84, 0.89, 0.037, 1.03, 1.006, 0.98, 0.12)
    case .manila: return Recipe(0.94, 1.035, 0.019, 1.098, 1.025, 0.92, 0.28)
    case .honey: return Recipe(1.13, 1.02, 0.01, 1.13, 1.01, 0.795, 0.3)
    case .cocoa: return Recipe(0.67, 1.13, 0.02, 1.014, 0.863, 0.784, 0.45)
    case .pearl: return Recipe(0, 0.84, 0.04, 1, 1, 1, 0.1)
    case .linen: return Recipe(0.71, 0.805, 0.038, 1.048, 1.015, 0.96, 0.08)
    }
  }

  // One repeatable neutral grain field. Density is tied to pose width, not screen pixels.
  private static let grain: CIImage = {
    var seed: UInt32 = 0x517A
    let bytes: [UInt8] = (0..<(256 * 256)).map { _ in
      seed = 1_664_525 &* seed &+ 1_013_904_223
      return 120 + UInt8(seed >> 28)
    }
    return CIImage(
      bitmapData: Data(bytes), bytesPerRow: 256,
      size: CGSize(width: 256, height: 256), format: .L8, colorSpace: nil
    )
    .applyingFilter("CIAffineTile")
  }()

  static func grade(_ image: CIImage, _ film: Film) -> CIImage {
    grade(image, film, edits: Edits())
  }

  static func grade(_ image: CIImage, _ film: Film, edits: Edits) -> CIImage {
    let recipe = recipe(film)
    let (r, g, b) = recipe.gain
    let c = recipe.contrast
    let s = recipe.saturation
    let offset = 0.5 * (1 - c) + recipe.lift
    func channel(_ gain: CGFloat, _ key: Int) -> CIVector {
      let scale = c * gain
      return CIVector(
        x: scale * (0.2126 * (1 - s) + (key == 0 ? s : 0)),
        y: scale * (0.7152 * (1 - s) + (key == 1 ? s : 0)),
        z: scale * (0.0722 * (1 - s) + (key == 2 ? s : 0)), w: 0)
    }
    let display = image.applyingFilter("CILinearToSRGBToneCurve")
      .applyingFilter(
        "CIColorMatrix",
        parameters: [
          "inputRVector": channel(r, 0), "inputGVector": channel(g, 1),
          "inputBVector": channel(b, 2),
          "inputBiasVector": CIVector(x: offset, y: offset, z: offset, w: 0),
        ]
      ).applyingFilter(
        "CIVignette", parameters: [kCIInputIntensityKey: recipe.vignette, kCIInputRadiusKey: 1.6]
      )
      .applyingFilter("CIColorClamp")
    let scale = image.extent.width / 600
    var toned = display
    if edits.strength != 100 {
      let amount = CGFloat(edits.strength) / 100
      let mask = CIImage(color: CIColor(red: amount, green: amount, blue: amount)).cropped(
        to: image.extent)
      toned = display.applyingFilter(
        "CIBlendWithMask",
        parameters: [
          kCIInputBackgroundImageKey: image.applyingFilter("CILinearToSRGBToneCurve"),
          kCIInputMaskImageKey: mask,
        ])
    }
    if edits.warmth != 0 {
      let shift = CGFloat(edits.warmth) / 500
      toned = toned.applyingFilter(
        "CIColorMatrix", parameters: ["inputBiasVector": CIVector(x: shift, y: 0, z: -shift, w: 0)]
      ).applyingFilter("CIColorClamp")
    }
    if edits.grain == 0 { return toned.applyingFilter("CISRGBToneCurveToLinear") }
    let gain = CGFloat(edits.grain) / 8
    let noise =
      edits.grain == 8
      ? grain : grain.applyingFilter("CIColorControls", parameters: [kCIInputContrastKey: gain])
    return noise.transformed(by: .init(scaleX: scale, y: scale)).cropped(to: image.extent)
      .applyingFilter("CISoftLightBlendMode", parameters: [kCIInputBackgroundImageKey: toned])
      .applyingFilter("CISRGBToneCurveToLinear").cropped(to: image.extent)
  }

  static func backdrop(_ wall: Wall, width: CGFloat = 900) throws -> CIImage {
    let name = "sinta-" + wall.rawValue
    #if SWIFT_PACKAGE
      let url = Bundle.module.url(forResource: name, withExtension: "jpg", subdirectory: "Looks")
    #elseif SINTA_FIXTURES
      let url: URL? = URL(fileURLWithPath: CommandLine.arguments[2]).appendingPathComponent(
        name + ".jpg")
    #else
      let url = Bundle.main.url(forResource: name, withExtension: "jpg")
    #endif
    guard let url, let original = CIImage(contentsOf: url),
      original.extent.size == CGSize(width: 1800, height: 2400)
    else { throw Fault.backdrop }
    let size = width / 1800
    return original.transformed(by: .init(scaleX: size, y: size))
  }
}
