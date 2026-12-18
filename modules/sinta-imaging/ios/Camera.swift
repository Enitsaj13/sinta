import AVFoundation
import CoreImage
import MetalKit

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
  private var targets = [Int: CAMetalLayer]()
  private var film = Film.velvet
  private var mirror = false
  private var frame = 0
  private var dropped = 0
  private var started = CACurrentMediaTime()
  func attach(_ layer: CAMetalLayer, index: Int, visible: Bool) {
    queue.async {
      self.targets = self.targets.filter { $0.value !== layer }
      if visible { self.targets[index] = layer }
    }
  }
  func configure(_ film: Film, _ mirror: Bool, reset: Bool = false) {
    queue.async {
      self.film = film
      self.mirror = mirror
      if reset {
        self.frame = 0
        self.dropped = 0
        self.started = CACurrentMediaTime()
      }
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
    guard let pixel = CMSampleBufferGetImageBuffer(sampleBuffer), targets[-1] != nil else { return }
    guard slots.wait(timeout: .now()) == .success else {
      dropped += 1
      return
    }
    guard let command = commands?.makeCommandBuffer() else {
      slots.signal()
      return
    }
    command.addCompletedHandler { [slots] _ in slots.signal() }
    let natural = CIImage(cvPixelBuffer: pixel)
    let thumbnailIndex = frame % 9
    for (index, layer) in targets {
      guard index == -1 || (Film.allCases.indices.contains(index) && thumbnailIndex == index),
        let drawable = layer.nextDrawable()
      else { continue }
      let pose = natural.fitPose(mirror: mirror, width: CGFloat(drawable.texture.width))
      let graded = DevelopmentLooks.grade(pose, index == -1 ? film : Film.allCases[index])
      let destination = CIRenderDestination(mtlTexture: drawable.texture, commandBuffer: command)
      destination.colorSpace = Renderer.rgb
      // Metal presents the first row at the top, while Core Image uses a lower-left origin.
      destination.isFlipped = true
      do { _ = try context.startTask(toRender: graded, to: destination) } catch {
        dropped += 1
        continue
      }
      command.present(drawable)
      if index == -1 { frame += 1 }
    }
    command.commit()
    #if DEBUG
      if frame > 0 && frame % 300 == 0 {
        print(
          "Sinta preview submitted fps", Double(frame) / (CACurrentMediaTime() - started),
          "dropped", dropped)
      }
    #endif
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

final class Camera {
  private(set) var session: AVCaptureSession?
  private var output: AVCapturePhotoOutput?
  private var receiver: PhotoReceiver?
  private var observers = [NSObjectProtocol]()
  func start(interrupted: @escaping () -> Void) throws {
    if session?.isRunning == true { return }
    stop()
    guard Preview.shared.device != nil,
      let device = AVCaptureDevice.default(
        .builtInWideAngleCamera,
        for: .video, position: .front)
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
      if #available(iOS 17, *), connection.isVideoRotationAngleSupported(90) {
        connection.videoRotationAngle = 90
      } else if connection.isVideoOrientationSupported {
        connection.videoOrientation = .portrait
      }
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
  func capture(_ callback: @escaping (Data?, Double) -> Void) {
    guard let output, session?.isRunning == true else {
      callback(nil, 0)
      return
    }
    let settings = AVCapturePhotoSettings()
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
    output = nil
    receiver = nil
  }
}
