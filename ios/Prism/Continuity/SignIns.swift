import Foundation
import WebKit

/// Staying signed in to sites on both devices: their cookies, one record per site and profile. Which cookies count and when
/// a site is carried over is the Mac's rule (`signins` in src/direct-sync.cjs): once, and never over a session that goes on.
@MainActor
enum SignIns {
    /// The last two parts of the host, or three for com.tr, co.uk and friends (`site` in direct-sync.cjs).
    static func site(_ host: String) -> String {
        let parts = host.lowercased().split(separator: ".").map(String.init)
        guard parts.count > 1, parts.last?.allSatisfy(\.isNumber) != true else { return "" }
        let three = parts.count > 2 && parts[parts.count - 1].count == 2 && ["com", "co", "org", "net", "gov", "edu", "ac", "gen", "bel", "k12"].contains(parts[parts.count - 2])
        return parts.suffix(three ? 3 : 2).joined(separator: ".")
    }

    /// Only of sites the person has been to here; one known from inside another page isn't somewhere they signed in.
    static func read(_ store: BrowserStore) async -> [MacDirect.Row] {
        let been = Set((store.history.map(\.url) + store.bookmarks.map(\.url)).compactMap { $0.host() }.map(site))
        var rows: [MacDirect.Row] = []
        for (profile, data) in stores(store) {
            let cookies = await data.httpCookieStore.allCookies()
            for (home, list) in Dictionary(grouping: cookies, by: { site($0.domain) }) where been.contains(home) {
                rows.append(["profile": profile, "site": home, "cookies": list.map(row)])
            }
        }
        return rows
    }

    static func write(_ rows: [MacDirect.Row], store: BrowserStore) async {
        let stores = Dictionary(uniqueKeysWithValues: stores(store).map { ($0.id, $0.data) })
        for row in rows {
            guard let data = stores[row["profile"] as? String ?? ""] else { continue }
            for cookie in (row["cookies"] as? [MacDirect.Row] ?? []).compactMap(cookie) { await data.httpCookieStore.setCookie(cookie) }
        }
    }

    private static func stores(_ store: BrowserStore) -> [(id: String, data: WKWebsiteDataStore)] {
        [(id: "", data: .default())] + store.profiles.map { (id: $0.id, data: WKWebsiteDataStore(forIdentifier: $0.store)) }
    }

    private static func row(_ c: HTTPCookie) -> MacDirect.Row {
        var out: MacDirect.Row = ["name": c.name, "value": c.value, "domain": c.domain, "path": c.path, "secure": c.isSecure, "http": c.isHTTPOnly]
        if !c.isSessionOnly, let expires = c.expiresDate { out["expires"] = MacDirect.ms(expires) }
        if let same = c.sameSitePolicy?.rawValue.lowercased() { out["same"] = same }
        return out
    }

    /// Written as the site's own header, which is the one way iOS takes HttpOnly from an app.
    private static func cookie(_ row: MacDirect.Row) -> HTTPCookie? {
        guard let name = row["name"] as? String, let value = row["value"] as? String, let domain = row["domain"] as? String, let path = row["path"] as? String else { return nil }
        let host = domain.hasPrefix(".") ? String(domain.dropFirst()) : domain, secure = row["secure"] as? Bool == true
        var header = "\(name)=\(value); Path=\(path)"
        if host != domain { header += "; Domain=\(domain)" }
        if let expires = MacDirect.date(row["expires"]) { header += "; Max-Age=\(max(0, Int(expires.timeIntervalSinceNow)))" }
        if secure { header += "; Secure" }
        if row["http"] as? Bool == true { header += "; HttpOnly" }
        if let same = row["same"] as? String { header += "; SameSite=\(same.capitalized)" }
        guard let url = URL(string: "\(secure ? "https" : "http")://\(host)\(path.hasPrefix("/") ? "/" : "")") else { return nil }
        return HTTPCookie.cookies(withResponseHeaderFields: ["Set-Cookie": header], for: url).first { $0.name == name }
    }
}
