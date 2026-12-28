import SwiftUI

/// Prism's sidebar as on the Mac, sized for a thumb: the spaces box with its light, the address, favorites, open tabs,
/// tabs from the Mac, and Spectrum's ribbon at the foot. Swipe across it to move between spaces.
struct SidebarView: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.colorScheme) private var scheme
    let width: CGFloat
    @State private var editing: Space?
    @State private var creating = false
    /// Which space is showing, as a fraction while the pages move.
    @State private var position: CGFloat
    @State private var scroll: ScrollPosition
    @State private var moving = false
    private let ui = BrowserUI.shared

    init(width: CGFloat) {
        self.width = width
        let store = BrowserStore.shared
        _position = State(initialValue: CGFloat(store.activeSpaceIndex ?? 0))
        _scroll = State(initialValue: store.activeSpaceID.map { ScrollPosition(id: $0) } ?? ScrollPosition(idType: UUID.self))
    }

    var body: some View {
        ZStack(alignment: .leading) {
            Color.black.opacity(0.22 * ui.sidebar)
                .ignoresSafeArea()
                .contentShape(Rectangle())
                .onTapGesture { ui.closeSidebar() }
                .gesture(closing)
                .accessibilityLabel(T("Close"))
                .accessibilityAddTraits(.isButton)

            panel
                .frame(width: width)
                .frame(maxHeight: .infinity)
                .background { glass }
                .offset(x: (ui.sidebar - 1) * (width + 34))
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

    /// The glass, with a breath of the open site's colour over it, as on the Mac.
    private var glass: some View {
        let shape = UnevenRoundedRectangle(bottomTrailingRadius: 34, topTrailingRadius: 34, style: .continuous)
        let light = store.activeSession?.themeColor.map { Color($0) } ?? .clear
        return shape.fill(store.theme.sidebar.opacity(store.settings.glass == .clear ? 0.35 : 0.62))
            .overlay(shape.fill(light.opacity(scheme == .dark ? 0.16 : 0.11)))
            .prismGlass(in: shape, style: store.settings.glass)
            .shadow(color: .black.opacity(0.2 * ui.sidebar), radius: 24, x: 6)
            .ignoresSafeArea()
    }

    private var closing: some Gesture {
        DragGesture(minimumDistance: 8)
            .onChanged { v in if v.translation.width < 0 { ui.pullSidebar(1 + v.translation.width / width) } }
            .onEnded { v in ui.releaseSidebar(open: v.predictedEndTranslation.width > -width * 0.35) }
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
                SpaceBox(position: position, choose: { go(to: $0) }, edit: { editing = $0 }, create: { creating = true })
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
            .background(store.theme.surface.opacity(0.6), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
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
        VStack(spacing: 4) {
            if store.settings.showSpectrum, let day = store.spectrum.today, !day.segments.isEmpty || store.spectrum.focus != nil {
                SpectrumBand(day: day, focus: store.spectrum.focus) { Haptics.tap(); ui.spectrumCard = true }
            }
            HStack(spacing: 0) {
                button("gearshape", T("Settings")) { ui.settings = true }
                Spacer()
                if store.settings.showSpectrum { button("chart.bar.xaxis", "Spectrum") { ui.spectrumCard = true } }
                button("square.grid.2x2", T("Boards")) { ui.boards = true }
                button("book.closed", T("Library")) { ui.library = true }
                button("arrow.down.to.line", T("Downloads")) { ui.downloads = true }
            }
            .padding(.horizontal, -8)
        }
    }

    private func button(_ symbol: String, _ label: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: 18, weight: .regular)).frame(width: 46, height: 44).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .foregroundStyle(store.theme.secondary)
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
                        .background(store.theme.surface.opacity(0.55), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                .buttonStyle(.plain)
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
                if active {
                    RoundedRectangle(cornerRadius: 16, style: .continuous).fill(store.theme.surface.opacity(0.85)).shadow(color: .black.opacity(0.07), radius: 5, y: 1)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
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
