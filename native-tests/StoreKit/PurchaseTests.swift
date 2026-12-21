import StoreKit
import StoreKitTest
import XCTest

@testable import SintaStoreHost

final class PurchaseTests: XCTestCase {
  func testLocalStoreLifecycle() async throws {
    let url = try XCTUnwrap(
      Bundle(for: PurchaseTests.self).url(forResource: "Sinta", withExtension: "storekit"))
    let session = try SKTestSession(contentsOf: url)
    session.resetToDefaultState()
    session.disableDialogs = true
    session.clearTransactions()
    defer {
      session.clearTransactions()
      session.resetToDefaultState()
    }
    let access = VerifiedAccess()
    let store = LifetimeStore(access: access)
    await store.start()
    XCTAssertFalse(access.pro)
    let initial = await store.purchase()
    XCTAssertEqual(initial, .unavailable)
    let offer = await store.offer()
    XCTAssertEqual(offer["status"], "available")
    XCTAssertFalse(offer["price", default: ""].isEmpty)
    let missing = await store.restore()
    XCTAssertEqual(missing, .missing)
    try await session.setSimulatedError(.generic(.userCancelled), forAPI: .purchase)
    let cancelled = await store.purchase()
    XCTAssertEqual(cancelled, .cancelled)
    try await session.setSimulatedError(
      .generic(.systemError(URLError(.badServerResponse))), forAPI: .purchase)
    let failed = await store.purchase()
    XCTAssertEqual(failed, .failed)
    try await session.setSimulatedError(nil, forAPI: .purchase)
    try await session.setSimulatedError(.verification(.invalidSignature), forAPI: .verification)
    let unverified = await store.purchase()
    XCTAssertEqual(unverified, .unverified)
    XCTAssertFalse(access.pro)
    session.clearTransactions()
    try await session.setSimulatedError(nil, forAPI: .verification)
    let purchased = await store.purchase()
    XCTAssertEqual(purchased, .purchased)
    XCTAssertTrue(access.pro)
    let second = await store.purchase()
    XCTAssertEqual(second, .restored)
    let relaunched = LifetimeStore(access: VerifiedAccess())
    await relaunched.start()
    try await session.setSimulatedError(
      .generic(.networkError(URLError(.notConnectedToInternet))), forAPI: .loadProducts)
    let unavailable = await relaunched.offer()
    XCTAssertNotEqual(unavailable["status"], "available")
    let cached = await relaunched.refresh()
    XCTAssertEqual(cached, .restored)
    try await session.setSimulatedError(nil, forAPI: .loadProducts)
    let restored = await relaunched.restore()
    XCTAssertEqual(restored, .restored)
    let item = try XCTUnwrap(session.allTransactions().first)
    try session.refundTransaction(identifier: item.identifier)
    for _ in 0..<50 where access.pro { try await Task.sleep(for: .milliseconds(100)) }
    XCTAssertFalse(access.pro)
    let revoked = await relaunched.refresh()
    XCTAssertEqual(revoked, .missing)
    session.clearTransactions()
    session.askToBuyEnabled = true
    let pending = await store.purchase()
    XCTAssertEqual(pending, .pending)
    XCTAssertFalse(access.pro)
    let held = try XCTUnwrap(session.allTransactions().first)
    try session.approveAskToBuyTransaction(identifier: held.identifier)
    for _ in 0..<50 where !access.pro { try await Task.sleep(for: .milliseconds(100)) }
    XCTAssertTrue(access.pro)
  }
}
