import Foundation
import Observation
import UIKit

/// Bookmarks and open tabs shared with Prism on the Mac, through the folder the Mac already uses:
/// iCloud Drive/Prism/Sync, one file per device. The rules are the Mac's own (sync.js over src/icloud-sync.cjs).
/// Prism has no iCloud entitlement on the phone yet, so the person points at the folder once in the Files picker and iOS
/// remembers the permission.
@MainActor
@Observable
final class MacSync {
    struct Device: Decodable, Identifiable {
        struct Tab: Decodable, Hashable { let title, url: String }
        let id, name: String
        let at: Double
        let tabs: [Tab]
        var seen: Date { Date(timeIntervalSince1970: at / 1000) }
    }
    enum Problem: Error { case notPrism, unreachable }

    private(set) var devices: [Device] = []
    private(set) var connected = false
    private(set) var lastSync: Date?
    private(set) var problem: Problem?
    private(set) var busy = false

    /// Macs seen in the last two weeks with something open, like the Mac's own list.
    var openElsewhere: [Device] { devices.filter { !$0.tabs.isEmpty && $0.seen > Date().addingTimeInterval(-14 * 86400) } }

    private struct Saved: Codable {
        var device = UUID().uuidString.lowercased()
        var folder: Data?
        var state: String?
        var removed: [String] = []
    }

    @ObservationIgnored private var saved = Saved()
    @ObservationIgnored private weak var store: BrowserStore?
    @ObservationIgnored private var js: JSRuntime?
    @ObservationIgnored private var soon: Task<Void, Never>?
    @ObservationIgnored private var again = false
    @ObservationIgnored private var lastText = ""
    @ObservationIgnored private var lastWrite = Date.distantPast

    func start(store: BrowserStore) {
        self.store = store
        saved = Persistence.load(Saved.self, "mac-sync.json") ?? Saved()
        connected = saved.folder != nil
        syncSoon(after: 1)
    }

    private func keep() { Persistence.save(saved, "mac-sync.json") }

    // MARK: Connecting

    /// The folder picked in Files: Sync itself, the Prism folder around it, or the drive around that.
    func connect(_ picked: URL) async {
        let open = picked.startAccessingSecurityScopedResource()
        defer { if open { picked.stopAccessingSecurityScopedResource() } }
        guard await Self.syncFolder(in: picked) != nil, let bookmark = try? picked.bookmarkData() else { problem = .notPrism; return }
        saved.folder = bookmark
        keep()
        connected = true
        problem = nil
        await sync()
        if problem == nil { Haptics.done() }
    }

    /// Stops sharing: the phone's own file goes, everything that came over stays here.
    func disconnect() async {
        soon?.cancel()
        let id = saved.device
        if let root = pickedFolder() {
            await Self.inFolder(root) { folder in Self.coordinate(writing: folder.appending(path: id + ".json")) { try? FileManager.default.removeItem(at: $0) } }
        }
        saved = Saved()
        keep()
        connected = false
        devices = []
        lastSync = nil
        problem = nil
        lastText = ""
    }

    func deleted(_ id: String) {
        guard connected else { return }
        saved.removed.append(id)
        keep()
    }

    private func pickedFolder() -> URL? {
        guard let data = saved.folder else { return nil }
        var stale = false
        guard let url = try? URL(resolvingBookmarkData: data, bookmarkDataIsStale: &stale) else { return nil }
        if stale {
            let open = url.startAccessingSecurityScopedResource()
            if let fresh = try? url.bookmarkData() { saved.folder = fresh; keep() }
            if open { url.stopAccessingSecurityScopedResource() }
        }
        return url
    }

    // MARK: Syncing

    func syncSoon(after seconds: Double = 3) {
        guard connected else { return }
        soon?.cancel()
        soon = Task { [weak self] in
            try? await Task.sleep(for: .seconds(seconds))
            guard !Task.isCancelled else { return }
            await self?.sync()
        }
    }

    private struct Result: Decodable {
        struct Record: Decodable { let id, url, title: String; let folder: String?; let favorite: Bool? }
        let devices: [Device]
        let folders: [String]
        let bookmarks: [Record]
    }

    func sync() async {
        guard connected, let store else { return }
        if busy { again = true; return }
        busy = true
        defer {
            busy = false
            if again { again = false; syncSoon() }
        }
        let own = saved.device
        guard let root = pickedFolder(), let files = await Self.inFolder(root, { Self.read($0, except: own + ".json") }) else { problem = .unreachable; return }

        if js == nil {
            js = JSRuntime(storage: { _ in nil }, save: { _, _ in })
            js?.run("sync.js")
        }
        let sent = store.bookmarks, removed = saved.removed
        let input: [String: Any] = [
            "device": ["id": own, "name": UIDevice.current.name],
            "state": saved.state.flatMap(Self.object) ?? NSNull(),
            "bookmarks": sent.filter { $0.starter != true }.map(Self.record),
            "folders": store.folders,
            "removed": removed,
            "docs": files.compactMap(Self.object),
            "tabs": store.spaces.filter { !$0.isPrivate }.flatMap(\.tabs).compactMap { t in t.url.map { ["title": t.title, "url": $0.absoluteString] } },
            "now": (Date().timeIntervalSince1970 * 1000).rounded(),
        ]
        guard let text = Self.json(input), let answer = js?.call("PrismSync", "pass", text), let raw = Self.object(answer) as? [String: Any],
              let result = try? JSONDecoder().decode(Result.self, from: Data(answer.utf8)), let doc = raw["doc"] as? [String: Any],
              let state = raw["state"].flatMap(Self.json) else { problem = .unreachable; return }

        // The time changes on every pass, so it is left out when deciding whether there is something to write.
        let comparable = Self.json(doc.filter { $0.key != "at" }) ?? ""
        if comparable != lastText || Date().timeIntervalSince(lastWrite) > 600, let out = Self.json(doc) {
            let wrote = await Self.inFolder(root) { folder -> Bool in
                var ok = false
                Self.coordinate(writing: folder.appending(path: own + ".json")) { ok = (try? Data(out.utf8).write(to: $0, options: .atomic)) != nil }
                return ok
            }
            guard wrote == true else { problem = .unreachable; return }
            lastText = comparable
            lastWrite = Date()
        }
        saved.state = state
        saved.removed.removeAll { removed.contains($0) }
        keep()
        devices = result.devices
        lastSync = Date()
        problem = nil
        // Something changed on the phone while the files were read: keep it, and let the next pass join the two.
        guard store.bookmarks == sent else { again = true; return }
        take(result, records: raw["bookmarks"] as? [Any] ?? [], into: store)
    }

    private func take(_ result: Result, records: [Any], into store: BrowserStore) {
        let arrived = zip(result.bookmarks, records).compactMap { r, record -> Bookmark? in
            guard let url = URL(string: r.url) else { return nil }
            return Bookmark(id: r.id, url: url, title: r.title, folder: r.folder ?? "", favorite: r.favorite ?? false, record: Self.json(record))
        }
        let starters = arrived.contains(where: \.favorite) ? [] : store.bookmarks.filter { $0.starter == true }
        let next = starters + arrived
        if next != store.bookmarks || result.folders != store.folders {
            store.bookmarks = next
            store.folders = result.folders
            store.scheduleSave()
        }
    }

    /// The Mac's record with the phone's changes on top; the address stays as the Mac wrote it unless it changed here.
    nonisolated private static func record(_ b: Bookmark) -> [String: Any] {
        var out = b.record.flatMap(object) as? [String: Any] ?? [:]
        out["id"] = b.id
        out["title"] = b.title
        if (out["url"] as? String).flatMap(URL.init(string:)) != b.url { out["url"] = b.url.absoluteString }
        out["folder"] = b.folder
        out["favorite"] = b.favorite
        return out
    }

    nonisolated private static func json(_ value: Any) -> String? {
        guard JSONSerialization.isValidJSONObject(value), let data = try? JSONSerialization.data(withJSONObject: value, options: [.sortedKeys, .withoutEscapingSlashes]) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    nonisolated private static func object(_ text: String) -> Any? { try? JSONSerialization.jsonObject(with: Data(text.utf8)) }

    // MARK: Files

    nonisolated private static let queue = DispatchQueue(label: "prism.sync", qos: .utility)

    /// Runs off the main thread with the folder open; reading iCloud files can wait for the network.
    nonisolated private static func inFolder<Answer>(_ picked: URL, _ work: @escaping (URL) -> Answer) async -> Answer? {
        await withCheckedContinuation { done in
            queue.async {
                let open = picked.startAccessingSecurityScopedResource()
                defer { if open { picked.stopAccessingSecurityScopedResource() } }
                done.resume(returning: folder(in: picked).map(work))
            }
        }
    }

    nonisolated private static func syncFolder(in picked: URL) async -> URL? {
        await inFolder(picked) { $0 }
    }

    nonisolated private static func folder(in picked: URL) -> URL? {
        let isFolder = { (url: URL) in (try? url.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) == true }
        if picked.lastPathComponent == "Sync", isFolder(picked) { return picked }
        for path in ["Sync", "Prism/Sync"] {
            let url = picked.appending(path: path, directoryHint: .isDirectory)
            if isFolder(url) { return url }
        }
        return nil
    }

    /// Other devices' files. One that iCloud hasn't brought down yet is asked for and read on the next pass.
    nonisolated private static func read(_ folder: URL, except own: String) -> [String] {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: folder.path(percentEncoded: false))) ?? []
        return names.compactMap { name in
            if name.hasPrefix("."), name.hasSuffix(".json.icloud") {
                try? FileManager.default.startDownloadingUbiquitousItem(at: folder.appending(path: name))
                return nil
            }
            guard name.hasSuffix(".json"), !name.hasPrefix("."), name != own else { return nil }
            var text: String?
            NSFileCoordinator().coordinate(readingItemAt: folder.appending(path: name), options: .withoutChanges, error: nil) {
                text = try? String(contentsOf: $0, encoding: .utf8)
            }
            return text
        }
    }

    nonisolated private static func coordinate(writing url: URL, _ work: (URL) -> Void) {
        NSFileCoordinator().coordinate(writingItemAt: url, options: .forReplacing, error: nil, byAccessor: work)
    }
}
