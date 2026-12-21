import Foundation
import StoreKit

// Only verified StoreKit transactions update this in-memory snapshot. The session
// reads it synchronously on its own queue immediately before output.
public final class VerifiedAccess: @unchecked Sendable {
  public static let shared = VerifiedAccess()
  public static let changed = Notification.Name("SintaVerifiedAccessChanged")
  private let lock = NSLock()
  private var granted = false
  public var pro: Bool { lock.withLock { granted } }
  fileprivate func publish(_ value: Bool) {
    let changed = lock.withLock {
      let old = granted
      granted = value
      return old != value
    }
    if changed { NotificationCenter.default.post(name: Self.changed, object: nil) }
  }
}

enum StoreOutcome: String {
  case purchased, restored, missing, pending, cancelled, unverified, unavailable, offline, failed,
    busy
}

public actor LifetimeStore {
  public static let shared = LifetimeStore(access: .shared)
  static let productID = "com.antinho.sinta.pro.lifetime"
  let access: VerifiedAccess
  private var watcher: Task<Void, Never>?
  private var busy = false
  private var product: Product?
  private var readVersion = 0
  private var finished = Set<UInt64>()

  init(access: VerifiedAccess) { self.access = access }
  deinit { watcher?.cancel() }

  public func start() async {
    if watcher == nil {
      watcher = Task { [weak self] in
        for await update in Transaction.updates {
          guard !Task.isCancelled else { break }
          await self?.receive(update)
        }
      }
    }
    _ = await refresh()
  }

  private func receive(_ result: VerificationResult<Transaction>) async {
    guard case .verified(let transaction) = result,
      transaction.productID == Self.productID, transaction.productType == .nonConsumable
    else { return }
    // A refund can have the same ID as the original delivery.
    _ = await refresh()
    await finish(transaction)
  }

  private func finish(_ transaction: Transaction) async {
    if finished.insert(transaction.id).inserted { await transaction.finish() }
  }

  @discardableResult
  func refresh() async -> StoreOutcome {
    readVersion += 1
    let version = readVersion
    var current: Transaction?
    var unverified = false
    for await result in Transaction.currentEntitlements {
      switch result {
      case .verified(let transaction):
        if transaction.productID == Self.productID && transaction.productType == .nonConsumable
          && transaction.revocationDate == nil && !transaction.isUpgraded
        {
          current = transaction
        }
      case .unverified(let transaction, _):
        if transaction.productID == Self.productID { unverified = true }
      }
    }
    if version == readVersion {
      access.publish(current != nil)
      if let current { await finish(current) }
    }
    if current != nil { return .restored }
    return unverified ? .unverified : .missing
  }

  static func failure(_ error: Error) -> StoreOutcome {
    if let store = error as? StoreKitError {
      switch store {
      case .userCancelled: return .cancelled
      case .networkError: return .offline
      case .notAvailableInStorefront: return .unavailable
      default: break
      }
    }
    return error is URLError ? .offline : .failed
  }

  func offer() async -> [String: String] {
    do {
      let items = try await Product.products(for: [Self.productID])
      product = items.first { $0.id == Self.productID && $0.type == .nonConsumable }
      guard let product, !product.displayPrice.isEmpty else { return ["status": "unavailable"] }
      return ["status": "available", "price": product.displayPrice]
    } catch {
      product = nil
      return ["status": Self.failure(error).rawValue]
    }
  }

  func purchase() async -> StoreOutcome {
    guard !busy else { return .busy }
    guard !access.pro else { return .restored }
    guard let product else { return .unavailable }
    busy = true
    defer { busy = false }
    do {
      switch try await product.purchase() {
      case .success(.verified(let transaction)):
        guard transaction.productID == Self.productID, transaction.productType == .nonConsumable,
          transaction.revocationDate == nil, !transaction.isUpgraded
        else { return .unverified }
        readVersion += 1
        access.publish(true)
        await finish(transaction)
        return .purchased
      case .success(.unverified): return .unverified
      case .pending: return .pending
      case .userCancelled: return .cancelled
      @unknown default: return .failed
      }
    } catch { return Self.failure(error) }
  }

  func restore() async -> StoreOutcome {
    guard !busy else { return .busy }
    busy = true
    defer { busy = false }
    do {
      try await AppStore.sync()
      return await refresh()
    } catch { return Self.failure(error) }
  }
}
