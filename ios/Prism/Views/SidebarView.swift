import SwiftUI

/// Prism's sidebar as on the Mac, sized for a thumb: the spaces box with its light, the address, favorites, open tabs,
/// tabs from the Mac, and Prism's own places at the foot. Swipe across it to move between spaces.
struct SidebarView: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.colorScheme) private var scheme
    let width: CGFloat
    @State private var editing: Space?
    @State private var creating = false
    /// Which space is showing, as a fraction while the pages move. Kept in its own object so a moving swipe redraws the
    /// spaces box and nothing else of the sidebar.
    @State private var pager: SpacePager
    @State private var scroll: ScrollPosition
    @State private var moving = false
    private let ui = BrowserUI.shared

    private var position: CGFloat {
        get { pager.position }
        nonmutating set { pager.position = newValue }
    }

    init(width: CGFloat) {
        self.width = width
        let store = BrowserStore.shared
        _pager = State(initialValue: SpacePager(CGFloat(store.activeSpaceIndex ?? 0)))
        _scroll = State(initialValue: store.activeSpaceID.map { ScrollPosition(id: $0) } ?? ScrollPosition(idType: UUID.self))
    }

    var body: some View {
        // Only the small views below read how far the sidebar is out, so a moving finger redraws them and not the tabs.
        ZStack(alignment: .leading) {
            SidebarDim()
                .ignoresSafeArea()
                .contentShape(Rectangle())
                .onTapGesture { ui.closeSidebar() }
                .gesture(closing)
                .accessibilityLabel(T("Close"))
                .accessibilityAddTraits(.isButton)

            SidebarSlide(width: width) {
                panel
                    .frame(width: width)
                    .frame(maxHeight: .infinity)
                    .background { SidebarGlass(width: width) }
            }
        }
        .onAppear { store.spectrum.refresh() }
        .task {
            // Opening the sidebar can catch the pages between two spaces.
            try? await Task.sleep(for: .milliseconds(450))
            align()
        }
        .sheet(item: $editing) { space in SpaceEditor(space: space, isNew: false).environment(store) }
        .sheet(isPresented: $creating) {
            SpaceEditor(space: Space(name: "", symbol: "circle.hexagongrid", colorHex: SpaceColors.all.randomElement() ?? "#386f9d"), isNew: true).environment(store)
        }
    }

    private var closing: some Gesture {
        DragGesture(minimumDistance: 8)
            .onChanged { v in if v.translation.width < 0 || ui.sidebarHeld { ui.dragSidebar(by: v.translation.width / width) } }
            .onEnded { v in ui.releaseSidebar(velocity: v.velocity.width / width) }
    }

    /// Over the address and the favorites a swipe changes the space too, as it does over the tabs.
    private var sideways: some Gesture {
        DragGesture(minimumDistance: 20).onEnded { v in
            let w = v.translation.width
            guard abs(w) > 50, abs(w) > abs(v.translation.height) * 1.5, let i = store.activeSpaceIndex, let next = store.spaces[safe: i + (w < 0 ? 1 : -1)] else { return }
            go(to: next)
        }
    }

    private var panel: some View {
        VStack(alignment: .leading, spacing: 12) {
            VStack(spacing: 10) {
                PagedSpaceBox(pager: pager, choose: { go(to: $0) }, edit: { editing = $0 }, create: { creating = true })
                VStack(spacing: 10) {
                    address
                    if !store.favorites.isEmpty { FavoritesGrid(open: open) }
                }
                // First in line, or a swipe that ends on the button it began on would also press it.
                .highPriorityGesture(sideways)
            }
            .padding(.horizontal, 14)
            pages
            foot.padding(.horizontal, 18)
        }
        .padding(.top, 8)
        .padding(.bottom, 6)
    }

    private var address: some View {
        let site = store.activeSession?.url?.displayHost
        return Button {
            ui.closeSidebar()
            ui.openBeam()
        } label: {
            HStack(spacing: 10) {
                Image(systemName: site == nil ? "magnifyingglass" : "lock").font(.system(size: 15, weight: .medium)).foregroundStyle(store.theme.secondary).frame(width: 28)
                Text(site ?? T("Search or enter address")).font(.system(size: 16)).foregroundStyle(site == nil ? store.theme.secondary : store.theme.text).lineLimit(1)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 10)
            .frame(height: 46)
            .prismEdge(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .contentShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(PrismPress(scale: 0.97))
    }

    // MARK: Spaces side by side

    private var pages: some View {
        ScrollView(.horizontal) {
            LazyHStack(spacing: 0) {
                ForEach(store.spaces) { space in
                    TabsList(space: space, onPick: { ui.closeSidebar() })
                        .containerRelativeFrame(.horizontal)
                        .id(space.id)
                }
            }
            .scrollTargetLayout()
        }
        .scrollIndicators(.hidden)
        .scrollTargetBehavior(.paging)
        .scrollPosition($scroll)
        .onScrollGeometryChange(for: CGFloat.self) { $0.contentOffset.x / max(1, $0.containerSize.width) } action: { _, now in position = now }
        .onScrollPhaseChange { before, phase in
            guard phase == .idle else { return moving = true }
            moving = false
            // The page underneath changes once the swipe has come to rest, so the swipe itself stays light.
            if before != .animating, let space = store.spaces[safe: Int(position.rounded())], space.id != store.activeSpaceID {
                Haptics.tick()
                store.selectSpace(space.id)
            }
            align()
        }
        .onChange(of: store.activeSpaceID) { _, now in
            guard let now, let i = store.activeSpaceIndex, abs(position - CGFloat(i)) > 0.5 else { return }
            withAnimation(.snappy(duration: 0.32)) { scroll.scrollTo(id: now) }
        }
        .frame(maxHeight: .infinity)
    }

    private func go(to space: Space) {
        Haptics.tick()
        store.selectSpace(space.id)
    }

    /// Puts the pages exactly on the open space when they rest a little beside it.
    private func align() {
        guard !moving, let id = store.activeSpaceID, let i = store.activeSpaceIndex, abs(position - CGFloat(i)) > 0.005 else { return }
        scroll.scrollTo(id: id)
    }

    // MARK: Foot

    private var foot: some View {
        HStack(spacing: 0) {
            button("gearshape", T("Settings")) { ui.settings = true }
            Spacer()
            // Spectrum is only its icon here, in the accent colour while a focus timer runs.
            if store.settings.showSpectrum {
                button("chart.bar.xaxis", "Spectrum", lit: store.spectrum.focus != nil) { ui.spectrumCard = true }
            }
            button("square.grid.2x2", T("Boards")) { ui.boards = true }
            button("book.closed", T("Library")) { ui.library = true }
            button("arrow.down.to.line", T("Downloads")) { ui.downloads = true }
        }
        .padding(.horizontal, -8)
    }

    private func button(_ symbol: String, _ label: String, lit: Bool = false, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: 18, weight: .regular)).frame(width: 46, height: 44).contentShape(Rectangle())
        }
        .buttonStyle(PrismPress(scale: 0.85))
        .foregroundStyle(lit ? store.theme.accent : store.theme.secondary)
        .accessibilityLabel(label)
        .accessibilityIdentifier("sidebar-" + symbol)
    }

    private func open(_ url: URL) {
        store.openOrSwitch(url)
        ui.closeSidebar()
    }
}

/// Favorites as a row of icons, four across. Hold one and drag it onto another to move it.
struct FavoritesGrid: View {
    @Environment(BrowserStore.self) private var store
    let open: (URL) -> Void

    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 4), spacing: 8) {
            ForEach(store.favorites.prefix(12)) { fav in
                Button { open(fav.url) } label: {
                    FaviconView(url: fav.url, size: 26)
                        .frame(maxWidth: .infinity)
                        .frame(height: 50)
                        .prismEdge(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        .contentShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                .buttonStyle(PrismPress(scale: 0.9))
                .transition(.scale(scale: 0.6).combined(with: .opacity))
                .contextMenu {
                    Button { store.open(fav.url, newTab: true); BrowserUI.shared.closeSidebar() } label: { Label(T("Open in New Tab"), systemImage: "plus.square.on.square") }
                    Button(role: .destructive) { withAnimation { store.removeFavorite(fav.id) } } label: { Label(T("Remove from Favorites"), systemImage: "star.slash") }
                }
                .draggable(fav.id)
                .dropDestination(for: String.self) { ids, _ in
                    guard let id = ids.first, store.bookmarks.contains(where: { $0.id == id }) else { return false }
                    withAnimation(.snappy) { store.moveFavorite(id, before: fav.id) }
                    return true
                }
                .accessibilityLabel(fav.title)
            }
        }
    }
}

/// The tabs of one space: pinned first, then Open tabs, then what is open on the Mac. Swipe a tab left to close it,
/// right to pin it.
struct TabsList: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.colorScheme) private var scheme
    let space: Space
    let onPick: () -> Void

    var body: some View {
        let pinned = space.tabs.filter(\.pinned), normal = space.tabs.filter { !$0.pinned }
        List {
            if !pinned.isEmpty { ForEach(pinned) { row($0) } }
            header(space.isPrivate ? T("Private") : T("Open tabs")) {
                Button {
                    store.selectSpace(space.id)
                    onPick()
                    BrowserUI.shared.openBeam(newTab: true)
                } label: {
                    Image(systemName: "plus").font(.system(size: 17, weight: .medium)).frame(width: 44, height: 36).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(T("New Tab"))
            }
            if normal.isEmpty {
                Text(space.isPrivate ? T("Private tabs are erased when you close them.") : T("No tabs yet"))
                    .font(.subheadline).foregroundStyle(store.theme.secondary).padding(.horizontal, 12).plainRow()
            }
            ForEach(normal) { row($0) }
                .onMove { from, to in
                    let offset = pinned.count
                    store.moveTabs(in: space.id, from: IndexSet(from.map { $0 + offset }), to: to + offset)
                }
            if !space.isPrivate {
                ForEach(store.mac.openElsewhere) { device in
                    header(device.name) { EmptyView() }
                    ForEach(Array(device.tabs.prefix(8).enumerated()), id: \.offset) { _, tab in remote(tab) }
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .environment(\.defaultMinListRowHeight, 36)
        .scrollBounceBehavior(.basedOnSize)
    }

    private func header<Trailing: View>(_ title: String, @ViewBuilder trailing: () -> Trailing) -> some View {
        HStack {
            Text(title).font(.system(size: 13, weight: .semibold)).lineLimit(1)
            Spacer()
            trailing()
        }
        .foregroundStyle(store.theme.secondary)
        .padding(.leading, 12)
        .frame(height: 36)
        .plainRow()
    }

    private func remote(_ tab: MacSync.Device.Tab) -> some View {
        let url = URL(string: tab.url)
        return Button {
            if let url { store.open(url, newTab: true) }
            onPick()
        } label: {
            HStack(spacing: 12) {
                FaviconView(url: url, size: 22)
                Text(tab.title.isEmpty ? url?.displayHost ?? "" : tab.title).font(.system(size: 16)).foregroundStyle(store.theme.text).lineLimit(1)
                Spacer(minLength: 4)
                Image(systemName: "laptopcomputer").font(.system(size: 12)).foregroundStyle(store.theme.secondary)
            }
            .padding(.horizontal, 12)
            .frame(height: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .plainRow()
    }

    private func row(_ tab: TabState) -> some View {
        let active = tab.id == space.activeTab, asleep = store.existingSession(tab.id)?.isAwake != true
        return Button {
            Haptics.tick()
            store.select(tabID: tab.id)
            onPick()
        } label: {
            HStack(spacing: 12) {
                if tab.url == nil {
                    Image(systemName: "plus").frame(width: 22, height: 22).foregroundStyle(store.theme.secondary)
                } else {
                    FaviconView(url: tab.url, size: 22).opacity(asleep && !active ? 0.75 : 1)
                }
                Text(tab.title.isEmpty ? tab.url?.displayHost ?? T("New Tab") : tab.title)
                    .font(.system(size: 16, weight: active ? .semibold : .regular))
                    .foregroundStyle(asleep && !active ? store.theme.secondary : store.theme.text)
                    .lineLimit(1)
                Spacer(minLength: 4)
                if tab.pinned { Image(systemName: "pin.fill").font(.system(size: 11)).foregroundStyle(store.theme.secondary) }
            }
            .padding(.horizontal, 12)
            .frame(height: 46)
            .background {
                // The Mac's raised white glass lens under the tab in front; it grows in on a spring when a tab is picked.
                if active {
                    Color.clear.prismEdge(RoundedRectangle(cornerRadius: 16, style: .continuous), fill: PrismGlassInk.lens(scheme == .dark), raised: true)
                        .transition(.scale(scale: 0.92).combined(with: .opacity))
                }
            }
            .animation(PrismMotion.spring(0.34, bounce: 0.2), value: active)
            .contentShape(Rectangle())
        }
        .buttonStyle(PrismPress(scale: 0.97))
        .plainRow()
        .swipeActions(edge: .trailing, allowsFullSwipe: true) {
            Button(role: .destructive) { Haptics.soften(); withAnimation { store.close(tabID: tab.id) } } label: { Label(T("Close"), systemImage: "xmark") }
        }
        .swipeActions(edge: .leading) {
            Button { Haptics.tick(); withAnimation { store.togglePin(tabID: tab.id) } } label: { Label(tab.pinned ? T("Unpin") : T("Pin"), systemImage: tab.pinned ? "pin.slash" : "pin") }
                .tint(store.theme.accent)
        }
        .contextMenu { TabMenu(tab: tab, space: space) }
    }
}

/// What holding a tab offers, the same in the sidebar and the overview.
struct TabMenu: View {
    @Environment(BrowserStore.self) private var store
    let tab: TabState
    let space: Space

    var body: some View {
        if let url = tab.url {
            ShareLink(item: url) { Label(T("Share"), systemImage: "square.and.arrow.up") }
            Button { UIPasteboard.general.url = url; Toast.show(T("Link copied"), symbol: "link") } label: { Label(T("Copy Link"), systemImage: "link") }
            Button { store.addFavorite(url: url, title: tab.title) } label: { Label(T("Add to Favorites"), systemImage: "star") }
        }
        Button { withAnimation { store.togglePin(tabID: tab.id) } } label: { Label(tab.pinned ? T("Unpin") : T("Pin"), systemImage: tab.pinned ? "pin.slash" : "pin") }
        Button { store.duplicate(tabID: tab.id) } label: { Label(T("Duplicate"), systemImage: "plus.square.on.square") }
        if BrowserUI.shared.roomForTwo, space.id == store.activeSpaceID, tab.id != space.activeTab, space.split?.contains(tab.id) != true {
            Button { withAnimation(PrismMotion.spring(0.4, bounce: 0.1)) { store.openSplit(with: tab.id) } } label: { Label(T("Open in Split View"), systemImage: "rectangle.split.2x1") }
        }
        let others = store.spaces.filter { $0.id != space.id && !$0.isPrivate }
        if !others.isEmpty {
            Menu {
                ForEach(others) { other in Button { store.moveTab(tab.id, to: other.id) } label: { Label(other.name, systemImage: other.symbol) } }
            } label: { Label(T("Move to Space"), systemImage: "arrow.right.square") }
        }
        Divider()
        Button(role: .destructive) { withAnimation { store.close(tabID: tab.id) } } label: { Label(T("Close Tab"), systemImage: "xmark") }
        if space.tabs.count > 1 {
            Button(role: .destructive) { withAnimation { store.closeOtherTabs(than: tab.id, in: space.id) } } label: { Label(T("Close Other Tabs"), systemImage: "xmark.square") }
        }
    }
}

private extension View {
    func plainRow() -> some View {
        listRowInsets(EdgeInsets(top: 1, leading: 14, bottom: 1, trailing: 14)).listRowBackground(Color.clear).listRowSeparator(.hidden)
    }
}

/// The sidebar's right side as glass: light catching the rounded edge, and a thin thread of spectrum just inside it, as
/// light through a prism. The thread brightens while a finger pulls the sidebar and settles when it rests.
private struct SidebarEdge<S: InsettableShape>: View {
    let shape: S
    let pulling: Bool
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let dark = scheme == .dark
        ZStack {
            PrismEdgeLine(shape: shape)
            // Light along the curved right edge, strongest at its middle.
            shape.strokeBorder(LinearGradient(stops: [.init(color: .clear, location: 0.72), .init(color: PrismGlassInk.hi(dark).opacity(0.9), location: 1)],
                                              startPoint: .leading, endPoint: .trailing), lineWidth: 1.2)
            // The spectral thread: the Prism colours top to bottom, a few points inside the edge, soft at both sides
            // (by a gradient, not a blur, which would be drawn again on every frame of a pull).
            HStack(spacing: 0) {
                Spacer(minLength: 0)
                LinearGradient(colors: PrismGlassInk.spectrum + [PrismGlassInk.spectrum[0]], startPoint: .top, endPoint: .bottom)
                    .frame(width: 5)
                    .mask(LinearGradient(stops: [.init(color: .clear, location: 0.04), .init(color: .black, location: 0.2), .init(color: .black, location: 0.8), .init(color: .clear, location: 0.96)], startPoint: .top, endPoint: .bottom))
                    .mask(LinearGradient(colors: [.clear, .black, .clear], startPoint: .leading, endPoint: .trailing))
                    .padding(.trailing, 0.5)
            }
            .blendMode(dark ? .plusLighter : .normal)
            .opacity(pulling ? (dark ? 0.75 : 0.6) : (dark ? 0.32 : 0.24))
            .animation(.easeOut(duration: 0.3), value: pulling)
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// Which space the sidebar's pages show, as a fraction while they move.
@MainActor
@Observable
final class SpacePager {
    var position: CGFloat
    init(_ position: CGFloat) { self.position = position }
}

/// The spaces box, following the pages as they move.
private struct PagedSpaceBox: View {
    let pager: SpacePager
    let choose: (Space) -> Void
    let edit: (Space) -> Void
    let create: () -> Void

    var body: some View { SpaceBox(position: pager.position, choose: choose, edit: edit, create: create) }
}

/// The dimming over the page, as deep as the sidebar is out.
private struct SidebarDim: View {
    private let ui = BrowserUI.shared
    var body: some View { Color.black.opacity(0.22 * min(1, ui.sidebar)) }
}

/// Slides its content in and out with the finger.
private struct SidebarSlide<Content: View>: View {
    let width: CGFloat
    @ViewBuilder let content: Content
    private let ui = BrowserUI.shared

    var body: some View { content.offset(x: (min(1, ui.sidebar) - 1) * (width + 34)) }
}

/// The Mac's Prizma glass behind the sidebar. The parts that follow the finger are here; the glass itself is drawn by
/// `SidebarMaterial`, which a pull doesn't touch.
private struct SidebarGlass: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.colorScheme) private var scheme
    let width: CGFloat
    /// Counts each time the sidebar comes to rest open, for the sweep of light round its edge.
    @State private var opened = 0
    private let ui = BrowserUI.shared

    var body: some View {
        let shape = UnevenRoundedRectangle(bottomTrailingRadius: 34, topTrailingRadius: 34, style: .continuous)
        // Stretches a little past fully open while a finger pulls too far, then springs back.
        let stretch = 1 + max(0, ui.sidebar - 1)
        SidebarMaterial(width: width, shape: shape)
            .overlay { SidebarEdge(shape: shape, pulling: ui.sidebar > 0.002 && ui.sidebar < 0.999) }
            .rimSweep(shape, trigger: opened, width: 1.6)
            // A shadow drawn as a gradient beside the edge: a real shadow on a shape this big is drawn again on every frame.
            .background(alignment: .trailing) {
                LinearGradient(colors: [.black.opacity(scheme == .dark ? 0.32 : 0.12), .black.opacity(0)], startPoint: .leading, endPoint: .trailing)
                    .frame(width: 28)
                    .offset(x: 28)
                    .opacity(min(1, ui.sidebar))
            }
            .scaleEffect(x: stretch, y: 1, anchor: .leading)
            .ignoresSafeArea()
            .onChange(of: ui.sidebar >= 1) { _, open in if open && store.settings.spectralEdges { opened += 1 } }
    }
}

/// The glass: a light veil over the system glass (more of it towards Tinted and up the Glass slider), the open site's
/// colour from the top left, a little from the bottom and along the page edge (page light), and the space's colour low down.
private struct SidebarMaterial: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.colorScheme) private var scheme
    let width: CGFloat
    let shape: UnevenRoundedRectangle

    var body: some View {
        let s = store.settings, dark = scheme == .dark, tinted = s.glass == .tinted
        let site = store.activeSession?.themeColor.map { Color($0) }
        let space = store.activeSpace.map { Color(hex: $0.colorHex) } ?? store.theme.accent
        // The site's colour, or the space's when the site has none (the Mac falls back to the favicon's).
        let light = (site ?? space).opacity(site == nil ? 0.55 : 1)
        let level = s.pageLight * (dark ? 0.85 : 1) * (tinted ? 1 : 0.6)
        let veil = dark ? Color(hex: "#14161c").mix(with: store.theme.sidebar, by: 0.55) : Color(hex: "#fbfbfe").mix(with: store.theme.sidebar, by: 0.42)
        let amount = tinted ? 0.34 + s.glassLevel * 0.5 : 0.14 + s.glassLevel * 0.42
        ZStack {
            shape.fill(veil.opacity(min(0.94, amount)))
            if tinted {
                shape.fill(LinearGradient(colors: [store.theme.sidebar.opacity(0.5), store.theme.sidebar.opacity(0.18)], startPoint: .top, endPoint: .bottom))
                shape.fill(RadialGradient(colors: [space.opacity(dark ? 0.2 : 0.14), .clear], center: UnitPoint(x: 0, y: 1), startRadius: 0, endRadius: width * 1.1))
            }
            if level > 0 {
                shape.fill(EllipticalGradient(colors: [light.opacity(0.7 * level), .clear], center: UnitPoint(x: 0.3, y: 0), startRadiusFraction: 0, endRadiusFraction: 0.72))
                shape.fill(EllipticalGradient(colors: [light.opacity(0.4 * level), .clear], center: UnitPoint(x: 0, y: 1), startRadiusFraction: 0, endRadiusFraction: 0.7))
                shape.fill(LinearGradient(stops: [.init(color: .clear, location: 0.45), .init(color: light.opacity(0.43 * level), location: 0.96)], startPoint: .leading, endPoint: .trailing))
            }
        }
        .animation(.easeOut(duration: 0.4), value: store.activeSession?.themeColor)
        .animation(.easeOut(duration: 0.4), value: store.activeSpaceID)
        .prismGlass(in: shape, style: .tinted, tint: tinted ? store.theme.sidebar.opacity(0.3) : nil, edge: false)
    }
}
