import CoreGraphics
import CoreImage

// Phase 1 only. Replace these deterministic studies with approved masters and calibrated film profiles.
enum DevelopmentLooks {
  static func grade(_ image: CIImage, _ film: Film) -> CIImage {
    switch film {
    case .noir:
      return image.applyingFilter("CIPhotoEffectNoir")
    case .sepia:
      return image.applyingFilter("CISepiaTone", parameters: [kCIInputIntensityKey: 0.85])
    case .velvet:
      return image.applyingFilter(
        "CIColorControls",
        parameters: [
          kCIInputSaturationKey: 1.12, kCIInputContrastKey: 1.04,
        ]
      ).applyingFilter(
        "CIColorMatrix",
        parameters: [
          "inputRVector": CIVector(x: 1.08, y: 0, z: 0, w: 0),
          "inputBVector": CIVector(x: 0, y: 0, z: 0.92, w: 0),
        ])
    }
  }

  private static let curtain = make(.velvet)
  private static let wood = make(.walnut)
  static func backdrop(_ wall: Wall) -> CIImage { wall == .velvet ? curtain : wood }

  private static func make(_ wall: Wall) -> CIImage {
    let w = 900
    let h = 1200
    var bytes = [UInt8](repeating: 255, count: w * h * 4)
    let colors = wall == .velvet ? [161.0, 28, 33] : [135, 83, 54]
    for i in 0..<w {
      let u = Double(i) / Double(w)
      let seam = min(i % 150, 150 - i % 150)
      for j in 0..<h {
        let v = Double(j) / Double(h)
        let x = u + 0.007 * sin(17 * u + 4 * v)
        let light = 1.08 - 1.45 * pow(u - 0.5, 2) - 0.85 * pow(v - 0.38, 2)
        let texture: Double
        if wall == .velvet {
          let fold = x * 58 + 0.8 * sin(29 * x)
          texture = 0.82 + 0.34 * cos(fold) + 0.10 * cos(2 * fold + 1.9)
        } else {
          let grain = sin(800 * x + 4 * sin(45 * x + 10 * v))
          texture = seam < 2 ? 0.39 : 0.92 + 0.05 * grain + 0.11 * sin(u * 142) + 0.06 * sin(u * 21)
        }
        let noise = Double((i * 239 + j * 1777 + i * j * 13) % 17 - 8) * 0.47
        for c in 0..<3 {
          bytes[(j * w + i) * 4 + c] = UInt8(clamping: Int(colors[c] * light * texture + noise))
        }
      }
    }
    return CIImage(
      bitmapData: Data(bytes), bytesPerRow: w * 4, size: CGSize(width: w, height: h),
      format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB))
  }
}
