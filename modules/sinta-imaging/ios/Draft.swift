import Foundation
import ImageIO

enum Film: String, Codable, CaseIterable {
  case velvet, sepia, noir, instant, manila, honey, cocoa, pearl, linen
  func permits(pro: Bool) -> Bool {
    switch self {
    case .velvet, .sepia, .noir: return true
    case .instant, .manila, .honey, .cocoa, .pearl, .linen: return pro
    }
  }
}
enum Wall: String, Codable, CaseIterable {
  case velvet, walnut, onyx, mocha, sunset, ivory, dots, stars
  func permits(pro: Bool) -> Bool {
    switch self {
    case .velvet, .walnut, .onyx: return true
    case .mocha, .sunset, .ivory, .dots, .stars: return pro
    }
  }
}
enum Paper: String, Codable, CaseIterable {
  case ink, ivory, cherry, blush
  func permits(pro: Bool) -> Bool { self == .ink || self == .ivory || pro }
  var color: (CGFloat, CGFloat, CGFloat) {
    switch self {
    case .ink: return (17, 16, 15)
    case .ivory: return (255, 249, 233)
    case .cherry: return (135, 28, 22)
    case .blush: return (244, 199, 191)
    }
  }
}

struct Edits: Codable, Equatable {
  var paper = Paper.ink
  var strength = 100
  var grain = 8
  var warmth = 0
  var caption = ""
  var date = false
  var signature = true
  var hasFooter: Bool { signature || date || !caption.isEmpty }
  var valid: Bool {
    (0...100).contains(strength) && (0...35).contains(grain) && (-50...50).contains(warmth)
      && caption.count <= 30 && caption.utf8.count <= 2048
      && !caption.contains(where: { $0.isNewline })
  }
  var tuned: Bool { strength != 100 || grain != 8 || warmth != 0 }
  func permits(pro: Bool) -> Bool {
    valid && paper.permits(pro: pro) && (pro || (!tuned && caption.isEmpty && !date && signature))
  }
  var key: String { tuned ? "-s\(strength)g\(grain)w\(warmth)" : "" }
  var dictionary: [String: Any] {
    [
      "paper": paper.rawValue, "strength": strength, "grain": grain, "warmth": warmth,
      "caption": caption, "date": date, "signature": signature,
    ]
  }
  static func parse(_ json: String) throws -> Edits {
    guard json.utf8.count <= 4096,
      let value = try? JSONDecoder().decode(Edits.self, from: Data(json.utf8)), value.valid
    else { throw Fault.draft }
    return value
  }
}

enum BoothLayout: String, Codable, CaseIterable {
  case trio, duo, instant, four
  var count: Int {
    switch self {
    case .trio: return 3
    case .duo, .instant: return 2
    case .four: return 4
    }
  }
  var columns: Int { self == .instant || self == .four ? 2 : 1 }
  var rows: Int { count / columns }
  var frameHeight: CGFloat { self == .trio ? 360 : 460 }
  var gap: CGFloat { self == .instant ? 0 : 9 }
  var width: CGFloat { 34 + CGFloat(columns) * 360 + CGFloat(columns - 1) * gap }
  var height: CGFloat { 82 + CGFloat(rows) * frameHeight + CGFloat(rows - 1) * gap }
  var scale: CGFloat { 1080 / max(width, height) }
  var size: CGSize { CGSize(width: (width * scale).rounded(), height: (height * scale).rounded()) }
  func permits(pro: Bool) -> Bool {
    switch self {
    case .trio, .duo: return true
    case .instant, .four: return pro
    }
  }
}

struct BoothPreferences: Codable {
  var introduced = false
  var flash = false
  // Older ledgers only have the front screen-flash preference.
  var rearFlash: Bool?
  var rememberFilm = false
  var lastFilm: Film?
  var keepCopies: Bool?
}

enum Stage: String {
  case welcome, settings, requesting, picking, ordering
  case camera, countdown, developing, review, paused, failed, denied, unavailable
}

enum Fault: LocalizedError {
  case backdrop, unsupported, storage, photo, mask, empty, camera, output, quota, access, draft
  var errorDescription: String? {
    switch self {
    case .backdrop:
      return "The backdrop file is unavailable. Reinstall the updated build to try again."
    case .unsupported:
      return "This device could not run person segmentation. Try again or use a supported iPhone."
    case .storage: return "Check available storage and try again."
    case .photo: return "Couldn’t read this photo. Try again or retake it."
    case .mask: return "Couldn’t separate the people from the background."
    case .empty: return "No one detected. Step into frame and retake this shot."
    case .camera: return "Camera unavailable. Check your camera and try again."
    case .output: return "Couldn’t prepare the strip. Try again."
    case .quota: return "Today’s free export has been used."
    case .access: return "Allow Sinta to add photos in Settings, then try again."
    case .draft: return "Couldn’t open the saved session."
    }
  }
}

struct Shot: Codable, Equatable {
  static let lowLightThreshold = 1.0
  let id: String
  let orientation: UInt32
  let mirrored: Bool
  let width: Int
  let height: Int
  let crop: CGRect
  var capturedAt = Date()
  var lowLight: Bool?
  var lightingAccepted: Bool?
  var needsLightTip: Bool { !fromPhotos && lowLight == true && lightingAccepted != true }
  var imported: Bool?
  var fromPhotos: Bool { imported == true }
  var thumbnail: String { id + "-import.png" }
  var original: String { id + ".photo" }
  var mask: String { id + ".mask.png" }
}

struct Draft: Codable, Equatable {
  // Earlier ledgers omit this key. Keep the previous files until Review commits.
  static let currentCompositeRevision = 4
  var compositeRevision: Int? = Draft.currentCompositeRevision
  var version = 2
  var editor: Edits?
  var studioTab: String?
  var stamp: String?
  var edits: Edits { editor ?? Edits() }
  var imported: Bool { shots.first?.fromPhotos == true }
  var used: [Shot] { Array(shots.prefix(layout.count)) }
  var footer: CGFloat { edits.hasFooter ? 65 : 17 }
  var printHeight: CGFloat { layout.height - 65 + footer }
  func printSize(longEdge: CGFloat = 1080) -> CGSize {
    let scale = longEdge / max(layout.width, printHeight)
    return CGSize(width: (layout.width * scale).rounded(), height: (printHeight * scale).rounded())
  }
  static func dateLabel(_ date: Date) -> String {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.dateFormat = "dd MMM yyyy"
    return formatter.string(from: date).uppercased()
  }
  var dateLabel: String { stamp ?? Self.dateLabel(shots.first?.capturedAt ?? Date()) }
  var session = UUID().uuidString
  var shots = [Shot]()
  var film = Film.velvet
  var wall = Wall.velvet
  var selected = 0
  var ready = false
  // Missing in Phase 1 ledgers.
  var layoutID: BoothLayout?
  var layout: BoothLayout { layoutID ?? .trio }
  func permits(pro: Bool) -> Bool {
    edits.permits(pro: pro) && layout.permits(pro: pro) && film.permits(pro: pro)
      && wall.permits(pro: pro)
  }
  var freeVersion: Draft {
    var next = self
    if !film.permits(pro: false) { next.film = .velvet }
    if !wall.permits(pro: false) { next.wall = .velvet }
    if !layout.permits(pro: false) { next.layoutID = layout == .instant ? .duo : .trio }
    next.editor = Edits(paper: edits.paper.permits(pro: false) ? edits.paper : .ink)
    next.selected = min(selected, next.layout.count - 1)
    return next
  }
  var complete: Bool { shots.count >= layout.count }
  var timer = 3
  var mirror = false
  var valid: Bool {
    (1...2).contains(version) && edits.valid && shots.count <= 4 && (!ready || complete)
      && shots.allSatisfy { $0.fromPhotos == imported }
      && Set(shots.map(\.id)).count == shots.count
      && shots.allSatisfy { UUID(uuidString: $0.id) != nil }
      && (0..<max(1, shots.count)).contains(selected) && [1, 3, 5].contains(timer)
  }
  mutating func move() {
    guard ready, valid, shots.count > 1 else { return }
    let next = selected >= layout.count - 1 ? selected - 1 : selected + 1
    shots.swapAt(selected, next)
    selected = next
  }
  func replacing(_ shot: Shot, at slot: Int) throws -> Draft {
    guard shots.indices.contains(slot) else { throw Fault.draft }
    var copy = self
    copy.shots[slot] = shot
    copy.selected = slot
    return copy
  }
  func composite(_ shot: Shot) -> String {
    "\(shot.id)-\(film.rawValue)-\(wall.rawValue)\(edits.key)-v\(compositeRevision ?? 1).png"
  }
}

struct Ledger: Codable {
  var draft = Draft()
  var exportedDays = Set<String>()
  var exports: ExportLedger?
  var history: ExportLedger {
    get { exports ?? ExportLedger() }
    set { exports = newValue }
  }
  var preferences: BoothPreferences?
  var settings: BoothPreferences { preferences ?? BoothPreferences() }
  mutating func update(_ recipe: Draft, preferences: BoothPreferences? = nil) {
    draft = recipe
    var prefs = preferences ?? settings
    prefs.lastFilm = prefs.rememberFilm ? recipe.film : nil
    self.preferences = prefs
  }
  func newSession(pro: Bool = false) -> Draft {
    var fresh = Draft()
    fresh.timer = draft.timer
    fresh.mirror = draft.mirror
    if settings.rememberFilm, let film = settings.lastFilm, film.permits(pro: pro) {
      fresh.film = film
    }
    return fresh
  }
  static func day(_ date: Date = Date(), zone: TimeZone = .current) -> String {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = zone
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
  func clean(except draft: Draft, strip: String = "", staging: [Shot] = [], proof: String = "") {
    let keep = Set(
      draft.shots.flatMap { [$0.original, $0.mask, draft.composite($0)] }
        + staging.flatMap { [$0.original, $0.thumbnail] } + ["session.json", strip, proof])
    for item
      in (try? FileManager.default.contentsOfDirectory(at: root, includingPropertiesForKeys: nil))
      ?? []
    where !keep.contains(item.lastPathComponent) && !item.hasDirectoryPath {
      try? FileManager.default.removeItem(at: item)
    }
  }
}
