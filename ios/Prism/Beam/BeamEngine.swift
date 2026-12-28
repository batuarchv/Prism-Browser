import Foundation
import JavaScriptCore

struct BeamResult: Identifiable, Hashable {
    enum Kind: Hashable {
        case conversion(copy: String)
        case tab(UUID)
        case page(URL)
        case search(String)
        case reopen
        case focus(Int)
    }
    let id: String
    let kind: Kind
    let title: String
    let detail: String
    let symbol: String
    var url: URL?
}

/// Beam's quick conversions: the Mac app's own src/convert.cjs, run in JavaScriptCore. Typed text never leaves the
/// phone; exchange rates come as one list from open.er-api.com (no query sent) and are kept for 12 hours.
final class BeamConverter {
    static let shared = BeamConverter()
    private let ctx: JSContext?
    private var rates: Rates?

    struct Rates: Codable {
        var date: String
        var rates: [String: Double]
        var fetchedAt: Date
        var stale: Bool { Date().timeIntervalSince(fetchedAt) > 3 * 86400 }
    }

    struct Row: Decodable { let title: String; let detail: String?; let copy: String? }

    private init() {
        ctx = JSContext()
        ctx?.exceptionHandler = { _, e in
            #if DEBUG
            print("Beam JS:", e?.toString() ?? "")
            #endif
        }
        ctx?.evaluateScript("var module={exports:{}};var exports=module.exports;function require(){return {};}")
        if let url = Bundle.main.url(forResource: "convert", withExtension: "cjs"), let src = try? String(contentsOf: url, encoding: .utf8) {
            ctx?.evaluateScript(src)
        }
        let words: @convention(block) (String) -> String = { T($0) }
        ctx?.setObject(unsafeBitCast(words, to: AnyObject.self), forKeyedSubscript: "__t" as NSString)
        ctx?.evaluateScript("function __beam(q,o){try{return JSON.stringify(module.exports.convert(q,{...JSON.parse(o),t:__t}));}catch(e){return '[]';}}")
        rates = Persistence.load(Rates.self, "rates.json")
    }

    func convert(_ query: String) -> [Row] {
        guard let ctx, let fn = ctx.objectForKeyedSubscript("__beam") else { return [] }
        let locale = Locale.current
        var options: [String: Any] = [
            "country": locale.region?.identifier ?? "US",
            "locale": locale.identifier.replacingOccurrences(of: "_", with: "-"),
            "language": locale.language.languageCode?.identifier ?? "en",
            "timeZone": TimeZone.current.identifier,
            "now": Date().timeIntervalSince1970 * 1000,
        ]
        if let rates { options["rates"] = ["date": rates.date, "rates": rates.rates, "stale": rates.stale] }
        guard let data = try? JSONSerialization.data(withJSONObject: options), let json = String(data: data, encoding: .utf8),
              let out = fn.call(withArguments: [query, json])?.toString(), let outData = out.data(using: .utf8) else { return [] }
        let rows = (try? JSONDecoder().decode([Row].self, from: outData)) ?? []
        if rows.isEmpty == false || query.rangeOfCharacter(from: .decimalDigits) != nil { refreshRatesIfNeeded() }
        return rows
    }

    private var refreshing = false
    func refreshRatesIfNeeded() {
        if let r = rates, Date().timeIntervalSince(r.fetchedAt) < 12 * 3600 { return }
        guard !refreshing else { return }
        refreshing = true
        Task.detached { [weak self] in
            defer { Task { @MainActor in self?.refreshing = false } }
            var req = URLRequest(url: URL(string: "https://open.er-api.com/v6/latest/USD")!)
            req.httpShouldHandleCookies = false
            req.timeoutInterval = 6
            guard let (data, _) = try? await URLSession.shared.data(for: req),
                  let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  obj["result"] as? String == "success", let r = obj["rates"] as? [String: Double], r.count >= 20 else { return }
            let unix = obj["time_last_update_unix"] as? Double ?? Date().timeIntervalSince1970
            let date = String(ISO8601DateFormatter().string(from: Date(timeIntervalSince1970: unix)).prefix(10))
            let fresh = Rates(date: date, rates: r, fetchedAt: Date())
            Persistence.save(fresh, "rates.json")
            await MainActor.run { self?.rates = fresh }
        }
    }
}

/// Ranks what Beam shows for the typed letters: conversions, open tabs, then pages from favorites and history,
/// with the pages picked before for the same letters first.
@MainActor
enum BeamRanker {
    static func results(for raw: String, store: BrowserStore) -> [BeamResult] {
        let q = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        var out: [BeamResult] = []
        if q.isEmpty { return suggestions(store: store) }
        let lower = q.lowercased()
        let tokens = lower.split(separator: " ").map(String.init)

        for (i, row) in BeamConverter.shared.convert(q).enumerated() {
            out.append(BeamResult(id: "convert\(i)", kind: .conversion(copy: row.copy ?? row.title), title: row.title,
                                  detail: row.detail ?? "", symbol: "equal.circle"))
        }

        // "focus 50" or "odak 25 dk" starts a focus timer.
        if let ask = store.spectrum.focusAsk(q) {
            for m in ask.map({ [$0] }) ?? [25, 50, 90] {
                out.append(BeamResult(id: "focus\(m)", kind: .focus(m), title: TF("Start focus · {n} min", ["n": "\(m)"]), detail: "Spectrum", symbol: "scope"))
            }
        }

        // Typed address goes first when it reads as one.
        let typedURL = URLResolver.url(from: q)
        if let u = typedURL {
            out.append(BeamResult(id: "go", kind: .page(u), title: u.absoluteString.replacingOccurrences(of: "https://", with: ""),
                                  detail: T("Open"), symbol: "arrow.up.right", url: u))
        }

        // Open tabs in every space but Private.
        var seen = Set<URL>()
        for space in store.spaces where !space.isPrivate || space.id == store.activeSpaceID {
            for tab in space.tabs where tab.id != store.activeTab?.id {
                guard let u = tab.url, matches(tokens, title: tab.title, url: u) else { continue }
                seen.insert(u)
                out.append(BeamResult(id: "tab-\(tab.id)", kind: .tab(tab.id), title: tab.title.isEmpty ? u.displayHost : tab.title,
                                      detail: space.id == store.activeSpaceID ? T("Switch to Tab") : "\(T("Switch to Tab")) · \(space.name)",
                                      symbol: "square.on.square", url: u))
                if out.count > 8 { break }
            }
        }

        // Pages: learned picks, favorites, history.
        var scored: [(Double, BeamResult)] = []
        let now = Date()
        for pick in store.picks where pick.query.hasPrefix(lower) || lower.hasPrefix(pick.query) {
            guard !seen.contains(pick.url) else { continue }
            let title = store.history.first { $0.url == pick.url }?.title ?? pick.url.displayHost
            let score = 400 + Double(pick.count) * 40 + (pick.query == lower ? 100 : 0)
            scored.append((score, page(pick.url, title: title)))
            seen.insert(pick.url)
        }
        for fav in store.favorites where matches(tokens, title: fav.title, url: fav.url) && !seen.contains(fav.url) {
            scored.append((300 + hostBonus(lower, fav.url), page(fav.url, title: fav.title, symbol: "star")))
            seen.insert(fav.url)
        }
        for mark in store.bookmarks where !mark.favorite && matches(tokens, title: mark.title + " " + mark.folder, url: mark.url) && !seen.contains(mark.url) {
            scored.append((150 + hostBonus(lower, mark.url), page(mark.url, title: mark.title, symbol: "bookmark")))
            seen.insert(mark.url)
        }
        for device in store.mac.openElsewhere {
            for tab in device.tabs {
                guard let url = URL(string: tab.url), !seen.contains(url), matches(tokens, title: tab.title, url: url) else { continue }
                scored.append((180 + hostBonus(lower, url), BeamResult(id: "mac-\(tab.url)", kind: .page(url), title: tab.title.isEmpty ? url.displayHost : tab.title,
                                                                      detail: device.name, symbol: "laptopcomputer", url: url)))
                seen.insert(url)
            }
        }
        for h in store.history where matches(tokens, title: h.title, url: h.url) && !seen.contains(h.url) {
            let days = now.timeIntervalSince(h.lastVisit) / 86400
            let score = hostBonus(lower, h.url) + log(Double(h.visits) + 1) * 22 + Double(h.typed) * 12 + max(0, 30 - days) * 2
                + (h.url.path.count <= 1 ? 15 : 0)
            scored.append((score, page(h.url, title: h.title)))
        }
        scored.sort { $0.0 > $1.0 }
        var hosts = Set<String>()
        var pages = 0
        for (_, r) in scored where pages < 6 {
            // At most two rows per site, so one site does not fill Beam.
            let host = r.url?.displayHost ?? ""
            if hosts.contains(host + "#2") { continue }
            hosts.insert(hosts.contains(host) ? host + "#2" : host)
            out.append(r)
            pages += 1
        }

        if typedURL == nil || q.contains(".") == false {
            out.append(BeamResult(id: "search", kind: .search(q), title: q,
                                  detail: String(format: T("Search %@"), store.settings.search.name), symbol: "magnifyingglass"))
        }
        // Conversions and a typed address stay on top; otherwise search sits right after the best page.
        return out
    }

    private static func suggestions(store: BrowserStore) -> [BeamResult] {
        var out: [BeamResult] = []
        if let closed = store.closed.first, let u = closed.url {
            out.append(BeamResult(id: "reopen", kind: .reopen, title: closed.title.isEmpty ? u.displayHost : closed.title,
                                  detail: T("Reopen Closed Tab"), symbol: "arrow.uturn.backward", url: u))
        }
        if let space = store.activeSpace {
            for tab in space.tabs.sorted(by: { $0.lastActive > $1.lastActive }).prefix(5) where tab.id != store.activeTab?.id {
                guard let u = tab.url else { continue }
                out.append(BeamResult(id: "tab-\(tab.id)", kind: .tab(tab.id), title: tab.title.isEmpty ? u.displayHost : tab.title,
                                      detail: T("Switch to Tab"), symbol: "square.on.square", url: u))
            }
        }
        let frequent = store.history.sorted { $0.visits > $1.visits }.prefix(4)
        for h in frequent where !out.contains(where: { $0.url == h.url }) { out.append(page(h.url, title: h.title)) }
        return out
    }

    private static func page(_ url: URL, title: String, symbol: String = "globe") -> BeamResult {
        BeamResult(id: "page-\(url.absoluteString)", kind: .page(url), title: title.isEmpty ? url.displayHost : title,
                   detail: url.absoluteString.replacingOccurrences(of: "https://", with: "").replacingOccurrences(of: "www.", with: ""),
                   symbol: symbol, url: url)
    }

    private static func matches(_ tokens: [String], title: String, url: URL) -> Bool {
        let hay = (title + " " + url.absoluteString).lowercased()
        return tokens.allSatisfy { hay.contains($0) }
    }

    private static func hostBonus(_ q: String, _ url: URL) -> Double {
        let host = url.displayHost.lowercased()
        if host.hasPrefix(q) { return 120 }
        if host.split(separator: ".").contains(where: { $0.hasPrefix(q) }) { return 70 }
        return 0
    }
}
