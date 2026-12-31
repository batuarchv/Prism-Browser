import SwiftUI

/// Where the two pages of Split View lie. Side by side when the window is wider than it is tall (an open iPhone Duo held
/// like a book, an iPad on its side), one above the other when it is taller (Duo propped up on a table, an iPad upright),
/// as Apple's own split arrangement does. The gap between them falls on the fold.
struct SplitLayout: Equatable {
    let size: CGSize
    private let chosen: CGFloat
    /// Where a half-open iPhone Duo folds, in the same space as `size`. The two pages meet on it, so neither runs over it.
    let fold: CGRect?
    static let gap: CGFloat = 10

    init(size: CGSize, share: CGFloat, fold: CGRect? = nil) {
        self.size = size
        chosen = share
        // A fold too near an edge (or none) leaves the person's own divider where it is.
        self.fold = fold.flatMap { f in f.width < f.height ? (f.midX > size.width * 0.2 && f.midX < size.width * 0.8 ? f : nil)
            : (f.midY > size.height * 0.2 && f.midY < size.height * 0.8 ? f : nil) }
    }

    var sideBySide: Bool { fold.map { $0.width < $0.height } ?? (size.width > size.height * 0.9) }
    var folded: Bool { fold != nil }
    var gap: CGFloat { max(Self.gap, fold.map { sideBySide ? $0.width : $0.height } ?? 0) }
    private var length: CGFloat { sideBySide ? size.width : size.height }
    var share: CGFloat {
        guard let fold else { return chosen }
        let middle = sideBySide ? fold.midX : fold.midY
        return (middle - gap / 2) / max(1, length - gap)
    }
    /// The middle of the gap, from the leading or top edge.
    var dividerAt: CGFloat { (length - gap) * share + gap / 2 }

    var leading: CGRect {
        let first = (length - gap) * share
        return sideBySide ? CGRect(x: 0, y: 0, width: first, height: size.height) : CGRect(x: 0, y: 0, width: size.width, height: first)
    }

    var trailing: CGRect {
        let start = leading.maxX * (sideBySide ? 1 : 0) + leading.maxY * (sideBySide ? 0 : 1) + gap
        return sideBySide ? CGRect(x: start, y: 0, width: size.width - start, height: size.height)
            : CGRect(x: 0, y: start, width: size.width, height: size.height - start)
    }

    /// The share a finger at `point` (along the split) asks for.
    func share(at point: CGFloat) -> CGFloat { (point - gap / 2) / max(1, length - gap) }
}

/// Two pages side by side. The one in front has the bar under it and the page gestures; a touch on the other brings it to
/// the front, as on an iPad. Neither page is clipped by a shape: each is a plain rectangle, so scrolling costs nothing more.
struct SplitStage: View {
    @Environment(BrowserStore.self) private var store
    let leading: TabState
    let trailing: TabState
    let layout: SplitLayout
    let safe: EdgeInsets
    private let ui = BrowserUI.shared

    var body: some View {
        let front = store.activeTab?.id
        ZStack(alignment: .topLeading) {
            store.theme.canvas
            pane(leading, in: layout.leading, front: leading.id == front)
            pane(trailing, in: layout.trailing, front: trailing.id == front)
            SplitDivider(layout: layout)
        }
        .frame(width: layout.size.width, height: layout.size.height, alignment: .topLeading)
        .coordinateSpace(name: SplitLayout.space)
        // Two fingers sideways change the whole space, both pages with it.
        .offset(x: ui.side == .spaces ? ui.tabDrag : 0)
        .overlay(alignment: .topLeading) {
            if ui.side == .spaces, ui.tabDrag != 0 {
                let step = ui.tabDrag < 0 ? 1 : -1
                if let next = ui.beside(step) {
                    Group { if next.tab.url == nil { StartBackdrop(space: next.space) } else { TabPicture(tab: next.tab) } }
                        .frame(width: layout.size.width, height: layout.size.height)
                        .shadow(color: .black.opacity(0.14), radius: 14)
                        .offset(x: ui.tabDrag + CGFloat(step) * (layout.size.width + BrowserView.tabGap))
                }
            }
        }
    }

    private func pane(_ tab: TabState, in rect: CGRect, front: Bool) -> some View {
        SplitPane(tab: tab, front: front, size: rect.size, safe: layout.safe(of: rect, in: safe))
            .frame(width: rect.width, height: rect.height)
            .offset(x: rect.minX, y: rect.minY)
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier(front ? "split-front" : "split-beside")
    }
}

/// One side of Split View: the page, or its start page, and for the page beside a small glass caption that names it.
private struct SplitPane: View {
    @Environment(BrowserStore.self) private var store
    let tab: TabState
    let front: Bool
    let size: CGSize
    /// What the clock, the camera and the home bar cover of this side.
    let safe: EdgeInsets
    private let ui = BrowserUI.shared

    var body: some View {
        ZStack(alignment: .bottom) {
            ZStack(alignment: .top) {
                page
                    .offset(x: front && ui.side == .tabs ? ui.tabDrag : 0)
                if front, ui.side == .tabs, ui.tabDrag != 0 {
                    let step = ui.tabDrag < 0 ? 1 : -1
                    if let next = ui.beside(step) {
                        Group { if next.tab.url == nil { StartBackdrop(space: next.space) } else { TabPicture(tab: next.tab) } }
                            .frame(width: size.width, height: size.height)
                            .offset(x: ui.tabDrag + CGFloat(step) * (size.width + BrowserView.tabGap))
                    }
                }
            }
            .frame(width: size.width, height: size.height)
            // A plain rectangle, only so the next tab sliding in stays on its own side.
            .clipped()
            if front {
                PrismEdgeBlur(top: safe.top, bottom: safe.bottom)
            } else {
                SplitCaption(tab: tab, bottom: safe.bottom)
                    .padding(.leading, safe.leading)
                    .padding(.trailing, safe.trailing)
            }
        }
    }

    @ViewBuilder
    private var page: some View {
        if let space = store.activeSpace {
            let session = store.session(for: tab, in: space)
            if session.url != nil || session.isAwake {
                WebContainer(session: session, bottomInset: BrowserView.barHeight + 14, main: front, pane: true) { bringForward() }
                    .overlay {
                        if session.isWaking || ui.cover == session.id { TabPicture(tab: tab).allowsHitTesting(false).transition(.opacity) }
                    }
                    .overlay {
                        if front, let tool = store.pageTool, tool.session === session { PageToolLayer(state: tool).id(tool.tool) }
                    }
                    .id(session.id)
            } else {
                StartPage()
                    .safeAreaPadding(safe)
                    .allowsHitTesting(front)
                    .overlay { if !front { Color.clear.contentShape(Rectangle()).onTapGesture { bringForward() } } }
                    .id(tab.id)
            }
        }
    }

    private func bringForward() {
        guard store.activeTab?.id != tab.id else { return }
        Haptics.tick()
        withAnimation(PrismMotion.spring(0.3, bounce: 0.08)) { store.select(tabID: tab.id) }
    }
}

/// The page beside, named in a small capsule where the bar would be: a tap brings it to the front, holding it offers the rest.
private struct SplitCaption: View {
    @Environment(BrowserStore.self) private var store
    let tab: TabState
    let bottom: CGFloat

    var body: some View {
        // A button, not a tap gesture: it takes a slow finger as well as a quick one.
        Button {
            Haptics.tick()
            withAnimation(PrismMotion.spring(0.3, bounce: 0.08)) { store.select(tabID: tab.id) }
        } label: {
            HStack(spacing: 8) {
                FaviconView(url: tab.url, size: 18)
                Text(tab.url.map { store.settings.search.query(in: $0) ?? $0.displayHost } ?? T("New Tab"))
                    .font(.system(size: 14, weight: .medium))
                    .foregroundStyle(store.theme.text)
                    .lineLimit(1)
            }
            .padding(.horizontal, 16)
            .frame(height: 40)
            .frame(maxWidth: 260)
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .prismGlass(in: Capsule(), style: store.settings.glass, interactive: true)
        .contextMenu {
            Button { store.closeSplit(keep: tab.id) } label: { Label(T("Show Only This Page"), systemImage: "rectangle") }
            Button { store.swapSplit() } label: { Label(T("Swap Sides"), systemImage: "arrow.left.arrow.right") }
            Divider()
            Button(role: .destructive) { withAnimation { store.close(tabID: tab.id) } } label: { Label(T("Close Tab"), systemImage: "xmark") }
        }
        .padding(.bottom, 4 + max(8, bottom))
        .accessibilityIdentifier("split-caption")
        .accessibilityHint(T("Brings this page to the front"))
    }
}

/// The handle in the gap. It follows the finger from the first point, rests at a third, a half or two thirds, and a
/// page pushed nearly off the screen leaves Split View with the other one filling it.
private struct SplitDivider: View {
    @Environment(BrowserStore.self) private var store
    let layout: SplitLayout
    @State private var dragging: CGFloat?
    @State private var lastRest: Double?

    var body: some View {
        let along = dragging ?? layout.dividerAt
        let side = layout.sideBySide
        ZStack {
            Capsule()
                .fill(store.theme.secondary.opacity(dragging == nil ? 0.5 : 0.8))
                .frame(width: side ? 4 : 44, height: side ? 44 : 4)
                .overlay { PrismEdgeLine(shape: Capsule(), strength: 0.6) }
                .opacity(layout.folded && dragging == nil ? 0 : 1)
                .scaleEffect(dragging == nil ? 1 : 1.25)
                .animation(PrismMotion.spring(0.25), value: dragging == nil)
        }
        .frame(width: side ? layout.gap + 24 : layout.size.width, height: side ? layout.size.height : layout.gap + 24)
        .contentShape(Rectangle())
        .position(x: side ? along : layout.size.width / 2, y: side ? layout.size.height / 2 : along)
        .gesture(
            DragGesture(minimumDistance: 0, coordinateSpace: .named(SplitLayout.space))
                .onChanged { v in
                    let at = side ? v.location.x : v.location.y
                    dragging = at
                    let share = Double(layout.share(at: at))
                    let rest = SplitPair.rests.min { abs($0 - share) < abs($1 - share) }
                    if let rest, abs(rest - share) < 0.02, rest != lastRest { Haptics.tick(); lastRest = rest }
                    // Half open, the fold holds the pages where they meet; the divider only takes a page away.
                    if !layout.folded, share > SplitPair.least, share < 1 - SplitPair.least { store.setSplitShare(share) }
                }
                .onEnded { v in
                    // A quick resize must not throw a page away when the finger stops well short of the edge.
                    let at = side ? v.location.x : v.location.y
                    let share = Double(layout.share(at: at))
                    lastRest = nil
                    withAnimation(PrismMotion.spring(0.36, bounce: 0.12)) {
                        dragging = nil
                        if share < SplitPair.least * 0.75, let pair = store.activeSpace?.split {
                            store.closeSplit(keep: pair.trailing)
                        } else if share > 1 - SplitPair.least * 0.75, let pair = store.activeSpace?.split {
                            store.closeSplit(keep: pair.leading)
                        } else if !layout.folded {
                            store.setSplitShare(SplitPair.rests.min { abs($0 - share) < abs($1 - share) } ?? 0.5)
                        }
                    }
                }
        )
        .accessibilityElement()
        .accessibilityIdentifier("split-divider")
        .accessibilityLabel(T("Split View"))
        .accessibilityAdjustableAction { way in
            let now = store.activeSpace?.split?.share ?? 0.5, rests = SplitPair.rests
            let next = way == .increment ? rests.first { $0 > now + 0.01 } : rests.last { $0 < now - 0.01 }
            if let next { withAnimation(PrismMotion.spring(0.3)) { store.setSplitShare(next) } }
        }
    }
}

extension SplitLayout {
    /// The coordinate space of the two pages, for the divider's finger.
    static let space = "prism-split"

    /// The part of the screen's safe area that falls on `rect`.
    func safe(of rect: CGRect, in s: EdgeInsets) -> EdgeInsets {
        EdgeInsets(top: max(0, s.top - rect.minY), leading: max(0, s.leading - rect.minX),
                   bottom: max(0, rect.maxY - (size.height - s.bottom)), trailing: max(0, rect.maxX - (size.width - s.trailing)))
    }
}
