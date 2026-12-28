import SwiftUI

/// The start page: the "prism." wordmark, a search capsule, favorites and the sites you visit most.
struct StartPage: View {
    @Environment(BrowserStore.self) private var store
    @State private var edge = false
    private let ui = BrowserUI.shared

    var body: some View {
        let isPrivate = store.activeSpace?.isPrivate == true
        ScrollView {
            VStack(spacing: 28) {
                Spacer(minLength: 70)
                VStack(spacing: 10) {
                    if isPrivate {
                        Image(systemName: "eye.slash.circle")
                            .font(.system(size: 54, weight: .light))
                            .foregroundStyle(store.theme.secondary)
                    } else {
                        Image("PrismMark")
                            .resizable()
                            .scaledToFit()
                            .frame(width: 76, height: 76)
                            .shadow(color: store.theme.accent.opacity(0.25), radius: 18, y: 8)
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

                if !store.favorites.isEmpty, !isPrivate {
                    section(T("Favorites")) {
                        grid(store.favorites.map { ($0.url, $0.title) }, open: store.openOrSwitch)
                    }
                }
                let frequent = isPrivate ? [] : Array(store.history.filter { $0.url.path.count <= 1 }.sorted { $0.visits > $1.visits }.prefix(8))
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
                .onChanged { v in
                    guard v.startLocation.x < 26 || edge, v.translation.width > 0 else { return }
                    edge = true
                    ui.pullSidebar(v.translation.width / SidebarWidth.of(UIScreen.main.bounds.width))
                }
                .onEnded { v in
                    if edge {
                        edge = false
                        ui.releaseSidebar(open: v.predictedEndTranslation.width > 140)
                    } else if abs(v.translation.width) > 70, abs(v.translation.width) > abs(v.translation.height) * 2 {
                        store.swipeToSpace(v.translation.width < 0 ? 1 : -1)
                    }
                }
        )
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
                            .background(store.theme.surface, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                            .shadow(color: .black.opacity(0.06), radius: 6, y: 2)
                        Text(title.isEmpty ? url.displayHost : title)
                            .font(.system(size: 12))
                            .foregroundStyle(store.theme.text)
                            .lineLimit(1)
                    }
                }
                .buttonStyle(.plain)
            }
        }
    }
}
