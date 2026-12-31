import Foundation
import Observation
import WebKit

/// A page kept for later.
struct ReadItem: Codable, Identifiable, Hashable {
    var id = UUID()
    var url: URL
    var title: String
    var excerpt = ""
    var minutes = 0
    var added = Date()
    var read: Date?
}

/// One plain note per page.
struct PageNote: Codable, Hashable {
    var url: URL
    var title: String
    var text: String
    var updated = Date()
}

/// Reading List and page notes, on this iPhone and the linked Mac (MacDirect). Private never adds to either.
@MainActor
@Observable
final class Library {
    static let shared = Library()
    private(set) var reading: [ReadItem] = []
    private(set) var notes: [String: PageNote] = [:]
    var unread: [ReadItem] { reading.filter { $0.read == nil } }
    var finished: [ReadItem] { reading.filter { $0.read != nil }.sorted { $0.read! > $1.read! } }

    private struct Saved: Codable { var reading: [ReadItem]; var notes: [String: PageNote] }
    @ObservationIgnored private let persist = LaunchOptions.screenshotScene == nil

    private init() {
        guard persist, let saved = Persistence.load(Saved.self, "library.json") else { return }
        reading = saved.reading
        notes = saved.notes
    }

    private func save(fromMac: Bool = false) {
        guard persist else { return }
        Persistence.save(Saved(reading: reading, notes: notes), "library.json")
        if !fromMac { MacDirect.shared.changed() }
    }

    // MARK: Reading List

    /// Newest on top; a page that is already there comes back up as unread.
    func readLater(url: URL, title: String, excerpt: String = "", minutes: Int = 0) {
        let old = reading.first { $0.url == url }
        reading.removeAll { $0.url == url }
        reading.insert(ReadItem(url: url, title: title.isEmpty ? old?.title ?? url.displayHost : title, excerpt: excerpt.isEmpty ? old?.excerpt ?? "" : excerpt,
                                minutes: minutes == 0 ? old?.minutes ?? 0 : minutes), at: 0)
        if reading.count > 500 { reading.removeLast() }
        save()
        Haptics.soften()
        Toast.show(T("Added to Reading List"), symbol: "eyeglasses")
    }

    func readLater(_ session: TabSession) {
        guard let url = session.url, !session.isPrivate else { return }
        Task {
            var info = ("", 0)
            if let page = session.webView { info = await Self.info(of: page) }
            readLater(url: url, title: session.title, excerpt: info.0, minutes: info.1)
        }
    }

    private static func info(of page: WKWebView) async -> (String, Int) {
        let js = """
        const meta=n=>document.querySelector('meta[name="'+n+'"],meta[property="'+n+'"]')?.content||'';
        const main=document.querySelector('article,main,[role=main]')||document.body, words=(main?.innerText||'').split(/\\s+/).filter(Boolean).length;
        return {excerpt:(meta('og:description')||meta('description')).replace(/\\s+/g,' ').trim().slice(0,280),minutes:words>120?Math.max(1,Math.round(words/230)):0};
        """
        let value = try? await page.callAsyncJavaScript(js, arguments: [:], contentWorld: .defaultClient) as? [String: Any]
        return (value?["excerpt"] as? String ?? "", (value?["minutes"] as? NSNumber)?.intValue ?? 0)
    }

    func mark(_ id: UUID, read: Bool) {
        guard let i = reading.firstIndex(where: { $0.id == id }) else { return }
        reading[i].read = read ? Date() : nil
        save()
    }

    func removeReading(_ id: UUID) { remove { $0.id == id } }
    func clearRead() { remove { $0.read != nil } }

    private func remove(_ which: (ReadItem) -> Bool) {
        MacDirect.shared.deleted("reading", reading.filter(which).map { ["url": $0.url.absoluteString] })
        reading.removeAll(where: which)
        save()
    }

    func takeReading(_ rows: [MacDirect.Row], gone: Set<String>) {
        var known: [String: ReadItem] = [:]
        for item in reading { known[MacDirect.address(item.url)] = item }
        for key in gone { known[key] = nil }
        for row in rows {
            guard let key = row["url"] as? String, let url = URL(string: key) else { continue }
            var item = known[key] ?? ReadItem(url: url, title: "")
            item.title = row["title"] as? String ?? url.displayHost
            item.excerpt = row["excerpt"] as? String ?? ""
            item.minutes = (row["minutes"] as? NSNumber)?.intValue ?? 0
            item.added = MacDirect.date(row["at"]) ?? Date()
            item.read = MacDirect.date(row["readAt"])
            known[key] = item
        }
        reading = Array(known.values.sorted { $0.added > $1.added }.prefix(500))
        save(fromMac: true)
    }

    // MARK: Notes

    /// The page without its #part and without tracking parameters, so the note is found again.
    static func key(_ url: URL?) -> String? {
        guard let url, var c = URLComponents(url: url, resolvingAgainstBaseURL: false), ["http", "https"].contains(c.scheme ?? ""), c.host != nil else { return nil }
        c.fragment = nil
        c.user = nil
        c.password = nil
        let tracking = #/^(utm_.*|fbclid|gclid|dclid|msclkid|igshid|mc_eid|mc_cid|ref_src|yclid|twclid|_hsenc|_hsmi)$/#
        let kept = (c.queryItems ?? []).filter { $0.name.lowercased().wholeMatch(of: tracking) == nil }.sorted { $0.name < $1.name }
        c.queryItems = kept.isEmpty ? nil : kept
        if c.path.hasSuffix("/") { c.path.removeLast() }
        return c.string
    }

    func note(for url: URL?) -> PageNote? { Self.key(url).flatMap { notes[$0] } }

    func setNote(_ text: String, url: URL, title: String) {
        guard let key = Self.key(url) else { return }
        let clean = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard notes[key]?.text != clean else { return }
        if clean.isEmpty, let note = notes[key] { MacDirect.shared.deleted("notes", [["url": note.url.absoluteString]]) }
        notes[key] = clean.isEmpty ? nil : PageNote(url: url, title: title.isEmpty ? url.displayHost : title, text: clean)
        save()
    }

    func takeNotes(_ rows: [MacDirect.Row], gone: [String]) {
        for key in gone { if let key = Self.key(URL(string: key)) { notes[key] = nil } }
        for row in rows {
            guard let url = (row["url"] as? String).flatMap(URL.init(string:)), let key = Self.key(url), let text = row["text"] as? String else { continue }
            notes[key] = PageNote(url: url, title: row["title"] as? String ?? "", text: text)
        }
        save(fromMac: true)
    }
}
