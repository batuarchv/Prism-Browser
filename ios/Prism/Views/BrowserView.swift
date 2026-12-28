import SwiftUI
import WebKit

/// The whole browser: the page edge to edge, a glass bar at the bottom, the sidebar from the left, Beam and the tab
/// overview on top.
struct BrowserView: View {
    @Environment(BrowserStore.self) private var store
    private let ui = BrowserUI.shared

    static let barHeight: CGFloat = 50
    static let tabGap: CGFloat = 18

    var body: some View {
        GeometryReader { geo in layers(geo.size.width, safe: geo.safeAreaInsets) }
            .modifier(BrowserSheets())
            .modifier(BrowserEvents())
            .background { KeyboardShortcuts() }
            .translatesPages()
            .userActivity(NSUserActivityTypeBrowsingWeb, isActive: handoffURL != nil) { activity in
                activity.webpageURL = handoffURL
                activity.title = store.activeSession?.title
                activity.isEligibleForHandoff = true
            }
    }

    private func layers(_ width: CGFloat, safe: EdgeInsets) -> some View {
        let sidebar = SidebarWidth.of(width)
        return ZStack(alignment: .bottom) {
            store.theme.canvas.ignoresSafeArea()
            Stage(width: width)
            // The page runs under the clock and under the bar, as in Safari; Prism's blur softens it at both edges.
            PrismEdgeBlur(top: safe.top, bottom: safe.bottom)
            bar(width)
            covers(sidebar)
        }
        .animation(.spring(duration: 0.32, bounce: 0.12), value: ui.beam)
    }

    private func bar(_ width: CGFloat) -> some View {
        VStack(spacing: 10) {
            ToastView()
            if let tool = store.pageTool {
                PageToolPanel(state: tool)
            } else {
                if !ui.beam && !ui.sidebarMounted && !ui.overview { PasswordBanner() }
                BottomBar(width: width)
            }
        }
        .accessibilityHidden(ui.overview || ui.sidebarMounted || ui.beam)
    }

    @ViewBuilder
    private func covers(_ sidebar: CGFloat) -> some View {
        if ui.overview {
            TabOverview().transition(.opacity.combined(with: .scale(scale: 1.06))).zIndex(1)
        }
        if ui.sidebarMounted {
            SidebarView(width: sidebar).transition(.identity).zIndex(2)
        }
        if ui.beam {
            BeamView(isShown: Binding(get: { ui.beam }, set: { ui.beam = $0 }), newTab: ui.beamNewTab)
                .transition(.opacity.combined(with: .scale(scale: 0.98)))
                .zIndex(3)
        }
    }

    /// The page in front, for picking up on the Mac. Never a private one.
    private var handoffURL: URL? {
        guard store.settings.handoff, let session = store.activeSession, !session.isPrivate, let url = session.url, ["http", "https"].contains(url.scheme ?? "") else { return nil }
        return url
    }
}

/// The page itself, following the fingers: aside for the sidebar, smaller towards the overview, sideways to the next tab
/// with that tab's picture beside it. A view of its own, so a moving finger redraws this and nothing else.
private struct Stage: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.colorScheme) private var scheme
    let width: CGFloat
    private let ui = BrowserUI.shared

    var body: some View {
        ZStack {
            ZStack(alignment: .top) {
                (top ?? store.theme.canvas).ignoresSafeArea()
                page
            }
            .offset(x: ui.tabDrag)
            if ui.tabDrag != 0 {
                let step = ui.tabDrag < 0 ? 1 : -1
                if let next = store.neighbourTab(step) {
                    TabPicture(tab: next)
                        .ignoresSafeArea(edges: .bottom)
                        .shadow(color: .black.opacity(0.14), radius: 14)
                        .offset(x: ui.tabDrag + CGFloat(step) * (width + BrowserView.tabGap))
                }
            }
        }
        // Round corners while the page is pulled towards the overview. Drawn as corners in the background's colour over
        // the page, never as a clip: a clip masks the web page on every frame it scrolls, which made scrolling stutter.
        .overlay { StageCorners(radius: ui.pull * 40, color: store.theme.canvas) }
        // As the sidebar comes out the page steps back behind it a little.
        .offset(x: open * SidebarWidth.of(width) * 0.16)
        .scaleEffect((1 - ui.pull * 0.24) * (1 - open * (PrismMotion.lively ? 0.05 : 0)), anchor: UnitPoint(x: 0.5, y: 0.42))
    }

    /// How far the sidebar is out, 0 to 1.
    private var open: CGFloat { min(1, max(0, ui.sidebar)) }

    /// The site's own colour runs up behind the clock, as in Safari, while the clock stays readable on it.
    private var top: Color? {
        guard let color = store.activeSession?.themeColor, store.activeSession?.url != nil else { return nil }
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        guard color.getRed(&r, green: &g, blue: &b, alpha: &a), a > 0.9 else { return nil }
        let light = 0.299 * r + 0.587 * g + 0.114 * b
        return scheme == .dark ? (light < 0.45 ? Color(color) : nil) : (light > 0.6 ? Color(color) : nil)
    }

    @ViewBuilder
    private var page: some View {
        if let session = store.activeSession, session.url != nil || session.isAwake {
            WebContainer(session: session, bottomInset: BrowserView.barHeight + 14, main: true)
                .overlay {
                    // A sleeping tab shows how it looked until its page is back.
                    if session.isWaking, let picture = session.picture {
                        Color.clear.overlay(alignment: .top) { Image(uiImage: picture).resizable().scaledToFill() }.clipped().transition(.opacity)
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

/// Prism's blur at the screen's edges, over a page: frosted glass that fades out towards the page, tinted a little with
/// the site's own colour, behind the clock and behind the bar. The page is never cut off; it only goes soft where
/// something lies over it. Nothing is drawn on the start page, in the overview or while the page moves aside.
private struct PrismEdgeBlur: View {
    @Environment(BrowserStore.self) private var store
    let top: CGFloat
    let bottom: CGFloat
    private let ui = BrowserUI.shared

    var body: some View {
        let session = store.activeSession, onPage = session?.url != nil && !ui.overview
        let tint = session?.themeColor.map { Color($0) } ?? store.theme.canvas
        let bar: CGFloat = ui.smallBar ? 50 : BrowserView.barHeight + 26
        ZStack {
            if onPage {
                VStack(spacing: 0) {
                    edge(height: top + 14, tint: tint, fadeTo: .bottom)
                    Spacer(minLength: 0)
                    edge(height: bottom + bar, tint: tint, fadeTo: .top)
                }
                .ignoresSafeArea()
                .opacity(1 - min(1, max(ui.sidebar, ui.pull * 2)))
                .transition(.opacity)
            }
        }
        .animation(PrismMotion.spring(0.34, bounce: 0), value: ui.smallBar)
        .animation(.easeOut(duration: 0.2), value: onPage)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    /// One edge: the blur strongest at the screen's edge, gone where the page is clear.
    private func edge(height: CGFloat, tint: Color, fadeTo: UnitPoint) -> some View {
        let from: UnitPoint = fadeTo == .bottom ? .top : .bottom
        return Rectangle()
            .fill(.ultraThinMaterial)
            .overlay(tint.opacity(0.28))
            .mask(LinearGradient(stops: [.init(color: .black, location: 0), .init(color: .black.opacity(0.85), location: 0.45), .init(color: .clear, location: 1)],
                                 startPoint: from, endPoint: fadeTo))
            .frame(height: max(0, height))
    }
}

/// Everything outside a rounded card the size of the page, in the background's colour: the clock area and the corners
/// while the page is pulled up. Nothing is drawn while the page rests.
private struct StageCorners: View {
    let radius: CGFloat
    let color: Color

    var body: some View {
        if radius > 0.5 {
            GeometryReader { geo in
                let card = CGRect(origin: .zero, size: geo.size)
                Path { p in
                    p.addRect(card.insetBy(dx: -400, dy: -400))
                    p.addRoundedRect(in: card, cornerSize: CGSize(width: radius, height: radius), style: .continuous)
                }
                .fill(color, style: FillStyle(eoFill: true))
                .opacity(min(1, radius / 10))
            }
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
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
                withAnimation(.snappy(duration: 0.28)) { ui.smallBar = false }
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
