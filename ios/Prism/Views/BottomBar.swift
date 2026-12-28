import SwiftUI
import WebKit

/// The bar under the thumb. Its order follows the hand that holds the phone; sideways on the address goes to the next
/// tab, up shows every tab, and holding Back lists the pages behind.
struct BottomBar: View {
    @Environment(BrowserStore.self) private var store
    let width: CGFloat
    private let ui = BrowserUI.shared
    static let gap: CGFloat = 8

    var body: some View {
        let session = store.activeSession, left = store.settings.leftHanded, small = ui.smallBar && session?.url != nil
        let goesBack = session?.canGoBack == true
        // The address is one piece of glass that only changes its size, so shrinking builds nothing new while a page scrolls.
        let step = BrowserView.barHeight + Self.gap, full = min(width, 700) - 24
        let before = step * (left ? 1 : goesBack ? 2 : 1), after = step * (left ? goesBack ? 2 : 1 : 1)
        ZStack(alignment: .bottom) {
            if !small {
                HStack(spacing: Self.gap) {
                    if left { PageMenu(session: session) } else { sidebarButton; back(session) }
                    Spacer(minLength: 0)
                    if left { back(session); sidebarButton } else { PageMenu(session: session) }
                }
                .transition(.scale(scale: 0.7, anchor: .bottom).combined(with: .opacity))
            }
            AddressPill(session: session, width: width, room: max(80, full - before - after), small: small)
                .offset(x: small ? 0 : (before - after) / 2)
        }
        .frame(width: full)
        .glassGroup(spacing: 10)
        // Follows a finger pulling the bar down, with a rubber band's give.
        .offset(y: ui.barDrop)
        .animation(.snappy(duration: 0.25), value: session?.canGoBack)
        .padding(.bottom, 4)
        .frame(maxWidth: .infinity)
    }

    private var sidebarButton: some View {
        BarIcon(symbol: "sidebar.left")
            .onTapGesture { ui.openSidebar() }
            // Hold for the spaces, so a space is one touch away without opening the sidebar.
            .contextMenu {
                ForEach(store.spaces) { space in
                    Button { Haptics.tick(); store.selectSpace(space.id) } label: {
                        Label(space.name, systemImage: space.id == store.activeSpaceID ? "checkmark" : space.symbol)
                    }
                }
                Divider()
                Button { ui.openBeam(newTab: true) } label: { Label(T("New Tab"), systemImage: "plus") }
            }
            .gesture(
                DragGesture(minimumDistance: 10, coordinateSpace: .global)
                    .onChanged { v in if v.translation.width > 0 { ui.pullSidebar(v.translation.width / SidebarWidth.of(width)) } }
                    .onEnded { v in
                        if ui.sidebarMounted { ui.releaseSidebar(open: v.predictedEndTranslation.width > SidebarWidth.of(width) * 0.4, velocity: v.velocity.width / SidebarWidth.of(width)) }
                    }
            )
            .accessibilityElement()
            .accessibilityIdentifier("sidebar-button")
            .accessibilityLabel(T("Sidebar"))
            .accessibilityAddTraits(.isButton)
            .accessibilityAction { ui.openSidebar() }
    }

    @ViewBuilder
    private func back(_ session: TabSession?) -> some View {
        if let session, session.canGoBack {
            Menu {
                ForEach(Array(session.backPages.enumerated()), id: \.offset) { _, page in
                    Button { session.go(to: page) } label: { Text(page.title.flatMap { $0.isEmpty ? nil : $0 } ?? page.url.displayHost) }
                }
            } label: {
                BarIcon(symbol: "chevron.backward")
            } primaryAction: {
                session.goBack()
            }
            .transition(.scale.combined(with: .opacity))
            .accessibilityLabel(T("Back"))
        }
    }
}

struct BarIcon: View {
    @Environment(BrowserStore.self) private var store
    let symbol: String

    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: 17, weight: .medium))
            .frame(width: BrowserView.barHeight, height: BrowserView.barHeight)
            .contentShape(Circle())
            .foregroundStyle(store.theme.text)
            .prismGlass(in: Circle(), style: store.settings.glass, interactive: true)
    }
}

// MARK: - The … menu

struct PageMenu: View {
    @Environment(BrowserStore.self) private var store
    let session: TabSession?
    private let ui = BrowserUI.shared

    var body: some View {
        Menu {
            if let session, let url = session.url { textSize(session, url) }
            Section {
                Button { ui.openBeam(newTab: true) } label: { Label(T("New Tab"), systemImage: "plus") }
                if let priv = store.spaces.first(where: \.isPrivate) {
                    Button { store.selectSpace(priv.id); ui.openBeam(newTab: true) } label: { Label(T("New Private Tab"), systemImage: "eye.slash") }
                }
                Button { showOverview() } label: { Label(T("All Tabs"), systemImage: "square.on.square") }
                if !store.closed.isEmpty {
                    Menu {
                        ForEach(store.closed.prefix(12)) { tab in
                            Button { store.reopenClosedTab(tab.id) } label: { Text(tab.title.isEmpty ? tab.url?.displayHost ?? "" : tab.title) }
                        }
                    } label: { Label(T("Recently Closed"), systemImage: "arrow.uturn.backward") } primaryAction: { store.reopenClosedTab() }
                }
            }
            if let session, let url = session.url {
                Section {
                    ShareLink(item: url) { Label(T("Share"), systemImage: "square.and.arrow.up") }
                    keep(session, url)
                    Button { UIPasteboard.general.url = url; Toast.show(T("Link copied"), symbol: "link") } label: { Label(T("Copy Link"), systemImage: "link") }
                }
                Section {
                    let translated = PageTranslator.shared.isOn(session)
                    Button { PageTranslator.shared.toggle(session) } label: { Label(translated ? T("Show Original") : T("Translate Page"), systemImage: "translate") }
                    if session.readerAvailable {
                        Button { store.readerSession = session } label: { Label(T("Reader"), systemImage: "book") }
                    }
                    if store.settings.shield, url.host() != nil {
                        let on = store.shieldEnabled(for: url)
                        Button { store.setShield(!on, forHost: url.displayHost) } label: {
                            Label(on ? T("Turn Off Shield for This Site") : T("Turn On Shield for This Site"), systemImage: on ? "shield.slash" : "checkmark.shield")
                        }
                    }
                    Button { store.summarySession = session } label: { Label(T("Summarize Page"), systemImage: "sparkles") }
                    pageTools(session)
                    Button { session.findOnPage() } label: { Label(T("Find on Page"), systemImage: "text.magnifyingglass") }
                    Button { session.toggleDesktopMode() } label: {
                        Label(session.desktopMode ? T("Request Mobile Site") : T("Request Desktop Site"), systemImage: session.desktopMode ? "iphone" : "desktopcomputer")
                    }
                    if session.canGoForward {
                        Button { session.goForward() } label: { Label(T("Forward"), systemImage: "chevron.forward") }
                    }
                }
            }
            Section {
                Button { ui.library = true } label: { Label(T("Library"), systemImage: "book.closed") }
                Button { ui.boards = true } label: { Label(T("Boards"), systemImage: "square.grid.2x2") }
                Button { ui.downloads = true } label: { Label(T("Downloads"), systemImage: "arrow.down.to.line") }
                Button { ui.settings = true } label: { Label(T("Settings"), systemImage: "gearshape") }
            }
        } label: { BarIcon(symbol: "ellipsis") }
        .accessibilityLabel(T("More"))
    }

    private func showOverview() {
        Task {
            await session?.takePicture()
            ui.openOverview()
        }
    }

    /// Where a page can be kept. A private page only goes where it is put by hand.
    private func keep(_ session: TabSession, _ url: URL) -> some View {
        Menu {
            Button { store.addFavorite(url: url, title: session.title) } label: { Label(T("Favorites"), systemImage: "star") }
            if !session.isPrivate { Button { Library.shared.readLater(session) } label: { Label(T("Reading List"), systemImage: "eyeglasses") } }
            Button { Boards.shared.add(.init(kind: .link, text: session.title, url: url)) } label: { Label(Boards.shared.all.first?.name ?? T("My Board"), systemImage: "square.grid.2x2") }
            if !session.isPrivate {
                Button { ui.note = true } label: { Label(Library.shared.note(for: url) == nil ? T("Note") : T("Open Note"), systemImage: "note.text") }
            }
        } label: { Label(T("Add to…"), systemImage: "plus.square.on.square") }
    }

    private func textSize(_ session: TabSession, _ url: URL) -> some View {
        ControlGroup {
            Button { store.changeZoom(-1, for: session) } label: { Label(T("Smaller Text"), systemImage: "textformat.size.smaller") }
            Button { store.changeZoom(0, for: session) } label: { Text("\(Int((store.zoom(for: url) * 100).rounded()))%") }
            Button { store.changeZoom(1, for: session) } label: { Label(T("Larger Text"), systemImage: "textformat.size.larger") }
        }
        .menuActionDismissBehavior(.disabled)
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

// MARK: - The address

/// The address in a glass capsule. Tap opens Beam, sideways the page follows the finger to the next tab, up shows every
/// tab, hold for link actions. While reading it shrinks to the site's name; a tap or a swipe up brings it back.
struct AddressPill: View {
    @Environment(BrowserStore.self) private var store
    let session: TabSession?
    let width: CGFloat
    /// The width between the buttons.
    let room: CGFloat
    let small: Bool
    @State private var way: Axis?
    /// Pulled far enough up that letting go shows every tab.
    @State private var armed = false
    /// Counts tab changes made by a swipe on the address, for the light that runs round it.
    @State private var turned = 0
    private let ui = BrowserUI.shared

    var body: some View {
        let url = session?.url
        ZStack {
            whole(url).frame(width: room, height: BrowserView.barHeight).opacity(small ? 0 : 1).allowsHitTesting(!small).accessibilityHidden(small)
            Text(url?.displayHost ?? "")
                .font(.system(size: 13, weight: .medium))
                .foregroundStyle(store.theme.text)
                .lineLimit(1)
                .padding(.horizontal, 14)
                .opacity(small ? 1 : 0)
                .accessibilityHidden(!small)
        }
        .frame(width: small ? smallWidth(url) : room, height: small ? 30 : BrowserView.barHeight)
        .clipShape(Capsule())
        .prismGlass(in: Capsule(), style: store.settings.glass, tint: session?.themeColor.map { Color($0).opacity(0.22) }, interactive: true)
        .rimSweep(Capsule(), trigger: turned)
        // Pulled up, the bar stretches towards the overview and gives a tick once letting go will open it.
        .scaleEffect(x: 1 - ui.pull * 0.06, y: 1 + ui.pull * 0.12, anchor: .bottom)
        // Small, it is still as easy to hit.
        .padding(.top, small ? 14 : 0)
        .contentShape(.interaction, Rectangle())
        .contentShape(.contextMenuPreview, Capsule())
        .onTapGesture { if small { grow() } else { ui.openBeam() } }
        .gesture(drag)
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
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier(small ? "small-address" : "address")
        .accessibilityLabel(url.map { $0.displayHost } ?? T("Search or enter address"))
        .accessibilityHint(small ? T("Shows the bar") : "")
        .accessibilityAction { if small { grow() } else { ui.openBeam() } }
        .accessibilityAction(named: T("Next Tab")) { store.selectNeighbourTab(1) }
        .accessibilityAction(named: T("Previous Tab")) { store.selectNeighbourTab(-1) }
        .accessibilityAction(named: T("All Tabs")) { ui.openOverview() }
    }

    private func grow() { withAnimation(PrismMotion.spring(0.4, bounce: 0.18)) { ui.smallBar = false } }

    /// As wide as the site's name.
    private func smallWidth(_ url: URL?) -> CGFloat {
        let text = (url?.displayHost ?? "") as NSString
        return min(room, max(72, ceil(text.size(withAttributes: [.font: UIFont.systemFont(ofSize: 13, weight: .medium)]).width) + 32))
    }

    /// The whole address: lock, site, Reader and reload.
    private func whole(_ url: URL?) -> some View {
        HStack(spacing: 8) {
            badge(url)
            Text(label(url))
                .font(.system(size: 16, weight: url == nil ? .regular : .medium))
                .foregroundStyle(url == nil ? store.theme.secondary : store.theme.text)
                .lineLimit(1)
                .truncationMode(.middle)
                .frame(maxWidth: .infinity)
            if let session, session.readerAvailable {
                button("book", T("Reader")) { store.readerSession = session }
            }
            if let session, url != nil {
                button(session.isLoading ? "xmark" : "arrow.clockwise", session.isLoading ? T("Stop") : T("Reload")) { session.reload() }
            } else {
                Color.clear.frame(width: 30, height: 30)
            }
        }
        .padding(.leading, 16)
        .padding(.trailing, 8)
        .overlay(alignment: .bottom) { progress }
    }

    private var drag: some Gesture {
        DragGesture(minimumDistance: 10, coordinateSpace: .global)
            .onChanged { v in
                if small { return }
                if way == nil {
                    way = abs(v.translation.width) > abs(v.translation.height) ? .horizontal : .vertical
                    // The page is pictured as it leaves, so it is right in the overview and on the way back.
                    Task { await session?.takePicture() }
                }
                if way == .horizontal {
                    let x = v.translation.width
                    // At the first and last tab the page gives a little and comes back.
                    ui.tabDrag = store.neighbourTab(x < 0 ? 1 : -1) == nil ? x * 0.22 : x
                } else if v.translation.height > 0, session?.url != nil {
                    // Down: the bar follows with a rubber band's give, and shrinks when let go.
                    ui.pull = 0
                    ui.barDrop = 22 * (1 - 1 / (1 + v.translation.height / 60))
                } else {
                    ui.barDrop = 0
                    ui.pull = min(1, max(0, -v.translation.height / 180))
                    let now = -v.translation.height > 110
                    if now != armed { armed = now; if now { Haptics.tick() } }
                }
            }
            .onEnded { v in
                if small {
                    guard v.translation.height < -14 || v.velocity.height < -250 else { return }
                    Haptics.tick()
                    return grow()
                }
                let went = way
                way = nil
                armed = false
                if went == .horizontal { turn(v); return }
                if ui.barDrop > 0 {
                    let shrink = v.translation.height > 24 || v.velocity.height > 300
                    if shrink { Haptics.tick() }
                    withAnimation(PrismMotion.spring(0.42, bounce: 0.16)) {
                        ui.barDrop = 0
                        if shrink { ui.smallBar = true }
                    }
                } else if v.predictedEndTranslation.height < -110 {
                    ui.openOverview(velocity: -v.velocity.height / 180)
                } else {
                    withAnimation(PrismMotion.fling(from: ui.pull, to: 0, velocity: -v.velocity.height / 180, duration: 0.36)) { ui.pull = 0 }
                }
            }
    }

    private func turn(_ v: DragGesture.Value) {
        let step = v.translation.width < 0 ? 1 : -1
        guard let next = store.neighbourTab(step), v.predictedEndTranslation.width * CGFloat(-step) > width * 0.42 else {
            withAnimation(PrismMotion.fling(from: ui.tabDrag, to: 0, velocity: v.velocity.width, duration: 0.4, bounce: 0.12)) { ui.tabDrag = 0 }
            return
        }
        Haptics.tick()
        // The page carries on at the finger's speed into the next one.
        let end = CGFloat(-step) * (width + BrowserView.tabGap)
        withAnimation(PrismMotion.fling(from: ui.tabDrag, to: end, velocity: v.velocity.width, duration: 0.34)) { ui.tabDrag = end } completion: {
            store.select(tabID: next.id)
            ui.tabDrag = 0
            if store.settings.spectralEdges { turned += 1 }
        }
    }

    @ViewBuilder
    private func badge(_ url: URL?) -> some View {
        if store.activeSpace?.isPrivate == true {
            Image(systemName: "eye.slash").font(.system(size: 13, weight: .semibold)).foregroundStyle(store.theme.secondary)
        } else if let url, url.scheme == "https", session?.isSecure == true {
            Image(systemName: "lock.fill").font(.system(size: 11, weight: .semibold)).foregroundStyle(store.theme.secondary)
        } else if url != nil {
            Image(systemName: "exclamationmark.triangle").font(.system(size: 12)).foregroundStyle(.orange).accessibilityLabel(T("Not secure"))
        } else {
            Image(systemName: "magnifyingglass").font(.system(size: 14, weight: .medium)).foregroundStyle(store.theme.secondary)
        }
    }

    private func button(_ symbol: String, _ label: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: 14, weight: .semibold)).frame(width: 32, height: 44).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .foregroundStyle(store.theme.secondary)
        .accessibilityLabel(label)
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
        return store.settings.search.query(in: url) ?? url.displayHost
    }
}
