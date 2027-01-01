import Observation
import SwiftUI
import UIKit
import WebKit

/// What is open on screen and where the fingers have it right now. Kept apart from the store, which is what is saved.
///
/// Every move follows the same three rules, Safari's: it goes from where the thing is to where it ends up (a page into
/// its own card, the address into Beam), it follows the finger from the first point, and it can be caught again while it
/// still runs. For the last one `seen` always knows where a thing is on screen, not only where it is going.
@MainActor
@Observable
final class BrowserUI {
    static let shared = BrowserUI()

    var settings = false
    var spectrumCard = false
    var downloads = false
    var library = false
    var boards = false
    /// The note on the page in front.
    var note = false
    /// The bar at its small size, while reading down a page.
    var smallBar = false
    /// How far the bar follows a finger pulling it down, before it shrinks.
    var barDrop: CGFloat = 0
    /// What the self-test of a caught move found (only filled by a test scene).
    var report = ""

    /// Where things are on screen at this moment, also halfway through a spring.
    struct Seen {
        var page = CGRect.zero
        var pull: CGFloat = 0
        var sidebar: CGFloat = 0
        var tabDrag: CGFloat = 0
    }
    @ObservationIgnored var seen = Seen()
    /// The whole screen, and what the clock and the home bar cover of it.
    @ObservationIgnored var screen = CGRect(origin: .zero, size: CGSize(width: 393, height: 852))
    /// Where the page in front lies: the whole screen, or its own side in Split View.
    @ObservationIgnored var pane: CGRect?
    var home: CGRect { pane ?? screen }
    /// The window is wide enough for two pages side by side (an open iPhone Duo, an iPad, Prism's half of a wide Split View).
    var roomForTwo = false
    @ObservationIgnored var safe = EdgeInsets()
    /// Where the address is, for Beam to grow out of.
    @ObservationIgnored var address = CGRect.zero
    private var store: BrowserStore { .shared }

    // MARK: Beam

    /// Beam is in the view tree: from the tap until its field is back in the bar.
    var beam = false
    /// Grown out of the address; changes inside an animation.
    private(set) var beamOpen = false
    private(set) var beamNewTab = false
    /// The browser under Beam doesn't move for the keyboard, until that keyboard has gone.
    private(set) var still = false

    func openBeam(newTab: Bool = false) {
        beamNewTab = newTab
        still = true
        if beam { growBeam() } else { beam = true }
    }

    /// Once Beam's field lies exactly over the address.
    func growBeam() {
        withAnimation(PrismMotion.spring(0.42, bounce: 0.16)) { beamOpen = true }
    }

    func closeBeam() {
        withAnimation(PrismMotion.spring(0.34, bounce: 0.04)) { beamOpen = false } completion: {
            guard !self.beamOpen else { return }
            self.beam = false
            Task {
                try? await Task.sleep(for: .milliseconds(400))
                if !self.beam { self.still = false }
            }
        }
    }

    // MARK: Sidebar

    /// 0 closed, 1 open; in between while a finger pulls it.
    var sidebar: CGFloat = 0
    /// The sidebar is in the view tree: from the first touch until it has slid away.
    private(set) var sidebarMounted = false
    /// Where the sidebar was when the finger took it, less what the finger had moved by then.
    @ObservationIgnored private var sidebarBase: CGFloat?
    @ObservationIgnored private var sidebarStart: CGFloat = 0
    var sidebarHeld: Bool { sidebarBase != nil }

    func openSidebar() {
        Haptics.tap()
        mountSidebar()
        // One turn later, so the sidebar is there to slide in.
        DispatchQueue.main.async {
            withAnimation(PrismMotion.spring(0.42, bounce: 0.14)) { self.sidebar = 1 }
        }
    }

    func closeSidebar() { settleSidebar(open: false, velocity: 0) }

    private func mountSidebar() { if !sidebarMounted { sidebarMounted = true } }

    /// A finger moves the sidebar by `share` of its width, from wherever it is on screen.
    func dragSidebar(by share: CGFloat) {
        if sidebarBase == nil {
            sidebarStart = sidebarMounted ? min(1, seen.sidebar) : 0
            sidebarBase = sidebarStart - share
        }
        mountSidebar()
        let now = (sidebarBase ?? 0) + share
        // Past fully open the glass gives a little, like a rubber band, and springs back on release.
        sidebar = now > 1 ? 1 + min(0.05, (now - 1) * 0.12) : max(0.001, now)
    }

    /// Let go: the sidebar carries on at the finger's speed (`velocity` in sidebar widths per second) and settles.
    func releaseSidebar(velocity: CGFloat) {
        guard sidebarBase != nil else { return }
        sidebarBase = nil
        let open = sidebar + velocity * 0.2 > (sidebarStart > 0.5 ? 0.62 : 0.4)
        if open { Haptics.tap() }
        settleSidebar(open: open, velocity: velocity)
    }

    private func settleSidebar(open: Bool, velocity: CGFloat) {
        let end: CGFloat = open ? 1 : 0
        let move = PrismMotion.fling(from: sidebar, to: end, velocity: velocity, duration: open ? 0.46 : 0.36, bounce: open ? (sidebar > 1 ? 0.3 : 0.16) : 0)
        withAnimation(move) { sidebar = end } completion: {
            if self.sidebar == 0 { self.sidebarMounted = false }
        }
    }

    // MARK: The page and its card

    /// Every tab is showing, or on its way in. False from the moment it is left.
    private(set) var overview = false
    /// The overview is in the view tree: from the first pull until the page is back.
    private(set) var overviewMounted = false
    /// How far the overview is there, 0 to 1: its other cards, its bar, and the browser's own bar leaving.
    var pull: CGFloat = 0
    /// The tab whose page is a picture between the screen and its card.
    private(set) var flying: UUID?
    /// That picture's place and corners.
    var page = CGRect.zero
    var corner: CGFloat = 0
    /// A tab that shows its picture a moment longer, until its page has painted.
    private(set) var cover: UUID?

    static let cardCorner: CGFloat = 20
    private static let screenCorner: CGFloat = 46
    /// The corners of the page where it rests: the screen's, or a side's in Split View.
    private var homeCorner: CGFloat { pane == nil ? Self.screenCorner : 14 }

    /// Where each card's picture is on screen. The one the page flies to can still move, while the grid scrolls to it.
    @ObservationIgnored private var cards: [UUID: CGRect] = [:]
    /// Counts flights, so the end of an old one doesn't touch a newer one.
    @ObservationIgnored private var flight = 0
    @ObservationIgnored private var landing = false
    @ObservationIgnored private var caught = CGRect.zero
    @ObservationIgnored private var coverTask: Task<Void, Never>?

    /// The page comes loose from the screen, as a picture of itself, with every tab behind it.
    func lift() {
        flight += 1
        landing = false
        if flying != nil {
            // Caught on its way.
            caught = seen.page
            pull = seen.pull
        } else {
            caught = home
            if let tab = store.activeTab {
                store.activeSession?.pictureNow()
                corner = homeCorner
                flying = tab.id
            }
        }
        page = caught
        if !overviewMounted {
            cards = [:]
            overviewMounted = true
        }
    }

    /// The finger has pulled the page `up` points from the bar and `aside` to a side: it gets smaller under the finger.
    func raise(up: CGFloat, aside: CGFloat) {
        let up = max(0, up), scale = max(0.4, 1 - up / max(1, home.height) * 0.85)
        let w = home.width * scale, h = home.height * scale
        var rect = CGRect(x: home.midX - w / 2 + aside * 0.7 * min(1, up / 80), y: home.maxY - up * 0.72 - h, width: w, height: h)
        // A page caught halfway comes under the finger over the first stretch, instead of jumping there.
        let left = 1 - min(1, up / 160)
        if left > 0 {
            rect.origin.x += (caught.minX - home.minX) * left
            rect.origin.y += (caught.minY - home.minY) * left
            rect.size.width += (caught.width - home.width) * left
            rect.size.height += (caught.height - home.height) * left
        }
        hold(rect, there: min(1, up / 260) * 0.9)
    }

    /// Two fingers hold the page at `scale`, around the point between them.
    func pinch(scale: CGFloat, from start: CGPoint, to now: CGPoint) {
        let s = min(1, max(0.35, scale)), w = home.width * s, h = home.height * s
        let middle = CGPoint(x: now.x + (home.midX - start.x) * s, y: now.y + (home.midY - start.y) * s)
        hold(CGRect(x: middle.x - w / 2, y: middle.y - h / 2, width: w, height: h), there: min(1, (1 - s) / 0.5) * 0.9)
    }

    private func hold(_ rect: CGRect, there: CGFloat) {
        page = rect
        corner = homeCorner + (Self.cardCorner - homeCorner) * min(1, max(0, 1 - rect.width / max(1, home.width)) * 2)
        pull = there
    }

    /// Let go upwards: the page flies on at the finger's speed into its own card.
    func land(velocity: CGFloat = 0) {
        guard !overview else { return }
        Haptics.tap()
        overview = true
        if smallBar { withAnimation(PrismMotion.spring(0.4)) { smallBar = false } }
        guard PrismMotion.lively, let tab = flying else {
            flying = nil
            withAnimation(PrismMotion.spring(0.36)) { pull = 1 }
            return
        }
        landing = true
        let mine = flight
        Task {
            // The card has a place once the overview has laid itself out, a frame or two after the pull began.
            for _ in 0..<12 where cards[tab] == nil { try? await Task.sleep(for: .milliseconds(8)) }
            guard mine == flight, landing else { return }
            let w = screen.width * 0.44
            fly(to: cards[tab] ?? CGRect(x: screen.midX - w / 2, y: screen.midY - w * 0.64, width: w, height: w * 1.28), velocity: velocity)
        }
    }

    private func fly(to card: CGRect, velocity: CGFloat) {
        flight += 1
        let mine = flight
        withAnimation(PrismMotion.fling(from: page.midY, to: card.midY, velocity: velocity, duration: 0.46, bounce: 0.14, limit: 4)) {
            page = card
            corner = Self.cardCorner
            pull = 1
        } completion: {
            // The card itself takes over, with the same picture in the same place.
            guard mine == self.flight else { return }
            self.landing = false
            self.flying = nil
        }
    }

    /// Let go too early: the page falls back to fill its place again.
    func drop(velocity: CGFloat = 0) {
        flight += 1
        let mine = flight
        withAnimation(PrismMotion.fling(from: page.midY, to: home.midY, velocity: velocity, duration: 0.36, limit: 4)) { fill() } completion: {
            if mine == self.flight { self.settled() }
        }
    }

    private func fill() {
        page = home
        corner = homeCorner
        pull = 0
    }

    private func settled() {
        flying = nil
        overviewMounted = false
        cards = [:]
        uncover()
    }

    func openOverview() {
        guard !overview else { return }
        lift()
        land()
    }

    /// Leaves the overview for a tab, the one in front if none is named: its card grows to fill the screen.
    func closeOverview(to id: UUID? = nil) {
        guard overview else { return }
        let id = id ?? store.activeTab?.id
        let from = id.flatMap { $0 == flying ? seen.page : cards[$0] }
        overview = false
        landing = false
        flight += 1
        let mine = flight
        if let id {
            show(id)
            if id != store.activeTab?.id { store.select(tabID: id) }
        }
        guard PrismMotion.lively, let id, let from else {
            flying = nil
            withAnimation(PrismMotion.spring(0.32)) { pull = 0 } completion: { if mine == self.flight { self.settled() } }
            return
        }
        page = from
        corner = Self.cardCorner
        flying = id
        Task {
            // The page behind is woken in this frame, and the card starts to grow in the next one, so neither holds up the other.
            try? await Task.sleep(for: .milliseconds(16))
            guard mine == flight else { return }
            withAnimation(PrismMotion.spring(0.42, bounce: 0.04)) { fill() } completion: {
                if mine == self.flight { self.settled() }
            }
        }
    }

    /// A card tells where its picture is.
    func card(_ id: UUID, at frame: CGRect?) {
        cards[id] = frame
        guard landing, id == flying, let frame, page != frame, pull == 1 else { return }
        // The grid moved while the page was on its way to it.
        flight += 1
        let mine = flight
        withAnimation(PrismMotion.spring(0.4, bounce: 0.1)) { page = frame } completion: {
            guard mine == self.flight else { return }
            self.landing = false
            self.flying = nil
        }
    }

    private func show(_ id: UUID) {
        coverTask?.cancel()
        cover = id
    }

    private func uncover() {
        guard cover != nil else { return }
        coverTask?.cancel()
        coverTask = Task {
            await painted()
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.16)) { cover = nil }
        }
    }

    /// Until the page in front has drawn itself in its new place, and not a guess at how long that takes: a page put on
    /// screen is blank until then. At most a second and a half.
    private func painted() async {
        let end = Date.now.addingTimeInterval(1.5)
        func wait(until done: () -> Bool) async {
            while !done(), Date.now < end, !Task.isCancelled { try? await Task.sleep(for: .milliseconds(16)) }
        }
        await wait { store.activeSession?.webView?.window != nil }
        guard let page = store.activeSession?.webView, page.window != nil else { return }
        final class Mark { var drawn = false }
        let mark = Mark()
        page.callAsyncJavaScript("await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))", arguments: [:], in: nil, in: .defaultClient) { _ in
            mark.drawn = true
        }
        await wait { mark.drawn }
        // What the page drew still has to reach the screen.
        try? await Task.sleep(for: .milliseconds(50))
    }

    // MARK: Sideways, to the next tab or the next space

    enum Side { case tabs, spaces }

    /// The page following a sideways swipe, in points.
    var tabDrag: CGFloat = 0
    /// Counts the tabs changed by a swipe, for the light that runs round the address.
    private(set) var turns = 0
    private(set) var side = Side.tabs

    private struct Turn {
        let end: CGFloat
        let arrive: () -> Void
    }
    /// The change that takes hold when the page has slid all the way, or as soon as a finger catches it.
    @ObservationIgnored private var turning: Turn?
    @ObservationIgnored private var turnCount = 0
    @ObservationIgnored private var sideBase: CGFloat?

    /// What lies beside the page: a tab, or the tab in front of the space beside this one.
    func beside(_ step: Int) -> (tab: TabState, space: Space)? {
        guard let i = store.activeSpaceIndex else { return nil }
        if side == .tabs { return store.neighbourTab(step).map { ($0, store.spaces[i]) } }
        guard let space = store.spaces[safe: i + step] else { return nil }
        return (space.tabs.first { $0.id == space.activeTab } ?? Self.blank, space)
    }
    private static let blank = TabState(url: nil, title: "")

    /// `catches`: the finger is on something that stays when the page changes (the bar). A finger on the page itself waits
    /// for the turn to end, because its page is about to be replaced under it.
    func dragSide(_ kind: Side, by x: CGFloat, catches: Bool = true) {
        if sideBase == nil {
            if turning != nil, !catches { return }
            var now = seen.tabDrag
            if let turn = turning {
                // Caught while the next page slides in: that page is in front from here on, exactly where it is.
                turning = nil
                turnCount += 1
                turn.arrive()
                now -= turn.end
            }
            side = kind
            sideBase = now - x
            // For the way back, when this page is the one beside.
            Task { await store.activeSession?.takePicture() }
        }
        let now = (sideBase ?? 0) + x
        // At the first and last one the page gives a little and comes back.
        tabDrag = beside(now < 0 ? 1 : -1) == nil ? now * 0.22 : now
    }

    /// Let go: the page carries on at the finger's speed into the next one, or back.
    func releaseSide(velocity: CGFloat) {
        guard sideBase != nil else { return }
        sideBase = nil
        turnCount += 1
        let mine = turnCount, step = tabDrag < 0 ? 1 : -1, towards = CGFloat(-step)
        // In Split View a tab changes within its own side, a space across the whole screen.
        let stride = side == .tabs ? home.width : screen.width
        guard tabDrag != 0, let next = beside(step), (tabDrag + velocity * 0.22) * towards > stride * 0.42 else {
            if side == .spaces, tabDrag != 0, beside(step) == nil { Haptics.soften() }
            withAnimation(PrismMotion.fling(from: tabDrag, to: 0, velocity: velocity, duration: 0.4, bounce: 0.12)) { tabDrag = 0 }
            return
        }
        let kind = side, end = towards * (stride + BrowserView.tabGap)
        if kind == .tabs { Haptics.tick() } else { Haptics.tap() }
        turning = Turn(end: end) { [weak self] in self?.arrive(kind, next.tab, next.space) }
        withAnimation(PrismMotion.fling(from: tabDrag, to: end, velocity: velocity, duration: 0.36)) { tabDrag = end } completion: {
            guard mine == self.turnCount, let turn = self.turning else { return }
            self.turning = nil
            turn.arrive()
            self.tabDrag = 0
            self.seen.tabDrag = 0
        }
    }

    private func arrive(_ kind: Side, _ tab: TabState, _ space: Space) {
        show(tab.id)
        if kind == .tabs {
            store.select(tabID: tab.id)
            if store.settings.spectralEdges { turns += 1 }
        } else {
            store.selectSpace(space.id, animated: false)
            Toast.show(space.name, symbol: space.symbol)
        }
        uncover()
    }
}

/// Small taps under the finger when a gesture takes. One switch in Settings turns them all off.
@MainActor
enum Haptics {
    private static let light = UIImpactFeedbackGenerator(style: .light)
    private static let soft = UIImpactFeedbackGenerator(style: .soft)
    private static let selection = UISelectionFeedbackGenerator()
    private static var on: Bool { BrowserStore.shared.settings.haptics }

    static func tap() { if on { light.impactOccurred() } }
    static func soften() { if on { soft.impactOccurred() } }
    static func tick() { if on { selection.selectionChanged() } }
    static func done() { if on { UINotificationFeedbackGenerator().notificationOccurred(.success) } }
}
