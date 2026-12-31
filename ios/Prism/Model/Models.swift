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

/// A bookmark, in the Mac app's own shape so both can keep one list. Favorites are the ones with `favorite` on.
struct Bookmark: Codable, Identifiable, Hashable {
    var id = UUID().uuidString.lowercased()
    var url: URL
    var title: String
    var folder = ""
    var favorite = true
    /// The Mac's record as it came, so fields the phone doesn't know (a custom icon) and the exact address go back unchanged.
    var record: String?
    /// One of the sites Prism starts with. These stay on the phone and leave when real favorites arrive.
    var starter: Bool?
}

/// A space is a room for one part of the day: its own tabs, colour and, if chosen, its own sign-ins.
struct Space: Codable, Identifiable, Hashable {
    var id = UUID()
    var name: String
    var symbol: String
    var colorHex: String
    var isPrivate = false
    /// Time here counts as making in Spectrum, without a focus timer.
    var making: Bool?
    /// Own cookies and site data (`Profile.store`). nil = the shared ones.
    var profile: UUID?
    /// The id it has on both devices.
    var wire: String?
    /// The Mac knows it: one made there later with the same name is another space.
    var met: Bool?
    /// The colour as the Mac has it (its theme's, or a preset by name) and what the phone shows for it. Sent back as it came until the person picks another.
    var macColor: String?
    var macHex: String?
    var tabs: [TabState] = []
    /// The tab in front. In Split View it is one of the two, and choosing any other tab puts it in that one's place.
    var activeTab: UUID? { didSet { if let split, let activeTab { self.split = split.following(activeTab) } else if activeTab == nil { split = nil } } }
    /// Two of this space's tabs side by side, on a wide screen: an open iPhone Duo or an iPad.
    var split: SplitPair?
}

/// Two tabs side by side. Which one is in front is the space's `activeTab`; the bar belongs to that one.
struct SplitPair: Codable, Hashable {
    var leading: UUID
    var trailing: UUID
    /// How much of the width (or the height, stacked) the leading page has.
    var share: Double = 0.5
    /// The leading page was in front last, so a tab chosen from elsewhere takes its place.
    var leadingFront = false

    func contains(_ id: UUID) -> Bool { id == leading || id == trailing }
    func other(than id: UUID) -> UUID { id == leading ? trailing : leading }

    func following(_ front: UUID) -> SplitPair {
        var next = self
        if front == leading { next.leadingFront = true } else if front == trailing { next.leadingFront = false }
        else if leadingFront { next.leading = front } else { next.trailing = front }
        return next
    }

    /// The divider rests at a third, half or two thirds; much further and one page has the screen to itself.
    static let rests: [Double] = [1.0 / 3, 0.5, 2.0 / 3]
    static let least = 0.24
}

/// Sign-ins and site data that some spaces have for themselves, named as on the Mac. Shown only where a space is edited.
struct Profile: Codable, Identifiable, Hashable {
    /// The same on the Mac.
    var id = "p-" + String(UUID().uuidString.lowercased().filter { $0 != "-" }.prefix(12))
    var name: String
    /// Where WebKit keeps its data on this phone.
    var store = UUID()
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

/// How much Prism moves: springs and spectral light, or quiet fades.
enum MotionLevel: String, Codable, CaseIterable, Identifiable {
    case lively, calm
    var id: String { rawValue }
    var label: String { self == .lively ? T("Lively") : T("Calm") }
}

/// Safari's "Close Tabs": tabs not looked at for this long close by themselves (pinned ones never do).
enum AutoClose: String, Codable, CaseIterable, Identifiable {
    case never, day, week, month
    var id: String { rawValue }
    var label: String {
        switch self { case .never: T("Manually"); case .day: T("After One Day"); case .week: T("After One Week"); case .month: T("After One Month") }
    }
    var seconds: TimeInterval? {
        switch self { case .never: nil; case .day: 86_400; case .week: 7 * 86_400; case .month: 30 * 86_400 }
    }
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
    /// The Mac's Glass slider: 0 very clear, 1 almost solid.
    var glassLevel: Double = 0.5
    /// How strongly the open site's colour lights the sidebar, 0 off (the Mac's page light level).
    var pageLight: Double = 0.6
    /// The theme's accent, or one of the palette's.
    var accentHex: String?
    var motion: MotionLevel = .lively
    /// A sweep of spectral light round the glass when the sidebar, Beam or a panel opens.
    var spectralEdges = true
    /// Pages kept in memory at once; older ones sleep.
    var awakeTabs = 6
    var closeTabs: AutoClose = .never
    var startFavorites = true
    var startFrequent = true
    var search: SearchEngine = .google
    var openLinksInBackground = false
    var showSpectrum = true
    var shield = true
    var shieldOffHosts: [String] = []
    var readerTheme = "original"
    var readerSize = 19
    var readerPages = true
    var haptics = true
    /// Which thumb holds the phone: the … button and Back trade places.
    var leftHanded = false
    var shrinkBar = true
    var pullToRefresh = true
    var twoFingerSpaces = true
    var pinchOverview = true
    var handoff = true
    var assistant = AssistantKind.apple
    /// Text size per site, 1 = as the site made it.
    var zoom: [String: Double] = [:]
}

/// Everything saved to disk in one file. New fields must be optional or have defaults in `init(from:)`.
struct SavedState: Codable {
    var spaces: [Space]
    var activeSpace: UUID?
    var bookmarks: [Bookmark]
    var folders: [String]
    var settings: PrismSettings
    var closed: [TabState]
    var favicons: [String: URL]
    var profiles: [Profile]

    init(spaces: [Space], activeSpace: UUID?, bookmarks: [Bookmark], folders: [String], settings: PrismSettings, closed: [TabState], favicons: [String: URL], profiles: [Profile]) {
        self.spaces = spaces; self.activeSpace = activeSpace; self.bookmarks = bookmarks; self.folders = folders
        self.settings = settings; self.closed = closed; self.favicons = favicons; self.profiles = profiles
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        spaces = try c.decode([Space].self, forKey: .spaces)
        activeSpace = try c.decodeIfPresent(UUID.self, forKey: .activeSpace)
        bookmarks = (try? c.decode([Bookmark].self, forKey: .bookmarks)) ?? []
        folders = (try? c.decode([String].self, forKey: .folders)) ?? []
        settings = (try? c.decode(PrismSettings.self, forKey: .settings)) ?? PrismSettings()
        closed = (try? c.decode([TabState].self, forKey: .closed)) ?? []
        favicons = (try? c.decode([String: URL].self, forKey: .favicons)) ?? [:]
        profiles = (try? c.decode([Profile].self, forKey: .profiles)) ?? []
    }
}

extension PrismSettings {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let d = PrismSettings()
        appearance = (try? c.decode(Appearance.self, forKey: .appearance)) ?? d.appearance
        themeName = (try? c.decode(String.self, forKey: .themeName)) ?? d.themeName
        glass = (try? c.decode(GlassStyle.self, forKey: .glass)) ?? d.glass
        glassLevel = (try? c.decode(Double.self, forKey: .glassLevel)) ?? d.glassLevel
        pageLight = (try? c.decode(Double.self, forKey: .pageLight)) ?? d.pageLight
        accentHex = try? c.decodeIfPresent(String.self, forKey: .accentHex)
        motion = (try? c.decode(MotionLevel.self, forKey: .motion)) ?? d.motion
        spectralEdges = (try? c.decode(Bool.self, forKey: .spectralEdges)) ?? d.spectralEdges
        awakeTabs = (try? c.decode(Int.self, forKey: .awakeTabs)) ?? d.awakeTabs
        closeTabs = (try? c.decode(AutoClose.self, forKey: .closeTabs)) ?? d.closeTabs
        startFavorites = (try? c.decode(Bool.self, forKey: .startFavorites)) ?? d.startFavorites
        startFrequent = (try? c.decode(Bool.self, forKey: .startFrequent)) ?? d.startFrequent
        search = (try? c.decode(SearchEngine.self, forKey: .search)) ?? d.search
        openLinksInBackground = (try? c.decode(Bool.self, forKey: .openLinksInBackground)) ?? d.openLinksInBackground
        showSpectrum = (try? c.decode(Bool.self, forKey: .showSpectrum)) ?? d.showSpectrum
        shield = (try? c.decode(Bool.self, forKey: .shield)) ?? d.shield
        shieldOffHosts = (try? c.decode([String].self, forKey: .shieldOffHosts)) ?? d.shieldOffHosts
        readerTheme = (try? c.decode(String.self, forKey: .readerTheme)) ?? d.readerTheme
        readerSize = (try? c.decode(Int.self, forKey: .readerSize)) ?? d.readerSize
        readerPages = (try? c.decode(Bool.self, forKey: .readerPages)) ?? d.readerPages
        haptics = (try? c.decode(Bool.self, forKey: .haptics)) ?? d.haptics
        leftHanded = (try? c.decode(Bool.self, forKey: .leftHanded)) ?? d.leftHanded
        shrinkBar = (try? c.decode(Bool.self, forKey: .shrinkBar)) ?? d.shrinkBar
        pullToRefresh = (try? c.decode(Bool.self, forKey: .pullToRefresh)) ?? d.pullToRefresh
        twoFingerSpaces = (try? c.decode(Bool.self, forKey: .twoFingerSpaces)) ?? d.twoFingerSpaces
        pinchOverview = (try? c.decode(Bool.self, forKey: .pinchOverview)) ?? d.pinchOverview
        handoff = (try? c.decode(Bool.self, forKey: .handoff)) ?? d.handoff
        assistant = (try? c.decode(AssistantKind.self, forKey: .assistant)) ?? d.assistant
        zoom = (try? c.decode([String: Double].self, forKey: .zoom)) ?? d.zoom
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
