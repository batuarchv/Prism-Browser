import Foundation

/// Files in Application Support/Prism. Nothing here leaves the phone.
enum Persistence {
    static let folder: URL = {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let dir = base.appendingPathComponent("Prism", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir.appendingPathComponent("Tabs"), withIntermediateDirectories: true)
        return dir
    }()

    private static func file(_ name: String) -> URL { folder.appendingPathComponent(name) }

    private static func write<T: Encodable>(_ value: T, to name: String) {
        guard let data = try? JSONEncoder().encode(value) else { return }
        try? data.write(to: file(name), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    private static func read<T: Decodable>(_ type: T.Type, from name: String) -> T? {
        guard let data = try? Data(contentsOf: file(name)) else { return nil }
        return try? JSONDecoder().decode(type, from: data)
    }

    static func loadState() -> SavedState? { read(SavedState.self, from: "state.json") }
    static func saveState(_ s: SavedState) { write(s, to: "state.json") }
    static func loadHistory() -> [HistoryEntry] { read([HistoryEntry].self, from: "history.json") ?? [] }
    static func saveHistory(_ h: [HistoryEntry]) { write(h, to: "history.json") }
    static func loadPicks() -> [LearnedPick] { read([LearnedPick].self, from: "picks.json") ?? [] }
    static func savePicks(_ p: [LearnedPick]) { write(p, to: "picks.json") }
    static func load<T: Decodable>(_ type: T.Type, _ name: String) -> T? { read(type, from: name) }
    static func save<T: Encodable>(_ value: T, _ name: String) { write(value, to: name) }

    /// A tab's back/forward list, so it survives sleep and relaunch.
    static func loadInteraction(_ id: UUID) -> Data? { try? Data(contentsOf: file("Tabs/\(id.uuidString).bin")) }
    static func saveInteraction(_ data: Data, for id: UUID) { try? data.write(to: file("Tabs/\(id.uuidString).bin"), options: .atomic) }
    static func deleteInteraction(_ id: UUID) { try? FileManager.default.removeItem(at: file("Tabs/\(id.uuidString).bin")) }
}

/// Launch arguments used by the cloud build to take real screenshots in the simulator.
enum LaunchOptions {
    static var screenshotScene: String? {
        let args = ProcessInfo.processInfo.arguments
        guard let i = args.firstIndex(of: "-PrismScreenshot"), args.indices.contains(i + 1) else { return nil }
        return args[i + 1]
    }
}
