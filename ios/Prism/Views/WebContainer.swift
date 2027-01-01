import SwiftUI
import WebKit

/// Shows the tab's web view, and listens to the gestures that belong to the page area. The page in front (`main`) moves
/// the bar and the sidebar; Lens uses the same container without them.
struct WebContainer: UIViewRepresentable {
    let session: TabSession
    var bottomInset: CGFloat
    var main = false
    /// One of the two pages in Split View: its insets are its own part of the screen's, and a touch brings it to the front.
    var pane = false
    var onTouch: (() -> Void)?

    func makeCoordinator() -> PageGestures { PageGestures() }

    func makeUIView(context: Context) -> PageHolder {
        let v = PageHolder()
        v.backgroundColor = .clear
        if main { context.coordinator.install(on: v) }
        return v
    }

    func updateUIView(_ container: PageHolder, context: Context) {
        let wv = session.wake()
        // While a page's own full screen is up, WebKit holds the web view in a window of its own and puts it back here
        // when the person leaves. Taking it back early would leave the full screen empty.
        let away = wv.fullscreenState != .notInFullscreen
        if wv.superview !== container, !away {
            container.subviews.forEach { $0.removeFromSuperview() }
            wv.frame = container.bounds
            wv.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            container.addSubview(wv)
        }
        // In Split View the page gestures go with the page in front, without building its view again under the finger.
        if main { context.coordinator.install(on: container); context.coordinator.follow(session) } else { context.coordinator.uninstall() }
        container.pane = pane
        container.onTouch = onTouch
        // From iOS 26 PageHolder sets every inset itself.
        if #unavailable(iOS 26.0), !away, wv.scrollView.contentInset.bottom != bottomInset {
            wv.scrollView.contentInset.bottom = bottomInset
            wv.scrollView.verticalScrollIndicatorInsets.bottom = bottomInset
        }
        container.main = main
        container.bar = bottomInset
        container.page = wv
        container.tellPage()
    }
}

/// Holds the web view, and tells the page how much of it the clock and Prism's bar cover. The page still scrolls under
/// both, but what a site pins to the bottom (Instagram's own menu, a cookie notice, a buy button) stays above the bar,
/// as in Safari. The number stays the same while the bar is small: changing it makes the site lay itself out again.
final class PageHolder: UIView {
    weak var page: WKWebView?
    var bar: CGFloat = 0
    var main = false
    var pane = false {
        didSet { if pane, touch.view == nil { addGestureRecognizer(touch) } else if !pane, touch.view != nil { removeGestureRecognizer(touch) } }
    }
    var onTouch: (() -> Void)?
    /// The first touch on the page beside, as on an iPad, whether it taps, scrolls or types. The page still gets it.
    private lazy var touch: UILongPressGestureRecognizer = {
        let g = UILongPressGestureRecognizer(target: self, action: #selector(touched))
        g.minimumPressDuration = 0
        g.cancelsTouchesInView = false
        g.delaysTouchesBegan = false
        g.delegate = self
        return g
    }()

    @objc private func touched(_ g: UILongPressGestureRecognizer) { if g.state == .began, !main { onTouch?() } }

    override func safeAreaInsetsDidChange() { super.safeAreaInsetsDidChange(); tellPage() }
    override func didMoveToWindow() { super.didMoveToWindow(); tellPage() }
    /// A turn of the phone changes the window's insets without always changing this view's own.
    override func layoutSubviews() { super.layoutSubviews(); tellPage() }

    func tellPage() {
        guard #available(iOS 26.0, *), let page, page.superview === self, let window else { return }
        // The window's own numbers for the page in front: this view's change on every frame while a gesture shrinks it.
        let safe = pane ? ownPart(of: window) : main ? window.safeAreaInsets : safeAreaInsets
        let covered = UIEdgeInsets(top: safe.top, left: safe.left, bottom: safe.bottom + bar, right: safe.right)
        if page.obscuredContentInsets != covered { page.obscuredContentInsets = covered }
        // The scroll view gets exactly the same insets. Left to itself it took the safe area from SwiftUI, which an edge
        // to edge page doesn't always pass on: WebKit then kept the page's top under the clock, sprang back when it was
        // pulled down so its buttons couldn't be tapped, and ended pages short of the bar with an empty band.
        let scroll = page.scrollView
        if scroll.contentInsetAdjustmentBehavior != .never { scroll.contentInsetAdjustmentBehavior = .never }
        // While the person types, WebKit adds the keyboard's height itself, so the page can scroll its last field clear of it.
        if main, PageKeyboard.shared.cover != nil, scroll.contentInset.bottom > covered.bottom { return }
        if scroll.contentInset != covered {
            let atTop = scroll.contentOffset.y <= -scroll.adjustedContentInset.top + 1
            scroll.contentInset = covered
            scroll.verticalScrollIndicatorInsets = covered
            if atTop { scroll.contentOffset.y = -covered.top }
        }
    }

    /// What the clock, the camera, the rounded corners and the home bar cover of this side of the screen.
    private func ownPart(of window: UIWindow) -> UIEdgeInsets {
        let w = window.safeAreaInsets, f = convert(bounds, to: window), b = window.bounds
        return UIEdgeInsets(top: max(0, w.top - f.minY), left: max(0, w.left - f.minX),
                            bottom: max(0, f.maxY - (b.height - w.bottom)), right: max(0, f.maxX - (b.width - w.right)))
    }
}

extension PageHolder: UIGestureRecognizerDelegate {
    func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }
}

/// Safari's page gestures, with Prism's added: the left edge goes back, and opens the sidebar when there is nothing to
/// go back to; two fingers sideways change the space, as on a Mac trackpad; pinching a page that is already at its
/// smallest shows every tab; reading down makes the bar small.
@MainActor
final class PageGestures: NSObject, UIGestureRecognizerDelegate {
    private weak var session: TabSession?
    private weak var container: UIView?
    private var scrolling: NSKeyValueObservation?
    private var turn: CGFloat = 0
    /// What the bar is about to become.
    private var wanted: Bool?
    private var last: CGFloat = 0
    private var picture: Task<Void, Never>?
    private var lastPicture = Date.distantPast
    private var settleAt = Date.distantPast
    private lazy var edge = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(pullSidebar))
    private lazy var spaces = UIPanGestureRecognizer(target: self, action: #selector(changeSpace))
    private lazy var pinch = UIPinchGestureRecognizer(target: self, action: #selector(pinched))
    private var pinchStart: CGPoint?
    private var ui: BrowserUI { .shared }
    private var settings: PrismSettings { BrowserStore.shared.settings }

    func install(on view: UIView) {
        guard container !== view || edge.view == nil else { return }
        container = view
        edge.edges = .left
        spaces.minimumNumberOfTouches = 2
        spaces.maximumNumberOfTouches = 2
        for g in [edge, spaces, pinch] as [UIGestureRecognizer] {
            g.delegate = self
            view.addGestureRecognizer(g)
        }
    }

    func uninstall() {
        guard let view = edge.view else { return }
        for g in [edge, spaces, pinch] as [UIGestureRecognizer] { view.removeGestureRecognizer(g) }
        scrolling = nil
        session = nil
    }

    func follow(_ session: TabSession) {
        guard self.session !== session || scrolling == nil, let scroll = session.webView?.scrollView else { return }
        self.session = session
        last = scroll.contentOffset.y
        turn = last
        scrolling = scroll.observe(\.contentOffset, options: [.new]) { [weak self] scroll, _ in
            MainActor.assumeIsolated { self?.scrolled(scroll) }
        }
    }

    // MARK: The bar follows the reading

    private func scrolled(_ scroll: UIScrollView) {
        let y = scroll.contentOffset.y
        defer { last = y }
        guard scroll.isDragging || scroll.isDecelerating else { return }
        keepPicture()
        guard settings.shrinkBar else { return }
        let top = -scroll.adjustedContentInset.top, end = scroll.contentSize.height - scroll.bounds.height
        guard end > 200 else { return set(small: false) }
        // `turn` is where the finger last changed direction.
        if (y - last) * (last - turn) < 0 { turn = last }
        if y < top + 30 { set(small: false) } else if y > end { return } else if y - turn > 40 { set(small: true) } else if turn - y > 24 { set(small: false) }
    }

    private func set(small: Bool) {
        guard ui.smallBar != small, wanted != small else { return }
        wanted = small
        // After this frame of the scroll is on its way, so the bar never holds the page up.
        DispatchQueue.main.async { [weak self] in
            guard let self, let small = wanted else { return }
            wanted = nil
            withAnimation(PrismMotion.spring(0.34, bounce: 0.1)) { self.ui.smallBar = small }
        }
    }

    /// A fresh picture of the page once scrolling settles, so the overview shows where you were. One waiting task that
    /// moves its own deadline, not a new task on every frame of a scroll.
    private func keepPicture() {
        settleAt = Date().addingTimeInterval(0.7)
        guard picture == nil else { return }
        picture = Task { [weak self] in
            while let wait = self?.settleAt.timeIntervalSinceNow, wait > 0 {
                try? await Task.sleep(for: .seconds(wait))
                if Task.isCancelled { return }
            }
            guard let self else { return }
            picture = nil
            guard Date().timeIntervalSince(lastPicture) > 3 else { return }
            lastPicture = Date()
            await session?.takePicture()
        }
    }

    // MARK: Fingers

    @objc private func pullSidebar(_ g: UIScreenEdgePanGestureRecognizer) {
        guard let view = container else { return }
        let width = SidebarWidth.of(view.bounds.width), x = g.translation(in: view).x
        switch g.state {
        case .began, .changed: ui.dragSidebar(by: x / width)
        case .ended: ui.releaseSidebar(velocity: g.velocity(in: view).x / width)
        case .cancelled, .failed: ui.releaseSidebar(velocity: -1)
        default: break
        }
    }

    @objc private func changeSpace(_ g: UIPanGestureRecognizer) {
        // Measured in the window: this view itself moves with the fingers.
        switch g.state {
        case .began, .changed: ui.dragSide(.spaces, by: g.translation(in: nil).x, catches: false)
        case .ended: ui.releaseSide(velocity: g.velocity(in: nil).x)
        case .cancelled, .failed: ui.releaseSide(velocity: 0)
        default: break
        }
    }

    @objc private func pinched(_ g: UIPinchGestureRecognizer) {
        switch g.state {
        case .began, .changed:
            if pinchStart == nil {
                // Spreading the fingers is the page's own zoom.
                guard g.scale < 0.97 else { return }
                pinchStart = g.location(in: nil)
                ui.lift()
            }
            // One finger lifted early would throw the middle point aside.
            if let start = pinchStart, g.numberOfTouches > 1 { ui.pinch(scale: g.scale, from: start, to: g.location(in: nil)) }
        case .ended, .cancelled, .failed:
            guard pinchStart != nil else { return }
            pinchStart = nil
            if g.state == .ended, g.scale < 0.76 || g.velocity < -0.8 { ui.land() } else { ui.drop() }
        default: break
        }
    }

    func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool {
        guard let wv = session?.webView else { return false }
        let whole = wv.scrollView.zoomScale <= wv.scrollView.minimumZoomScale + 0.01
        if g === edge { return !wv.canGoBack }
        if g === spaces {
            let v = spaces.velocity(in: container)
            return settings.twoFingerSpaces && whole && abs(v.x) > abs(v.y) * 1.6 && abs(pinch.scale - 1) < 0.08
        }
        if g === pinch { return settings.pinchOverview && whole }
        return true
    }

    func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { g !== edge }

    func gestureRecognizer(_ g: UIGestureRecognizer, shouldBeRequiredToFailBy other: UIGestureRecognizer) -> Bool {
        g === edge && other is UIPanGestureRecognizer && !(session?.webView?.canGoBack ?? false)
    }
}

enum SidebarWidth {
    static func of(_ screen: CGFloat) -> CGFloat { min(screen * 0.86, 380) }
}

/// A site's icon, or its first letter on a soft tile while there is none.
struct FaviconView: View {
    @Environment(BrowserStore.self) private var store
    let url: URL?
    var size: CGFloat = 20
    @State private var icon: UIImage?

    var body: some View {
        let address = store.favicon(for: url)
        Group {
            if let shown = icon ?? address.flatMap(IconCache.shared.ready) {
                Image(uiImage: shown).resizable().interpolation(.high).scaledToFit()
            } else {
                letterTile(String(url?.displayHost.first.map { String($0).uppercased() } ?? "•"))
            }
        }
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle(cornerRadius: size * 0.24, style: .continuous))
        .task(id: address ?? url) {
            if let address { icon = await IconCache.shared.load(address) } else if let url, store.activeSpace?.isPrivate != true, let found = await IconCache.shared.find(for: url) {
                icon = found.image
                if let host = url.host() { store.setFavicon(found.url, for: host) }
            }
        }
        .accessibilityHidden(true)
    }

    private func letterTile(_ letter: String) -> some View {
        ZStack {
            RoundedRectangle(cornerRadius: size * 0.24, style: .continuous).fill(store.theme.accent.opacity(0.16))
            Text(letter).font(.system(size: size * 0.5, weight: .semibold, design: .rounded)).foregroundStyle(store.theme.accent)
        }
    }
}

/// Icons already decoded, so lists draw them at once instead of asking again on every appearance.
@MainActor
final class IconCache {
    static let shared = IconCache()
    private let memory = NSCache<NSURL, UIImage>()
    private var missing = Set<URL>()
    private let net: URLSession = {
        let c = URLSessionConfiguration.default
        c.urlCache = URLCache(memoryCapacity: 2 << 20, diskCapacity: 40 << 20)
        c.requestCachePolicy = .returnCacheDataElseLoad
        c.httpShouldSetCookies = false
        c.httpCookieAcceptPolicy = .never
        c.timeoutIntervalForRequest = 10
        return URLSession(configuration: c)
    }()

    func ready(_ url: URL) -> UIImage? { memory.object(forKey: url as NSURL) }

    func load(_ url: URL) async -> UIImage? {
        if let known = ready(url) { return known }
        guard !missing.contains(url), let (data, _) = try? await net.data(from: url) else { return nil }
        guard let image = UIImage(data: data), let small = await image.byPreparingThumbnail(ofSize: fitted(image.size)) else { missing.insert(url); return nil }
        memory.setObject(small, forKey: url as NSURL)
        return small
    }

    /// The icon of a site that hasn't been opened here yet, from the two places sites keep one.
    func find(for page: URL) async -> (url: URL, image: UIImage)? {
        guard page.scheme == "https", let host = page.host() else { return nil }
        for path in ["apple-touch-icon.png", "favicon.ico"] {
            guard let url = URL(string: "https://\(host)/\(path)"), let image = await load(url) else { continue }
            return (url, image)
        }
        return nil
    }

    private func fitted(_ size: CGSize) -> CGSize {
        let scale = min(1, 132 / max(size.width, size.height, 1))
        return CGSize(width: max(1, size.width * scale), height: max(1, size.height * scale))
    }
}
