import SwiftUI

/// Beam: one field for everything. Open tabs, the pages you really pick, sums and conversions as you type.
struct BeamView: View {
    @Environment(BrowserStore.self) private var store
    @Binding var isShown: Bool
    let newTab: Bool
    @State private var text = LaunchOptions.screenshotScene == "beam" ? "100 usd to try" : ""
    @FocusState private var focused: Bool
    /// Set once Beam is up, for the one sweep of spectral light round its field (the Mac's Beam opens the same way).
    @State private var lit = false

    var body: some View {
        let results = BeamRanker.results(for: text, store: store)
        ZStack(alignment: .top) {
            Rectangle().fill(.ultraThinMaterial).ignoresSafeArea()
                .overlay(store.theme.canvas.opacity(0.35).ignoresSafeArea())
                .onTapGesture { close() }

            VStack(spacing: 12) {
                field(results)
                if !results.isEmpty {
                    list(results)
                }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 14)
            .padding(.top, 8)
        }
        .onAppear {
            if text.isEmpty, !newTab, let url = store.activeSession?.url {
                text = store.settings.search.query(in: url) ?? url.absoluteString
            }
            focused = true
            if store.settings.spectralEdges { DispatchQueue.main.async { lit = true } }
        }
        .onChange(of: results.first?.url) { _, top in
            guard let space = store.activeSpace, !space.isPrivate, space.profile == nil, !text.isEmpty else { return }
            Warmup.shared.connect(to: top)
        }
    }

    private func field(_ results: [BeamResult]) -> some View {
        HStack(spacing: 10) {
            Image(systemName: store.activeSpace?.isPrivate == true ? "eye.slash" : "sparkle.magnifyingglass")
                .font(.system(size: 17, weight: .medium))
                .foregroundStyle(store.theme.accent)
            TextField(T("Search or enter address"), text: $text)
                .font(.system(size: 18))
                .focused($focused)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .keyboardType(.webSearch)
                .submitLabel(.go)
                .onSubmit { if let first = results.first { pick(first) } else { close() } }
            if !text.isEmpty {
                Button { text = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(store.theme.secondary) }
                    .buttonStyle(.plain)
                    .accessibilityLabel(T("Clear"))
            }
            Button(T("Cancel")) { close() }
                .font(.system(size: 16, weight: .medium))
                .foregroundStyle(store.theme.text)
        }
        .padding(.horizontal, 16)
        .frame(height: 54)
        .prismGlass(in: RoundedRectangle(cornerRadius: 27, style: .continuous), style: store.settings.glass)
        .rimSweep(RoundedRectangle(cornerRadius: 27, style: .continuous), trigger: lit)
    }

    private func list(_ results: [BeamResult]) -> some View {
        ScrollView {
            LazyVStack(spacing: 2) {
                ForEach(Array(results.enumerated()), id: \.element.id) { index, r in
                    Button { pick(r) } label: { row(r, first: index == 0) }
                        .buttonStyle(.plain)
                }
            }
            .padding(6)
        }
        .scrollBounceBehavior(.basedOnSize)
        .frame(maxHeight: 520)
        .fixedSize(horizontal: false, vertical: true)
        .prismGlass(in: RoundedRectangle(cornerRadius: 24, style: .continuous), style: store.settings.glass)
    }

    @ViewBuilder
    private func row(_ r: BeamResult, first: Bool) -> some View {
        let isConversion: Bool = { if case .conversion = r.kind { return true }; return false }()
        HStack(spacing: 12) {
            if let url = r.url, r.symbol == "globe" || r.symbol == "star" || r.symbol == "square.on.square" || r.symbol == "bookmark" || r.symbol == "laptopcomputer" {
                FaviconView(url: url, size: 24)
            } else {
                Image(systemName: r.symbol)
                    .font(.system(size: 15, weight: .semibold))
                    .frame(width: 24, height: 24)
                    .foregroundStyle(isConversion ? store.theme.accent : store.theme.secondary)
            }
            VStack(alignment: .leading, spacing: 2) {
                Text(r.title)
                    .font(.system(size: isConversion ? 20 : 16, weight: isConversion ? .semibold : .medium, design: isConversion ? .rounded : .default))
                    .foregroundStyle(store.theme.text)
                    .lineLimit(1)
                if !r.detail.isEmpty {
                    Text(r.detail).font(.system(size: 13)).foregroundStyle(store.theme.secondary).lineLimit(1)
                }
            }
            Spacer(minLength: 0)
            if isConversion {
                Image(systemName: "doc.on.doc").font(.system(size: 13)).foregroundStyle(store.theme.secondary)
            } else if case .tab = r.kind {
                Image(systemName: "arrow.right").font(.system(size: 12, weight: .semibold)).foregroundStyle(store.theme.secondary)
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .background {
            if first { RoundedRectangle(cornerRadius: 16, style: .continuous).fill(store.theme.accent.opacity(0.12)) }
        }
        .contentShape(Rectangle())
    }

    private func pick(_ r: BeamResult) {
        switch r.kind {
        case .conversion(let copy):
            UIPasteboard.general.string = copy
            Toast.show(String(format: T("Copied %@"), copy), symbol: "doc.on.doc")
            close()
            return
        case .tab(let id):
            store.select(tabID: id)
        case .page(let url):
            store.learn(query: text, url: url)
            store.open(url, newTab: newTab, typed: true)
        case .search(let q):
            store.open(store.settings.search.url(for: q), newTab: newTab, typed: true)
        case .reopen:
            store.reopenClosedTab()
        case .focus(let minutes):
            store.startFocus(minutes)
        }
        close()
    }

    private func close() {
        focused = false
        isShown = false
    }
}
