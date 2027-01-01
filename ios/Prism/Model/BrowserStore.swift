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
    var profiles: [Profile] = []
    var activeSpaceID: UUID?
    var bookmarks: [Bookmark] = []
    var folders: [String] = []
    var favorites: [Bookmark] { bookmarks.filter(\.favorite) }
    var settings = PrismSettings()
    var closed: [TabState] = []
    var favicons: [String: URL] = [:]
    var history: [HistoryEntry] = []
    var picks: [LearnedPick] = []
    let spectrum: Spectrum
    let mac = MacSync()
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
    /// In front at the last save.
    @ObservationIgnored private var usedTabs: Set<UUID> = []
    @ObservationIgnored private let persist: Bool
    @ObservationIgnored private let privateStore = WKWebsiteDataStore.nonPersistent()

    init(screenshotScene: String?) {
        persist = screenshotScene == nil
        spectrum = Spectrum(sample: screenshotScene == nil ? nil : ScreenshotScenes.day)
        if persist, let saved = Persistence.loadState() {
            spaces = saved.spaces
            activeSpaceID = saved.activeSpace
            bookmarks = saved.bookmarks
            folders = saved.folders
            settings = saved.settings
            closed = saved.closed
            favicons = saved.favicons
            profiles = saved.profiles
            nameOldProfiles()
            history = Persistence.loadHistory()
            picks = Persistence.loadPicks()
        }
        if spaces.isEmpty { seed() }
        Space.name(&spaces)
        if activeSpaceID == nil || !spaces.contains(where: { $0.id == activeSpaceID }) { activeSpaceID = spaces.first?.id }
        if let scene = screenshotScene { ScreenshotScenes.prepare(scene, store: self) }
        Shield.shared.onReady = { [weak self] in self?.sessions.values.forEach { $0.refreshShield(reload: false) } }
        Shield.shared.prepare()
        makingSpacesChanged()
        if persist { mac.start(store: self) }
    }

    func makingSpacesChanged() {
        spectrum.setSpaces(making: spaces.filter { $0.making == true }.map(\.id.uuidString), names: Dictionary(spaces.map { ($0.id.uuidString, $0.name) }, uniquingKeysWith: { a, _ in a }))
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

    func refreshSettingChanged() {
        for s in sessions.values { s.installRefresh() }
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
            Space(id: persist ? UUID() : ScreenshotScenes.space, name: T("Personal"), symbol: "sun.max", colorHex: "#386f9d"),
            Space(name: T("Work"), symbol: "briefcase", colorHex: "#805ba4"),
            Space(name: T("Private"), symbol: "eye.slash", colorHex: "#5e6570", isPrivate: true),
        ]
        bookmarks = [
            Bookmark(url: URL(string: "https://www.apple.com/")!, title: "Apple", starter: true),
            Bookmark(url: URL(string: "https://github.com/")!, title: "GitHub", starter: true),
            Bookmark(url: URL(string: "https://www.youtube.com/")!, title: "YouTube", starter: true),
            Bookmark(url: URL(string: "https://www.wikipedia.org/")!, title: "Wikipedia", starter: true),
        ]
    }

    // MARK: Lookups

    var theme: Theme { Theme(preset: ThemeLibrary.preset(named: settings.themeName), accentHex: settings.accentHex) }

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
        if persist, !space.isPrivate {
            s.interactionState = Persistence.loadInteraction(tab.id)
            s.picture = picture(of: tab)
        }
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
        // The tabs either side are a swipe away on the address bar: have their pictures ready.
        for step in [-1, 1] { if let near = neighbourTab(step) { loadPicture(near.id) } }
        noteFront()
        scheduleSave()
    }

    // MARK: What is in front, for Spectrum

    private var front: (url: URL?, space: String, title: String) {
        guard let space = activeSpace, !space.isPrivate else { return (nil, Spectrum.privateSpace, "") }
        return (activeTab?.url, space.id.uuidString, activeTab?.title ?? "")
    }

    func noteFront() {
        let f = front
        spectrum.presence(url: f.url, space: f.space, title: f.title)
    }

    func appIsInFront(_ on: Bool) {
        let f = front
        spectrum.window(on, url: f.url, space: f.space, title: f.title)
        mac.inFront(on)
        if on { closeOldTabs() }
    }

    /// Settings → Tabs → Close Tabs: tabs not looked at for that long close by themselves, as in Safari. Pinned tabs,
    /// the tab in front and Private's tabs (erased anyway) stay. They can still be reopened from Recently Closed.
    func closeOldTabs(now: Date = Date()) {
        guard let age = settings.closeTabs.seconds else { return }
        let old = spaces.filter { !$0.isPrivate }.flatMap { space in
            space.tabs.filter { !$0.pinned && $0.id != space.activeTab && now.timeIntervalSince($0.lastActive) > age }.map(\.id)
        }
        for id in old { close(tabID: id) }
    }

    /// Opens the tabs a moment of the day had, asleep, leaving out what is already open.
    func bringBack(_ tabs: [SpectrumMoment.Tab]) {
        var count = 0
        for tab in tabs.reversed() {
            guard let url = URL(string: tab.url), let si = spaces.firstIndex(where: { $0.id.uuidString == tab.space }) ?? activeSpaceIndex,
                  !spaces[si].isPrivate, !spaces[si].tabs.contains(where: { $0.url == url }) else { continue }
            spaces[si].tabs.insert(TabState(url: url, title: tab.title), at: spaces[si].tabs.firstIndex { !$0.pinned } ?? spaces[si].tabs.count)
            count += 1
        }
        Toast.show(count == 0 ? T("These tabs are already open") : TF("{n} tabs are back", ["n": "\(count)"]), symbol: "square.on.square")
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
            if PageTranslator.shared.isOn(s) { PageTranslator.shared.restore() }
            s.webView?.removeFromSuperview()
        }
        Persistence.deleteInteraction(tabID)
        if let pair = spaces[loc.space].split, pair.contains(tabID) {
            // The page beside it gets the whole screen.
            spaces[loc.space].split = nil
            if spaces[loc.space].activeTab == tabID { spaces[loc.space].activeTab = pair.other(than: tabID) }
        }
        if spaces[loc.space].activeTab == tabID {
            // Back to the tab used before this one, never a fresh tab.
            let previous = spaces[loc.space].tabs.max { $0.lastActive < $1.lastActive }
            spaces[loc.space].activeTab = previous?.id
            noteFront()
        }
        scheduleSave()
    }

    func reopenClosedTab(_ id: UUID? = nil) {
        guard !closed.isEmpty else { return }
        var tab = closed.remove(at: closed.firstIndex { $0.id == id } ?? 0)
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
        if let pair = spaces[loc.space].split, pair.contains(tabID) {
            spaces[loc.space].split = nil
            if spaces[loc.space].activeTab == tabID { spaces[loc.space].activeTab = pair.other(than: tabID) }
        }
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

    func closeOtherTabs(than id: UUID, in spaceID: UUID) {
        guard let space = spaces.first(where: { $0.id == spaceID }) else { return }
        for tab in space.tabs where !tab.pinned && tab.id != id { close(tabID: tab.id) }
    }

    /// Closes every tab of the space but the pinned ones, as Safari's Close All Tabs. They stay in Recently Closed.
    func closeAllTabs(in spaceID: UUID) {
        guard let space = spaces.first(where: { $0.id == spaceID }) else { return }
        for tab in space.tabs where !tab.pinned { close(tabID: tab.id) }
    }

    /// Favorites go to their tab when it is open in this space already, as on the Mac.
    func openOrSwitch(_ url: URL) {
        if let tab = activeSpace?.tabs.first(where: { $0.url == url }) { select(tabID: tab.id) } else { open(url, newTab: true) }
    }

    func startFocus(_ minutes: Int) {
        spectrum.startFocus(minutes, host: activeSpace?.isPrivate == true ? "" : activeSession?.url?.displayHost ?? "", space: activeSpaceID?.uuidString ?? "")
    }

    /// The next (1) or previous (-1) tab of this space, for swiping the address bar.
    func neighbourTab(_ step: Int) -> TabState? {
        guard let space = activeSpace, let id = space.activeTab, let i = space.tabs.firstIndex(where: { $0.id == id }) else { return nil }
        return space.tabs.indices.contains(i + step) ? space.tabs[i + step] : nil
    }

    func selectNeighbourTab(_ step: Int) {
        if let tab = neighbourTab(step) { select(tabID: tab.id) }
    }

    /// The tab's last look: from memory, or from the last launch. A picture on disk is read and decoded off the main
    /// thread (doing it inside a view's body made the overview and a swipe to the next tab stutter); it shows a moment
    /// later, when `picturesLoaded` changes.
    func picture(of tab: TabState) -> UIImage? {
        _ = picturesLoaded
        if let live = sessions[tab.id]?.picture { return live }
        guard persist else { return nil }
        if let kept = pictures.object(forKey: tab.id as NSUUID) { return kept }
        loadPicture(tab.id)
        return nil
    }

    /// Reads a tab's picture from disk in the background, ready to draw.
    func loadPicture(_ id: UUID) {
        guard persist, !unpictured.contains(id), sessions[id]?.picture == nil, pictures.object(forKey: id as NSUUID) == nil, !loadingPictures.contains(id) else { return }
        loadingPictures.insert(id)
        Task.detached(priority: .userInitiated) { [weak self] in
            let image = Persistence.loadPicture(id).flatMap(UIImage.init(data:))?.preparingForDisplay()
            await MainActor.run {
                guard let self else { return }
                self.loadingPictures.remove(id)
                guard let image else { self.unpictured.insert(id); return }
                self.pictures.setObject(image, forKey: id as NSUUID)
                self.picturesLoaded += 1
            }
        }
    }

    /// Counts pictures read from disk, so views showing one draw again.
    private(set) var picturesLoaded = 0
    @ObservationIgnored private var loadingPictures: Set<UUID> = []
    /// Tabs with no picture on disk, so a moving finger doesn't ask for one again on every frame.
    @ObservationIgnored private var unpictured: Set<UUID> = []

    @ObservationIgnored private let pictures: NSCache<NSUUID, UIImage> = {
        let cache = NSCache<NSUUID, UIImage>()
        cache.countLimit = 40
        return cache
    }()

    func pictureTaken(_ image: UIImage, of session: TabSession) {
        guard persist, !session.isPrivate else { return }
        let id = session.id
        unpictured.remove(id)
        Task.detached(priority: .utility) {
            if let data = image.jpegData(compressionQuality: 0.6) { Persistence.savePicture(data, for: id) }
        }
    }

    private func sleepIdleTabs() {
        let beside = besideSession
        let awake = sessions.values.filter { $0.isAwake && $0 !== activeSession && $0 !== beside }.sorted { $0.lastShown > $1.lastShown }
        let limit = min(12, max(2, settings.awakeTabs))
        for s in awake.dropFirst(limit - 1) { s.sleep() }
    }

    func handleMemoryWarning() {
        Warmup.shared.release()
        let beside = besideSession
        for s in sessions.values where s !== activeSession && s !== beside { s.sleep() }
    }

    // MARK: Split View

    /// The two tabs side by side in this space, leading first, while both are still open.
    var splitTabs: (leading: TabState, trailing: TabState)? {
        guard let space = activeSpace, let pair = space.split, let front = space.activeTab, pair.contains(front),
              let a = space.tabs.first(where: { $0.id == pair.leading }), let b = space.tabs.first(where: { $0.id == pair.trailing }) else { return nil }
        return (a, b)
    }

    /// The page beside the one in front, in Split View. It stays awake like the one in front.
    var besideSession: TabSession? {
        guard let space = activeSpace, let pair = space.split, let front = space.activeTab, pair.contains(front),
              let tab = space.tabs.first(where: { $0.id == pair.other(than: front) }) else { return nil }
        return session(for: tab, in: space)
    }

    /// The tab in front gets a page beside it: `tabID`, or the tab used before it, or a new one when there is none.
    /// The new page goes on the side the person reaches for (`leading` puts it first) and comes to the front.
    func openSplit(with tabID: UUID? = nil, leading: Bool = false) {
        guard let si = activeSpaceIndex, let front = spaces[si].activeTab else { return }
        var other = tabID.flatMap { id in id == front ? nil : spaces[si].tabs.first { $0.id == id }?.id }
        if tabID == nil {
            other = spaces[si].tabs.filter { $0.id != front }.max { $0.lastActive < $1.lastActive }?.id
        }
        let isNew = other == nil
        let beside = other ?? UUID()
        if isNew {
            let tab = TabState(id: beside, url: nil, title: "")
            let at = (spaces[si].tabs.firstIndex { $0.id == front } ?? spaces[si].tabs.count - 1) + 1
            spaces[si].tabs.insert(tab, at: min(at, spaces[si].tabs.count))
        }
        let share = spaces[si].split?.share ?? 0.5
        spaces[si].split = SplitPair(leading: leading ? beside : front, trailing: leading ? front : beside, share: share, leadingFront: leading)
        select(tabID: beside)
        if isNew { BrowserUI.shared.openBeam() }
    }

    func closeSplit(keep: UUID? = nil) {
        guard let si = activeSpaceIndex, let pair = spaces[si].split else { return }
        let kept = keep ?? spaces[si].activeTab ?? pair.leading
        spaces[si].split = nil
        if spaces[si].activeTab != kept { select(tabID: kept) }
        scheduleSave()
    }

    func swapSplit() {
        guard let si = activeSpaceIndex, var pair = spaces[si].split else { return }
        (pair.leading, pair.trailing) = (pair.trailing, pair.leading)
        pair.share = 1 - pair.share
        pair.leadingFront.toggle()
        spaces[si].split = pair
        scheduleSave()
    }

    func setSplitShare(_ share: Double) {
        guard let si = activeSpaceIndex, spaces[si].split != nil else { return }
        spaces[si].split?.share = min(1 - SplitPair.least, max(SplitPair.least, share))
        scheduleSave()
    }

    // MARK: Spaces

    func selectSpace(_ id: UUID, animated: Bool = true) {
        guard spaces.contains(where: { $0.id == id }) else { return }
        guard id != activeSpaceID else { return }
        if animated { withAnimation(.snappy) { activeSpaceID = id } } else { activeSpaceID = id }
        noteFront()
        scheduleSave()
    }

    @discardableResult
    func addSpace(_ space: Space) -> UUID {
        spaces.append(space)
        spaces[spaces.count - 1].wire = space.syncID
        placesChanged()
        selectSpace(space.id)
        return space.id
    }

    func updateSpace(_ space: Space) {
        guard let i = spaces.firstIndex(where: { $0.id == space.id }) else { return }
        spaces[i].name = space.name
        spaces[i].symbol = space.symbol
        spaces[i].colorHex = space.colorHex
        spaces[i].making = space.making
        useProfile(space.profile, in: i)
        placesChanged()
    }

    func deleteSpace(_ id: UUID) {
        guard spaces.count > 1, let i = spaces.firstIndex(where: { $0.id == id }) else { return }
        if !spaces[i].isPrivate { MacDirect.shared.deleted("spaces", [["id": spaces[i].syncID]]) }
        putAway(spaces[i].tabs)
        spaces.remove(at: i)
        if activeSpaceID == id { activeSpaceID = spaces[max(0, i - 1)].id }
        placesChanged()
    }

    private func placesChanged() {
        makingSpacesChanged()
        scheduleSave()
        MacDirect.shared.changed()
    }

    /// Their pages are opened again when they are next looked at.
    private func putAway(_ tabs: [TabState]) {
        for tab in tabs { sessions.removeValue(forKey: tab.id)?.webView?.removeFromSuperview() }
    }

    // MARK: Profiles

    func addProfile(name: String) -> Profile {
        let profile = Profile(name: name)
        profiles.append(profile)
        return profile
    }

    /// Its spaces go on with the shared sign-ins; its own are erased.
    func deleteProfile(_ store: UUID) {
        guard let profile = profiles.first(where: { $0.store == store }) else { return }
        MacDirect.shared.deleted("profiles", [["id": profile.id]])
        erase(profile)
        placesChanged()
    }

    private func erase(_ profile: Profile) {
        for i in spaces.indices where spaces[i].profile == profile.store { useProfile(nil, in: i) }
        profiles.removeAll { $0.id == profile.id }
        // WebKit only lets go of a store once its last page is gone.
        Task {
            try? await Task.sleep(for: .seconds(1))
            await WKWebsiteDataStore(forIdentifier: profile.store).removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast)
            WKWebsiteDataStore.remove(forIdentifier: profile.store) { _ in }
        }
    }

    /// A page can't change its sign-ins while it is open.
    private func useProfile(_ profile: UUID?, in i: Int) {
        guard spaces[i].profile != profile, !spaces[i].isPrivate else { return }
        spaces[i].profile = profile
        putAway(spaces[i].tabs)
    }

    /// Before 1.0 a space's own sign-ins had no name.
    private func nameOldProfiles() {
        for space in spaces { if let own = space.profile, !profiles.contains(where: { $0.store == own }) { profiles.append(Profile(name: space.name, store: own)) } }
    }

    // MARK: Spaces and profiles with the Mac

    func takeProfiles(_ rows: [MacDirect.Row], gone: Set<String>) {
        for profile in profiles where gone.contains(profile.id) { erase(profile) }
        for row in rows {
            guard let id = row["id"] as? String, let name = row["name"] as? String else { continue }
            if let i = profiles.firstIndex(where: { $0.id == id }) { profiles[i].name = name } else { profiles.append(Profile(id: id, name: name)) }
        }
        scheduleSave()
    }

    /// Tabs stay each device's own, so a space from the Mac starts empty, and one deleted there leaves its tabs to the first space.
    func takeSpaces(_ rows: [MacDirect.Row], gone: Set<String>) {
        for row in rows {
            guard let id = row["id"] as? String, let name = row["name"] as? String else { continue }
            let shown = Space.starters[id] == name ? T(name) : name
            var i = spaces.firstIndex { !$0.isPrivate && $0.syncID == id }
            if i == nil, let same = spaces.firstIndex(where: { !$0.isPrivate && $0.met == nil && $0.name.localizedCaseInsensitiveCompare(shown) == .orderedSame }) {
                // Made on both before they met: one space, under the Mac's id.
                MacDirect.shared.deleted("spaces", [["id": spaces[same].syncID]])
                i = same
            }
            let at = i ?? spaces.firstIndex(where: \.isPrivate) ?? spaces.count
            if i == nil { spaces.insert(Space(name: shown, symbol: "star", colorHex: SpaceColors.all[0]), at: at) }
            spaces[at].wire = id
            spaces[at].name = shown
            spaces[at].making = row["making"] as? Bool == true ? true : nil
            spaces[at].take(icon: row["icon"] as? String ?? "", color: row["color"] as? String ?? "")
            useProfile((row["profile"] as? String).flatMap { id in profiles.first { $0.id == id }?.store }, in: at)
        }
        for i in spaces.indices { spaces[i].met = true }
        for id in gone {
            guard let i = spaces.firstIndex(where: { !$0.isPrivate && $0.syncID == id }), let heir = spaces.indices.first(where: { $0 != i && !spaces[$0].isPrivate }) else { continue }
            let left = spaces[i]
            if left.profile != spaces[heir].profile { putAway(left.tabs) }
            spaces[heir].tabs += left.tabs
            if spaces[heir].activeTab == nil { spaces[heir].activeTab = left.activeTab }
            if activeSpaceID == left.id { activeSpaceID = spaces[heir].id }
            spaces.remove(at: i)
        }
        makingSpacesChanged()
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
            if session.id == activeTab?.id { noteFront() }
            scheduleSave()
        }
    }

    func pageFinished(_ session: TabSession) {
        guard !session.isPrivate, let url = session.url, ["http", "https"].contains(url.scheme ?? "") else { return }
        recordVisit(url: url, title: session.title)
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

    /// Visits on the Mac join the phone's: the most visits, the latest time and its title.
    func takeHistory(_ rows: [MacDirect.Row], gone: Set<String>, before: Date?) {
        // Usually a few rows against thousands of pages: only pages of the same sites are compared by address.
        let host = { (url: URL?) in url?.host()?.lowercased() ?? "" }
        let hosts = Set((rows.compactMap { $0["url"] as? String } + gone).map { host(URL(string: $0)) })
        var next = before.map { before in history.filter { $0.lastVisit > before } } ?? history
        var known: [String: Int] = [:], out = Set<Int>()
        for (i, entry) in next.enumerated() where hosts.contains(host(entry.url)) {
            let key = MacDirect.address(entry.url)
            if gone.contains(key) { out.insert(i) } else { known[key] = i }
        }
        for row in rows {
            guard let key = row["url"] as? String, let url = URL(string: key), let at = MacDirect.date(row["at"]) else { continue }
            let title = row["title"] as? String ?? "", visits = (row["visits"] as? NSNumber)?.intValue ?? 1
            guard let i = known[key] else {
                known[key] = next.count
                next.append(HistoryEntry(url: url, title: title, visits: visits, lastVisit: at))
                continue
            }
            if at >= next[i].lastVisit, !title.isEmpty { next[i].title = title }
            next[i].visits = max(next[i].visits, visits)
            next[i].lastVisit = max(next[i].lastVisit, at)
        }
        if !out.isEmpty { next = next.enumerated().filter { !out.contains($0.offset) }.map(\.element) }
        history = Array(next.sorted { $0.lastVisit > $1.lastVisit }.prefix(5000))
        if before != nil { picks.removeAll() }
        scheduleSave()
    }

    /// Visits of another browser on this phone.
    func importHistory(_ entries: [HistoryEntry]) -> Int {
        var known: [URL: Int] = [:], next = history, count = 0
        for (i, entry) in next.enumerated() { known[entry.url] = i }
        for entry in entries.sorted(by: { $0.lastVisit > $1.lastVisit }).prefix(5000) {
            if let i = known[entry.url] {
                next[i].visits = max(next[i].visits, entry.visits)
                next[i].lastVisit = max(next[i].lastVisit, entry.lastVisit)
            } else {
                known[entry.url] = next.count
                next.append(entry)
                count += 1
            }
        }
        history = Array(next.sorted { $0.lastVisit > $1.lastVisit }.prefix(5000))
        scheduleSave()
        MacDirect.shared.historyJoined()
        return count
    }

    func forget(_ url: URL) {
        MacDirect.shared.deleted("history", [["url": url.absoluteString]])
        history.removeAll { $0.url == url }
        picks.removeAll { $0.url == url }
        scheduleSave()
    }

    func clearHistory() {
        MacDirect.shared.historyCleared()
        history.removeAll()
        picks.removeAll()
        closed.removeAll()
        spectrum.clear()
        scheduleSave()
    }

    func clearWebsiteData() async {
        let all = WKWebsiteDataStore.allWebsiteDataTypes()
        await WKWebsiteDataStore.default().removeData(ofTypes: all, modifiedSince: .distantPast)
        for profile in profiles { await WKWebsiteDataStore(forIdentifier: profile.store).removeData(ofTypes: all, modifiedSince: .distantPast) }
    }

    // MARK: Favorites

    func addFavorite(url: URL, title: String) {
        if let i = bookmarks.firstIndex(where: { $0.url == url }) {
            guard !bookmarks[i].favorite else { return }
            bookmarks[i].favorite = true
        } else {
            bookmarks.append(Bookmark(url: url, title: title.isEmpty ? url.displayHost : title))
        }
        Haptics.soften()
        Toast.show(T("Added to Favorites"), symbol: "star.fill")
        bookmarksChanged()
    }

    /// Off the favorites. A bookmark shared with the Mac stays in the list there; one made only here goes.
    func removeFavorite(_ id: String) {
        guard let i = bookmarks.firstIndex(where: { $0.id == id }) else { return }
        if bookmarks[i].starter == true { bookmarks.remove(at: i) } else { bookmarks[i].favorite = false }
        bookmarksChanged()
    }

    func deleteBookmark(_ id: String) {
        bookmarks.removeAll { $0.id == id }
        mac.deleted(id)
        bookmarksChanged()
    }

    /// From another browser's file; pages already here are left as they are.
    func importBookmarks(_ html: String) -> Int {
        var known = Set(bookmarks.map(\.url)), count = 0
        for entry in BookmarkFile.read(html) where known.insert(entry.url).inserted {
            bookmarks.append(Bookmark(url: entry.url, title: entry.title.isEmpty ? entry.url.displayHost : entry.title, folder: entry.folder, favorite: false))
            if !entry.folder.isEmpty, !folders.contains(entry.folder) { folders.append(entry.folder) }
            count += 1
        }
        if count > 0 { bookmarksChanged() }
        return count
    }

    func moveFavorite(_ id: String, before other: String) {
        guard id != other, let from = bookmarks.firstIndex(where: { $0.id == id }) else { return }
        let item = bookmarks.remove(at: from)
        bookmarks.insert(item, at: bookmarks.firstIndex { $0.id == other } ?? bookmarks.count)
        bookmarksChanged()
    }

    private func bookmarksChanged() {
        scheduleSave()
        mac.syncSoon()
    }

    // MARK: Text size

    func zoom(for url: URL?) -> Double { url.flatMap { settings.zoom[$0.displayHost] } ?? 1 }

    func changeZoom(_ step: Int, for session: TabSession) {
        guard let host = session.url?.displayHost else { return }
        let sizes = [0.5, 0.75, 0.85, 1, 1.15, 1.25, 1.5, 1.75, 2, 2.5, 3]
        let now = sizes.firstIndex { $0 >= zoom(for: session.url) - 0.01 } ?? 3
        let next = step == 0 ? 1 : sizes[min(max(now + step, 0), sizes.count - 1)]
        settings.zoom[host] = next == 1 ? nil : next
        for s in sessions.values where s.url?.displayHost == host { s.applyZoom() }
        Haptics.tick()
        Toast.show("\(Int(next * 100))%", symbol: "textformat.size")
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

    /// `fromPage`: a page in a tab asked for it, not the person from outside the app. A page can't offer a Mac to sync with.
    func handleOpenURL(_ url: URL, fromPage: Bool = false) {
        if url.scheme == "http" || url.scheme == "https" { open(url, newTab: true); return }
        guard url.scheme == "prism", let comps = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return }
        let item = { (name: String) in comps.queryItems?.first { $0.name == name }?.value }
        switch url.host() {
        case "open": if let s = item("url"), let u = URLResolver.url(from: s) { open(u, newTab: true) }
        case "search": if let q = item("q") { open(settings.search.url(for: q), newTab: true) }
        case "link": if !fromPage { Task { await mac.offer(url) } }
        case "tab": BrowserUI.shared.openBeam(newTab: true)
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

    /// `leaving`: every open page's back and forward list, not only those of the tabs just used. WebKit answers for one
    /// on the main thread.
    func saveNow(leaving: Bool = false) {
        guard persist else { return }
        let front = Set([activeTab?.id].compactMap { $0 }), used = usedTabs.union(front)
        usedTabs = front
        // Private tabs are never written to disk.
        let kept = spaces.map { s -> Space in var c = s; if c.isPrivate { c.tabs = []; c.activeTab = nil }; return c }
        Persistence.saveState(SavedState(spaces: kept, activeSpace: activeSpaceID, bookmarks: bookmarks, folders: folders, settings: settings,
                                         closed: closed, favicons: favicons, profiles: profiles))
        Persistence.saveHistory(history)
        Persistence.savePicks(picks)
        for space in spaces where !space.isPrivate {
            for tab in space.tabs where leaving || used.contains(tab.id) { if let data = sessions[tab.id]?.savedInteractionState() { Persistence.saveInteraction(data, for: tab.id) } }
        }
        spectrum.moment(spaces.filter { !$0.isPrivate }.flatMap { space in
            space.tabs.compactMap { tab in tab.url.map { SpectrumMoment.Tab(url: $0.absoluteString, title: tab.title, space: space.id.uuidString) } }
        })
        mac.syncSoon(after: 6)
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
