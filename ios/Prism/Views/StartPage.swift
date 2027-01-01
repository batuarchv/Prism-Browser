import SwiftUI

/// The start page: the glass pyramid over the "prism." wordmark, then favorites and the sites you visit most. It has no
/// search field of its own: the bar's, under the thumb, is the one.
struct StartPage: View {
    @Environment(BrowserStore.self) private var store
    /// The space it belongs to, when that isn't the one in front.
    var space: Space?
    /// What the finger on the page is doing, decided by its first move.
    private enum Way { case sidebar, spaces, scroll }
    @State private var way: Way?
    @GestureState private var held = false
    @State private var spin = PrismSpin()
    /// Where the logo is on screen: a finger that starts there turns the glass, not the space.
    @State private var logo = CGRect.zero
    @State private var dragged: CGFloat = 0
    private static var entered = false
    private let ui = BrowserUI.shared
    /// What the bar and the air above it take of the page's bottom.
    private static let underBar: CGFloat = BrowserView.barHeight + 28

    var body: some View {
        let isPrivate = (space ?? store.activeSpace)?.isPrivate == true
        let favorites: [(URL, String)] = isPrivate || !store.settings.startFavorites ? [] : store.favorites.map { ($0.url, $0.title) }
        let frequent: [(URL, String)] = isPrivate || !store.settings.startFrequent ? [] : mostVisited
        GeometryReader { geo in
            // A phone on its side is short and wide: the sites stand beside the pyramid there, so nothing slides under the bar.
            let short = geo.size.height < 500
            let beside = short && geo.size.width >= 560 && !(favorites.isEmpty && frequent.isEmpty)
            ScrollView {
                layout(isPrivate: isPrivate, favorites: favorites, frequent: frequent, short: short, beside: beside)
                    .padding(.top, 12)
                    .padding(.bottom, Self.underBar)
                    .frame(maxWidth: .infinity, minHeight: geo.size.height)
            }
            .scrollBounceBehavior(.basedOnSize)
        }
        // The left edge pulls the sidebar, as it does over a page; two fingers aren't needed here, a plain swipe changes the space.
        .simultaneousGesture(
            DragGesture(minimumDistance: 12, coordinateSpace: .global)
                .updating($held) { _, on, _ in on = true }
                .onChanged { v in
                    if way == nil {
                        let across = abs(v.translation.width) > abs(v.translation.height) * 1.6
                        way = logo.contains(v.startLocation) || !across ? .scroll : v.startLocation.x < 26 && v.translation.width > 0 ? .sidebar : .spaces
                    }
                    switch way {
                    case .sidebar: ui.dragSidebar(by: v.translation.width / SidebarWidth.of(ui.screen.width))
                    case .spaces: ui.dragSide(.spaces, by: v.translation.width, catches: false)
                    default: break
                    }
                }
                .onEnded { v in
                    way = nil
                    ui.releaseSidebar(velocity: v.velocity.width / SidebarWidth.of(ui.screen.width))
                    ui.releaseSide(velocity: v.velocity.width)
                }
        )
        // The system took the finger away: what it held goes back.
        .onChange(of: held) { _, now in
            if !now {
                DispatchQueue.main.async {
                    guard way != nil else { return }
                    way = nil
                    ui.releaseSidebar(velocity: 0)
                    ui.releaseSide(velocity: 0)
                }
            }
        }
    }

    /// The sites of this space that were opened most, the front pages only.
    private var mostVisited: [(URL, String)] {
        store.history.filter { $0.url.path.count <= 1 }.sorted { $0.visits > $1.visits }.prefix(8).map { ($0.url, $0.title) }
    }

    /// Upright, everything is one column a little above the middle: the free room is shared two parts above, three below.
    /// On its side, the pyramid stands left of the sites, both in the middle of what the bar leaves free.
    @ViewBuilder
    private func layout(isPrivate: Bool, favorites: [(URL, String)], frequent: [(URL, String)], short: Bool, beside: Bool) -> some View {
        if beside {
            HStack(alignment: .center, spacing: 40) {
                brand(isPrivate: isPrivate, small: true).frame(width: 200)
                sites(favorites, Array(frequent.prefix(4)), gap: 20).frame(maxWidth: 440)
            }
            .padding(.horizontal, 24)
        } else {
            VStack(spacing: 0) {
                Spacer(minLength: 0)
                Spacer(minLength: 0)
                brand(isPrivate: isPrivate, small: short)
                if !(favorites.isEmpty && frequent.isEmpty) {
                    sites(favorites, frequent, gap: short ? 20 : 28).padding(.top, short ? 20 : 36)
                }
                Spacer(minLength: 0)
                Spacer(minLength: 0)
                Spacer(minLength: 0)
            }
            .frame(maxWidth: 560)
        }
    }

    private func brand(isPrivate: Bool, small: Bool) -> some View {
        VStack(spacing: small ? 8 : 10) {
            if isPrivate {
                Image(systemName: "eye.slash.circle")
                    .font(.system(size: small ? 42 : 54, weight: .light))
                    .foregroundStyle(store.theme.secondary)
            } else {
                mark(small ? 120 : 168, height: small ? 72 : 100)
            }
            wordmark(small ? 34 : 44)
            if isPrivate {
                Text(T("Private tabs keep no history and are erased when closed."))
                    .font(.footnote)
                    .foregroundStyle(store.theme.secondary)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: 320)
                    .padding(.horizontal, 24)
            }
        }
    }

    private func sites(_ favorites: [(URL, String)], _ frequent: [(URL, String)], gap: CGFloat) -> some View {
        VStack(spacing: gap) {
            if !favorites.isEmpty {
                section(T("Favorites")) { grid(favorites, open: store.openOrSwitch) }
            }
            if !frequent.isEmpty {
                section(T("Frequently Visited")) { grid(frequent) { store.open($0) } }
            }
        }
    }

    /// The glass pyramid with its light: a finger spins it, a tap switches the light, as on the Mac's start page.
    private func mark(_ size: CGFloat, height: CGFloat) -> some View {
        PrismLogo(size: size, frame: .large, spin: spin)
            .frame(width: size, height: height)
            .contentShape(Rectangle())
            .onTapGesture { Haptics.tick(); spin.toggleLight() }
            .gesture(
                DragGesture(minimumDistance: 6)
                    .onChanged { v in
                        spin.drag(by: (v.translation.width - dragged) / size)
                        dragged = v.translation.width
                    }
                    .onEnded { v in
                        dragged = 0
                        spin.release(speed: v.velocity.width / size)
                    }
            )
            .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { logo = $0 }
            .onAppear {
                // It comes in turning when Prism opens, not for every new tab.
                if !Self.entered { Self.entered = true; spin.enter() }
            }
            .accessibilityElement()
            .accessibilityLabel("Prism")
            .accessibilityAddTraits(.isImage)
            .accessibilityIdentifier("logo")
    }

    private func wordmark(_ size: CGFloat) -> some View {
        HStack(alignment: .lastTextBaseline, spacing: 0) {
            Text("prism").foregroundStyle(store.theme.text)
            Text(".").foregroundStyle(store.theme.accent)
        }
        .font(.system(size: size, weight: .semibold, design: .rounded))
        .tracking(-1)
    }

    private func section<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title).font(.system(size: 15, weight: .semibold)).foregroundStyle(store.theme.secondary).padding(.leading, 4)
            content()
        }
        .padding(.horizontal, 22)
    }

    private func grid(_ items: [(URL, String)], open: @escaping (URL) -> Void) -> some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 14), count: 4), spacing: 18) {
            ForEach(items, id: \.0) { url, title in
                Button {
                    open(url)
                } label: {
                    VStack(spacing: 7) {
                        FaviconView(url: url, size: 34)
                            .frame(width: 64, height: 64)
                            .prismEdge(RoundedRectangle(cornerRadius: 18, style: .continuous), raised: true)
                        Text(title.isEmpty ? url.displayHost : title)
                            .font(.system(size: 12))
                            .foregroundStyle(store.theme.text)
                            .lineLimit(1)
                    }
                }
                .buttonStyle(PrismPress(scale: 0.92))
            }
        }
    }
}
