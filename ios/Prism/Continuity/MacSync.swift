import Foundation
import Observation
import UIKit

/// Bookmarks and open tabs shared with Prism on the Mac. The rules are the Mac's own (sync.js over src/icloud-sync.cjs).
/// Everything else the two share goes along on the same line, but never into a folder (MacDirect).
/// Normally over the home network (MacLink): the Mac's code is scanned once, and from then on the two find each other.
/// Or through the folder Macs use between them, iCloud Drive/Prism/Sync, one file per device, which also works away from
/// home. Prism has no iCloud entitlement on the phone yet, so that folder is picked once in Files and iOS remembers it.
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
    enum Problem: Error { case notPrism, unreachable, away, notAllowed, unknownLink }

    private(set) var devices: [Device] = []
    private(set) var connected = false
    private(set) var lastSync: Date?
    private(set) var problem: Problem?
    private(set) var busy = false
    /// The Mac linked by its code, and the one being linked right now.
    private(set) var linkedName: String?
    private(set) var linking = false
    private(set) var usesFolder = false

    /// Macs seen in the last two weeks with something open, like the Mac's own list.
    var openElsewhere: [Device] { devices.filter { !$0.tabs.isEmpty && $0.seen > Date().addingTimeInterval(-14 * 86400) } }

    private struct Saved: Codable {
        var device = UUID().uuidString.lowercased()
        var folder: Data?
        var link: MacLink?
        var state: String?
        var removed: [String] = []
    }

    @ObservationIgnored private var saved = Saved()
    @ObservationIgnored private weak var store: BrowserStore?
    @ObservationIgnored private let worker = JSWorker("sync.js")
    @ObservationIgnored private var soon: Task<Void, Never>?
    @ObservationIgnored private var working = false
    @ObservationIgnored private var again = false
    @ObservationIgnored private var lastText = ""
    @ObservationIgnored private var lastWrite = Date.distantPast
    /// What the linked Mac sent last, its name for that state, and what it has from this phone.
    @ObservationIgnored private var linkDocs: [Any] = []
    @ObservationIgnored private var linkHave = ""
    @ObservationIgnored private var linkSent = ""
    /// Something may have changed on the phone since the last full pass.
    @ObservationIgnored private var stale = true
    @ObservationIgnored private var watch: Task<Void, Never>?

    func start(store: BrowserStore) {
        self.store = store
        saved = Persistence.loadSealed(Saved.self, Self.file) ?? Persistence.load(Saved.self, "mac-sync.json") ?? Saved()
        settled()
        direct.start(store: store, device: saved.device, linked: saved.link != nil)
        syncSoon(after: 1)
        #if DEBUG
        // The simulator has no camera to point at a Mac: -PrismLink <the code's address> (ios/Tests/link-mac.cjs).
        let args = ProcessInfo.processInfo.arguments
        if saved.link == nil, let i = args.firstIndex(of: "-PrismLink"), args.indices.contains(i + 1), let link = URL(string: args[i + 1]).flatMap(MacLink.init(code:)) {
            Task {
                store.open(URL(string: "https://example.com/")!, newTab: true)
                await connect(link)
            }
        }
        #endif
    }

    private let direct = MacDirect.shared
    private static let file = "mac-sync.sealed"

    /// It holds the link's key, which opens the way to the Mac's passwords. Until 0.6 it was a plain file.
    private func keep() {
        Persistence.saveSealed(saved, Self.file)
        Persistence.remove("mac-sync.json")
    }

    private func settled() {
        linkedName = saved.link?.name
        usesFolder = saved.folder != nil
        connected = usesFolder || linkedName != nil
    }

    /// In front, the phone asks the Mac every little while whether something is new; the answer is a few bytes when nothing is.
    func inFront(_ on: Bool) {
        watch?.cancel()
        watch = nil
        if on {
            syncSoon(after: 0.5)
            watch = Task { [weak self] in
                while !Task.isCancelled {
                    guard let self else { return }
                    // A Mac that isn't here is looked for less often.
                    try? await Task.sleep(for: .seconds(problem != nil ? 60 : direct.asking ? 3 : 15))
                    if !Task.isCancelled, saved.link != nil { await sync(quiet: true) }
                }
            }
        } else if connected, stale {
            // The tabs as they were left, before iOS puts Prism to sleep.
            soon?.cancel()
            let time = UIApplication.shared.beginBackgroundTask()
            Task {
                await sync(quiet: true)
                Persistence.flush()
                UIApplication.shared.endBackgroundTask(time)
            }
        }
    }

    // MARK: Connecting

    /// A code opened from the Camera app or another app: the person has to say yes first. A Mac that is already linked
    /// stays until it is disconnected in Settings, so a code from somewhere else never takes its place.
    func offer(_ url: URL) async {
        guard let link = MacLink(code: url) else { Toast.show(T("That isn't a Prism code"), symbol: "qrcode"); return }
        if let current = saved.link, problem != .unknownLink {
            Toast.show(TF("This iPhone already syncs with {name}. To connect another Mac, disconnect this one first in Settings → Your Mac.", ["name": current.name]), symbol: "laptopcomputer.and.iphone")
            return
        }
        // The window may still be on its way in.
        try? await Task.sleep(for: .milliseconds(500))
        guard await Dialogs.confirm(message: T("Bookmarks, tabs, history and boards will sync with this Mac. Continue only if you just scanned the code on your own Mac."), host: TF("Connect to {name}?", ["name": link.name])) else { return }
        if await connect(link) { Toast.show(TF("Connected to {name}", ["name": linkedName ?? link.name]), symbol: "laptopcomputer.and.iphone") }
        else { Toast.show(T("Couldn't reach your Mac. Check that both are on the same Wi-Fi and the code is still showing."), symbol: "wifi.exclamationmark") }
    }

    @discardableResult
    func connect(_ code: MacLink) async -> Bool {
        guard !linking else { return false }
        linking = true
        problem = nil
        defer { linking = false }
        do {
            // Long enough to answer iOS's question about the local network.
            let reply = try await code.ask(["op": "link", "device": device], patience: 45)
            var link = code
            link.update(from: reply)
            guard link.key != code.key else { throw MacLink.Failure.broken }
            saved.link = link
            direct.linked(device: saved.device)
        } catch {
            problem = Self.problem(error)
            return false
        }
        keep()
        forgetAnswers()
        settled()
        await sync()
        if problem == nil { Haptics.done() }
        return true
    }

    private var device: [String: Any] { ["id": saved.device, "name": UIDevice.current.name] }

    private func forgetAnswers() {
        linkDocs = []
        linkHave = ""
        linkSent = ""
        stale = true
    }

    private static func problem(_ error: Error) -> Problem {
        switch error as? MacLink.Failure {
        case .notAllowed: .notAllowed
        case .unknown, .broken: .unknownLink
        default: .away
        }
    }

    /// The folder picked in Files: Sync itself, the Prism folder around it, or the drive around that.
    func connect(_ picked: URL) async {
        let open = picked.startAccessingSecurityScopedResource()
        defer { if open { picked.stopAccessingSecurityScopedResource() } }
        guard await Self.syncFolder(in: picked) != nil, let bookmark = try? picked.bookmarkData() else { problem = .notPrism; return }
        saved.folder = bookmark
        keep()
        settled()
        stale = true
        problem = nil
        await sync()
        if problem == nil { Haptics.done() }
    }

    /// Stops sharing: the phone's own file goes, everything that came over stays here.
    func disconnect() async {
        soon?.cancel()
        let id = saved.device
        if let link = saved.link { Task { _ = try? await link.ask(["op": "unlink"], patience: 5) } }
        if let root = pickedFolder() {
            await Self.inFolder(root) { folder in Self.coordinate(writing: folder.appending(path: id + ".json")) { try? FileManager.default.removeItem(at: $0) } }
        }
        saved = Saved()
        direct.unlinked(device: saved.device)
        keep()
        settled()
        forgetAnswers()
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
        stale = true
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

    /// `quiet` is the regular look at the Mac: nothing on screen, and nothing to do when neither side has changed.
    func sync(quiet: Bool = false) async {
        guard connected, let store else { return }
        if working { again = true; return }
        working = true
        if !quiet { busy = true }
        defer {
            working = false
            busy = false
            if again { again = false; syncSoon(after: 1) }
        }
        let folder = pickedFolder(), own = saved.device
        var trouble: Problem?
        // Disconnected, or connected anew, while this was going on.
        var over: Bool { !connected || saved.device != own }

        if quiet, !stale, folder == nil, let link = saved.link {
            do {
                if try await !ask(link, for: nil) {
                    lastSync = Date()
                    problem = nil
                    return
                }
            } catch {
                if !over { problem = Self.problem(error) }
                return
            }
        }
        guard !over else { return }
        stale = false

        var files: [Any] = []
        if saved.folder != nil {
            if let folder, let texts = await Self.inFolder(folder, { Self.read($0, except: own + ".json").compactMap(Self.object) }) { files = texts }
            else { trouble = .unreachable }
        }
        let sent = store.bookmarks, folders = store.folders, removed = saved.removed, now = (Date().timeIntervalSince1970 * 1000).rounded()
        let first = await self.pass(files + linkDocs, bookmarks: sent, removed: removed, now: now)
        guard !over else { return }
        guard var pass = first else { problem = .unreachable; return }
        if let link = saved.link {
            do {
                // The Mac joins the phone's list with its own before it answers, so one round is enough.
                let news = try await ask(link, for: pass)
                if news {
                    let joined = await self.pass(files + linkDocs, bookmarks: sent, removed: removed, now: now)
                    guard !over else { return }
                    guard let joined else { problem = .unreachable; return }
                    pass = joined
                }
            } catch {
                trouble = Self.problem(error)
                stale = true
            }
        }
        guard !over else { return }
        // The time changes on every pass, so it is left out when deciding whether there is something to write.
        if let folder, trouble != .unreachable, pass.comparable != lastText || Date().timeIntervalSince(lastWrite) > 600 {
            let doc = pass.doc
            let wrote = await Self.inFolder(folder) { folder -> Bool in
                guard let out = Self.json(doc) else { return false }
                var ok = false
                Self.coordinate(writing: folder.appending(path: own + ".json")) { ok = (try? Data(out.utf8).write(to: $0, options: .atomic)) != nil }
                return ok
            }
            if wrote == true {
                lastText = pass.comparable
                lastWrite = Date()
            } else { trouble = .unreachable }
        }
        guard !over else { return }
        saved.state = pass.state
        saved.removed.removeAll { removed.contains($0) }
        keep()
        devices = pass.result.devices
        problem = trouble
        if trouble == nil { lastSync = Date() }
        // Something changed on the phone meanwhile: keep it, and let the next pass join the two.
        guard store.bookmarks == sent, store.folders == folders else { again = true; return }
        take(pass, into: store)
    }

    /// Trades with the linked Mac; `pass` is the phone's own list, left out when only looking. True when there is news to join.
    private func ask(_ link: MacLink, for pass: Pass?) async throws -> Bool {
        let quiet = pass == nil
        if !quiet { try await direct.sendPictures(over: link) }
        var message: [String: Any] = ["op": "sync", "have": linkHave]
        if let more = await direct.question(quiet: quiet) { message["more"] = more }
        guard saved.link?.id == link.id else { throw MacLink.Failure.away }
        if let pass, pass.comparable != linkSent { message["doc"] = pass.doc }
        let reply = try await link.ask(message, patience: 6)
        guard saved.link?.id == link.id else { throw MacLink.Failure.away }
        var fresh = link
        fresh.update(from: reply)
        if fresh != link {
            saved.link = fresh
            keep()
            settled()
        }
        if let pass, message["doc"] != nil { linkSent = pass.comparable }
        if await direct.answered(reply["more"] as? [String: Any], quiet: quiet) { again = true }
        guard saved.link?.id == link.id else { throw MacLink.Failure.away }
        direct.fetchPictures(over: fresh)
        let wanted = reply["want"] as? Bool == true
        if wanted {
            linkSent = ""
            stale = true
            // Only looking: go on to a full pass. Otherwise the next look sends it.
        }
        guard let docs = reply["docs"] as? [Any] else { return wanted && pass == nil }
        linkDocs = docs
        linkHave = reply["have"] as? String ?? ""
        return true
    }

    private struct Pass {
        let result: Result
        let bookmarks: [Bookmark]
        let doc: [String: Any]
        let comparable: String
        let state: String
    }

    /// Joins the phone's bookmarks with other devices' lists, by the Mac's rules. Only the copying happens on the main thread.
    private func pass(_ docs: [Any], bookmarks: [Bookmark], removed: [String], now: Double) async -> Pass? {
        guard let store else { return nil }
        let device = device, state = saved.state, folders = store.folders
        let tabs = store.spaces.filter { !$0.isPrivate }.flatMap(\.tabs)
        return await worker.run { call in
            Self.pass(docs, device: device, state: state, bookmarks: bookmarks, folders: folders, tabs: tabs, removed: removed, now: now, call: call)
        }
    }

    nonisolated private static func pass(_ docs: [Any], device: [String: Any], state: String?, bookmarks: [Bookmark], folders: [String], tabs: [TabState],
                                         removed: [String], now: Double, call: JSWorker.Call) -> Pass? {
        // A device can come both ways, from the folder and from the linked Mac: the later one counts.
        var latest: [String: [String: Any]] = [:]
        for case let doc as [String: Any] in docs {
            guard let id = (doc["device"] as? [String: Any])?["id"] as? String else { continue }
            if (latest[id]?["at"] as? Double ?? -1) < (doc["at"] as? Double ?? 0) { latest[id] = doc }
        }
        let input: [String: Any] = [
            "device": device,
            "state": state.flatMap(object) ?? NSNull(),
            "bookmarks": bookmarks.filter { $0.starter != true }.map(record),
            "folders": folders,
            "removed": removed,
            "docs": Array(latest.values),
            "tabs": tabs.compactMap { t in t.url.map { ["title": t.title, "url": $0.absoluteString] } },
            "now": now,
        ]
        guard let text = json(input), let answer = call("PrismSync", "pass", text), let raw = object(answer) as? [String: Any],
              let result = try? JSONDecoder().decode(Result.self, from: Data(answer.utf8)), let doc = raw["doc"] as? [String: Any],
              let next = raw["state"].flatMap(json) else { return nil }
        let arrived = zip(result.bookmarks, raw["bookmarks"] as? [Any] ?? []).compactMap { r, record -> Bookmark? in
            guard let url = URL(string: r.url) else { return nil }
            return Bookmark(id: r.id, url: url, title: r.title, folder: r.folder ?? "", favorite: r.favorite ?? false, record: json(record))
        }
        return Pass(result: result, bookmarks: arrived, doc: doc, comparable: json(doc.filter { $0.key != "at" }) ?? "", state: next)
    }

    private func take(_ pass: Pass, into store: BrowserStore) {
        let starters = pass.bookmarks.contains(where: \.favorite) ? [] : store.bookmarks.filter { $0.starter == true }
        let next = starters + pass.bookmarks
        if next != store.bookmarks || pass.result.folders != store.folders {
            store.bookmarks = next
            store.folders = pass.result.folders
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
