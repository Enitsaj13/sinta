import Foundation
import ImageIO

enum Film: String, Codable, CaseIterable { case velvet, sepia, noir }
enum Wall: String, Codable { case velvet, walnut }
enum Stage: String {
  case camera, countdown, developing, review, paused, failed, denied, unavailable, saving, saved
}

enum Fault: LocalizedError {
  case storage, photo, mask, empty, camera, output, quota, access, draft
  var errorDescription: String? {
    switch self {
    case .storage: return "Check available storage and try again."
    case .photo: return "Couldn’t read this photo. Try again or retake it."
    case .mask: return "Couldn’t separate the people from the background."
    case .empty: return "No one detected. Step into frame and retake this shot."
    case .camera: return "Front camera unavailable. Check your camera and try again."
    case .output: return "Couldn’t prepare the strip. Try again."
    case .quota: return "Today’s free export has been used."
    case .access: return "Allow Sinta to add photos in Settings, then try again."
    case .draft: return "Couldn’t open the saved session."
    }
  }
}

struct Shot: Codable, Equatable {
  let id: String
  let orientation: UInt32
  let mirrored: Bool
  let width: Int
  let height: Int
  let crop: CGRect
  var capturedAt = Date()
  var original: String { id + ".photo" }
  var mask: String { id + ".mask.png" }
  func composite(_ film: Film, _ wall: Wall) -> String {
    "\(id)-\(film.rawValue)-\(wall.rawValue)-v1.png"
  }
}

struct Draft: Codable, Equatable {
  var version = 1
  var session = UUID().uuidString
  var shots = [Shot]()
  var film = Film.velvet
  var wall = Wall.velvet
  var selected = 0
  var ready = false
  var timer = 3
  var mirror = false
  var valid: Bool {
    version == 1 && shots.count <= 3 && (!ready || shots.count == 3)
      && Set(shots.map(\.id)).count == shots.count
      && shots.allSatisfy { UUID(uuidString: $0.id) != nil }
      && (0..<max(1, shots.count)).contains(selected) && [1, 3, 5].contains(timer)
  }
  mutating func move() {
    guard ready, valid else { return }
    let next = selected == 2 ? 1 : selected + 1
    shots.swapAt(selected, next)
    selected = next
  }
  func replacing(_ shot: Shot, at slot: Int) throws -> Draft {
    guard shots.indices.contains(slot) else { throw Fault.draft }
    var copy = self
    copy.shots[slot] = shot
    return copy
  }
  func composite(_ shot: Shot) -> String { shot.composite(film, wall) }
}

struct Ledger: Codable {
  var draft = Draft()
  var exportedDays = Set<String>()
  static func day(_ date: Date = Date()) -> String {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = .current
    let c = calendar.dateComponents([.year, .month, .day], from: date)
    return "\(c.year!)-\(c.month!)-\(c.day!)"
  }
  mutating func confirm(day: String, success: Bool) {
    if success { exportedDays.insert(day) }
  }
}

struct Vault {
  let root: URL
  init(
    directory: URL = FileManager.default.urls(
      for: .applicationSupportDirectory, in: .userDomainMask)[0]
  ) {
    root = directory.appendingPathComponent("Sinta-v1", isDirectory: true)
  }
  func url(_ name: String) -> URL { root.appendingPathComponent(name) }
  func prepare() throws {
    try FileManager.default.createDirectory(
      at: root, withIntermediateDirectories: true,
      attributes: [.protectionKey: FileProtectionType.complete])
    var folder = root
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try folder.setResourceValues(values)
  }
  func load() throws -> Ledger {
    try prepare()
    guard FileManager.default.fileExists(atPath: url("session.json").path) else { return Ledger() }
    let value = try JSONDecoder().decode(Ledger.self, from: Data(contentsOf: url("session.json")))
    guard value.draft.valid else { throw Fault.draft }
    return value
  }
  func save(_ value: Ledger) throws {
    guard value.draft.valid else { throw Fault.draft }
    try write(JSONEncoder().encode(value), "session.json")
  }
  func write(_ data: Data, _ name: String) throws {
    do { try data.write(to: url(name), options: [.atomic, .completeFileProtection]) } catch {
      throw Fault.storage
    }
  }
  func image(_ name: String) -> CGImage? {
    guard FileManager.default.fileExists(atPath: url(name).path),
      let source = CGImageSourceCreateWithURL(url(name) as CFURL, nil),
      let image = CGImageSourceCreateImageAtIndex(
        source, 0, [kCGImageSourceShouldCacheImmediately: true] as CFDictionary),
      CGImageSourceGetStatusAtIndex(source, 0) == .statusComplete
    else { return nil }
    return image
  }
  func clean(except draft: Draft, strip: String = "") {
    let keep = Set(
      draft.shots.flatMap { [$0.original, $0.mask, draft.composite($0)] } + ["session.json", strip])
    for item
      in (try? FileManager.default.contentsOfDirectory(at: root, includingPropertiesForKeys: nil))
      ?? []
    where !keep.contains(item.lastPathComponent) && !item.hasDirectoryPath {
      try? FileManager.default.removeItem(at: item)
    }
  }
}
