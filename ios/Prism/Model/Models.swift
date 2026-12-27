import Foundation
import SwiftUI

/// One tab as it is saved between launches. The live page (WKWebView) is held by `TabSession`.
struct TabState: Codable, Identifiable, Hashable {
    var id = UUID()
    var url: URL?
    var title: String = ""
    var pinned = false
    var lastActive = Date()
}

struct Favorite: Codable, Identifiable, Hashable {
    var id = UUID()
    var url: URL
    var title: String
}

/// A space is a room for one part of the day: its own tabs, colour and, if chosen, its own sign-ins.
struct Space: Codable, Identifiable, Hashable {
    var id = UUID()
    var name: String
    var symbol: String
    var colorHex: String
    var isPrivate = false
    /// Own cookies and site data (WKWebsiteDataStore(forIdentifier:)). nil = the shared store.
    var profile: UUID?
    var tabs: [TabState] = []
    var activeTab: UUID?
}

struct HistoryEntry: Codable, Hashable {
    var url: URL
    var title: String
    var visits: Int
    var lastVisit: Date
    var typed: Int = 0
}

/// What Beam learned: the page picked after typing a query, so the same letters bring it to the top next time.
struct LearnedPick: Codable, Hashable {
    var query: String
    var url: URL
    var count: Int
    var last: Date
}

enum Appearance: String, Codable, CaseIterable, Identifiable {
    case system, light, dark
    var id: String { rawValue }
    var colorScheme: ColorScheme? {
        switch self { case .system: nil; case .light: .light; case .dark: .dark }
    }
    var label: String {
        switch self { case .system: T("Automatic"); case .light: T("Light"); case .dark: T("Dark") }
    }
}

enum GlassStyle: String, Codable, CaseIterable, Identifiable {
    case clear, tinted
    var id: String { rawValue }
    var label: String { self == .clear ? T("Clear") : T("Tinted") }
}

enum SearchEngine: String, Codable, CaseIterable, Identifiable {
    case google, duckduckgo, bing, ecosia, kagi, startpage
    var id: String { rawValue }
    var name: String {
        switch self {
        case .google: "Google"
        case .duckduckgo: "DuckDuckGo"
        case .bing: "Bing"
        case .ecosia: "Ecosia"
        case .kagi: "Kagi"
        case .startpage: "Startpage"
        }
    }
    func url(for query: String) -> URL {
        let q = query.addingPercentEncoding(withAllowedCharacters: .urlQueryValueAllowed) ?? query
        let base: String
        switch self {
        case .google: base = "https://www.google.com/search?q="
        case .duckduckgo: base = "https://duckduckgo.com/?q="
        case .bing: base = "https://www.bing.com/search?q="
        case .ecosia: base = "https://www.ecosia.org/search?q="
        case .kagi: base = "https://kagi.com/search?q="
        case .startpage: base = "https://www.startpage.com/do/search?q="
        }
        return URL(string: base + q)!
    }
    /// The query back out of a results page, so the address bar shows what was searched instead of the long URL.
    func query(in url: URL) -> String? {
        guard let host = url.host(), let comps = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return nil }
        let hosts: [SearchEngine: String] = [.google: "google.", .duckduckgo: "duckduckgo.com", .bing: "bing.com",
                                             .ecosia: "ecosia.org", .kagi: "kagi.com", .startpage: "startpage.com"]
        guard let match = hosts[self], host.contains(match) else { return nil }
        let key = self == .startpage ? "query" : "q"
        return comps.queryItems?.first(where: { $0.name == key || $0.name == "q" })?.value
    }
}

extension CharacterSet {
    static let urlQueryValueAllowed: CharacterSet = {
        var set = CharacterSet.urlQueryAllowed
        set.remove(charactersIn: "&+=?#")
        return set
    }()
}

struct PrismSettings: Codable, Equatable {
    var appearance: Appearance = .system
    var themeName: String = "Glacier"
    var glass: GlassStyle = .tinted
    var search: SearchEngine = .google
    var openLinksInBackground = false
    var showSpectrum = true
    var shield = true
    var shieldOffHosts: [String] = []
    var readerTheme = "original"
    var readerSize = 19
    var readerPages = true
}

/// Everything saved to disk in one file. New fields must be optional or have defaults in `init(from:)`.
struct SavedState: Codable {
    var spaces: [Space]
    var activeSpace: UUID?
    var favorites: [Favorite]
    var settings: PrismSettings
    var closed: [TabState]
    var favicons: [String: URL]

    init(spaces: [Space], activeSpace: UUID?, favorites: [Favorite], settings: PrismSettings, closed: [TabState], favicons: [String: URL]) {
        self.spaces = spaces; self.activeSpace = activeSpace; self.favorites = favorites
        self.settings = settings; self.closed = closed; self.favicons = favicons
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        spaces = try c.decode([Space].self, forKey: .spaces)
        activeSpace = try c.decodeIfPresent(UUID.self, forKey: .activeSpace)
        favorites = (try? c.decode([Favorite].self, forKey: .favorites)) ?? []
        settings = (try? c.decode(PrismSettings.self, forKey: .settings)) ?? PrismSettings()
        closed = (try? c.decode([TabState].self, forKey: .closed)) ?? []
        favicons = (try? c.decode([String: URL].self, forKey: .favicons)) ?? [:]
    }
}

extension PrismSettings {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let d = PrismSettings()
        appearance = (try? c.decode(Appearance.self, forKey: .appearance)) ?? d.appearance
        themeName = (try? c.decode(String.self, forKey: .themeName)) ?? d.themeName
        glass = (try? c.decode(GlassStyle.self, forKey: .glass)) ?? d.glass
        search = (try? c.decode(SearchEngine.self, forKey: .search)) ?? d.search
        openLinksInBackground = (try? c.decode(Bool.self, forKey: .openLinksInBackground)) ?? d.openLinksInBackground
        showSpectrum = (try? c.decode(Bool.self, forKey: .showSpectrum)) ?? d.showSpectrum
        shield = (try? c.decode(Bool.self, forKey: .shield)) ?? d.shield
        shieldOffHosts = (try? c.decode([String].self, forKey: .shieldOffHosts)) ?? d.shieldOffHosts
        readerTheme = (try? c.decode(String.self, forKey: .readerTheme)) ?? d.readerTheme
        readerSize = (try? c.decode(Int.self, forKey: .readerSize)) ?? d.readerSize
        readerPages = (try? c.decode(Bool.self, forKey: .readerPages)) ?? d.readerPages
    }
}

extension URL {
    /// "apple.com" for https://www.apple.com/iphone
    var displayHost: String {
        var h = host() ?? absoluteString
        if h.hasPrefix("www.") { h.removeFirst(4) }
        return h
    }
}
