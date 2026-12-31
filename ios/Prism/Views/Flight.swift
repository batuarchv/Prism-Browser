import SwiftUI

/// Tells where a moving value is on screen, on every frame of its spring, so a finger can catch it there.
struct MotionProbe: View, Animatable {
    var value: CGFloat
    let seen: (CGFloat) -> Void
    var animatableData: CGFloat {
        get { value }
        set { value = newValue }
    }

    var body: some View {
        let _ = seen(value)
        Color.clear.frame(width: 0, height: 0)
    }
}

/// The probes for everything a finger can catch, and the size of the screen. Nothing of it shows.
struct MotionProbes: View {
    private let ui = BrowserUI.shared

    var body: some View {
        ZStack {
            MotionProbe(value: ui.sidebar) { ui.seen.sidebar = $0 }
            MotionProbe(value: ui.pull) { ui.seen.pull = $0 }
            MotionProbe(value: ui.tabDrag) { ui.seen.tabDrag = $0 }
            Color.clear.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { ui.screen = $0 }.ignoresSafeArea()
            if !ui.report.isEmpty { Text(ui.report).accessibilityIdentifier("motion-report") }
        }
        .allowsHitTesting(false)
    }
}

/// The page between the screen and its card: one picture that changes place, size and corners, with nothing fading.
struct PageFlight: View {
    @Environment(BrowserStore.self) private var store
    private let ui = BrowserUI.shared

    var body: some View {
        if let id = ui.flying, let tab = store.activeSpace?.tabs.first(where: { $0.id == id }) {
            FlyingPage(rect: ui.page, corner: ui.corner, there: ui.pull, tab: tab)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
                .transition(.identity)
        }
    }
}

private struct FlyingPage: View, Animatable {
    var rect: CGRect
    var corner: CGFloat
    var there: CGFloat
    let tab: TabState
    private let ui = BrowserUI.shared

    init(rect: CGRect, corner: CGFloat, there: CGFloat, tab: TabState) {
        self.rect = rect
        self.corner = corner
        self.there = there
        self.tab = tab
    }

    var animatableData: AnimatablePair<CGRect.AnimatableData, AnimatablePair<CGFloat, CGFloat>> {
        get { AnimatablePair(rect.animatableData, AnimatablePair(corner, there)) }
        set {
            rect.animatableData = newValue.first
            corner = newValue.second.first
            there = newValue.second.second
        }
    }

    var body: some View {
        let _ = { ui.seen.page = rect }()
        let shape = RoundedRectangle(cornerRadius: max(0, corner), style: .continuous)
        GeometryReader { geo in
            let origin = geo.frame(in: .global).origin
            look
                .frame(width: max(1, rect.width), height: max(1, rect.height), alignment: .top)
                .clipShape(shape)
                .overlay { PrismEdgeLine(shape: shape, strength: min(1, there * 2)) }
                .shadow(color: .black.opacity(0.1 + 0.08 * (1 - there)), radius: 8, y: 3)
                .position(x: rect.midX - origin.x, y: rect.midY - origin.y)
        }
        .ignoresSafeArea()
    }

    @ViewBuilder
    private var look: some View {
        if tab.url == nil {
            // The start page has no picture of its own: it is drawn small, and turns into its card on the way.
            let full = ui.screen.size, scale = rect.width / max(1, full.width)
            ZStack(alignment: .top) {
                TabPicture(tab: tab)
                StartBackdrop()
                    .frame(width: full.width, height: full.height)
                    .scaleEffect(scale, anchor: .top)
                    .frame(width: max(1, rect.width), height: max(1, rect.height), alignment: .top)
                    .opacity(1 - min(1, max(0, there * 1.6 - 0.6)))
            }
        } else {
            TabPicture(tab: tab)
        }
    }
}

/// The start page as it lies on the screen, for a page that is moving.
struct StartBackdrop: View {
    @Environment(BrowserStore.self) private var store
    var space: Space?

    var body: some View {
        StartPage(space: space)
            .safeAreaPadding(BrowserUI.shared.safe)
            .background(store.theme.canvas)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}

/// Smaller or larger without telling the layout: the cards still report where they will be at rest.
struct Zoom: GeometryEffect {
    var scale: CGFloat
    var animatableData: CGFloat {
        get { scale }
        set { scale = newValue }
    }

    func effectValue(size: CGSize) -> ProjectionTransform {
        ProjectionTransform(CGAffineTransform(translationX: size.width / 2 * (1 - scale), y: size.height / 2 * (1 - scale)).scaledBy(x: scale, y: scale))
    }
}

/// The browser's own bar goes up and away with the page, and comes back with it.
struct LeavesForOverview: ViewModifier {
    private let ui = BrowserUI.shared

    func body(content: Content) -> some View {
        content
            // Never quite gone while a finger still holds it: a view that can't be seen can lose its touch.
            .opacity(ui.overview ? 1 - min(1, Double(ui.pull) * 1.7) : max(0.002, 1 - Double(ui.pull) * 1.7))
            .offset(y: -36 * ui.pull)
            .allowsHitTesting(!ui.overview)
    }
}

/// What lies around the page's card: it comes closer as the page gets smaller.
struct ArrivesWithOverview: ViewModifier {
    var zoom = true
    private let ui = BrowserUI.shared

    func body(content: Content) -> some View {
        content
            .modifier(Zoom(scale: zoom ? 0.9 + 0.1 * ui.pull : 1).ignoredByLayout())
            .offset(y: zoom ? 0 : 60 * (1 - ui.pull))
            .opacity(min(1, Double(ui.pull) * 1.2))
    }
}

/// The overview's ground. Solid behind a page in flight, so nothing of the real page shows round it.
struct OverviewGround: View {
    @Environment(BrowserStore.self) private var store
    private let ui = BrowserUI.shared

    var body: some View {
        store.theme.canvas.opacity(ui.flying == nil ? Double(ui.pull) : 1).ignoresSafeArea()
    }
}
