import Foundation
import Security

/// A list kept in one encrypted Keychain item on this iPhone: readable only while it is unlocked, and never in backups.
struct VaultFile<Row: Codable> {
    let account: String
    /// The Keychain couldn't be read, as when the phone is still locked: an empty list then means nothing.
    private(set) var closed = false

    init(_ account: String) { self.account = account }

    private var item: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "local.prism.browser.vault", kSecAttrAccount as String: account]
    }

    mutating func load() -> [Row] {
        var out: CFTypeRef?
        let status = SecItemCopyMatching(item.merging([kSecReturnData as String: true]) { $1 } as CFDictionary, &out)
        guard status == errSecSuccess, let data = out as? Data else {
            closed = status != errSecItemNotFound
            return []
        }
        guard let rows = try? JSONDecoder().decode([Row].self, from: data) else {
            // Never write over something this version can't read.
            closed = true
            return []
        }
        closed = false
        return rows
    }

    func save(_ rows: [Row]) {
        guard !closed, let data = try? JSONEncoder().encode(rows) else { return }
        let value: [String: Any] = [kSecValueData as String: data, kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly]
        if SecItemUpdate(item as CFDictionary, value as CFDictionary) == errSecItemNotFound {
            SecItemAdd(item.merging(value) { $1 } as CFDictionary, nil)
        }
    }
}
