import ExpoModulesCore
import MetalKit
import PhotosUI
import SintaPurchases

// Keep the delegate alive until UIKit has dismissed the system picker.
private final class OrderedPicker: NSObject, PHPickerViewControllerDelegate {
  private var finish: (([NSItemProvider]) -> Void)?
  func open(
    _ limit: Int, from controller: UIViewController?,
    completion: @escaping ([NSItemProvider]) -> Void
  ) {
    guard let controller, finish == nil else {
      completion([])
      return
    }
    var configuration = PHPickerConfiguration()
    configuration.filter = .images
    configuration.selectionLimit = limit
    if limit > 1 { configuration.selection = .ordered }
    configuration.preferredAssetRepresentationMode = .current
    let picker = PHPickerViewController(configuration: configuration)
    finish = completion
    picker.delegate = self
    controller.present(picker, animated: true)
  }
  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    let callback = finish
    finish = nil
    picker.dismiss(animated: true) { callback?(results.map(\.itemProvider)) }
  }
}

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

// Use the system's scalable line icons. Labels and hit areas belong to the RN control.
final class BoothSymbol: ExpoView {
  let glyph = UIImageView()
  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    glyph.contentMode = .scaleAspectFit
    glyph.tintColor = UIColor(red: 1, green: 0.95, blue: 0.89, alpha: 1)
    glyph.isAccessibilityElement = false
    addSubview(glyph)
  }
  override func layoutSubviews() {
    super.layoutSubviews()
    glyph.frame = bounds
  }
}

public final class SintaImagingModule: Module {
  private let session = Session()
  private let picker = OrderedPicker()
  private var clockObservers = [NSObjectProtocol]()
  private func observeClock() {
    for name in [
      UIApplication.significantTimeChangeNotification,
      NSNotification.Name.NSSystemTimeZoneDidChange,
      NSNotification.Name.NSCalendarDayChanged,
    ] {
      clockObservers.append(
        NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) {
          [weak self] _ in
          self?.session.command("clock")
        })
    }
  }
  private func presentShare(_ file: URL, finish: @escaping (TransferResult) -> Void) {
    guard let controller = appContext?.utilities?.currentViewController(),
      controller.viewIfLoaded?.window != nil, !controller.isBeingDismissed,
      controller.presentedViewController == nil
    else {
      finish(.failed)
      return
    }
    let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
    sheet.completionWithItemsHandler = { _, completed, _, error in
      if error != nil { finish(.failed) } else { finish(completed ? .completed : .cancelled) }
    }
    sheet.popoverPresentationController?.sourceView = controller.view
    sheet.popoverPresentationController?.sourceRect = controller.view.bounds
    controller.present(sheet, animated: true)
  }
  public func definition() -> ModuleDefinition {
    Name("SintaImaging")
    Events("onSession")
    OnCreate { [weak self] in
      self?.observeClock()
      self?.clockObservers.append(
        NotificationCenter.default.addObserver(
          forName: VerifiedAccess.changed, object: nil, queue: nil
        ) { [weak self] _ in
          self?.session.command("entitlement")
        })
      self?.session.share = { [weak self] file, finish in
        DispatchQueue.main.async {
          guard let self else {
            finish(.failed)
            return
          }
          self.presentShare(file, finish: finish)
        }
      }
      self?.session.pick = { [weak self] limit, completion in
        DispatchQueue.main.async {
          guard let self else {
            completion([])
            return
          }
          self.picker.open(
            limit, from: self.appContext?.utilities?.currentViewController(), completion: completion
          )
        }
      }
      self?.session.emit = { [weak self] snapshot in self?.sendEvent("onSession", snapshot) }
    }
    OnAppEntersBackground { self.session.command("background") }
    OnAppBecomesActive {
      self.session.command("foreground")
      Task { await LifetimeStore.shared.start() }
    }
    OnDestroy {
      for observer in self.clockObservers { NotificationCenter.default.removeObserver(observer) }
      self.clockObservers = []
      self.session.command("exit")
    }
    Function("command") { (action: String, value: String, revision: Int) in
      if action == "open" {
        Task {
          await LifetimeStore.shared.start()
          self.session.command("open")
        }
      } else {
        self.session.command(action, value: value, at: revision)
      }
    }
    Function("caption") { (value: String) -> String in
      String(value.filter { !$0.isNewline }.prefix(30))
    }
    AsyncFunction("studioPreview") {
      (json: String, layout: String, revision: Int, promise: Promise) in
      self.session.studioPreview(json, layout: layout, revision: revision) { promise.resolve($0) }
    }
    AsyncFunction("previews") {
      (kind: String, film: String, shotID: String, revision: Int, promise: Promise) in
      self.session.previews(kind: kind, film: film, shotID: shotID, revision: revision) {
        promise.resolve($0)
      }
    }
    View(FilmSurface.self) {
      Prop("index") { (view: FilmSurface, index: Int) in view.index = index }
    }
    View(BoothSymbol.self) {
      Prop("dark") { (view: BoothSymbol, dark: Bool) in
        view.glyph.tintColor =
          dark
          ? UIColor(red: 0.57, green: 0.16, blue: 0.12, alpha: 1)
          : UIColor(red: 1, green: 0.95, blue: 0.89, alpha: 1)
      }
      Prop("symbol") { (view: BoothSymbol, name: String) in
        view.glyph.image = UIImage(systemName: name)
      }
    }
  }
}
