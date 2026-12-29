import CryptoKit
import Foundation
import Observation

/// Passwords, cards, passkeys, site sign-ins, spaces, history, Reading List, notes, boards and Spectrum with the linked Mac. They go only over MacLink, straight
/// between the two and sealed, never into the iCloud folder. The rules are the Mac's own (direct.js over
/// src/direct-sync.cjs); this hands over what the phone has and writes down what comes back.
@MainActor
@Observable
final class MacDirect {
    static let shared = MacDirect()

    enum Kind: String, CaseIterable, Codable, Identifiable {
        case passwords, cards, passkeys, signins, spaces, history, reading, notes, boards, spectrum
        var id: String { rawValue }
        /// Needs Face ID here and a yes on the Mac (SECRETS in direct-sync.cjs).
        var secret: Bool { [.passwords, .cards, .passkeys, .signins].contains(self) }
        /// Some travel as two lists, the one the other needs first.
        fileprivate var lists: [String] {
            switch self {
            case .boards: ["boards", "items"]
            case .spaces: ["profiles", "spaces"]
            case .cards: ["cards", "contacts"]
            default: [rawValue]
            }
        }
    }

    private(set) var kinds: Set<Kind> = []
    /// Switched on here and waiting for a yes on the Mac.
    private(set) var asking = false
    private(set) var declined = false
    /// The Mac's Prism is from before it could sync these.
    private(set) var outdated = false
    /// It knows passwords, but not the other secrets.
    private(set) var older = false

    typealias Row = [String: Any]
    private struct Secret: Codable {
        /// One per switching on; the Mac asks its owner once for each.
        var token = UUID().uuidString.lowercased()
        var agreed = false
    }
    private struct Saved: Codable {
        var off: Set<Kind> = []
        /// Only passwords, before 1.0.
        var token: String?
        var agreed = false
        var secrets: [String: Secret]?
        var ledger: String?
        /// Deleted here and not in the ledger yet: JSON rows, or nil for a cleared history.
        var gone: [String: [String]] = [:]
        var cleared = false
    }

    @ObservationIgnored private var saved = Saved()
    @ObservationIgnored private weak var store: BrowserStore?
    /// A new one for every link, so an answer that belongs to the last link is recognised and dropped.
    @ObservationIgnored private var worker: JSWorker?
    @ObservationIgnored private var device = ""
    @ObservationIgnored private var active = false
    @ObservationIgnored private var epoch = ""
    /// Counts clearings of history, so one made while the Mac answers isn't taken for sent.
    @ObservationIgnored private var clearings = 0
    /// History is long, so only what is newer than the last answered question is looked at again.
    @ObservationIgnored private var historySince = Date.distantPast
    @ObservationIgnored private var askedAt = Date.distantPast
    @ObservationIgnored private var talks = false
    @ObservationIgnored private var onMac: Set<String> = []
    @ObservationIgnored private var refused: Set<String> = []
    @ObservationIgnored private var fetching = false
    /// Every cookie of every site is a lot to read for a look every few seconds.
    @ObservationIgnored private var jar: (at: Date, rows: [Row])?

    private static let file = "mac-direct.sealed"

    func start(store: BrowserStore, device: String, linked: Bool) {
        self.store = store
        self.device = device
        active = linked
        saved = Persistence.loadSealed(Saved.self, Self.file) ?? Saved()
        if saved.secrets == nil { saved.secrets = saved.token.map { ["passwords": Secret(token: $0, agreed: saved.agreed)] } ?? [:] }
        show()
    }

    private func keep() { Persistence.saveSealed(saved, Self.file) }

    private func secret(_ kind: Kind) -> Secret? { saved.secrets?[kind.rawValue] }

    private func show() {
        kinds = Set(Kind.allCases.filter { $0.secret ? secret($0) != nil : !saved.off.contains($0) })
        asking = Kind.allCases.contains { secret($0)?.agreed == false && (!older || $0 == .passwords) }
    }

    /// A new link starts over: what both have is joined, nothing is taken for deleted.
    func linked(device: String) { reset(device: device, linked: true) }

    func unlinked(device: String) {
        store?.spectrum.forgetOthers()
        reset(device: device, linked: false)
    }

    private func reset(device: String, linked: Bool) {
        self.device = device
        active = linked
        saved = Saved(off: saved.off, secrets: [:])
        worker = nil
        epoch = ""
        historySince = .distantPast
        talks = false
        outdated = false
        onMac = []
        jar = nil
        older = false
        declined = false
        keep()
        show()
    }

    // MARK: Switches

    func set(_ kind: Kind, on: Bool) async { await set([kind], on: on) }

    func set(_ chosen: [Kind], on: Bool) async {
        let secrets = chosen.filter(\.secret)
        if on, !secrets.isEmpty {
            // The switches follow the finger and go back if Face ID says no.
            kinds.formUnion(secrets)
            guard await PasswordVault.authenticate(reason: T("Sync your passwords and cards with your Mac")) else { show(); return }
        }
        for kind in chosen {
            if kind.secret { saved.secrets?[kind.rawValue] = on ? Secret() : nil } else if on { saved.off.remove(kind) } else { saved.off.insert(kind) }
        }
        if !secrets.isEmpty { declined = false }
        // Switched on again later, the two are joined anew.
        let lists = chosen.flatMap(\.lists), engine = engine
        for list in lists { saved.gone[list] = nil }
        if chosen.contains(.history) { saved.cleared = false; historySince = .distantPast }
        keep()
        show()
        let ledger = await engine.run { call in
            for list in lists { _ = call("PrismDirect", "forget", Self.json(["kind": list]) ?? "") }
            return call("PrismDirect", "save", "")
        }
        guard engine === worker else { return }
        if let ledger { saved.ledger = ledger }
        keep()
        // A moment for the next switch, so the Mac asks once for all of them.
        store?.mac.syncSoon(after: secrets.isEmpty ? 0.2 : 1.5)
    }

    // MARK: Changes on the phone

    func changed() { if active { store?.mac.syncSoon() } }

    /// Only what the person deletes is deleted on the Mac.
    func deleted(_ list: String, _ rows: [Row]) {
        guard active, !rows.isEmpty, sending.contains(list) else { return }
        saved.gone[list, default: []] += rows.compactMap(Self.json)
        keep()
        changed()
    }

    /// Clearing history here clears it there.
    var sharesHistory: Bool { active && kinds.contains(.history) && !outdated }

    /// Older visits joined the list, so all of it is looked at again.
    func historyJoined() {
        historySince = .distantPast
        changed()
    }

    func historyCleared() {
        guard active, sending.contains("history") else { return }
        clearings += 1
        saved.cleared = true
        saved.gone["history"] = nil
        keep()
        changed()
    }

    // MARK: One question to the Mac

    private var sending: [String] { Kind.allCases.filter { kinds.contains($0) && (!$0.secret || secret($0)?.agreed == true && readable($0)) }.flatMap(\.lists) }

    /// The Keychain is closed while the phone is locked, and then an empty list would mean nothing.
    private func readable(_ kind: Kind) -> Bool {
        switch kind {
        case .passwords: PasswordVault.shared.readable()
        case .cards: Wallet.shared.readable()
        case .passkeys: Passkeys.shared.readable()
        default: true
        }
    }

    private func readSignIns() async {
        guard let store, sending.contains("signins"), Date().timeIntervalSince(jar?.at ?? .distantPast) > 45 else { return }
        jar = (Date(), await SignIns.read(store))
    }

    // The rules run away from the main thread, because history and passwords can be long. Meanwhile the person goes on:
    // what they delete or switch in that time is kept for the next question.

    private var engine: JSWorker {
        if let worker { return worker }
        let ledger = saved.ledger ?? "null"
        let made = JSWorker("direct.js") { call in _ = call("PrismDirect", "start", ledger) }
        worker = made
        return made
    }

    nonisolated private static func run(_ call: JSWorker.Call, _ name: String, _ input: Row) -> Row? {
        guard let text = json(input), let answer = call("PrismDirect", name, text) else { return nil }
        return object(answer) as? Row
    }

    /// A copy of what the phone has now. Calling it, which turns that into rows, is the slow part and is left to the worker.
    private func input(quiet: Bool = false) -> @Sendable () -> Row {
        let gone = saved.gone, cleared = saved.cleared
        let parts = sending.map { list in (list: list, values: quiet ? nil : rows(list)) }
        return {
            var out: Row = [:]
            for part in parts {
                let deleted: Any = part.list == "history" && cleared ? "all" : (gone[part.list] ?? []).compactMap(Self.object)
                out[part.list] = ["values": part.values?() ?? [], "gone": deleted] as Row
            }
            return ["kinds": out]
        }
    }

    private struct Deletions {
        let gone: [String: [String]]
        let cleared: Bool
        let clearings: Int
    }
    private var deletions: Deletions { Deletions(gone: saved.gone, cleared: saved.cleared, clearings: clearings) }

    /// These deletions are in the ledger now.
    private func noted(_ done: Deletions, ledger: String?) {
        guard let ledger else { return }
        for (list, rows) in done.gone {
            let rows = Set(rows), left = (saved.gone[list] ?? []).filter { !rows.contains($0) }
            saved.gone[list] = left.isEmpty ? nil : left
        }
        if done.cleared, done.clearings == clearings { saved.cleared = false }
        saved.ledger = ledger
        keep()
    }

    /// Goes into the sync message as `more`. `quiet`: nothing changed here, only ask for news.
    func question(quiet: Bool) async -> Row? {
        guard active, !kinds.isEmpty else { return nil }
        let quiet = quiet && saved.gone.isEmpty && !saved.cleared
        askedAt = Date()
        if !quiet { await readSignIns() }
        // A tile goes once the Mac has its picture.
        let hold = quiet ? [] : Boards.shared.pictures.keys.filter { !onMac.contains($0) }
        let engine = engine, input = input(quiet: quiet), deletions = deletions
        let (answer, ledger) = await engine.run { call -> (Row?, String?) in
            let answer = Self.run(call, "ask", ["input": input(), "quiet": quiet, "hold": Array(hold)])
            return (answer, quiet || answer == nil ? nil : call("PrismDirect", "save", ""))
        }
        guard engine === worker, var more = answer?["more"] as? Row else { return nil }
        noted(deletions, ledger: ledger)
        // Nothing of a list that was switched off in the meantime.
        let on = Set(sending)
        more["kinds"] = (more["kinds"] as? Row ?? [:]).filter { on.contains($0.key) }
        let tokens = (saved.secrets ?? [:]).mapValues(\.token)
        more["secrets"] = tokens
        // What a Mac from before the other secrets looks for.
        more["passwords"] = tokens["passwords"]
        return more
    }

    /// The Mac's `more`, or nil when it had none. True when there is more to trade right away.
    func answered(_ more: Row?, quiet: Bool) async -> Bool {
        guard active else { return false }
        guard let more, let lists = more["kinds"] as? [String: Row] else { outdated = !kinds.isEmpty; return false }
        outdated = false
        // The first answer only shows that this Mac understands; pictures can go from now on.
        var again = !talks && Boards.shared.hasPictures
        talks = true
        let answers = more["secrets"] as? [String: String]
        older = answers == nil && kinds.contains { $0.secret && $0 != .passwords }
        for (kind, answer) in answers ?? (more["passwords"] as? String).map({ ["passwords": $0] }) ?? [:] {
            guard let mine = saved.secrets?[kind] else { continue }
            if answer == "on", !mine.agreed {
                saved.secrets?[kind]?.agreed = true
                again = true
            } else if answer == "ask", mine.agreed {
                saved.secrets?[kind]?.agreed = false
            } else if answer == "no" {
                saved.secrets?[kind] = nil
                declined = true
            } else { continue }
            keep()
        }
        show()
        let news = lists.values.contains { ($0["rows"] as? [Any])?.isEmpty == false }, same = more["epoch"] as? String == epoch
        if quiet, !news, same { return again }
        epoch = more["epoch"] as? String ?? ""
        if !same { historySince = .distantPast }
        await readSignIns()
        let engine = engine, before = input(), deletions = deletions
        let taken = await engine.run { call in Self.run(call, "take", ["input": before(), "more": more]) }
        guard engine === worker else { return false }
        guard let taken else { return again }
        let on = Set(sending)
        let changes = (taken["changes"] as? [String: Row] ?? [:]).filter { on.contains($0.key) }, next = taken["next"] as? Bool == true
        // Profiles before the spaces and sign-ins that name them.
        for list in ["passwords", "history", "reading", "notes", "boards", "items", "spectrum", "profiles", "spaces", "cards", "contacts", "passkeys", "signins"] {
            guard let change = changes[list] else { continue }
            await write(list, put: change["put"] as? [Row] ?? [], gone: change["gone"] as? [String] ?? [], cleared: (change["cleared"] as? NSNumber)?.doubleValue ?? 0)
        }
        let after = input()
        let ledger = await engine.run { call -> String? in
            if !changes.isEmpty { _ = Self.run(call, "settle", ["changes": changes, "input": after()]) }
            return call("PrismDirect", "save", "")
        }
        guard engine === worker else { return false }
        if same, !next, !quiet { historySince = askedAt }
        noted(deletions, ledger: ledger)
        return again || next
    }

    // MARK: Pictures on boards

    /// Sends the ones the Mac doesn't have, before the tiles that show them.
    func sendPictures(over link: MacLink) async throws {
        guard active, talks, sending.contains("items") else { return }
        await Boards.shared.fingerprint()
        let mine = Boards.shared.pictures, unknown = mine.keys.filter { !onMac.contains($0) && !refused.contains($0) }.sorted()
        for start in stride(from: 0, to: unknown.count, by: 200) {
            let part = Array(unknown[start..<min(start + 200, unknown.count)])
            let there = Set(try await link.ask(["op": "picture", "has": part], patience: 6)["has"] as? [String] ?? [])
            onMac.formUnion(there)
            for pic in part where !there.contains(pic) {
                guard let item = mine[pic], let file = Boards.file(item) else { continue }
                let data = await Task.detached { try? Data(contentsOf: file) }.value
                guard let data, data.count < 20_000_000,
                      try await link.ask(["op": "picture", "data": data.base64EncodedString(), "page": item.url?.absoluteString ?? ""], patience: 6)["pic"] as? String == pic
                else { refused.insert(pic); continue }
                onMac.insert(pic)
            }
        }
    }

    /// Brings the pictures of tiles that came from the Mac, one by one, while everything else goes on.
    func fetchPictures(over link: MacLink) {
        guard active, talks, !fetching, sending.contains("items") else { return }
        let wanted = Boards.shared.missing.filter { !refused.contains($0) }
        guard !wanted.isEmpty else { return }
        fetching = true
        Task {
            defer { fetching = false }
            for pic in wanted {
                guard active, let answer = try? await link.ask(["op": "picture", "pic": pic], patience: 6) else { return }
                onMac.insert(pic)
                guard let ext = answer["ext"] as? String, ext.wholeMatch(of: #/[a-z]{3,4}/#) != nil, let data = (answer["data"] as? String).flatMap({ Data(base64Encoded: $0) }) else { refused.insert(pic); continue }
                Boards.shared.received(data, ext: ext, pic: pic)
            }
        }
    }

    // MARK: The phone's own lists

    private func rows(_ list: String) -> @Sendable () -> [Row] {
        switch list {
        case "passwords":
            let logins = PasswordVault.shared.logins
            return { logins.map(\.row) }
        case "history":
            let history = store?.history ?? [], since = historySince
            return { history.filter { $0.lastVisit > since }.sorted { $0.lastVisit > $1.lastVisit }.prefix(2000).map(\.row) }
        case "reading":
            let reading = Library.shared.reading
            return { reading.map(\.row) }
        case "notes":
            let notes = Library.shared.notes
            return { notes.values.map(\.row) }
        case "boards":
            let boards = Boards.shared.all
            return { boards.map { ["id": $0.id, "name": $0.name] } }
        case "items":
            let boards = Boards.shared.all
            return { boards.flatMap { board in board.items.map { $0.row(on: board.id) } } }
        case "spectrum":
            let records = store?.spectrum.records(device: device) ?? []
            return { records.compactMap { Self.object($0) as? Row } }
        case "profiles":
            let profiles = store?.profiles ?? []
            return { profiles.map { ["id": $0.id, "name": $0.name] } }
        case "spaces":
            let spaces = store?.spaces.filter { !$0.isPrivate } ?? [], profiles = store?.profiles ?? []
            return { spaces.map { $0.row(profiles) } }
        case "cards":
            let cards = Wallet.shared.cards
            return { cards.map(\.row) }
        case "contacts":
            let contacts = Wallet.shared.contacts
            return { contacts.map(\.values) }
        case "passkeys":
            let passkeys = Passkeys.shared.all
            return { passkeys.map(\.row) }
        case "signins":
            let rows = jar?.rows ?? []
            return { rows }
        default: return { [] }
        }
    }

    private func write(_ list: String, put: [Row], gone: [String], cleared: Double) async {
        switch list {
        case "passwords": PasswordVault.shared.take(put, gone: Set(gone))
        case "history": store?.takeHistory(put, gone: Set(gone), before: cleared > 0 ? Self.date(cleared) : nil)
        case "reading": Library.shared.takeReading(put, gone: Set(gone))
        case "notes": Library.shared.takeNotes(put, gone: gone)
        case "boards": Boards.shared.takeBoards(put, gone: Set(gone))
        case "items": Boards.shared.takeItems(put, gone: Set(gone))
        case "spectrum":
            for record in put { if let from = record["device"] as? String, from != device, let text = Self.json(record) { store?.spectrum.setOther(from, text) } }
        case "profiles": store?.takeProfiles(put, gone: Set(gone))
        case "spaces": store?.takeSpaces(put, gone: Set(gone))
        case "cards": Wallet.shared.takeCards(put, gone: Set(gone))
        case "contacts": Wallet.shared.takeContacts(put, gone: Set(gone))
        case "passkeys": Passkeys.shared.take(put, gone: Set(gone))
        case "signins":
            guard let store else { break }
            await SignIns.write(put, store: store)
            jar = nil
        default: break
        }
    }

    // MARK: Small things

    /// One spelling per address, as direct-sync.cjs writes it.
    nonisolated static func address(_ url: URL) -> String {
        guard var c = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return url.absoluteString }
        c.scheme = c.scheme?.lowercased()
        c.percentEncodedHost = c.percentEncodedHost?.lowercased()
        if c.port == (c.scheme == "https" ? 443 : 80) { c.port = nil }
        if c.percentEncodedPath.isEmpty { c.percentEncodedPath = "/" }
        return c.string ?? url.absoluteString
    }

    nonisolated static func ms(_ date: Date) -> Double { (date.timeIntervalSince1970 * 1000).rounded() }
    nonisolated static func date(_ ms: Any?) -> Date? { (ms as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) } }

    nonisolated static func json(_ value: Any) -> String? {
        guard JSONSerialization.isValidJSONObject(value), let data = try? JSONSerialization.data(withJSONObject: value, options: [.sortedKeys, .withoutEscapingSlashes]) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    nonisolated static func object(_ text: String) -> Any? { try? JSONSerialization.jsonObject(with: Data(text.utf8), options: .fragmentsAllowed) }
}

// MARK: - Rows

extension Login {
    /// The site as the Mac writes it. One saved here only knows its host.
    var site: String { origin ?? "https://" + host.lowercased() }
    fileprivate var row: MacDirect.Row { ["origin": site, "username": username, "password": password] }
}

extension HistoryEntry {
    fileprivate var row: MacDirect.Row { ["url": url.absoluteString, "title": title, "at": MacDirect.ms(lastVisit), "visits": visits] }
}

extension ReadItem {
    fileprivate var row: MacDirect.Row {
        var out: MacDirect.Row = ["url": url.absoluteString, "title": title, "excerpt": excerpt, "minutes": minutes, "at": MacDirect.ms(added)]
        if let read { out["readAt"] = MacDirect.ms(read) }
        return out
    }
}

extension PageNote {
    fileprivate var row: MacDirect.Row { ["url": url.absoluteString, "title": title, "text": text, "updated": MacDirect.ms(updated)] }
}

extension Board.Item {
    /// Nothing on a tile can be edited here, so one from the Mac goes back as it came.
    fileprivate func row(on board: String) -> MacDirect.Row {
        if let record, let row = MacDirect.object(record) as? MacDirect.Row { return row }
        var out: MacDirect.Row = ["board": board, "id": id, "kind": kind.rawValue, "at": MacDirect.ms(added)]
        switch kind {
        case .image:
            out["pic"] = pic ?? ""
            out["w"] = 1000
            out["h"] = (shape * 1000).rounded()
            out["page"] = url?.absoluteString ?? ""
        case .color:
            out["hex"] = text
            out["page"] = url?.absoluteString ?? ""
        case .link:
            out["url"] = url?.absoluteString ?? ""
            out["title"] = text
        case .note: out["text"] = text
        case .palette, .font: break
        }
        return out
    }

    init?(row: MacDirect.Row) {
        guard let id = row["id"] as? String, let kind = (row["kind"] as? String).flatMap(Kind.init(rawValue:)) else { return nil }
        let words = { (name: String) in row[name] as? String ?? "" }
        self.init(id: id, kind: kind)
        added = MacDirect.date(row["at"]) ?? Date()
        url = URL(string: words(kind == .link ? "url" : "page"))
        record = MacDirect.json(row)
        switch kind {
        case .image:
            pic = words("pic")
            if let w = (row["w"] as? NSNumber)?.doubleValue, let h = (row["h"] as? NSNumber)?.doubleValue, w > 0, h > 0 { shape = h / w }
        case .color: text = words("hex")
        case .link: text = words("title")
        case .note: text = words("text")
        case .palette: colors = row["colors"] as? [String]
        case .font:
            let font = row["font"] as? MacDirect.Row ?? [:]
            text = font["family"] as? String ?? ""
        }
    }
}

extension PasswordVault {
    func take(_ rows: [MacDirect.Row], gone: Set<String>) {
        let news = rows.compactMap { row -> Login? in
            guard let origin = row["origin"] as? String, let host = URL(string: origin)?.host(), let username = row["username"] as? String, let password = row["password"] as? String else { return nil }
            return Login(host: host, username: username, password: password, origin: origin)
        }
        replace { logins in
            logins.removeAll { gone.contains($0.site + "\n" + $0.username) }
            for login in news {
                if let i = logins.firstIndex(where: { $0.site == login.site && $0.username == login.username }) {
                    logins[i].password = login.password
                    logins[i].origin = login.origin
                } else { logins.append(login) }
            }
        }
    }
}
