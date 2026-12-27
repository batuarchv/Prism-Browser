import Foundation
import SwiftUI
import WebKit
import Observation

/// Spaces, tabs, favorites, history and settings, and the live pages behind the tabs.
@MainActor
@Observable
final class BrowserStore {
    static let shared = BrowserStore(screenshotScene: LaunchOptions.screenshotScene)

    var spaces: [Space] = []
    var activeSpaceID: UUID?
    var favorites: [Favorite] = []
    var settings = PrismSettings()
    var closed: [TabState] = []
    var favicons: [String: URL] = [:]
    var history: [HistoryEntry] = []
    var picks: [LearnedPick] = []
    let spectrum = Spectrum()
    /// A link being read in Lens, over the page.
    var lensURL: URL?
    /// The page shown in Reader.
    var readerSession: TabSession?
    /// The page tool that is on (Pick Color, Inspect Fonts, Save Image).
    var pageTool: PageToolState?
    var summarySession: TabSession?
    /// A file Prism just made, waiting in the share sheet.
    var sharedFile: URL?

    @ObservationIgnored private var sessions: [UUID: TabSession] = [:]
    @ObservationIgnored private var saveTask: Task<Void, Never>?
    @ObservationIgnored private let persist: Bool
    @ObservationIgnored private let privateStore = WKWebsiteDataStore.nonPersistent()

    /// The most pages kept in memory at once; older ones sleep (their history is kept).
    static let maxAwake = 6

    init(screenshotScene: String?) {
        persist = screenshotScene == nil
        if persist, let saved = Persistence.loadState() {
            spaces = saved.spaces
            activeSpaceID = saved.activeSpace
            favorites = saved.favorites
            settings = saved.settings
            closed = saved.closed
            favicons = saved.favicons
            history = Persistence.loadHistory()
            picks = Persistence.loadPicks()
        }
        if spaces.isEmpty { seed() }
        if activeSpaceID == nil || !spaces.contains(where: { $0.id == activeSpaceID }) { activeSpaceID = spaces.first?.id }
        if let scene = screenshotScene { ScreenshotScenes.prepare(scene, store: self) }
        Shield.shared.onReady = { [weak self] in self?.sessions.values.forEach { $0.refreshShield(reload: false) } }
        Shield.shared.prepare()
    }

    // MARK: Shield

    func shieldEnabled(for url: URL?) -> Bool {
        guard settings.shield else { return false }
        guard let host = url?.displayHost else { return true }
        return !settings.shieldOffHosts.contains(host)
    }

    func setShield(_ on: Bool, forHost host: String) {
        settings.shieldOffHosts.removeAll { $0 == host }
        if !on { settings.shieldOffHosts.append(host) }
        for s in sessions.values where s.url?.displayHost == host { s.refreshShield(reload: true) }
        scheduleSave()
    }

    func shieldSettingChanged() {
        for s in sessions.values { s.refreshShield(reload: false) }
    }

    /// A page for Lens or other glances: same space and sign-ins as the tab in front, but not a tab.
    func glanceSession(url: URL) -> TabSession {
        let space = activeSpace ?? spaces[0]
        return TabSession(id: UUID(), url: url, title: "", dataStore: dataStore(for: space), isPrivate: space.isPrivate, store: self)
    }

    private func seed() {
        spaces = [
            Space(name: T("Personal"), symbol: "sun.max", colorHex: "#386f9d"),
            Space(name: T("Work"), symbol: "briefcase", colorHex: "#805ba4"),
            Space(name: T("Private"), symbol: "eye.slash", colorHex: "#5e6570", isPrivate: true),
        ]
        favorites = [
            Favorite(url: URL(string: "https://www.apple.com")!, title: "Apple"),
            Favorite(url: URL(string: "https://github.com")!, title: "GitHub"),
            Favorite(url: URL(string: "https://www.youtube.com")!, title: "YouTube"),
            Favorite(url: URL(string: "https://en.wikipedia.org")!, title: "Wikipedia"),
        ]
    }

    // MARK: Lookups

    var theme: Theme { Theme(preset: ThemeLibrary.preset(named: settings.themeName)) }

    var activeSpaceIndex: Int? { spaces.firstIndex { $0.id == activeSpaceID } }
    var activeSpace: Space? { activeSpaceIndex.map { spaces[$0] } }

    var activeTab: TabState? {
        guard let space = activeSpace, let id = space.activeTab else { return nil }
        return space.tabs.first { $0.id == id }
    }

    var activeSession: TabSession? {
        guard let tab = activeTab, let space = activeSpace else { return nil }
        return session(for: tab, in: space)
    }

    func session(for tab: TabState, in space: Space) -> TabSession {
        if let s = sessions[tab.id] { return s }
        let s = TabSession(id: tab.id, url: tab.url, title: tab.title, dataStore: dataStore(for: space),
                           isPrivate: space.isPrivate, store: self)
        if persist, !space.isPrivate { s.interactionState = Persistence.loadInteraction(tab.id) }
        sessions[tab.id] = s
        return s
    }

    func existingSession(_ id: UUID) -> TabSession? { sessions[id] }

    private func dataStore(for space: Space) -> WKWebsiteDataStore {
        if space.isPrivate { return privateStore }
        if let profile = space.profile { return WKWebsiteDataStore(forIdentifier: profile) }
        return .default()
    }

    private func location(of tabID: UUID) -> (space: Int, tab: Int)? {
        for (si, s) in spaces.enumerated() { if let ti = s.tabs.firstIndex(where: { $0.id == tabID }) { return (si, ti) } }
        return nil
    }

    // MARK: Tabs

    /// A tab with no address shows the start page. With `background`, the current tab stays in front.
    @discardableResult
    func newTab(url: URL? = nil, background: Bool = false, inSpace spaceID: UUID? = nil) -> UUID? {
        guard let si = spaceID.flatMap({ id in spaces.firstIndex { $0.id == id } }) ?? activeSpaceIndex else { return nil }
        let tab = TabState(url: url, title: url?.displayHost ?? "")
        let insertAt = spaces[si].tabs.firstIndex { !$0.pinned } ?? spaces[si].tabs.count
        spaces[si].tabs.insert(tab, at: insertAt)
        if !background {
            spaces[si].activeTab = tab.id
            activeSpaceID = spaces[si].id
        } else if url != nil {
            Toast.show(T("Opened in background"), symbol: "square.on.square")
        }
        scheduleSave()
        return tab.id
    }

    /// window.open / target=_blank: a new tab right after the opener, in the opener's space.
    func openFromPage(configuration: WKWebViewConfiguration, opener: TabSession) -> WKWebView? {
        guard let loc = location(of: opener.id) else { return nil }
        let tab = TabState(url: nil, title: "")
        spaces[loc.space].tabs.insert(tab, at: loc.tab + 1)
        let s = TabSession(id: tab.id, opener: configuration, isPrivate: spaces[loc.space].isPrivate, store: self)
        sessions[tab.id] = s
        if !settings.openLinksInBackground { spaces[loc.space].activeTab = tab.id }
        scheduleSave()
        return s.webViewForOpener()
    }

    func select(tabID: UUID) {
        guard let loc = location(of: tabID) else { return }
        activeSpaceID = spaces[loc.space].id
        spaces[loc.space].activeTab = tabID
        spaces[loc.space].tabs[loc.tab].lastActive = Date()
        sessions[tabID]?.lastShown = Date()
        sleepIdleTabs()
        scheduleSave()
    }

    func close(tabID: UUID) {
        guard let loc = location(of: tabID) else { return }
        let tab = spaces[loc.space].tabs.remove(at: loc.tab)
        if !spaces[loc.space].isPrivate, tab.url != nil {
            closed.insert(tab, at: 0)
            if closed.count > 30 { closed.removeLast() }
        }
        if let s = sessions.removeValue(forKey: tabID) {
            s.webView?.removeFromSuperview()
        }
        Persistence.deleteInteraction(tabID)
        if spaces[loc.space].activeTab == tabID {
            // Back to the tab used before this one, never a fresh tab.
            let previous = spaces[loc.space].tabs.max { $0.lastActive < $1.lastActive }
            spaces[loc.space].activeTab = previous?.id
        }
        scheduleSave()
    }

    func reopenClosedTab() {
        guard !closed.isEmpty else { return }
        var tab = closed.removeFirst()
        tab.lastActive = Date()
        guard let si = activeSpaceIndex else { return }
        spaces[si].tabs.insert(tab, at: spaces[si].tabs.firstIndex { !$0.pinned } ?? spaces[si].tabs.count)
        spaces[si].activeTab = tab.id
        scheduleSave()
    }

    func togglePin(tabID: UUID) {
        guard let loc = location(of: tabID) else { return }
        var tab = spaces[loc.space].tabs.remove(at: loc.tab)
        tab.pinned.toggle()
        let pinnedCount = spaces[loc.space].tabs.filter(\.pinned).count
        spaces[loc.space].tabs.insert(tab, at: tab.pinned ? pinnedCount : pinnedCount)
        scheduleSave()
    }

    func duplicate(tabID: UUID) {
        guard let loc = location(of: tabID) else { return }
        newTab(url: spaces[loc.space].tabs[loc.tab].url, background: true, inSpace: spaces[loc.space].id)
    }

    func moveTab(_ tabID: UUID, to spaceID: UUID) {
        guard let loc = location(of: tabID), let target = spaces.firstIndex(where: { $0.id == spaceID }), target != loc.space else { return }
        let tab = spaces[loc.space].tabs.remove(at: loc.tab)
        if spaces[loc.space].activeTab == tabID {
            spaces[loc.space].activeTab = spaces[loc.space].tabs.max { $0.lastActive < $1.lastActive }?.id
        }
        // Another space may keep its own sign-ins, so the page is opened again in that space's store.
        if spaces[loc.space].profile != spaces[target].profile || spaces[loc.space].isPrivate != spaces[target].isPrivate,
           let s = sessions.removeValue(forKey: tabID) {
            s.webView?.removeFromSuperview()
        }
        spaces[target].tabs.insert(tab, at: spaces[target].tabs.firstIndex { !$0.pinned } ?? spaces[target].tabs.count)
        Toast.show(String(format: T("Moved to %@"), spaces[target].name), symbol: "arrow.right.square")
        scheduleSave()
    }

    func moveTabs(in spaceID: UUID, from: IndexSet, to: Int) {
        guard let si = spaces.firstIndex(where: { $0.id == spaceID }) else { return }
        spaces[si].tabs.move(fromOffsets: from, toOffset: to)
        scheduleSave()
    }

    func closeAllTabs(in spaceID: UUID) {
        guard let si = spaces.firstIndex(where: { $0.id == spaceID }) else { return }
        for tab in spaces[si].tabs where !tab.pinned { close(tabID: tab.id) }
    }

    /// Swiping the address bar: the next or previous tab of this space.
    func selectNeighbourTab(_ step: Int) {
        guard let space = activeSpace, let id = space.activeTab, let i = space.tabs.firstIndex(where: { $0.id == id }) else { return }
        let j = i + step
        guard space.tabs.indices.contains(j) else { return }
        select(tabID: space.tabs[j].id)
    }

    private func sleepIdleTabs() {
        let awake = sessions.values.filter { $0.isAwake && $0 !== activeSession }.sorted { $0.lastShown > $1.lastShown }
        for s in awake.dropFirst(Self.maxAwake - 1) { s.sleep() }
    }

    func handleMemoryWarning() {
        for s in sessions.values where s !== activeSession { s.sleep() }
    }

    // MARK: Spaces

    func selectSpace(_ id: UUID) {
        guard spaces.contains(where: { $0.id == id }) else { return }
        withAnimation(.snappy) { activeSpaceID = id }
        scheduleSave()
    }

    func selectNeighbourSpace(_ step: Int) {
        guard let i = activeSpaceIndex else { return }
        let j = i + step
        guard spaces.indices.contains(j) else { return }
        selectSpace(spaces[j].id)
    }

    @discardableResult
    func addSpace(name: String, symbol: String, colorHex: String, ownSignIns: Bool, isPrivate: Bool = false) -> UUID {
        let space = Space(name: name, symbol: symbol, colorHex: colorHex, isPrivate: isPrivate, profile: ownSignIns && !isPrivate ? UUID() : nil)
        spaces.append(space)
        selectSpace(space.id)
        return space.id
    }

    func updateSpace(_ space: Space) {
        guard let i = spaces.firstIndex(where: { $0.id == space.id }) else { return }
        spaces[i].name = space.name
        spaces[i].symbol = space.symbol
        spaces[i].colorHex = space.colorHex
        scheduleSave()
    }

    func deleteSpace(_ id: UUID) {
        guard spaces.count > 1, let i = spaces.firstIndex(where: { $0.id == id }) else { return }
        for tab in spaces[i].tabs { sessions.removeValue(forKey: tab.id)?.webView?.removeFromSuperview() }
        let profile = spaces[i].profile
        spaces.remove(at: i)
        if activeSpaceID == id { activeSpaceID = spaces[max(0, i - 1)].id }
        if let profile { WKWebsiteDataStore.remove(forIdentifier: profile) { _ in } }
        scheduleSave()
    }

    // MARK: Navigation

    /// Address or search: what Beam and the start page send.
    func open(_ text: String, newTab forceNew: Bool = false) {
        let input = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !input.isEmpty else { return }
        let url = URLResolver.url(from: input) ?? settings.search.url(for: input)
        open(url, newTab: forceNew, typed: true)
    }

    func open(_ url: URL, newTab forceNew: Bool = false, typed: Bool = false) {
        if typed, let i = history.firstIndex(where: { $0.url == url }) { history[i].typed += 1 }
        if forceNew || activeTab == nil {
            newTab(url: url)
        }
        guard let session = activeSession else { return }
        session.load(url)
        if let loc = location(of: session.id) { spaces[loc.space].tabs[loc.tab].url = url }
        scheduleSave()
    }

    func tabChanged(_ session: TabSession) {
        guard let loc = location(of: session.id) else { return }
        if spaces[loc.space].tabs[loc.tab].url != session.url || spaces[loc.space].tabs[loc.tab].title != session.title {
            spaces[loc.space].tabs[loc.tab].url = session.url
            spaces[loc.space].tabs[loc.tab].title = session.title
            scheduleSave()
        }
    }

    func pageFinished(_ session: TabSession) {
        guard !session.isPrivate, let url = session.url, ["http", "https"].contains(url.scheme ?? "") else { return }
        recordVisit(url: url, title: session.title)
        spectrum.visited(url: url, title: session.title)
    }

    // MARK: History and learned picks

    private func recordVisit(url: URL, title: String) {
        if let i = history.firstIndex(where: { $0.url == url }) {
            history[i].visits += 1
            history[i].lastVisit = Date()
            if !title.isEmpty { history[i].title = title }
        } else {
            history.append(HistoryEntry(url: url, title: title, visits: 1, lastVisit: Date()))
            if history.count > 5000 {
                history.sort { $0.lastVisit > $1.lastVisit }
                history.removeLast(history.count - 5000)
            }
        }
        scheduleSave()
    }

    func learn(query: String, url: URL) {
        let q = query.lowercased().trimmingCharacters(in: .whitespaces)
        guard q.count >= 1, !(activeSpace?.isPrivate ?? false) else { return }
        if let i = picks.firstIndex(where: { $0.query == q && $0.url == url }) {
            picks[i].count += 1
            picks[i].last = Date()
        } else {
            picks.append(LearnedPick(query: q, url: url, count: 1, last: Date()))
            if picks.count > 800 { picks.sort { $0.last > $1.last }; picks.removeLast(picks.count - 800) }
        }
        scheduleSave()
    }

    func clearHistory() {
        history.removeAll()
        picks.removeAll()
        closed.removeAll()
        spectrum.clear()
        scheduleSave()
    }

    func clearWebsiteData() async {
        let all = WKWebsiteDataStore.allWebsiteDataTypes()
        await WKWebsiteDataStore.default().removeData(ofTypes: all, modifiedSince: .distantPast)
        for space in spaces { if let p = space.profile { await WKWebsiteDataStore(forIdentifier: p).removeData(ofTypes: all, modifiedSince: .distantPast) } }
    }

    // MARK: Favorites

    func addFavorite(url: URL, title: String) {
        guard !favorites.contains(where: { $0.url == url }) else { return }
        favorites.append(Favorite(url: url, title: title.isEmpty ? url.displayHost : title))
        Toast.show(T("Added to Favorites"), symbol: "star.fill")
        scheduleSave()
    }

    func removeFavorite(_ id: UUID) {
        favorites.removeAll { $0.id == id }
        scheduleSave()
    }

    func moveFavorites(from: IndexSet, to: Int) {
        favorites.move(fromOffsets: from, toOffset: to)
        scheduleSave()
    }

    func setFavicon(_ url: URL, for host: String) {
        guard favicons[host] != url else { return }
        favicons[host] = url
        scheduleSave()
    }

    func favicon(for url: URL?) -> URL? {
        guard let host = url?.host() else { return nil }
        return favicons[host]
    }

    // MARK: Links from outside (prism://, shared links)

    func handleOpenURL(_ url: URL) {
        if url.scheme == "http" || url.scheme == "https" { open(url, newTab: true); return }
        guard url.scheme == "prism", let comps = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return }
        let item = { (name: String) in comps.queryItems?.first { $0.name == name }?.value }
        switch url.host() {
        case "open": if let s = item("url"), let u = URLResolver.url(from: s) { open(u, newTab: true) }
        case "search": if let q = item("q") { open(settings.search.url(for: q), newTab: true) }
        case "tab": newTab()
        case "space": if let name = item("name"), let s = spaces.first(where: { $0.name.lowercased() == name.lowercased() }) { selectSpace(s.id) }
        default: break
        }
    }

    // MARK: Saving

    func scheduleSave() {
        guard persist else { return }
        saveTask?.cancel()
        saveTask = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(700))
            guard !Task.isCancelled else { return }
            self?.saveNow()
        }
    }

    func saveNow() {
        guard persist else { return }
        // Private tabs are never written to disk.
        let kept = spaces.map { s -> Space in var c = s; if c.isPrivate { c.tabs = []; c.activeTab = nil }; return c }
        Persistence.saveState(SavedState(spaces: kept, activeSpace: activeSpaceID, favorites: favorites, settings: settings,
                                         closed: closed, favicons: favicons))
        Persistence.saveHistory(history)
        Persistence.savePicks(picks)
        for space in spaces where !space.isPrivate {
            for tab in space.tabs { if let data = sessions[tab.id]?.savedInteractionState() { Persistence.saveInteraction(data, for: tab.id) } }
        }
        spectrum.save()
    }
}

/// Typed text → an address, when it reads as one.
enum URLResolver {
    static func url(from input: String) -> URL? {
        let s = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !s.isEmpty, !s.contains(" ") else { return nil }
        if let u = URL(string: s), let scheme = u.scheme?.lowercased(), ["http", "https", "about", "file", "data"].contains(scheme) { return u }
        if s.hasPrefix("localhost") || s.range(of: #"^\d{1,3}(\.\d{1,3}){3}(:\d+)?(/.*)?$"#, options: .regularExpression) != nil {
            return URL(string: "http://" + s)
        }
        // something.tld[/path] with a letter-only top-level domain of two or more letters
        if s.range(of: #"^[\p{L}\d-]+(\.[\p{L}\d-]+)*\.[\p{L}]{2,}(:\d+)?([/?#].*)?$"#, options: .regularExpression) != nil {
            return URL(string: "https://" + s)
        }
        return nil
    }
}
