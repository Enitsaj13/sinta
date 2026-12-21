// Local review sheet. Synthetic colors and silhouettes only, never user captures.
import CoreImage
import CoreText
import Foundation

@main
struct MakeLookReferences {
  static let rgb = CGColorSpace(name: CGColorSpace.sRGB)!
  static func bitmap(_ width: Int, _ height: Int) -> CGContext {
    CGContext(
      data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: rgb,
      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  }
  static func fill(_ canvas: CGContext, _ hex: Int) {
    canvas.setFillColor(
      red: CGFloat(hex >> 16) / 255, green: CGFloat((hex >> 8) & 255) / 255,
      blue: CGFloat(hex & 255) / 255, alpha: 1)
  }
  static func label(
    _ sheet: CGContext, _ name: String, _ x: Int, _ y: Int, size: CGFloat = 17, italic: Bool = false
  ) {
    let font = CTFontCreateWithName(
      (italic ? "Georgia-Italic" : "HelveticaNeue-Medium") as CFString, size, nil)
    let text = NSAttributedString(
      string: name,
      attributes: [
        NSAttributedString.Key(kCTFontAttributeName as String): font,
        NSAttributedString.Key(kCTForegroundColorAttributeName as String): CGColor(
          red: 0.27, green: 0.13, blue: 0.1, alpha: 1),
      ])
    let line = CTLineCreateWithAttributedString(text)
    sheet.textPosition = CGPoint(x: x, y: y)
    CTLineDraw(line, sheet)
  }
  static func target() -> CIImage {
    let canvas = bitmap(540, 720)
    func oval(_ x: Int, _ y: Int, _ w: Int, _ h: Int, _ color: Int) {
      fill(canvas, color)
      canvas.fillEllipse(in: CGRect(x: x, y: y, width: w, height: h))
    }
    func figure(_ x: Int, _ y: Int, _ skin: Int, _ shirt: Int, _ hair: Int) {
      oval(x - 166, y - 360, 332, 290, shirt)
      oval(x - 94, y - 60, 188, 212, hair)
      oval(x - 40, y - 124, 80, 138, skin)
      oval(x - 78, y - 64, 156, 180, skin)
      oval(x - 74, y + 69, 139, 64, hair)
      oval(x - 38, y + 21, 10, 14, hair)
      oval(x + 30, y + 21, 10, 14, hair)
      canvas.setStrokeColor(red: 0.36, green: 0.14, blue: 0.09, alpha: 1)
      canvas.setLineWidth(5)
      canvas.move(to: CGPoint(x: x - 18, y: y - 16))
      canvas.addQuadCurve(to: CGPoint(x: x + 18, y: y - 16), control: CGPoint(x: x, y: y - 35))
      canvas.strokePath()
    }
    figure(168, 365, 0x955638, 0x293E42, 0x201913)
    figure(365, 317, 0xE0A27A, 0xAF2427, 0x35231B)
    for (i, c) in [
      0x090909, 0x545454, 0x888888, 0xB8B8B8, 0xF8F8F8, 0x572E21, 0x9A5E42, 0xD99765, 0xF1C6A4,
      0xED1529,
    ].enumerated() {
      fill(canvas, c)
      canvas.fill(CGRect(x: i * 54, y: 0, width: 54, height: 62))
    }
    return CIImage(cgImage: canvas.makeImage()!)
  }
  static func main() throws {
    let sheet = bitmap(1540, 1830)
    fill(sheet, 0xF7F1E5)
    sheet.fill(CGRect(x: 0, y: 0, width: 1540, height: 1830))
    label(sheet, "Sinta   /   Film & backdrops", 32, 1768, size: 42, italic: true)
    label(
      sheet,
      "Revision \(Draft.currentCompositeRevision)     •     sRGB     •     Synthetic color targets     •     For review",
      32, 1734, size: 19)
    let context = CIContext(options: [.cacheIntermediates: false])
    let pose = target()
    for (i, film) in Film.allCases.enumerated() {
      label(sheet, film.rawValue.capitalized, 110 + i * 156, 1690, size: 20, italic: true)
    }
    for (j, wall) in Wall.allCases.enumerated() {
      let y = 1481 - j * 206
      label(sheet, wall.rawValue.capitalized, 25, y + 92)
      let input = pose.composited(over: try FilmLooks.backdrop(wall, width: 540))
      for (i, film) in Film.allCases.enumerated() {
        try autoreleasepool {
          let output = FilmLooks.grade(input, film).transformed(
            by: .init(scaleX: 4.0 / 15, y: 4.0 / 15))
          guard
            let image = context.createCGImage(
              output, from: CGRect(x: 0, y: 0, width: 144, height: 192), format: .RGBA8,
              colorSpace: rgb)
          else { throw Fault.output }
          sheet.draw(image, in: CGRect(x: 110 + i * 156, y: y, width: 144, height: 192))
        }
      }
    }
    try context.writePNGRepresentation(
      of: CIImage(cgImage: sheet.makeImage()!), to: URL(fileURLWithPath: CommandLine.arguments[1]),
      format: .RGBA8, colorSpace: rgb)
  }
}
