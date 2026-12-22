// Standalone simulator tool. Never compiled into the app. Creates no camera or Vision results.
#if targetEnvironment(simulator)
  import CoreImage
  import Foundation

  @main
  struct MakeFixture {
    static func main() throws {
      let directory = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
      let vault = Vault(directory: directory)
      guard !FileManager.default.fileExists(atPath: vault.root.path) else { throw Fault.draft }
      try vault.prepare()
      let renderer = Renderer(vault, context: CIContext())
      var draft = Draft()
      let dim = Set(
        CommandLine.arguments.dropFirst(3).first?.split(separator: ",").compactMap { Int($0) } ?? []
      )
      let bounds = CGRect(x: 0, y: 0, width: 900, height: 1200)
      for (index, color) in [CIColor.red, .green, .blue].enumerated() {
        let source = CIImage(color: color).cropped(to: bounds)
        guard
          let png = renderer.context.pngRepresentation(
            of: source, format: .RGBA8, colorSpace: Renderer.rgb)
        else { throw Fault.output }
        var shot = try renderer.capture(png, mirror: false)
        shot.lowLight = dim.contains(index + 1)
        let box = CGRect(x: 140 + index * 120, y: 300, width: 320, height: 600)
        let mask = CIImage(color: .white).cropped(to: box).composited(
          over: CIImage(color: .black).cropped(to: bounds))
        try renderer.writePNG(mask, name: shot.mask, mask: true)
        try renderer.develop(shot, draft: draft) { throw Fault.mask }
        draft.shots.append(shot)
      }
      draft.ready = !CommandLine.arguments.contains("--develop")
      try vault.save(Ledger(draft: draft))
    }
  }
#endif
