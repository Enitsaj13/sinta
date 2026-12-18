// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "SintaCore", platforms: [.iOS("16.4")],
  products: [.library(name: "SintaCore", targets: ["SintaCore"])],
  targets: [
    .target(
      name: "SintaCore", path: "modules/sinta-imaging/ios",
      exclude: ["Module.swift", "SintaImaging.podspec", "Licenses"]),
    .testTarget(name: "SintaCoreTests", dependencies: ["SintaCore"], path: "native-tests"),
  ])
