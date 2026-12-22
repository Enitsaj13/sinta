import AVFoundation
import CoreImage
import MetalKit
import UIKit

// The output delegate queue is the only owner of live processing. No still processing runs here.
final class Preview: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
  static let shared = Preview()
  let queue = DispatchQueue(label: "sinta.live", qos: .userInteractive)
  let device = MTLCreateSystemDefaultDevice()
  private let commands: MTLCommandQueue?
  let context: CIContext
  override init() {
    let queue = device?.makeCommandQueue()
    commands = queue
    context =
      queue.map { CIContext(mtlCommandQueue: $0, options: [.cacheIntermediates: false]) }
      ?? CIContext()
    super.init()
  }
  private let slots = DispatchSemaphore(value: 2)
  private weak var target: CAMetalLayer?
  private var film = Film.velvet
  private var mirror = false
  private var presented = 0
  private var epoch = 0
  private var dropped = 0
  private var started = CACurrentMediaTime()
  func attach(_ layer: CAMetalLayer, index: Int, visible: Bool) {
    queue.async {
      if visible && index == -1 {
        self.target = layer
      } else if self.target === layer {
        self.target = nil
      }
    }
  }
  func configure(_ film: Film, _ mirror: Bool, reset: Bool = false) {
    queue.async {
      if reset || self.film != film {
        self.epoch += 1
        self.presented = 0
        self.dropped = 0
        self.started = 0
      }
      self.film = film
      self.mirror = mirror
    }
  }
  func captureOutput(
    _ output: AVCaptureOutput, didDrop sampleBuffer: CMSampleBuffer,
    from connection: AVCaptureConnection
  ) {
    dropped += 1
  }
  func captureOutput(
    _ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer,
    from connection: AVCaptureConnection
  ) {
    guard let pixel = CMSampleBufferGetImageBuffer(sampleBuffer), let layer = target else { return }
    guard slots.wait(timeout: .now()) == .success else {
      dropped += 1
      return
    }
    guard let command = commands?.makeCommandBuffer(), let drawable = layer.nextDrawable() else {
      dropped += 1
      slots.signal()
      return
    }
    command.addCompletedHandler { [slots] _ in slots.signal() }
    let natural = CIImage(cvPixelBuffer: pixel)
    let pose = natural.fitPose(mirror: mirror, width: CGFloat(drawable.texture.width))
    let graded = FilmLooks.grade(pose, film)
    let destination = CIRenderDestination(mtlTexture: drawable.texture, commandBuffer: command)
    destination.colorSpace = Renderer.rgb
    destination.isFlipped = true
    do {
      _ = try context.startTask(toRender: graded, to: destination)
      #if DEBUG && !targetEnvironment(simulator)
        let token = epoch
        drawable.addPresentedHandler { [weak self] result in
          let time = result.presentedTime
          guard let self, time > 0 else { return }
          self.queue.async {
            guard token == self.epoch else { return }
            if self.started == 0 {
              self.started = time
              return
            }
            self.presented += 1
            let elapsed = time - self.started
            if elapsed >= 60 {
              print(
                "Sinta preview", self.film.rawValue, "presented fps",
                Double(self.presented) / elapsed, "dropped", self.dropped)
              self.started = time
              self.presented = 0
              self.dropped = 0
            }
          }
        }
      #endif
      command.present(drawable)
    } catch { dropped += 1 }
    command.commit()
  }
}

private final class PhotoReceiver: NSObject, AVCapturePhotoCaptureDelegate {
  let callback: (Data?, Double) -> Void
  let start = CACurrentMediaTime()
  var delay = 0.0
  var data: Data?
  init(_ callback: @escaping (Data?, Double) -> Void) { self.callback = callback }
  func photoOutput(
    _ output: AVCapturePhotoOutput,
    willCapturePhotoFor resolvedSettings: AVCaptureResolvedPhotoSettings
  ) {
    delay = CACurrentMediaTime() - start
  }
  func photoOutput(
    _ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto, error: Error?
  ) {
    if error == nil { data = photo.fileDataRepresentation() }
  }
  func photoOutput(
    _ output: AVCapturePhotoOutput,
    didFinishCaptureFor resolvedSettings: AVCaptureResolvedPhotoSettings, error: Error?
  ) {
    callback(error == nil ? data : nil, delay)
  }
}

// Estimate scene brightness from auto-exposure metadata in the same units as
// EXIF BrightnessValue. The preview never needs a pixel readback.
struct BoothLighting {
  static let threshold = Shot.lowLightThreshold
  private(set) var dim = false
  private var consecutive = 0

  static func brightness(aperture: Double, seconds: Double, iso: Double) -> Double? {
    guard aperture > 0, seconds > 0, iso > 0 else { return nil }
    let value = log2(aperture * aperture * 3.125 / (seconds * iso))
    return value.isFinite ? value : nil
  }

  // Require two stable readings and a half-stop recovery to avoid flicker.
  mutating func changed(_ value: Double?) -> Bool {
    guard let value, value.isFinite, (value < Self.threshold + (dim ? 0.5 : 0)) != dim else {
      consecutive = 0
      return false
    }
    consecutive += 1
    guard consecutive >= 2 else { return false }
    consecutive = 0
    dim.toggle()
    return true
  }
}

protocol CameraSource: AnyObject {
  var session: AVCaptureSession? { get }
  var sceneBrightness: Double? { get }
  var supportsRearFlash: Bool { get }
  var rearFlashAvailable: Bool { get }
  func start(position: AVCaptureDevice.Position, interrupted: @escaping () -> Void) throws
  func capture(rearFlash: Bool, _ callback: @escaping (Data?, Double) -> Void)
  func stop()
}

final class Camera: CameraSource {
  private(set) var session: AVCaptureSession?
  private var device: AVCaptureDevice?
  var sceneBrightness: Double? {
    guard let device else { return nil }
    return BoothLighting.brightness(
      aperture: Double(device.lensAperture), seconds: device.exposureDuration.seconds,
      iso: Double(device.iso))
  }
  var supportsRearFlash: Bool {
    device?.position == .back && device?.hasFlash == true
      && output?.supportedFlashModes.contains(.on) == true
  }
  var rearFlashAvailable: Bool { supportsRearFlash && device?.isFlashAvailable == true }
  private var output: AVCapturePhotoOutput?
  private var receiver: PhotoReceiver?
  private var observers = [NSObjectProtocol]()
  func start(position: AVCaptureDevice.Position, interrupted: @escaping () -> Void) throws {
    stop()
    guard Preview.shared.device != nil,
      let device = AVCaptureDevice.default(
        .builtInWideAngleCamera,
        for: .video, position: position)
    else { throw Fault.camera }
    let input = try AVCaptureDeviceInput(device: device)
    let session = AVCaptureSession()
    let still = AVCapturePhotoOutput()
    let video = AVCaptureVideoDataOutput()
    video.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
    video.alwaysDiscardsLateVideoFrames = true
    video.setSampleBufferDelegate(Preview.shared, queue: Preview.shared.queue)
    session.beginConfiguration()
    session.sessionPreset = .photo
    guard session.canAddInput(input) else { throw Fault.camera }
    session.addInput(input)
    for item in [still as AVCaptureOutput, video] {
      guard session.canAddOutput(item) else { throw Fault.camera }
      session.addOutput(item)
      guard let connection = item.connection(with: .video) else { throw Fault.camera }
      if connection.isVideoMirroringSupported {
        connection.automaticallyAdjustsVideoMirroring = false
        connection.isVideoMirrored = false
      }
      guard connection.isVideoRotationAngleSupported(90) else { throw Fault.camera }
      connection.videoRotationAngle = 90
    }
    if let maximum = device.activeFormat.supportedMaxPhotoDimensions.last {
      still.maxPhotoDimensions = maximum
    }
    still.maxPhotoQualityPrioritization = .quality
    session.commitConfiguration()
    if device.activeFormat.videoSupportedFrameRateRanges.contains(where: {
      $0.minFrameRate <= 30 && $0.maxFrameRate >= 30
    }) {
      try device.lockForConfiguration()
      device.activeVideoMinFrameDuration = CMTime(value: 1, timescale: 30)
      device.unlockForConfiguration()
    }
    self.session = session
    self.device = device
    output = still
    for name in [
      AVCaptureSession.wasInterruptedNotification, AVCaptureSession.runtimeErrorNotification,
    ] {
      observers.append(
        NotificationCenter.default.addObserver(forName: name, object: session, queue: nil) { _ in
          interrupted()
        })
    }
    session.startRunning()
    guard session.isRunning else {
      stop()
      throw Fault.camera
    }
  }
  func capture(rearFlash: Bool, _ callback: @escaping (Data?, Double) -> Void) {
    guard let output, session?.isRunning == true else {
      callback(nil, 0)
      return
    }
    let settings = AVCapturePhotoSettings()
    // Flash belongs to this still only. The preview never uses the torch.
    if rearFlash && supportsRearFlash { settings.flashMode = .on }
    settings.maxPhotoDimensions = output.maxPhotoDimensions
    settings.photoQualityPrioritization = .quality
    let receiver = PhotoReceiver(callback)
    self.receiver = receiver
    output.capturePhoto(with: settings, delegate: receiver)
  }
  func stop() {
    for observer in observers { NotificationCenter.default.removeObserver(observer) }
    observers.removeAll()
    session?.stopRunning()
    Preview.shared.queue.sync {}
    session = nil
    device = nil
    output = nil
    receiver = nil
  }
}

// Owned by the main thread. Never keep a window or its old brightness across exposures.
@MainActor
final class ScreenLight: NSObject {
  static let shared = ScreenLight()
  private weak var screen: UIScreen?
  private var initial: CGFloat?
  private var panel: UIView?
  private var timeout: DispatchWorkItem?

  override init() {
    super.init()
    NotificationCenter.default.addObserver(
      self, selector: #selector(restore),
      name: UIApplication.willResignActiveNotification, object: nil)
  }

  func illuminate() {
    guard UIApplication.shared.applicationState == .active,
      let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene })
        .first(where: { $0.activationState == .foregroundActive }),
      let window = scene.keyWindow
    else { return }
    illuminate(in: window)
  }

  func illuminate(in window: UIWindow) {
    restore()
    screen = window.windowScene?.screen
    initial = screen?.brightness
    let light = UIView(frame: window.bounds)
    light.isUserInteractionEnabled = false
    light.accessibilityElementsHidden = true
    light.backgroundColor = UIColor(red: 1, green: 0.97, blue: 0.91, alpha: 0.96)
    light.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    window.addSubview(light)
    panel = light
    screen?.brightness = 1
    // A lost camera callback must never strand the user behind an illuminated screen.
    let fallback = DispatchWorkItem { [weak self] in self?.restore() }
    timeout = fallback
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.2, execute: fallback)
  }

  @objc func restore() {
    timeout?.cancel()
    timeout = nil
    if let initial { screen?.brightness = initial }
    panel?.removeFromSuperview()
    panel = nil
    initial = nil
    screen = nil
  }
}
