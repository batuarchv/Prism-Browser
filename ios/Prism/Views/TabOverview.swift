import SwiftUI

/// Every tab of a space as a card, like Safari's: tap one to go there, swipe it left to close it, pinch out or tap Done
/// to leave. The spaces box stays under the thumb.
struct TabOverview: View {
    @Environment(BrowserStore.self) private var store
    @State private var position: CGFloat = 0
    @State private var editing: Space?
    @State private var creating = false
    @State private var search = ""
    @FocusState private var searching: Bool
    private let ui = BrowserUI.shared

    var body: some View {
        let space = store.activeSpace, tabs = (space?.tabs ?? []).filter { search.isEmpty || ($0.title + " " + ($0.url?.absoluteString ?? "")).localizedCaseInsensitiveContains(search) }
        ZStack(alignment: .bottom) {
            OverviewGround()
            ScrollViewReader { reader in
                ScrollView {
                    if (space?.tabs.count ?? 0) > 6 { field }
                    if let space, !tabs.isEmpty {
                        LazyVGrid(columns: [GridItem(.adaptive(minimum: 156, maximum: 260), spacing: 14)], spacing: 18) {
                            ForEach(tabs) { tab in
                                TabCard(tab: tab, space: space, active: tab.id == space.activeTab) { pick(tab.id) }.id(tab.id)
                            }
                        }
                        .padding(.horizontal, 16)
                        .padding(.top, 12)
                    } else {
                        ContentUnavailableView(search.isEmpty ? T("No tabs yet") : T("Nothing found"), systemImage: "square.on.square").padding(.top, 120)
                    }
                    if search.isEmpty, space?.isPrivate == false { elsewhere }
                    // Room for the bar, so the last row of cards comes to rest above it.
                    Color.clear.frame(height: 170)
                }
                .scrollDismissesKeyboard(.immediately)
                .onAppear { if let id = space?.activeTab { reader.scrollTo(id, anchor: .center) } }
            }
            .modifier(ArrivesWithOverview())
            .simultaneousGesture(MagnifyGesture(minimumScaleDelta: 0.15).onEnded { if $0.magnification > 1.2 { ui.closeOverview() } })
            bar.modifier(ArrivesWithOverview(zoom: false))
        }
        .onAppear { position = CGFloat(store.activeSpaceIndex ?? 0) }
        .onChange(of: store.activeSpaceID) { withAnimation(.snappy(duration: 0.36)) { position = CGFloat(store.activeSpaceIndex ?? 0) } }
        .sheet(item: $editing) { SpaceEditor(space: $0, isNew: false).environment(store) }
        .sheet(isPresented: $creating) {
            SpaceEditor(space: Space(name: "", symbol: "circle.hexagongrid", colorHex: SpaceColors.all.randomElement() ?? "#386f9d"), isNew: true).environment(store)
        }
        .accessibilityAction(.escape) { ui.closeOverview() }
    }

    private var field: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").foregroundStyle(store.theme.secondary)
            TextField(T("Search tabs"), text: $search).focused($searching).autocorrectionDisabled().textInputAutocapitalization(.never)
        }
        .padding(.horizontal, 14)
        .frame(height: 42)
        .prismEdge(Capsule())
        .padding(.horizontal, 16)
        .padding(.top, 8)
    }

    private var bar: some View {
        VStack(spacing: 10) {
            SpaceBox(position: position, choose: { Haptics.tick(); store.selectSpace($0.id) }, edit: { editing = $0 }, create: { creating = true })
                .background { Color.clear.prismGlass(in: RoundedRectangle(cornerRadius: 16, style: .continuous), style: store.settings.glass) }
            HStack {
                round("plus", T("New Tab")) { ui.closeOverview(); ui.openBeam(newTab: true) }
                    // Hold + as in Safari: the last closed tab back, or every tab closed at once.
                    .contextMenu {
                        if let last = store.closed.first {
                            Button { store.reopenClosedTab(); ui.closeOverview() } label: {
                                Label(T("Reopen Closed Tab"), systemImage: "arrow.uturn.backward")
                            }
                            .accessibilityHint(last.title)
                        }
                        if let space = store.activeSpace, space.tabs.contains(where: { !$0.pinned }) {
                            Button(role: .destructive) { Haptics.soften(); withAnimation(.snappy) { store.closeAllTabs(in: space.id) } } label: {
                                Label(TF("Close All {n} Tabs", ["n": "\(space.tabs.filter { !$0.pinned }.count)"]), systemImage: "xmark.square")
                            }
                        }
                    }
                Spacer()
                let count = store.activeSpace?.tabs.count ?? 0
                Text(count == 1 ? T("1 tab") : TF("{n} tabs", ["n": "\(count)"])).font(.subheadline.weight(.semibold)).foregroundStyle(store.theme.secondary)
                Spacer()
                round("checkmark", T("Done")) { ui.closeOverview() }
            }
        }
        .padding(.horizontal, 16)
        .padding(.top, 42)
        .padding(.bottom, 4)
        .background {
            // Solid ground under the spaces box and the buttons, so no card shows through their glass; the cards fade
            // into it above the box. A finger on the fade still reaches the cards.
            VStack(spacing: 0) {
                LinearGradient(stops: [.init(color: store.theme.canvas.opacity(0), location: 0), .init(color: store.theme.canvas.opacity(0.6), location: 0.5),
                                       .init(color: store.theme.canvas, location: 1)], startPoint: .top, endPoint: .bottom)
                    .frame(height: 30)
                store.theme.canvas
            }
            .ignoresSafeArea()
            .allowsHitTesting(false)
        }
    }

    private func round(_ symbol: String, _ label: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { Image(systemName: symbol).font(.system(size: 18, weight: .semibold)).frame(width: 50, height: 50).contentShape(Circle()) }
            .buttonStyle(.plain)
            .foregroundStyle(store.theme.text)
            .prismGlass(in: Circle(), style: store.settings.glass, interactive: true)
            .accessibilityLabel(label)
            .accessibilityIdentifier("overview-" + symbol)
    }

    @ViewBuilder
    private var elsewhere: some View {
        ForEach(store.mac.openElsewhere) { device in
            VStack(alignment: .leading, spacing: 4) {
                Label(device.name, systemImage: "laptopcomputer").font(.footnote.weight(.semibold)).foregroundStyle(store.theme.secondary).padding(.bottom, 4)
                ForEach(Array(device.tabs.prefix(12).enumerated()), id: \.offset) { _, tab in
                    Button {
                        if let url = URL(string: tab.url) { store.open(url, newTab: true) }
                        ui.closeOverview()
                    } label: {
                        HStack(spacing: 12) {
                            FaviconView(url: URL(string: tab.url), size: 22)
                            Text(tab.title.isEmpty ? tab.url : tab.title).lineLimit(1).foregroundStyle(store.theme.text)
                            Spacer(minLength: 0)
                        }
                        .frame(height: 44).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 28)
        }
    }

    private func pick(_ id: UUID) {
        Haptics.tick()
        ui.closeOverview(to: id)
    }
}

/// One tab as a card with its last look.
struct TabCard: View {
    @Environment(BrowserStore.self) private var store
    let tab: TabState
    let space: Space
    let active: Bool
    let pick: () -> Void
    @State private var slide: CGFloat = 0
    private let ui = BrowserUI.shared

    var body: some View {
        // While the page is on its way to or from this card, the card's place is empty.
        let away = ui.flying == tab.id
        VStack(spacing: 8) {
            Button(action: pick) {
                TabPicture(tab: tab)
                    .aspectRatio(0.78, contentMode: .fit)
                    .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                    .overlay {
                        // The tab in front wears the accent as lit glass; every card has the Prizma edge, never a flat line.
                        if active {
                            RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(store.theme.accent, lineWidth: 2.5)
                                .shadow(color: store.theme.accent.opacity(0.45), radius: 6)
                        }
                    }
                    .overlay { PrismEdgeLine(shape: RoundedRectangle(cornerRadius: 20, style: .continuous)) }
                    .shadow(color: .black.opacity(0.1), radius: 8, y: 3)
                    .opacity(away ? 0 : 1)
                    .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { ui.card(tab.id, at: $0) }
                    .onDisappear { ui.card(tab.id, at: nil) }
            }
            .buttonStyle(PrismPress(scale: 0.96))
            .overlay(alignment: .topTrailing) {
                Button(action: close) {
                    Image(systemName: "xmark").font(.system(size: 12, weight: .bold)).foregroundStyle(store.theme.text).frame(width: 28, height: 28)
                        .prismGlass(in: Circle()).padding(6).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(T("Close Tab"))
            }
            HStack(spacing: 6) {
                if tab.pinned { Image(systemName: "pin.fill").font(.system(size: 10)).foregroundStyle(store.theme.secondary) }
                if tab.url != nil { FaviconView(url: tab.url, size: 16) }
                Text(tab.title.isEmpty ? tab.url?.displayHost ?? T("New Tab") : tab.title).font(.footnote.weight(active ? .semibold : .medium)).foregroundStyle(store.theme.text).lineLimit(1)
            }
            .padding(.horizontal, 4)
        }
        .contentShape(.contextMenuPreview, RoundedRectangle(cornerRadius: 20, style: .continuous))
        .contextMenu { TabMenu(tab: tab, space: space) }
        .offset(x: slide)
        .opacity(1 + slide / 240)
        .simultaneousGesture(
            DragGesture(minimumDistance: 20)
                .onChanged { v in if v.translation.width < 0, abs(v.translation.width) > abs(v.translation.height) * 1.5 { slide = v.translation.width } }
                .onEnded { v in
                    guard slide != 0 else { return }
                    if v.predictedEndTranslation.width < -130 { close() } else { withAnimation(.snappy) { slide = 0 } }
                }
        )
        .transition(.scale(scale: 0.85).combined(with: .opacity))
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(active ? [.isButton, .isSelected] : .isButton)
        .accessibilityAction { pick() }
        .accessibilityAction(named: T("Close Tab"), close)
    }

    private func close() {
        Haptics.soften()
        withAnimation(.snappy(duration: 0.3)) { store.close(tabID: tab.id) }
    }
}

/// How a tab looked last, from the top; its icon on the theme's colour when there is no picture yet.
struct TabPicture: View {
    @Environment(BrowserStore.self) private var store
    let tab: TabState

    var body: some View {
        store.theme.surface
            .overlay(alignment: .top) {
                if let image = store.picture(of: tab) {
                    Image(uiImage: image).resizable().scaledToFill()
                } else if tab.url == nil {
                    PrismLogo(size: 56, spin: .tabs).frame(maxHeight: .infinity)
                } else {
                    FaviconView(url: tab.url, size: 44).frame(maxHeight: .infinity)
                }
            }
            .clipped()
            .accessibilityHidden(true)
    }
}
