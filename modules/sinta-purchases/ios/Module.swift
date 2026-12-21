import ExpoModulesCore

public final class SintaPurchasesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SintaPurchases")
    OnCreate { Task { await LifetimeStore.shared.start() } }
    OnAppBecomesActive { Task { await LifetimeStore.shared.start() } }
    AsyncFunction("offer") { () async -> [String: String] in
      await LifetimeStore.shared.offer()
    }
    AsyncFunction("purchase") { () async -> String in
      await LifetimeStore.shared.purchase().rawValue
    }
    AsyncFunction("restore") { () async -> String in
      await LifetimeStore.shared.restore().rawValue
    }
  }
}
