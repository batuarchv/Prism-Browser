import SwiftUI

/// The start page: the "prism." wordmark, a search capsule, favorites and the sites you visit most.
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

    var body: some View {
        let isPrivate = (space ?? store.activeSpace)?.isPrivate == true
        ScrollView {
            VStack(spacing: 28) {
                Spacer(minLength: 70)
                VStack(spacing: 10) {
                    if isPrivate {
                        Image(systemName: "eye.slash.circle")
                            .font(.system(size: 54, weight: .light))
                            .foregroundStyle(store.theme.secondary)
                    } else {
                        mark
                    }
                    wordmark
                    if isPrivate {
                        Text(T("Private tabs keep no history and are erased when closed."))
                            .font(.footnote)
                            .foregroundStyle(store.theme.secondary)
                            .multilineTextAlignment(.center)
                            .padding(.horizontal, 40)
                    }
                }

                Button {
                    ui.openBeam()
                } label: {
                    HStack(spacing: 10) {
                        Image(systemName: "magnifyingglass")
                        Text(T("Search or enter address"))
                        Spacer()
                    }
                    .font(.system(size: 16))
                    .foregroundStyle(store.theme.secondary)
                    .padding(.horizontal, 18)
                    .frame(height: 50)
                    .prismGlass(in: Capsule(), style: store.settings.glass, interactive: true)
                }
                .buttonStyle(.plain)
                .padding(.horizontal, 24)

                if store.settings.startFavorites, !store.favorites.isEmpty, !isPrivate {
                    section(T("Favorites")) {
                        grid(store.favorites.map { ($0.url, $0.title) }, open: store.openOrSwitch)
                    }
                }
                let frequent = isPrivate || !store.settings.startFrequent ? [] : Array(store.history.filter { $0.url.path.count <= 1 }.sorted { $0.visits > $1.visits }.prefix(8))
                if !frequent.isEmpty {
                    section(T("Frequently Visited")) {
                        grid(frequent.map { ($0.url, $0.title) }) { store.open($0) }
                    }
                }
                Spacer(minLength: 120)
            }
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
        .scrollBounceBehavior(.basedOnSize)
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
                    case .sidebar: ui.dragSidebar(by: v.translation.width / SidebarWidth.of(UIScreen.main.bounds.width))
                    case .spaces: ui.dragSide(.spaces, by: v.translation.width, catches: false)
                    default: break
                    }
                }
                .onEnded { v in
                    way = nil
                    ui.releaseSidebar(velocity: v.velocity.width / SidebarWidth.of(UIScreen.main.bounds.width))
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

    /// The glass pyramid with its light: a finger spins it, a tap switches the light, as on the Mac's start page.
    private var mark: some View {
        let size: CGFloat = 168
        return PrismLogo(size: size, frame: .large, spin: spin)
            .frame(width: size, height: 100)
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

    private var wordmark: some View {
        HStack(alignment: .lastTextBaseline, spacing: 0) {
            Text("prism").foregroundStyle(store.theme.text)
            Text(".").foregroundStyle(store.theme.accent)
        }
        .font(.system(size: 44, weight: .semibold, design: .rounded))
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
