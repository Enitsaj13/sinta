import Foundation
import ImageIO
import UniformTypeIdentifiers

enum PrintQuality: String, Codable, CaseIterable {
  case standard, hd
  var edge: CGFloat { self == .standard ? 1080 : 2160 }
}

enum Destination: String, Codable { case save, share }
enum TransferResult { case completed, cancelled, denied, storage, failed, unknown }
enum ExportStatus: String {
  case idle, working, saved, shared, denied, storage, failed, interrupted, limit, locked, repair,
    unsynced
}

// Flattened prints deliberately carry no draft references or text payloads.
struct LocalPrint: Codable {
  let id: UUID
  let date: Date
  let layout: BoothLayout
  let film: Film
  let paper: Paper
  let quality: PrintQuality
  let signed: Bool
  let premium: Bool
  let width: Int
  let height: Int
  var file: String { "Prints/" + id.uuidString + ".png" }
  var thumbnail: String { "Prints/" + id.uuidString + "-thumb.png" }

  init(draft: Draft, quality: PrintQuality, date: Date = Date()) {
    id = UUID()
    self.date = date
    layout = draft.layout
    film = draft.film
    paper = draft.edits.paper
    self.quality = quality
    signed = draft.edits.signature
    premium = !draft.permits(pro: false) || quality == .hd
    let size = draft.printSize(longEdge: quality.edge)
    width = Int(size.width)
    height = Int(size.height)
  }
  func permitted(pro: Bool) -> Bool {
    pro
      || (!premium && signed && quality == .standard && layout.permits(pro: false)
        && film.permits(pro: false) && paper.permits(pro: false)
        && layout.size == CGSize(width: width, height: height))
  }
  func snapshot(_ vault: Vault) -> [String: Any] {
    [
      "id": id.uuidString, "date": date.timeIntervalSince1970 * 1000,
      "layout": layout.rawValue, "film": film.rawValue, "paper": paper.rawValue,
      "quality": quality.rawValue, "signed": signed, "premium": premium,
      "width": width, "height": height, "uri": vault.url(file).absoluteString,
      "thumbnail": vault.url(thumbnail).absoluteString,
    ]
  }
}

struct ExportAttempt: Codable {
  let id: UUID
  let print: LocalPrint
  let destination: Destination
  let repeatPrint: Bool
  let archive: Bool
  let freeDay: String?
}

struct ExportLedger: Codable {
  var pending: ExportAttempt?
  var lastSuccess: UUID?
  var prints = [LocalPrint]()
  var repairs = [LocalPrint]()
}

extension Ledger {
  mutating func begin(_ attempt: ExportAttempt, pro: Bool, day: String) throws {
    guard history.pending == nil, history.lastSuccess != attempt.id,
      attempt.print.permitted(pro: pro), attempt.freeDay == (pro ? nil : day)
    else { throw Fault.output }
    guard pro || !exportedDays.contains(day) else { throw Fault.quota }
    history.pending = attempt
  }

  // Persist the day, receipt and any outstanding local work in one atomic write.
  mutating func finish(_ id: UUID, success: Bool) -> Bool {
    guard let attempt = history.pending, attempt.id == id else { return false }
    history.pending = nil
    if success {
      history.lastSuccess = id
      if let day = attempt.freeDay { exportedDays.insert(day) }
      if attempt.archive && !attempt.repeatPrint { history.repairs.insert(attempt.print, at: 0) }
    }
    return true
  }
}

extension Vault {
  func validate(_ print: LocalPrint) throws {
    guard let image = image(print.file), image.width == print.width, image.height == print.height
    else { throw Fault.output }
  }

  // The protected PNG already exists before iOS takes ownership of a copy.
  // Linking avoids a second full-size allocation and survives draft cleanup.
  func stage(_ print: LocalPrint, from output: String) throws {
    do {
      try FileManager.default.createDirectory(
        at: url("Prints"), withIntermediateDirectories: true,
        attributes: [.protectionKey: FileProtectionType.complete])
      try FileManager.default.linkItem(at: url(output), to: url(print.file))
    } catch { throw Fault.storage }
    try validate(print)
  }

  func archive(_ print: LocalPrint, in ledger: inout Ledger) throws {
    guard ledger.history.repairs.contains(where: { $0.id == print.id }) else { return }
    try validate(print)
    let data = NSMutableData()
    guard let input = CGImageSourceCreateWithURL(url(print.file) as CFURL, nil),
      let preview = CGImageSourceCreateThumbnailAtIndex(
        input, 0,
        [
          kCGImageSourceCreateThumbnailFromImageAlways: true,
          kCGImageSourceThumbnailMaxPixelSize: 420,
        ] as CFDictionary),
      let output = CGImageDestinationCreateWithData(data, UTType.png.identifier as CFString, 1, nil)
    else { throw Fault.output }
    CGImageDestinationAddImage(output, preview, nil)
    guard CGImageDestinationFinalize(output) else { throw Fault.storage }
    try write(data as Data, print.thumbnail)
    guard image(print.thumbnail) != nil else { throw Fault.storage }
    var next = ledger
    next.history.repairs.removeAll { $0.id == print.id }
    next.history.prints.append(print)
    next.history.prints.sort { $0.date > $1.date }
    try save(next)
    ledger = next
  }

  func deletePrints(_ ids: Set<UUID>, in ledger: inout Ledger) throws {
    var next = ledger
    next.history.prints.removeAll { ids.contains($0.id) }
    next.history.repairs.removeAll { ids.contains($0.id) }
    try save(next)
    ledger = next
    cleanPrints(ledger)
  }

  // Give extensions a disposable, human-readable file, separate from the archive.
  func sharingFile(_ item: LocalPrint) throws -> URL {
    let folder = url("Sharing")
    let file = folder.appendingPathComponent("Sinta.png")
    do {
      try FileManager.default.createDirectory(
        at: folder, withIntermediateDirectories: true,
        attributes: [.protectionKey: FileProtectionType.complete])
      if FileManager.default.fileExists(atPath: file.path) {
        try FileManager.default.removeItem(at: file)
      }
      try FileManager.default.copyItem(at: url(item.file), to: file)
      return file
    } catch { throw Fault.storage }
  }

  func cleanPrints(_ ledger: Ledger) {
    if ledger.history.pending == nil { try? FileManager.default.removeItem(at: url("Sharing")) }
    var keep = ledger.history.prints + ledger.history.repairs
    if let pending = ledger.history.pending { keep.append(pending.print) }
    let paths = Set(keep.flatMap { [$0.file, $0.thumbnail] })
    let folder = url("Prints")
    for item
      in (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil))
      ?? []
    where !paths.contains("Prints/" + item.lastPathComponent) && !item.hasDirectoryPath {
      try? FileManager.default.removeItem(at: item)
    }
  }

  // Never replay a system handoff. A lost callback has no confirmed result.
  func recover(_ ledger: inout Ledger) throws -> ExportAttempt? {
    let lost = ledger.history.pending
    var next = ledger
    next.history.pending = nil
    let exists: (String) -> Bool = { FileManager.default.fileExists(atPath: self.url($0).path) }
    for item in ledger.history.prints where !exists(item.file) || !exists(item.thumbnail) {
      next.history.prints.removeAll { $0.id == item.id }
      if exists(item.file) { next.history.repairs.append(item) }
    }
    next.history.repairs.removeAll { !exists($0.file) }
    if lost != nil || next.history.prints.count != ledger.history.prints.count
      || next.history.repairs.count != ledger.history.repairs.count
    {
      try save(next)
      ledger = next
    }
    cleanPrints(ledger)
    for print in ledger.history.repairs { try? archive(print, in: &ledger) }
    return lost
  }
}
