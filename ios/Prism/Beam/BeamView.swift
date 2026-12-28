import SwiftUI

/// Beam: one field for everything. Open tabs, the pages you really pick, sums and conversions as you type.
/// Its field is the bar's address: it lies over it at first, then travels up and widens, and goes back the same way.
struct BeamView: View {
    @Environment(BrowserStore.self) private var store
    let newTab: Bool
    private let ui = BrowserUI.shared
    private static let height: CGFloat = 54, side: CGFloat = 14, top: CGFloat = 8
    @State private var text = LaunchOptions.screenshotScene == "beam" ? "100 usd to try" : ""
    @FocusState private var focused: Bool
    /// Set once Beam is up, for the one sweep of spectral light round its field (the Mac's Beam opens the same way).
    @State private var lit = false
    /// On its way back into the bar. The field takes no focus then, or the keyboard comes up once more behind it.
    @State private var leaving = false

    var body: some View {
        let results = BeamRanker.results(for: text, store: store)
        ZStack(alignment: .top) {
            Rectangle().fill(.ultraThinMaterial).ignoresSafeArea()
                .overlay(store.theme.canvas.opacity(0.35).ignoresSafeArea())
                .opacity(ui.beamOpen ? 1 : 0)
                .onTapGesture { close() }

            VStack(spacing: 12) {
                field(results)
                if !results.isEmpty {
                    list(results)
                        // The field passes here on its way: the list comes in behind it, and is gone before it goes back.
                        .animation(shows(after: 0.2)) { $0.opacity(ui.beamOpen ? 1 : 0) }
                        .offset(y: ui.beamOpen ? 0 : 60)
                        .scaleEffect(ui.beamOpen ? 1 : 0.94, anchor: .bottom)
                }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, Self.side)
            .padding(.top, Self.top)
        }
        .allowsHitTesting(ui.beamOpen)
        .onAppear {
            ui.growBeam()
            if text.isEmpty, !newTab, let url = store.activeSession?.url {
                text = store.settings.search.query(in: url) ?? url.absoluteString
            }
            focused = true
            if store.settings.spectralEdges { DispatchQueue.main.async { lit = true } }
        }
        // As in Safari, the address is selected, so the first letter replaces it.
        .onReceive(NotificationCenter.default.publisher(for: UITextField.textDidBeginEditingNotification)) { note in
            guard let field = note.object as? UITextField else { return }
            DispatchQueue.main.async { if ui.beamOpen, field.isFirstResponder { field.selectAll(nil) } }
        }
        .onChange(of: ui.beamOpen) { _, open in
            leaving = !open
            focused = open
        }
        .onChange(of: results.first?.url) { _, top in
            guard let space = store.activeSpace, !space.isPrivate, space.profile == nil, !text.isEmpty else { return }
            Warmup.shared.connect(to: top)
        }
    }

    /// Beam's own content: in after a moment on the way up, out at once on the way back.
    private func shows(after delay: Double) -> Animation {
        ui.beamOpen ? .easeOut(duration: 0.18 * PrismMotion.pace).delay(delay * PrismMotion.pace) : .easeOut(duration: 0.1 * PrismMotion.pace)
    }

    private func field(_ results: [BeamResult]) -> some View {
        let open = ui.beamOpen, from = ui.address.width > 1 ? ui.address : CGRect(x: ui.screen.midX - 120, y: ui.screen.maxY - ui.safe.bottom - 54, width: 240, height: 50)
        let shape = RoundedRectangle(cornerRadius: Self.height / 2, style: .continuous)
        // From the address's place and size to its own at the top.
        // The address and what Beam has in its place never show through each other: one is gone before the other comes.
        return entry(results)
            .animation(shows(after: 0.08)) { $0.opacity(open ? 1 : 0) }
            .overlay {
                Text(store.activeSession?.url?.displayHost ?? T("Search or enter address"))
                    .font(.system(size: 16, weight: .medium)).lineLimit(1).foregroundStyle(store.theme.text).padding(.horizontal, 16)
                    .animation(open ? .easeOut(duration: 0.08 * PrismMotion.pace) : .easeIn(duration: 0.12 * PrismMotion.pace).delay(0.1 * PrismMotion.pace)) { $0.opacity(open ? 0 : 1) }
                    .allowsHitTesting(false).accessibilityHidden(true)
            }
            .frame(width: open ? max(80, ui.screen.width - Self.side * 2) : from.width, height: open ? Self.height : from.height)
            .clipShape(shape)
            .prismGlass(in: shape, style: store.settings.glass)
            .rimSweep(shape, trigger: lit)
            .frame(height: Self.height)
            .offset(x: open ? 0 : from.midX - ui.screen.midX, y: open ? 0 : from.midY - (ui.screen.minY + ui.safe.top + Self.top + Self.height / 2))
    }

    private func entry(_ results: [BeamResult]) -> some View {
        HStack(spacing: 10) {
            Image(systemName: store.activeSpace?.isPrivate == true ? "eye.slash" : "sparkle.magnifyingglass")
                .font(.system(size: 17, weight: .medium))
                .foregroundStyle(store.theme.accent)
            TextField(T("Search or enter address"), text: $text)
                .font(.system(size: 18))
                .focused($focused)
                .disabled(leaving)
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

    private func close() { ui.closeBeam() }
}
