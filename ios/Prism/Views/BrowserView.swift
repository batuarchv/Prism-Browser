import SwiftUI
import WebKit

/// The whole browser: the page edge to edge, a glass bar at the bottom, the sidebar from the left, Beam and the tab
/// overview on top.
struct BrowserView: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.horizontalSizeClass) private var widthClass
    private let ui = BrowserUI.shared
    private let keyboard = PageKeyboard.shared
    /// How tall the bar is, or the page tool in its place.
    @State private var below = BrowserView.barHeight

    static let barHeight: CGFloat = 50
    static let tabGap: CGFloat = 18

    var body: some View {
        ZStack {
            // Beam's keyboard moves nothing under Beam: the bar keeps its place, so the field leaves from it and comes back to it.
            // A page's keyboard comes up over the bar. Only the search among the tabs makes room for its own.
            GeometryReader { geo in layers(geo.size, safe: geo.safeAreaInsets, fold: DuoFold.of(geo)) }
                .ignoresSafeArea(ui.still || !ui.overview ? .keyboard : [], edges: .bottom)
            if ui.beam { BeamView(newTab: ui.beamNewTab).transition(.identity) }
        }
            .modifier(BrowserSheets())
            .modifier(BrowserEvents())
            .modifier(WatchesPageKeyboard())
            .background { KeyboardShortcuts() }
            .translatesPages()
            .userActivity(NSUserActivityTypeBrowsingWeb, isActive: handoffURL != nil) { activity in
                activity.webpageURL = handoffURL
                activity.title = store.activeSession?.title
                activity.isEligibleForHandoff = true
            }
    }

    private func layers(_ size: CGSize, safe: EdgeInsets, fold: CGRect?) -> some View {
        let width = size.width, sidebar = SidebarWidth.of(width)
        let full = CGSize(width: width + safe.leading + safe.trailing, height: size.height + safe.top + safe.bottom)
        // Two pages side by side need a regular width: an open iPhone Duo, an iPad, never a closed Duo or an iPhone.
        let room = widthClass == .regular && full.width >= 600
        let split = room ? store.splitTabs.map { ($0, SplitLayout(size: full, share: CGFloat(store.activeSpace?.split?.share ?? 0.5), fold: fold)) } : nil
        let front = split.map { s in s.0.leading.id == store.activeTab?.id ? s.1.leading : s.1.trailing }
        let _ = {
            if ui.roomForTwo != room { DispatchQueue.main.async { ui.roomForTwo = room } }
            ui.pane = front.map { $0.offsetBy(dx: ui.screen.minX, dy: ui.screen.minY) }
        }()
        return ZStack(alignment: .bottom) {
            store.theme.canvas.ignoresSafeArea()
            MotionProbes()
            ClockFollowsPage(split: split != nil)
            if let split {
                // The pages fill the screen without making the stack that holds the bar any larger.
                Color.clear.overlay {
                    SplitStage(leading: split.0.leading, trailing: split.0.trailing, layout: split.1, safe: safe)
                        .offset(x: min(1, max(0, ui.sidebar)) * sidebar * 0.16)
                }
                .ignoresSafeArea()
            } else {
                Stage(width: width)
            }
            // The page runs under the clock and under the bar, as in Safari; Prism's blur softens it at both edges.
            // Every tab lies over the page, the page's picture flies over them, and the bar leaves on top of it all.
            if ui.overviewMounted {
                TabOverview().accessibilityHidden(!ui.overview).allowsHitTesting(ui.overview).transition(.identity)
            }
            PageFlight()
            if split == nil { PrismEdgeBlur(top: safe.top, bottom: safe.bottom) }
            if let front {
                // Only the part of this page clear of the clock, camera and home bar belongs to the bar.
                let visible = front.offsetBy(dx: -safe.leading, dy: -safe.top).intersection(CGRect(origin: .zero, size: size))
                bar(visible.width)
                    .frame(width: visible.width)
                    .offset(x: visible.midX - width / 2, y: visible.maxY - size.height)
                    .modifier(LeavesForOverview())
            } else {
                bar(width).modifier(LeavesForOverview())
            }
            covers(sidebar)
        }
        .onChange(of: safe, initial: true) { ui.safe = safe }
    }

    private func bar(_ width: CGFloat) -> some View {
        ZStack(alignment: .bottom) {
            Group {
                if let tool = store.pageTool { PageToolPanel(state: tool) } else { BottomBar(width: width).modifier(BarTone()) }
            }
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { below = $0 }
            .opacity(keyboard.cover == nil ? 1 : 0)
            .accessibilityHidden(keyboard.cover != nil)
            // One view that moves up with the keyboard, never a second one for the place above it: a view that comes in
            // while the page asks for its logins misses them, and nothing was offered.
            VStack(spacing: 10) { notices }.padding(.bottom, keyboard.cover.map { $0 + 8 } ?? below + 10)
        }
        .accessibilityHidden(ui.overview || ui.sidebarMounted || ui.beam)
    }

    /// What Prism says above the bar, or above the keyboard while the person types in the page.
    @ViewBuilder
    private var notices: some View {
        ToastView()
        if store.pageTool == nil && !ui.beam && !ui.sidebarMounted && !ui.overview { PasswordBanner() }
    }

    @ViewBuilder
    private func covers(_ sidebar: CGFloat) -> some View {
        if ui.sidebarMounted {
            SidebarView(width: sidebar).transition(.identity).zIndex(2)
        }
    }

    /// The page in front, for picking up on the Mac. Never a private one.
    private var handoffURL: URL? {
        guard store.settings.handoff, let session = store.activeSession, !session.isPrivate, let url = session.url, ["http", "https"].contains(url.scheme ?? "") else { return nil }
        return url
    }
}

/// The page itself, following the fingers: aside for the sidebar, sideways to the next tab or space with its picture
/// beside it. A view of its own, so a moving finger redraws this and nothing else.
private struct Stage: View {
    @Environment(BrowserStore.self) private var store
    let width: CGFloat
    private let ui = BrowserUI.shared

    var body: some View {
        ZStack {
            ZStack(alignment: .top) {
                store.theme.canvas.ignoresSafeArea()
                page
            }
            .offset(x: ui.tabDrag)
            if ui.tabDrag != 0 {
                let step = ui.tabDrag < 0 ? 1 : -1
                if let next = ui.beside(step) {
                    // Edge to edge like the page it stands for, so nothing moves when the page takes its place.
                    Group {
                        if next.tab.url == nil { StartBackdrop(space: next.space) } else { TabPicture(tab: next.tab) }
                    }
                        .ignoresSafeArea()
                        .shadow(color: .black.opacity(0.14), radius: 14)
                        .offset(x: ui.tabDrag + CGFloat(step) * (width + BrowserView.tabGap))
                }
            }
        }
        // As the sidebar comes out the page steps back behind it a little.
        .offset(x: open * SidebarWidth.of(width) * 0.16)
        .scaleEffect(1 - open * (PrismMotion.lively ? 0.05 : 0), anchor: UnitPoint(x: 0.5, y: 0.42))
    }

    /// How far the sidebar is out, 0 to 1.
    private var open: CGFloat { min(1, max(0, ui.sidebar)) }

    @ViewBuilder
    private var page: some View {
        if let session = store.activeSession, session.url != nil || session.isAwake {
            WebContainer(session: session, bottomInset: BrowserView.barHeight + 14, main: true)
                .overlay {
                    // A sleeping tab shows how it looked until its page is back, and a page that has just slid or grown into
                    // place keeps the picture it came as until it has painted.
                    if session.isWaking || ui.cover == session.id, let tab = store.activeTab {
                        TabPicture(tab: tab).allowsHitTesting(false).transition(.opacity)
                    }
                }
                .animation(.easeOut(duration: 0.2), value: session.isWaking)
                .overlay {
                    if let tool = store.pageTool, tool.session === session { PageToolLayer(state: tool).id(tool.tool) }
                }
                // Edge to edge: the page scrolls under the clock and the bar, and its own insets keep the text clear of both.
                .ignoresSafeArea()
                .id(session.id)
        } else {
            StartPage().id(store.activeSpaceID).transition(.opacity)
        }
    }
}

/// Prism's edges over a page, behind the clock and behind the bar. They take the page's own tone, not the phone's: a
/// white page on a dark phone keeps a white top with a dark clock and light glass under the bar, as in Safari, and a
/// dark page on a light phone the other way round. Under the clock it is the page's colour, whole as far as the clock
/// goes and then gone within a few points. Under the bar it is frosted glass that fades out towards the page, tinted
/// with the page's colour. The page is never cut off. Their size never changes: a blur that resizes while a page
/// scrolls costs frames. Nothing is drawn on the start page, in the overview or while the page moves aside.
struct PrismEdgeBlur: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.colorScheme) private var scheme
    let top: CGFloat
    let bottom: CGFloat
    private let ui = BrowserUI.shared
    private let clock = ClockTone.shared

    var body: some View {
        let session = store.activeSession, onPage = session?.url != nil
        let above = session?.topColor, ground = session?.pageColor
        // The page's colour goes under the clock when the clock can be read on it: it has the phone's tone, or the clock
        // has taken the page's. Otherwise Prism's own colour stays there.
        let tone = above?.tone
        let readable = tone == nil || tone == scheme || (clock.follows && clock.asked == tone)
        ZStack {
            if onPage {
                VStack(spacing: 0) {
                    if top > 0 {
                        topEdge(readable ? Color(uiColor: above ?? .systemBackground) : store.theme.canvas, clock: top)
                            .animation(.easeOut(duration: 0.2), value: above)
                            .animation(.easeOut(duration: 0.2), value: readable)
                    }
                    Spacer(minLength: 0)
                    bottomEdge(height: bottom + BrowserView.barHeight + 26, tint: Color(uiColor: ground ?? .systemBackground))
                        .environment(\.colorScheme, ground?.tone ?? scheme)
                }
                .ignoresSafeArea()
                .opacity(1 - min(1, max(ui.sidebar, ui.pull * 2)))
                .transition(.opacity)
            }
        }
        .animation(.easeOut(duration: 0.2), value: onPage)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    /// Under the clock: the colour, whole down to the clock's lower end, then gone, so the page begins without a line.
    private func topEdge(_ color: Color, clock: CGFloat) -> some View {
        let height = clock + 14
        return LinearGradient(stops: [.init(color: color, location: 0), .init(color: color, location: clock / height), .init(color: color.opacity(0), location: 1)],
                              startPoint: .top, endPoint: .bottom)
            .frame(height: height)
    }

    /// Under the bar: the blur strongest at the screen's edge, gone where the page is clear.
    private func bottomEdge(height: CGFloat, tint: Color) -> some View {
        Rectangle()
            .fill(.ultraThinMaterial)
            .overlay(tint.opacity(0.4))
            .mask(LinearGradient(stops: [.init(color: .black, location: 0), .init(color: .black.opacity(0.85), location: 0.45), .init(color: .clear, location: 1)],
                                 startPoint: .bottom, endPoint: .top))
            .frame(height: max(0, height))
    }
}

/// The bar over a page takes that page's tone, so its glass and its signs can be read on a white page on a dark phone
/// and on a dark page on a light one.
private struct BarTone: ViewModifier {
    @Environment(BrowserStore.self) private var store
    @Environment(\.colorScheme) private var scheme
    private let ui = BrowserUI.shared

    func body(content: Content) -> some View {
        let session = store.activeSession
        let tone: ColorScheme? = session?.url == nil || ui.beam ? nil : session?.pageColor?.tone
        content
            .environment(\.colorScheme, tone ?? scheme)
            .animation(.easeOut(duration: 0.2), value: tone)
    }
}

/// Tells the clock which tone to take: the page's, while a page lies open under it, and the system's own as soon as
/// something of Prism's covers the page. A view of its own, so nothing else is drawn again for it.
private struct ClockFollowsPage: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.colorScheme) private var scheme
    /// Two pages side by side share one clock: it stays the system's.
    let split: Bool
    private let ui = BrowserUI.shared

    var body: some View {
        ClockAnchor(tone: tone).frame(width: 0, height: 0).accessibilityHidden(true)
    }

    private var tone: ColorScheme? {
        guard !split, let session = store.activeSession, session.url != nil, let tone = session.topColor?.tone, tone != scheme else { return nil }
        let moving = ui.beam || ui.overviewMounted || ui.sidebar >= 0.5
        let sheet = ui.settings || ui.spectrumCard || ui.downloads || ui.library || ui.boards || ui.note
        let over = store.lensURL != nil || store.readerSession != nil || store.summarySession != nil || store.sharedFile != nil
        return moving || sheet || over ? nil : tone
    }
}

/// What the browser does when something changes: the page in front, a setting, or Prism itself coming and going.
private struct BrowserEvents: ViewModifier {
    @Environment(BrowserStore.self) private var store
    @Environment(\.scenePhase) private var phase
    @State private var minute = Timer.publish(every: 60, on: .main, in: .common).autoconnect()
    private let ui = BrowserUI.shared

    func body(content: Content) -> some View {
        content
            .onChange(of: store.activeSession?.id) {
                store.pageTool = nil
                if ui.smallBar { withAnimation(.snappy(duration: 0.28)) { ui.smallBar = false } }
            }
            .onChange(of: store.activeSession?.url) { store.pageTool = nil }
            .onChange(of: store.settings) { old, new in settings(old, new) }
            .onChange(of: phase, initial: true) { _, now in
                if now == .active { store.appIsInFront(true) } else if now == .background { store.appIsInFront(false) }
            }
            .onReceive(minute) { _ in if ui.sidebarMounted { store.spectrum.refresh() } }
            .task { Warmup.shared.start() }
    }

    private func settings(_ old: PrismSettings, _ new: PrismSettings) {
        store.scheduleSave()
        if old.shield != new.shield { store.shieldSettingChanged() }
        if old.pullToRefresh != new.pullToRefresh { store.refreshSettingChanged() }
        if !new.shrinkBar { ui.smallBar = false }
    }
}

/// Everything that opens as a sheet over the browser.
private struct BrowserSheets: ViewModifier {
    @Environment(BrowserStore.self) private var store
    private let ui = BrowserUI.shared

    func body(content: Content) -> some View { page(own(content)) }

    /// Prism's own places.
    private func own(_ content: Content) -> some View {
        @Bindable var ui = ui
        return content
            .sheet(isPresented: $ui.settings) { SettingsView().showsToasts().environment(store) }
            .sheet(isPresented: $ui.spectrumCard) { SpectrumCard().showsToasts().environment(store) }
            .sheet(isPresented: $ui.downloads) { DownloadsView().environment(store) }
            .sheet(isPresented: $ui.library) { LibraryView().showsToasts().environment(store) }
            .sheet(isPresented: $ui.boards) { BoardsView().showsToasts().environment(store) }
    }

    /// What belongs to the page in front.
    private func page(_ content: some View) -> some View {
        @Bindable var ui = ui
        @Bindable var store = store
        return content
            .sheet(isPresented: $ui.note) {
                if let session = store.activeSession, let url = session.url { NoteView(url: url, title: session.title).environment(store) }
            }
            .sheet(item: Binding(get: { store.lensURL.map(IdentifiedURL.init) }, set: { store.lensURL = $0?.url })) { LensView(url: $0.url).environment(store) }
            .fullScreenCover(item: $store.readerSession) { ReaderView(session: $0).environment(store) }
            .sheet(item: $store.summarySession) { SummaryView(session: $0).showsToasts().environment(store) }
            .sheet(item: Binding(get: { store.sharedFile.map(IdentifiedURL.init) }, set: { store.sharedFile = $0?.url })) {
                ShareSheet(url: $0.url).presentationDetents([.medium, .large])
            }
    }
}

/// Safari's shortcuts for a keyboard on the iPad or a phone.
private struct KeyboardShortcuts: View {
    @Environment(BrowserStore.self) private var store
    private let ui = BrowserUI.shared

    var body: some View {
        ZStack {
            key("t") { ui.openBeam(newTab: true) }
            key("l") { ui.openBeam() }
            key("w") { if let id = store.activeTab?.id { store.close(tabID: id) } }
            key("r") { store.activeSession?.reload() }
            key("f") { store.activeSession?.findOnPage() }
            key("[") { store.activeSession?.goBack() }
            key("]") { store.activeSession?.goForward() }
            key("t", [.command, .shift]) { store.reopenClosedTab() }
            key("[", [.command, .shift]) { store.selectNeighbourTab(-1) }
            key("]", [.command, .shift]) { store.selectNeighbourTab(1) }
            key("\\", [.command, .shift]) { ui.overview ? ui.closeOverview() : ui.openOverview() }
            key("s", [.command, .control]) { ui.sidebarMounted ? ui.closeSidebar() : ui.openSidebar() }
            key("\\", [.command, .option]) { if store.splitTabs != nil { store.closeSplit() } else if ui.roomForTwo { store.openSplit() } }
            key("+") { zoom(1) }
            key("-") { zoom(-1) }
            key("0") { zoom(0) }
            key("d") { if let s = store.activeSession, let url = s.url { store.addFavorite(url: url, title: s.title) } }
            key("d", [.command, .shift]) { if let s = store.activeSession { Library.shared.readLater(s) } }
        }
        .opacity(0)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private func zoom(_ step: Int) { if let session = store.activeSession { store.changeZoom(step, for: session) } }

    private func key(_ k: KeyEquivalent, _ modifiers: EventModifiers = .command, _ action: @escaping () -> Void) -> some View {
        Button("", action: action).keyboardShortcut(k, modifiers: modifiers)
    }
}

struct IdentifiedURL: Identifiable {
    let url: URL
    var id: String { url.absoluteString }
}

/// Where an iPhone Duo folds while it is half open (iOS 27.1's division reserved region), in the pages' space. nil
/// when it lies flat, when it is closed, on every other iPhone and iPad, and in builds made with an Xcode before 27.1.
enum DuoFold {
    static func of(_ geo: GeometryProxy) -> CGRect? {
        #if compiler(>=6.4)
        if #available(iOS 27.1, *), let fold = geo.reservedRegions(kind: .division).first {
            // The reader starts inside the safe area. The pages start at the window's edge.
            return fold.frame.offsetBy(dx: geo.safeAreaInsets.leading, dy: geo.safeAreaInsets.top)
        }
        #endif
        return nil
    }
}
