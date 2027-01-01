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
                    .onChanged { v in if v.translation.width > 0 || ui.sidebarHeld { ui.dragSidebar(by: v.translation.width / SidebarWidth.of(width)) } }
                    .onEnded { v in ui.releaseSidebar(velocity: v.velocity.width / SidebarWidth.of(width)) }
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
                splitView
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
                    Button { session.printPage() } label: { Label(T("Print"), systemImage: "printer") }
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

    private func showOverview() { ui.openOverview() }

    /// Two pages side by side, only where there is room for two: an open iPhone Duo or an iPad.
    @ViewBuilder
    private var splitView: some View {
        if ui.roomForTwo {
            if store.splitTabs != nil {
                Menu {
                    Button { store.swapSplit() } label: { Label(T("Swap Sides"), systemImage: "arrow.left.arrow.right") }
                    Button { store.closeSplit() } label: { Label(T("Show Only This Page"), systemImage: "rectangle") }
                } label: { Label(T("Split View"), systemImage: "rectangle.split.2x1") } primaryAction: { store.closeSplit() }
            } else {
                Button { withAnimation(PrismMotion.spring(0.4, bounce: 0.1)) { store.openSplit() } } label: { Label(T("Split View"), systemImage: "rectangle.split.2x1") }
            }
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
    @GestureState private var held = false
    /// The page has come loose and follows the finger.
    @State private var lifted = false
    /// Pulled far enough up that letting go shows every tab.
    @State private var armed = false
    /// How far the finger had moved when the page came loose.
    @State private var slack: CGFloat = 0
    private let ui = BrowserUI.shared

    var body: some View {
        let url = session?.url
        ZStack {
            // The address goes with its page: the next tab's comes in beside it as that page does.
            SlidingAddress(room: room) { whole(url) }.frame(width: room, height: BrowserView.barHeight).opacity(small ? 0 : 1).allowsHitTesting(!small).accessibilityHidden(small)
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
        .rimSweep(Capsule(), trigger: ui.turns)
        // Beam's field is this same glass, so the bar leaves its place empty while Beam is out.
        .opacity(ui.beam ? 0 : 1)
        .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { if !ui.beam { ui.address = $0 } }
        // Small, it is still as easy to hit.
        .padding(.top, small ? 14 : 0)
        .contentShape(.interaction, Rectangle())
        .contentShape(.contextMenuPreview, Capsule())
        .onTapGesture { if small { grow() } else { ui.openBeam() } }
        .gesture(drag)
        .onChange(of: held) { _, now in if !now { DispatchQueue.main.async { cancelled() } } }
        .contextMenu {
            if let url {
                Button { UIPasteboard.general.url = url } label: { Label(T("Copy Link"), systemImage: "link") }
            }
            PasteAndGo()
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

    /// The system took the finger away (a call, an alert): whatever it held goes back to its place.
    private func cancelled() {
        guard way != nil else { return }
        way = nil
        armed = false
        ui.releaseSide(velocity: 0)
        if lifted { lifted = false; ui.drop() }
        if ui.barDrop > 0 { withAnimation(PrismMotion.spring(0.4)) { ui.barDrop = 0 } }
    }

    private var drag: some Gesture {
        DragGesture(minimumDistance: 10, coordinateSpace: .global)
            .updating($held) { _, on, _ in on = true }
            .onChanged { v in
                if small { return }
                if way == nil {
                    way = abs(v.translation.width) > abs(v.translation.height) ? .horizontal : .vertical
                }
                if way == .horizontal {
                    ui.dragSide(.tabs, by: v.translation.width)
                } else if !lifted, v.translation.height > 0 {
                    // Down: the bar follows with a rubber band's give, and shrinks when let go.
                    guard session?.url != nil else { return }
                    ui.barDrop = 22 * (1 - 1 / (1 + v.translation.height / 60))
                } else {
                    if !lifted {
                        lifted = true
                        slack = -v.translation.height
                        ui.barDrop = 0
                        ui.lift()
                    }
                    ui.raise(up: -v.translation.height - slack, aside: v.translation.width)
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
                if went == .horizontal { return ui.releaseSide(velocity: v.velocity.width) }
                if ui.barDrop > 0 {
                    let shrink = v.translation.height > 24 || v.velocity.height > 300
                    if shrink { Haptics.tick() }
                    withAnimation(PrismMotion.spring(0.42, bounce: 0.16)) {
                        ui.barDrop = 0
                        if shrink { ui.smallBar = true }
                    }
                } else if lifted {
                    lifted = false
                    if v.predictedEndTranslation.height < -110 { ui.land(velocity: v.velocity.height) } else { ui.drop(velocity: v.velocity.height) }
                }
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

/// The address moving with its page. A view of its own, so a finger redraws two lines of text and not the whole bar.
private struct SlidingAddress<Content: View>: View {
    @Environment(BrowserStore.self) private var store
    let room: CGFloat
    @ViewBuilder let content: Content
    private let ui = BrowserUI.shared

    var body: some View {
        let step = ui.tabDrag < 0 ? 1 : -1, stride = room + 16
        let x = ui.tabDrag / ((ui.side == .tabs ? ui.home.width : ui.screen.width) + BrowserView.tabGap) * stride
        ZStack {
            content.offset(x: x)
            if ui.tabDrag != 0, let next = ui.beside(step) {
                beside(next.tab.url).frame(width: room).offset(x: x + CGFloat(step) * stride).accessibilityHidden(true)
            }
        }
    }

    /// Laid out as the address it is about to be.
    private func beside(_ url: URL?) -> some View {
        HStack(spacing: 8) {
            Image(systemName: url == nil ? "magnifyingglass" : "lock.fill").font(.system(size: url == nil ? 14 : 11, weight: .semibold)).foregroundStyle(store.theme.secondary)
            Text(url.map { store.settings.search.query(in: $0) ?? $0.displayHost } ?? T("Search or enter address"))
                .font(.system(size: 16, weight: url == nil ? .regular : .medium))
                .foregroundStyle(url == nil ? store.theme.secondary : store.theme.text)
                .lineLimit(1)
                .frame(maxWidth: .infinity)
            Image(systemName: "arrow.clockwise").font(.system(size: 14, weight: .semibold)).frame(width: 32, height: 44)
                .foregroundStyle(store.theme.secondary).opacity(url == nil ? 0 : 1)
        }
        .padding(.leading, 16)
        .padding(.trailing, 8)
    }
}

/// Looks at the clipboard only when the menu opens. Asking on every redraw of the bar cost a call to another process each time.
private struct PasteAndGo: View {
    @Environment(BrowserStore.self) private var store

    var body: some View {
        if UIPasteboard.general.hasStrings || UIPasteboard.general.hasURLs {
            Button {
                if let s = UIPasteboard.general.url?.absoluteString ?? UIPasteboard.general.string { store.open(s) }
            } label: { Label(T("Paste and Go"), systemImage: "doc.on.clipboard") }
        }
    }
}
