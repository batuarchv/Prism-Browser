import SwiftUI
import WebKit

/// The whole browser: the page edge to edge, a glass bar at the bottom, the sidebar from the left and Beam on top.
struct BrowserView: View {
    @Environment(BrowserStore.self) private var store
    @State private var showSidebar = LaunchOptions.screenshotScene == "sidebar"
    @State private var showBeam = LaunchOptions.screenshotScene?.hasPrefix("beam") == true
    @State private var beamNewTab = false
    @State private var showSettings = LaunchOptions.screenshotScene == "settings"
    @State private var spectrumTimer = Timer.publish(every: 30, on: .main, in: .common).autoconnect()

    static let barHeight: CGFloat = 50

    var body: some View {
        ZStack(alignment: .bottom) {
            store.theme.canvas.ignoresSafeArea()

            content
                .id(store.activeSpaceID)
                .transition(.opacity)

            VStack(spacing: 10) {
                ToastView()
                if let tool = store.pageTool {
                    PageToolPanel(state: tool)
                } else {
                    if !showBeam && !showSidebar { PasswordBanner() }
                    BottomBar(showSidebar: $showSidebar, showBeam: $showBeam, beamNewTab: $beamNewTab, showSettings: $showSettings)
                }
            }

            if showSidebar {
                SidebarView(isShown: $showSidebar, showBeam: $showBeam, beamNewTab: $beamNewTab, showSettings: $showSettings)
                    .transition(.identity)
                    .zIndex(2)
            }

            if showBeam {
                BeamView(isShown: $showBeam, newTab: beamNewTab)
                    .transition(.opacity.combined(with: .scale(scale: 0.98)))
                    .zIndex(3)
            }
        }
        .animation(.spring(duration: 0.38, bounce: 0.18), value: showBeam)
        .sheet(isPresented: $showSettings) {
            SettingsView().environment(store)
        }
        .sheet(item: Binding(get: { store.lensURL.map(IdentifiedURL.init) }, set: { store.lensURL = $0?.url })) { item in
            LensView(url: item.url).environment(store)
        }
        .fullScreenCover(item: Binding(get: { store.readerSession }, set: { store.readerSession = $0 })) { session in
            ReaderView(session: session).environment(store)
        }
        .sheet(item: Binding(get: { store.summarySession }, set: { store.summarySession = $0 })) { session in
            SummaryView(session: session).environment(store)
        }
        .sheet(item: Binding(get: { store.sharedFile.map(IdentifiedURL.init) }, set: { store.sharedFile = $0?.url })) { item in
            ShareSheet(url: item.url).presentationDetents([.medium, .large])
        }
        .onChange(of: store.activeSession?.id) { store.pageTool = nil }
        .onChange(of: store.activeSession?.url) { store.pageTool = nil }
        .onChange(of: store.settings) { old, new in
            store.scheduleSave()
            if old.shield != new.shield { store.shieldSettingChanged() }
        }
        .onReceive(spectrumTimer) { _ in
            guard let s = store.activeSession, !s.isPrivate, !showBeam else { return }
            store.spectrum.tick(url: s.url, title: s.title)
        }
        .onAppear {
            if store.activeTab == nil, LaunchOptions.screenshotScene == nil, store.activeSpace?.tabs.isEmpty ?? true {
                // First launch shows the start page; nothing to restore.
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        if let session = store.activeSession, session.url != nil || session.isAwake {
            WebContainer(session: session, bottomInset: Self.barHeight + 14)
                .overlay {
                    if let tool = store.pageTool, tool.session === session { PageToolLayer(state: tool).id(tool.tool) }
                }
                .ignoresSafeArea(edges: .bottom)
                .id(session.id)
        } else {
            StartPage(showBeam: $showBeam, beamNewTab: $beamNewTab)
        }
    }
}

// MARK: - Bottom bar

struct BottomBar: View {
    @Environment(BrowserStore.self) private var store
    @Binding var showSidebar: Bool
    @Binding var showBeam: Bool
    @Binding var beamNewTab: Bool
    @Binding var showSettings: Bool
    @State private var dragX: CGFloat = 0

    var body: some View {
        let session = store.activeSession
        HStack(spacing: 8) {
            barButton("sidebar.left", label: T("Sidebar")) {
                withAnimation(.spring(duration: 0.4, bounce: 0.15)) { showSidebar = true }
            }
            if session?.canGoBack == true {
                barButton("chevron.backward", label: T("Back")) { session?.goBack() }
                    .transition(.scale.combined(with: .opacity))
            }
            AddressPill(session: session) {
                beamNewTab = false
                showBeam = true
            }
            .offset(x: dragX)
            .gesture(
                DragGesture(minimumDistance: 18)
                    .onChanged { v in if abs(v.translation.width) > abs(v.translation.height) { dragX = v.translation.width * 0.35 } }
                    .onEnded { v in
                        let w = v.translation.width
                        withAnimation(.spring(duration: 0.3)) { dragX = 0 }
                        if abs(w) > 70, abs(w) > abs(v.translation.height) { store.selectNeighbourTab(w < 0 ? 1 : -1) }
                    }
            )
            menu(session)
        }
        .animation(.snappy(duration: 0.25), value: session?.canGoBack)
        .padding(.horizontal, 12)
        .padding(.bottom, 4)
        .glassGroup(spacing: 10)
    }

    private func barButton(_ symbol: String, label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 17, weight: .medium))
                .frame(width: BrowserView.barHeight, height: BrowserView.barHeight)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .foregroundStyle(store.theme.text)
        .prismGlass(in: Circle(), style: store.settings.glass, interactive: true)
        .accessibilityLabel(label)
    }

    private func menu(_ session: TabSession?) -> some View {
        Menu {
            Section {
                Button { beamNewTab = true; showBeam = true } label: { Label(T("New Tab"), systemImage: "plus") }
                if let priv = store.spaces.first(where: \.isPrivate) {
                    Button { store.selectSpace(priv.id); beamNewTab = true; showBeam = true } label: {
                        Label(T("New Private Tab"), systemImage: "eye.slash")
                    }
                }
                if !store.closed.isEmpty {
                    Button { store.reopenClosedTab() } label: { Label(T("Reopen Closed Tab"), systemImage: "arrow.uturn.backward") }
                }
            }
            if let session, let url = session.url {
                Section {
                    ShareLink(item: url) { Label(T("Share"), systemImage: "square.and.arrow.up") }
                    Button { store.addFavorite(url: url, title: session.title) } label: { Label(T("Add to Favorites"), systemImage: "star") }
                    Button { UIPasteboard.general.url = url; Toast.show(T("Link copied"), symbol: "link") } label: {
                        Label(T("Copy Link"), systemImage: "link")
                    }
                }
                Section {
                    if session.readerAvailable {
                        Button { store.readerSession = session } label: { Label(T("Reader"), systemImage: "book") }
                    }
                    if store.settings.shield, let host = url.host().map({ _ in url.displayHost }) {
                        let on = store.shieldEnabled(for: url)
                        Button { store.setShield(!on, forHost: host) } label: {
                            Label(on ? T("Turn Off Shield for This Site") : T("Turn On Shield for This Site"),
                                  systemImage: on ? "shield.slash" : "checkmark.shield")
                        }
                    }
                    Button { store.summarySession = session } label: { Label(T("Summarize Page"), systemImage: "sparkles") }
                    pageTools(session)
                    Button { session.findOnPage() } label: { Label(T("Find on Page"), systemImage: "text.magnifyingglass") }
                    Button { session.toggleDesktopMode() } label: {
                        Label(session.desktopMode ? T("Request Mobile Site") : T("Request Desktop Site"),
                              systemImage: session.desktopMode ? "iphone" : "desktopcomputer")
                    }
                    if session.canGoForward {
                        Button { session.goForward() } label: { Label(T("Forward"), systemImage: "chevron.forward") }
                    }
                }
            }
            Section {
                Button { showSettings = true } label: { Label(T("Settings"), systemImage: "gearshape") }
            }
        } label: {
            Image(systemName: "ellipsis")
                .font(.system(size: 17, weight: .semibold))
                .frame(width: BrowserView.barHeight, height: BrowserView.barHeight)
                .contentShape(Circle())
                .foregroundStyle(store.theme.text)
                .prismGlass(in: Circle(), style: store.settings.glass, interactive: true)
        }
        .accessibilityLabel(T("More"))
    }

    private func pageTools(_ session: TabSession) -> some View {
        Menu {
            Button { store.pageTool = PageToolState(tool: .image, session: session) } label: { Label(T("Save Image"), systemImage: "photo.badge.arrow.down") }
            Button { store.pageTool = PageToolState(tool: .color, session: session) } label: { Label(T("Pick Color"), systemImage: "eyedropper") }
            Button { store.pageTool = PageToolState(tool: .fonts, session: session) } label: { Label(T("Inspect Fonts"), systemImage: "textformat") }
            Section {
                Button { makeFile(session) { await PageTools.fullPageImage($0) } } label: { Label(T("Full-Page Screenshot"), systemImage: "camera.viewfinder") }
                Button { makeFile(session) { await PageTools.fullPagePDF($0) } } label: { Label(T("Save as PDF"), systemImage: "doc.richtext") }
            }
        } label: { Label(T("Page Tools"), systemImage: "wand.and.stars") }
    }

    private func makeFile(_ session: TabSession, _ make: @escaping (WKWebView) async -> URL?) {
        guard let wv = session.webView else { return }
        Toast.show(T("Capturing the whole page…"), symbol: "camera.viewfinder")
        Task {
            if let url = await make(wv) { store.sharedFile = url }
            else { Toast.show(T("Couldn't capture this page"), symbol: "exclamationmark.triangle") }
        }
    }
}

/// The address in a glass capsule. Tap opens Beam; swipe sideways for the next tab; hold for link actions.
struct AddressPill: View {
    @Environment(BrowserStore.self) private var store
    let session: TabSession?
    let open: () -> Void

    var body: some View {
        let url = session?.url
        let space = store.activeSpace
        HStack(spacing: 8) {
            if space?.isPrivate == true {
                Image(systemName: "eye.slash").font(.system(size: 13, weight: .semibold)).foregroundStyle(store.theme.secondary)
            } else if let url, url.scheme == "https", session?.isSecure == true {
                Image(systemName: "lock.fill").font(.system(size: 11, weight: .semibold)).foregroundStyle(store.theme.secondary)
            } else if url != nil {
                Image(systemName: "exclamationmark.triangle").font(.system(size: 12)).foregroundStyle(.orange)
            } else {
                Image(systemName: "magnifyingglass").font(.system(size: 14, weight: .medium)).foregroundStyle(store.theme.secondary)
            }
            Text(label(url))
                .font(.system(size: 16, weight: url == nil ? .regular : .medium))
                .foregroundStyle(url == nil ? store.theme.secondary : store.theme.text)
                .lineLimit(1)
                .truncationMode(.middle)
                .frame(maxWidth: .infinity)
            if let session, session.readerAvailable {
                Button { store.readerSession = session } label: {
                    Image(systemName: "book").font(.system(size: 14, weight: .semibold)).frame(width: 30, height: 30)
                }
                .buttonStyle(.plain)
                .foregroundStyle(store.theme.secondary)
                .accessibilityLabel(T("Reader"))
            }
            if let session, url != nil {
                Button { session.reload() } label: {
                    Image(systemName: session.isLoading ? "xmark" : "arrow.clockwise")
                        .font(.system(size: 14, weight: .semibold))
                        .frame(width: 30, height: 30)
                }
                .buttonStyle(.plain)
                .foregroundStyle(store.theme.secondary)
                .accessibilityLabel(session.isLoading ? T("Stop") : T("Reload"))
            } else {
                Color.clear.frame(width: 30, height: 30)
            }
        }
        .padding(.leading, 16)
        .padding(.trailing, 8)
        .frame(height: BrowserView.barHeight)
        .overlay(alignment: .bottom) { progress }
        .contentShape(Capsule())
        .prismGlass(in: Capsule(), style: store.settings.glass, tint: tint, interactive: true)
        .onTapGesture(perform: open)
        .contextMenu {
            if let url {
                Button { UIPasteboard.general.url = url } label: { Label(T("Copy Link"), systemImage: "link") }
            }
            if UIPasteboard.general.hasStrings || UIPasteboard.general.hasURLs {
                Button {
                    if let s = UIPasteboard.general.url?.absoluteString ?? UIPasteboard.general.string { store.open(s) }
                } label: { Label(T("Paste and Go"), systemImage: "doc.on.clipboard") }
            }
        }
        .accessibilityAddTraits(.isButton)
        .accessibilityLabel(url.map { $0.displayHost } ?? T("Search or enter address"))
    }

    private var tint: Color? {
        guard let c = session?.themeColor else { return nil }
        return Color(c).opacity(0.22)
    }

    @ViewBuilder
    private var progress: some View {
        if let s = session, s.isLoading, s.progress < 1 {
            GeometryReader { geo in
                Capsule().fill(store.theme.accent)
                    .frame(width: max(8, geo.size.width * s.progress), height: 2.5)
                    .animation(.easeOut(duration: 0.2), value: s.progress)
            }
            .frame(height: 2.5)
            .padding(.horizontal, 22)
            .padding(.bottom, 3)
        }
    }

    private func label(_ url: URL?) -> String {
        guard let url else { return T("Search or enter address") }
        if let q = store.settings.search.query(in: url) { return q }
        return url.displayHost
    }
}

struct IdentifiedURL: Identifiable {
    let url: URL
    var id: String { url.absoluteString }
}
