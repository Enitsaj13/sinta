// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "SintaCore", platforms: [.iOS("17.0")],
  products: [.library(name: "SintaCore", targets: ["SintaCore"])],
  targets: [
    .target(
      name: "SintaPurchases", path: "modules/sinta-purchases/ios",
      exclude: ["Module.swift", "SintaPurchases.podspec"]),
    .target(
      name: "SintaCore", dependencies: ["SintaPurchases"], path: "modules/sinta-imaging/ios",
      exclude: ["Module.swift", "SintaImaging.podspec", "Licenses"], resources: [.copy("Looks")]),
    .testTarget(
      name: "SintaCoreTests", dependencies: ["SintaCore", "SintaPurchases"], path: "native-tests",
      exclude: ["StoreKit"]),
  ])
