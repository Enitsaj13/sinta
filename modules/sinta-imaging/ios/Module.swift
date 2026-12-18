import ExpoModulesCore
import MetalKit

final class FilmSurface: ExpoView {
  private let surface = CAMetalLayer()
  var index = -2 { didSet { update() } }
  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    surface.device = Preview.shared.device
    surface.pixelFormat = .bgra8Unorm
    surface.framebufferOnly = false
    surface.contentsGravity = .resizeAspectFill
    surface.maximumDrawableCount = 3
    layer.addSublayer(surface)
    clipsToBounds = true
  }
  override func layoutSubviews() {
    super.layoutSubviews()
    surface.frame = bounds
    update()
  }
  override func didMoveToWindow() {
    super.didMoveToWindow()
    update()
  }
  private func update() {
    let width = index == -1 ? 720 : 144
    surface.drawableSize = CGSize(width: width, height: width * 4 / 3)
    Preview.shared.attach(
      surface, index: index, visible: index >= -1 && window != nil && !bounds.isEmpty)
  }
}

public final class SintaImagingModule: Module {
  private let session = Session()
  public func definition() -> ModuleDefinition {
    Name("SintaImaging")
    Events("onSession")
    OnCreate { [weak self] in
      self?.session.emit = { [weak self] snapshot in self?.sendEvent("onSession", snapshot) }
    }
    OnAppEntersBackground { self.session.command("background") }
    OnAppBecomesActive { self.session.command("foreground") }
    OnDestroy { self.session.command("exit") }
    Function("command") { (action: String, value: String, revision: Int) in
      self.session.command(action, value: value, at: revision)
    }
    View(FilmSurface.self) {
      Prop("index") { (view: FilmSurface, index: Int) in view.index = index }
    }
  }
}
