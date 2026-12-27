import SwiftUI

/// Prism's sidebar, from the left: favorites, then the tabs of the space you're in. Swipe sideways between spaces.
struct SidebarView: View {
    @Environment(BrowserStore.self) private var store
    @Binding var isShown: Bool
    @Binding var showBeam: Bool
    @Binding var beamNewTab: Bool
    @Binding var showSettings: Bool
    @State private var appeared = false
    @State private var drag: CGFloat = 0
    @State private var editing: Space?
    @State private var creatingSpace = false

    var body: some View {
        GeometryReader { geo in
            let width = min(geo.size.width * 0.88, 380)
            ZStack(alignment: .leading) {
                Color.black.opacity(appeared ? 0.18 : 0)
                    .ignoresSafeArea()
                    .onTapGesture { dismiss() }

                panel
                    .frame(width: width)
                    .frame(maxHeight: .infinity)
                    .background(store.theme.sidebar.opacity(store.settings.glass == .clear ? 0.35 : 0.6))
                    .prismGlass(in: UnevenRoundedRectangle(topLeadingRadius: 0, bottomLeadingRadius: 0,
                                                           bottomTrailingRadius: 28, topTrailingRadius: 28, style: .continuous),
                                style: store.settings.glass)
                    .clipShape(UnevenRoundedRectangle(topLeadingRadius: 0, bottomLeadingRadius: 0,
                                                      bottomTrailingRadius: 28, topTrailingRadius: 28, style: .continuous))
                    .shadow(color: .black.opacity(0.18), radius: 24, x: 6)
                    .ignoresSafeArea(edges: .vertical)
                    .offset(x: appeared ? min(0, drag) : -width - 30)
                    .gesture(
                        DragGesture()
                            .onChanged { v in if v.translation.width < 0, abs(v.translation.width) > abs(v.translation.height) { drag = v.translation.width } }
                            .onEnded { v in if v.translation.width < -90 || v.predictedEndTranslation.width < -200 { dismiss() } else { withAnimation(.spring) { drag = 0 } } }
                    )
            }
        }
        .onAppear { withAnimation(.spring(duration: 0.42, bounce: 0.16)) { appeared = true } }
        .sheet(item: $editing) { space in SpaceEditor(space: space, isNew: false).environment(store) }
        .sheet(isPresented: $creatingSpace) {
            SpaceEditor(space: Space(name: "", symbol: "circle.hexagongrid", colorHex: SpaceColors.all.randomElement() ?? "#386f9d"), isNew: true)
                .environment(store)
        }
    }

    private func dismiss() {
        withAnimation(.spring(duration: 0.34, bounce: 0.05)) { appeared = false }
        Task { try? await Task.sleep(for: .milliseconds(300)); isShown = false; drag = 0 }
    }

    private var panel: some View {
        VStack(alignment: .leading, spacing: 14) {
            header
            if !store.favorites.isEmpty { favorites }
            spacesPager
            footer
        }
        .padding(.top, 62)
        .padding(.bottom, 30)
        .padding(.horizontal, 14)
    }

    private var header: some View {
        let space = store.activeSpace
        return HStack(spacing: 10) {
            Menu {
                ForEach(store.spaces) { s in
                    Button { store.selectSpace(s.id) } label: { Label(s.name, systemImage: s.symbol) }
                }
                Divider()
                if let space {
                    Button { editing = space } label: { Label(T("Edit Space…"), systemImage: "pencil") }
                }
                Button { creatingSpace = true } label: { Label(T("New Space…"), systemImage: "plus") }
            } label: {
                HStack(spacing: 8) {
                    Image(systemName: space?.symbol ?? "circle")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(Color(hex: space?.colorHex ?? "#386f9d"))
                    Text(space?.name ?? "").font(.system(size: 20, weight: .semibold, design: .rounded))
                        .foregroundStyle(store.theme.text)
                    Image(systemName: "chevron.down").font(.system(size: 11, weight: .bold)).foregroundStyle(store.theme.secondary)
                }
            }
            Spacer()
            Button {
                beamNewTab = true
                dismiss()
                Task { try? await Task.sleep(for: .milliseconds(200)); showBeam = true }
            } label: {
                Image(systemName: "plus").font(.system(size: 17, weight: .semibold)).frame(width: 38, height: 38)
            }
            .buttonStyle(.plain)
            .foregroundStyle(store.theme.text)
            .prismGlass(in: Circle(), style: store.settings.glass, interactive: true)
            .accessibilityLabel(T("New Tab"))
        }
    }

    private var favorites: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 4), spacing: 10) {
            ForEach(store.favorites) { fav in
                Button {
                    open(fav.url)
                } label: {
                    FaviconView(url: fav.url, size: 26)
                        .frame(maxWidth: .infinity)
                        .frame(height: 52)
                        .background(store.theme.surface.opacity(0.55), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(.plain)
                .contextMenu {
                    Button(role: .destructive) { store.removeFavorite(fav.id) } label: { Label(T("Remove from Favorites"), systemImage: "star.slash") }
                }
                .accessibilityLabel(fav.title)
            }
        }
    }

    /// One page per space; swiping changes the space.
    private var spacesPager: some View {
        TabView(selection: Binding(get: { store.activeSpaceID ?? UUID() }, set: { store.selectSpace($0) })) {
            ForEach(store.spaces) { space in
                TabsList(space: space, onPick: { dismiss() })
                    .tag(space.id)
            }
        }
        .tabViewStyle(.page(indexDisplayMode: .never))
        .frame(maxHeight: .infinity)
    }

    private var footer: some View {
        VStack(alignment: .leading, spacing: 10) {
            if store.settings.showSpectrum, !(store.activeSpace?.isPrivate ?? false) {
                SpectrumBand(spectrum: store.spectrum, height: 6)
                if let first = store.spectrum.todayTotals.first {
                    Text("\(first.0.label) · \(Self.duration(first.1))")
                        .font(.caption).foregroundStyle(store.theme.secondary)
                }
            }
            HStack(spacing: 18) {
                Button { showSettings = true } label: { Image(systemName: "gearshape") }
                    .accessibilityLabel(T("Settings"))
                Button { creatingSpace = true } label: { Image(systemName: "rectangle.stack.badge.plus") }
                    .accessibilityLabel(T("New Space…"))
                Spacer()
                if !store.closed.isEmpty {
                    Button { store.reopenClosedTab(); dismiss() } label: { Image(systemName: "arrow.uturn.backward") }
                        .accessibilityLabel(T("Reopen Closed Tab"))
                }
            }
            .font(.system(size: 18))
            .foregroundStyle(store.theme.secondary)
            .buttonStyle(.plain)
        }
    }

    private func open(_ url: URL) {
        store.open(url, newTab: true)
        dismiss()
    }

    static func duration(_ minutes: Int) -> String {
        minutes < 60 ? "\(minutes) \(T("min"))" : String(format: "%d \(T("h")) %02d", minutes / 60, minutes % 60)
    }
}

/// The tabs of one space: pinned first, newest on top, swipe to close.
struct TabsList: View {
    @Environment(BrowserStore.self) private var store
    let space: Space
    let onPick: () -> Void

    var body: some View {
        let pinned = space.tabs.filter(\.pinned)
        let normal = space.tabs.filter { !$0.pinned }
        List {
            if space.tabs.isEmpty {
                Text(space.isPrivate ? T("Private tabs are erased when you close them.") : T("No tabs yet"))
                    .font(.subheadline)
                    .foregroundStyle(store.theme.secondary)
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
            }
            if !pinned.isEmpty {
                Section {
                    ForEach(pinned) { row($0) }
                } footer: { Divider().padding(.top, 4) }
            }
            ForEach(normal) { row($0) }
                .onMove { from, to in
                    let offset = pinned.count
                    store.moveTabs(in: space.id, from: IndexSet(from.map { $0 + offset }), to: to + offset)
                }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .environment(\.defaultMinListRowHeight, 44)
    }

    private func row(_ tab: TabState) -> some View {
        let active = tab.id == space.activeTab && space.id == store.activeSpaceID
        return Button {
            store.select(tabID: tab.id)
            onPick()
        } label: {
            HStack(spacing: 10) {
                if tab.url == nil {
                    Image(systemName: "sparkle").frame(width: 20, height: 20).foregroundStyle(store.theme.accent)
                } else {
                    FaviconView(url: tab.url, size: 20)
                }
                Text(tab.title.isEmpty ? (tab.url?.displayHost ?? T("Start Page")) : tab.title)
                    .font(.system(size: 15, weight: active ? .semibold : .regular))
                    .foregroundStyle(store.theme.text)
                    .lineLimit(1)
                Spacer(minLength: 4)
                if tab.pinned {
                    Image(systemName: "pin.fill").font(.system(size: 10)).foregroundStyle(store.theme.secondary)
                }
            }
            .padding(.horizontal, 10)
            .frame(height: 42)
            .background {
                if active {
                    RoundedRectangle(cornerRadius: 12, style: .continuous).fill(store.theme.surface.opacity(0.85))
                        .shadow(color: .black.opacity(0.06), radius: 4, y: 1)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .listRowInsets(EdgeInsets(top: 1, leading: 0, bottom: 1, trailing: 0))
        .listRowBackground(Color.clear)
        .listRowSeparator(.hidden)
        .swipeActions(edge: .trailing, allowsFullSwipe: true) {
            Button(role: .destructive) { withAnimation { store.close(tabID: tab.id) } } label: { Label(T("Close"), systemImage: "xmark") }
        }
        .swipeActions(edge: .leading) {
            Button { store.togglePin(tabID: tab.id) } label: { Label(tab.pinned ? T("Unpin") : T("Pin"), systemImage: tab.pinned ? "pin.slash" : "pin") }
                .tint(store.theme.accent)
        }
        .contextMenu {
            Button { store.togglePin(tabID: tab.id) } label: { Label(tab.pinned ? T("Unpin") : T("Pin"), systemImage: "pin") }
            Button { store.duplicate(tabID: tab.id) } label: { Label(T("Duplicate"), systemImage: "plus.square.on.square") }
            if let url = tab.url {
                Button { UIPasteboard.general.url = url } label: { Label(T("Copy Link"), systemImage: "link") }
                Button { store.addFavorite(url: url, title: tab.title) } label: { Label(T("Add to Favorites"), systemImage: "star") }
            }
            Menu {
                ForEach(store.spaces.filter { $0.id != space.id && !$0.isPrivate }) { other in
                    Button { store.moveTab(tab.id, to: other.id) } label: { Label(other.name, systemImage: other.symbol) }
                }
            } label: { Label(T("Move to Space"), systemImage: "arrow.right.square") }
            Divider()
            Button(role: .destructive) { store.close(tabID: tab.id) } label: { Label(T("Close Tab"), systemImage: "xmark") }
            Button(role: .destructive) { store.closeAllTabs(in: space.id) } label: { Label(T("Close All Tabs"), systemImage: "xmark.square") }
        }
    }
}
