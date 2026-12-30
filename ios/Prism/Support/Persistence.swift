import CryptoKit
import Foundation
import Security

/// Files in Application Support/Prism. Nothing here leaves the phone.
enum Persistence {
    static let folder: URL = {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let dir = base.appendingPathComponent("Prism", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir.appendingPathComponent("Tabs"), withIntermediateDirectories: true)
        return dir
    }()

    private static func file(_ name: String) -> URL { folder.appendingPathComponent(name) }

    /// Whole lists are written, so it happens away from the main thread, one after the other.
    private static let queue = DispatchQueue(label: "prism.files", qos: .utility)

    private static func write<T: Encodable>(_ value: T, to name: String) {
        queue.async {
            guard let data = try? JSONEncoder().encode(value) else { return }
            try? data.write(to: file(name), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        }
    }

    /// Waits for what is still being written, before iOS puts Prism to sleep.
    static func flush() { queue.sync {} }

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

    static func text(_ name: String) -> String? { try? String(contentsOf: file(name), encoding: .utf8) }
    static func saveText(_ text: String, _ name: String) {
        try? Data(text.utf8).write(to: file(name), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    /// Files that open or describe the way to the passwords, sealed with a key only this iPhone's Keychain has. A copy of
    /// them in a backup says nothing.
    static func loadSealed<T: Decodable>(_ type: T.Type, _ name: String) -> T? {
        guard let data = try? Data(contentsOf: file(name)), let box = try? AES.GCM.SealedBox(combined: data), let key = sealKey(make: false),
              let plain = try? AES.GCM.open(box, using: key) else { return nil }
        return try? JSONDecoder().decode(type, from: plain)
    }

    static func saveSealed<T: Encodable>(_ value: T, _ name: String) {
        queue.async {
            guard let key = sealKey(make: true), let plain = try? JSONEncoder().encode(value), let data = try? AES.GCM.seal(plain, using: key).combined else { return }
            try? data.write(to: file(name), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        }
    }

    static func remove(_ name: String) { queue.async { try? FileManager.default.removeItem(at: file(name)) } }

    private static func sealKey(make: Bool) -> SymmetricKey? {
        let item: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "local.prism.browser.seal", kSecAttrAccount as String: "files"]
        var out: CFTypeRef?
        let status = SecItemCopyMatching(item.merging([kSecReturnData as String: true]) { $1 } as CFDictionary, &out)
        if status == errSecSuccess, let data = out as? Data, data.count == 32 { return SymmetricKey(data: data) }
        guard make, status == errSecItemNotFound else { return nil }
        let key = SymmetricKey(size: .bits256), data = key.withUnsafeBytes { Data($0) }
        let added = SecItemAdd(item.merging([kSecValueData as String: data, kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]) { $1 } as CFDictionary, nil)
        return added == errSecSuccess ? key : nil
    }

    /// The last look of a tab, for the overview and for swiping between tabs.
    static func loadPicture(_ id: UUID) -> Data? { try? Data(contentsOf: file("Tabs/\(id.uuidString).jpg")) }
    static func savePicture(_ data: Data, for id: UUID) { try? data.write(to: file("Tabs/\(id.uuidString).jpg"), options: .atomic) }

    /// A tab's back/forward list, so it survives sleep and relaunch.
    static func loadInteraction(_ id: UUID) -> Data? { try? Data(contentsOf: file("Tabs/\(id.uuidString).bin")) }
    static func saveInteraction(_ data: Data, for id: UUID) { try? data.write(to: file("Tabs/\(id.uuidString).bin"), options: .atomic) }
    static func deleteInteraction(_ id: UUID) {
        for kind in ["bin", "jpg"] { try? FileManager.default.removeItem(at: file("Tabs/\(id.uuidString).\(kind)")) }
    }
}

/// Launch arguments used by the cloud build to take real screenshots in the simulator.
enum LaunchOptions {
    static var screenshotScene: String? {
        let args = ProcessInfo.processInfo.arguments
        guard let i = args.firstIndex(of: "-PrismScreenshot"), args.indices.contains(i + 1) else { return nil }
        return args[i + 1]
    }
}
