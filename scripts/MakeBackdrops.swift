// Authoring only. Run on the Mac with "swiftc -O scripts/MakeBackdrops.swift -o /tmp/sinta-walls".
// Normalized coordinates keep the patterns independent of output resolution.
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

let width = 1800
let height = 2400
let output = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
typealias RGB = SIMD3<Double>
func smooth(_ x: Double) -> Double {
  let f = min(1, max(0, x))
  return f * f * (3 - 2 * f)
}
func mix(_ a: RGB, _ b: RGB, _ t: Double) -> RGB { a + (b - a) * t }
func square(_ x: Double) -> Double { x * x }
// Match the prototype's 543 × 724 design coordinates at print resolution.
// The reference uses a two-circle Canvas radial gradient with an offset center.
func radial(_ x: Double, _ y: Double, _ start: SIMD3<Double>, _ end: SIMD3<Double>) -> Double {
  let d = end - start
  let a = square(d.z) - square(d.x) - square(d.y)
  let b = (x - start.x) * d.x + (y - start.y) * d.y + start.z * d.z
  let c = square(x - start.x) + square(y - start.y) - square(start.z)
  return min(1, max(0, (sqrt(max(0, b * b + a * c)) - b) / a))
}
func ramp(_ t: Double, _ mid: Double, _ a: RGB, _ b: RGB, _ c: RGB) -> RGB {
  t < mid ? mix(a, b, t / mid) : mix(b, c, (t - mid) / (1 - mid))
}
let folds: [(Double, Double, Double)] = [
  (-3, -11, 45), (34, 19, 29), (87, -8, 57), (117, 22, 24), (163, -13, 44), (211, 12, 30),
  (243, -9, 51),
  (289, 21, 28), (332, -11, 41), (374, 5, 26), (421, -16, 43), (460, 14, 24), (506, -11, 42),
  (548, 6, 30),
]
func surface(_ name: String, _ x: Double, _ y: Double) -> RGB {
  switch name {
  case "velvet", "onyx", "mocha":
    let color: RGB =
      name == "velvet" ? RGB(184, 31, 23) : name == "onyx" ? RGB(60, 56, 56) : RGB(125, 80, 60)
    let phase = x / 13 + sin(x / 46) * 1.4
    return color * (0.62 + 0.25 * sin(phase) + 0.12 * cos(phase * 2.1) + 0.06 * cos(x / 3))
  case "walnut":
    let light = radial(x, y, RGB(249, 169, 6), RGB(260, 205, 395))
    let wood = ramp(light, 0.45, RGB(171, 146, 128), RGB(115, 90, 78), RGB(26, 17, 16))
    let phase = x * 0.13 + sin(x * 0.055)
    var color = mix(wood, RGB(37, 14, 4), 0.035 + 0.021 * sin(phase) + 0.02 * cos(13 * phase))
    let u = (x - 45 - y * 0.012) / 82
    let joint = (u - u.rounded()) * 82
    if abs(joint) < 4 {
      let factor = (joint + 4) / 1.6
      let i = min(4, Int(factor))
      let stops = [0.0, 0.55, 1, 1, 0.33, 0]
      let tint = [
        RGB(24, 14, 10), RGB(24, 14, 10), RGB(17, 9, 4), RGB(17, 8, 4), RGB(236, 205, 171),
        RGB(236, 205, 171),
      ]
      color = mix(
        mix(color, tint[i], stops[i]), mix(color, tint[i + 1], stops[i + 1]), factor - Double(i))
    }
    return color
  case "sunset":
    let r = radial(x, y, RGB(118, 192, 12), RGB(145, 193, 438))
    var color = ramp(r, 0.56, RGB(163, 127, 96), RGB(96, 64, 44), RGB(33, 16, 12))
    if x >= 390 { color = mix(color, RGB(46, 18, 9), 0.51) }
    if abs(x - 389.75) < 0.75 { color = mix(color, RGB(255, 228, 180), 0.19) }
    // Approximate the canvas blur along the normal of each window-light band.
    func band(
      _ start: Double, _ h: Double, _ blur: Double, _ slope: Double = 0.255, _ end: Double = -0.24
    ) -> Double {
      let p = y - start - slope * min(400, x + 10) - end * max(0, x - 390)
      return 0.5 * (erf(p / (1.414 * blur)) - erf((p - h) / (1.414 * blur)))
    }
    color = mix(color, RGB(24, 10, 8), 0.66 * band(-31, 13, 4, 0.25, -0.54))
    color = mix(color, RGB(187, 144, 106), 0.31 * band(-34, 8, 0.8, 0.25, -0.54))
    func screen(_ tint: RGB, _ alpha: Double) {
      color += (RGB(repeating: 255) - color) * tint * (alpha / 255)
    }
    screen(RGB(255, 151, 39), 0.408 * band(93, 62, 22))
    screen(RGB(255, 181, 72), 0.733 * band(94, 12, 2))
    screen(RGB(255, 180, 74), 0.855 * band(116, 35, 2))
    if ((496...512).contains(x) && (171...394).contains(y))
      || ((72...78).contains(x) && (135...169).contains(y))
    {
      screen(RGB(255, 185, 92), 0.64)
    }
    return color
  case "ivory":
    var shade = 0.0
    var glow = 0.0
    for (j, fold) in folds.enumerated() where abs(x - fold.0) < 71 {
      let t = x - fold.0 - fold.1 * sin(y / 189) - 3 * sin(y / 86 + Double(j) * 1.3)
      if abs(t) > 44 { continue }
      shade += fold.2 * (0.68 * exp(-t * t / 18) + 0.32 * exp(-t * t / 258))
      glow += 9 * exp(-square(t - 12) / 112)
    }
    let v = glow - 18 * square((x - 259) / 300) - 14 * square(y / 724) + 2 * sin(x / 27 + y / 140)
    return RGB(235, 226, 213) + RGB(repeating: v) - RGB(0.85, 1, 0.76) * shade
  case "dots":
    let row = (y / 42).rounded()
    let dx = (x - row * 23).remainder(dividingBy: 46)
    let d = hypot(dx, y - row * 42)
    let light = radial(x, y, RGB(260, 265, 20), RGB(264, 264, 430))
    return mix(mix(RGB(64, 55, 52), RGB(17, 14, 16), light), RGB(240, 218, 187), smooth(9.5 - d))
  case "stars":
    let a = x * 0.073 + 0.55 * sin(0.039 * x)
    let v = x * 1.09 + 3.8 * sin(a) + 0.8 * sin(a * 1.83) + 14
    let j = ((y - 9) / 42).rounded()
    let k = ((v - 5 - j.remainder(dividingBy: 2) * 23.5) / 47).rounded()
    let dx = v - 5 - j.remainder(dividingBy: 2) * 23.5 - k * 47
    let dy = y - 9 - j * 42
    let angle = atan2(dx, -dy) + 0.23 - 0.13 * sin(j * 0.5 + k)
    let theta = abs(angle.remainder(dividingBy: 2 * Double.pi / 5))
    let spoke = Double.pi / 5
    let radius = 16.7 * 7.3 * sin(spoke) / (7.3 * sin(spoke - theta) + 16.7 * sin(theta))
    let pattern = mix(RGB(52, 52, 73), RGB(255, 241, 214), smooth(radius + 0.5 - hypot(dx, dy)))
    let fold = 0.08 + 0.085 * (1 + cos(a)) + 0.38 * pow((1 + sin(a + 0.35)) * 0.5, 12)
    let fabric = mix(pattern, RGB(12, 9, 21), fold)
    let t = radial(x, y, RGB(264, 184, 25), RGB(265, 255, 470))
    return mix(mix(fabric, RGB(255, 240, 216), 0.051), mix(fabric, RGB(13, 7, 18), 0.239), t)
  default: preconditionFailure("Unknown backdrop")
  }
}
let swatches =
  CommandLine.arguments.count > 2
  ? URL(fileURLWithPath: CommandLine.arguments[2], isDirectory: true) : nil
if let swatches {
  try FileManager.default.createDirectory(at: swatches, withIntermediateDirectories: true)
}
var seed: UInt32 = 94
let grain = (0..<170 * 170).map { _ -> Double in
  seed = 1_664_525 &* seed &+ 1_013_904_223
  return seed >> 31 == 0 ? 0 : 255
}
for name in ["velvet", "walnut", "onyx", "mocha", "sunset", "ivory", "dots", "stars"] {
  var pixels = [UInt8](repeating: 255, count: width * height * 4)
  for y in 0..<height {
    for x in 0..<width {
      let noise = grain[(y * 724 / height % 170) * 170 + x * 543 / width % 170]
      let color = surface(
        name, (Double(x) + 0.5) * 543 / Double(width), (Double(y) + 0.5) * 724 / Double(height))
      // A fixed seed keeps the paper grain identical between rebuilds.
      let rgb = mix(
        color, RGB(repeating: noise), name == "ivory" ? 0.029 : 0.09)
      for c in 0...2 { pixels[(y * width + x) * 4 + c] = UInt8(clamping: Int(rgb[c].rounded())) }
    }
  }
  let image = CGImage(
    width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 32,
    bytesPerRow: width * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
    bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue),
    provider: CGDataProvider(data: Data(pixels) as CFData)!, decode: nil, shouldInterpolate: true,
    intent: .defaultIntent)!
  let url = output.appendingPathComponent("sinta-" + name + ".jpg")
  let dest = CGImageDestinationCreateWithURL(
    url as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(
    dest, image, [kCGImageDestinationLossyCompressionQuality: 0.89] as CFDictionary)
  precondition(CGImageDestinationFinalize(dest))
  if let swatches {
    let preview = CGContext(
      data: nil, width: 222, height: 296, bitsPerComponent: 8, bytesPerRow: 0,
      space: image.colorSpace!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    preview.interpolationQuality = .high
    preview.draw(image, in: CGRect(x: 0, y: 0, width: 222, height: 296))
    let file = swatches.appendingPathComponent(name + ".jpg")
    let thumb = CGImageDestinationCreateWithURL(
      file as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(
      thumb, preview.makeImage()!,
      [kCGImageDestinationLossyCompressionQuality: 0.91] as CFDictionary)
    precondition(CGImageDestinationFinalize(thumb))
  }
}
