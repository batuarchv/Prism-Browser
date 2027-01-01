import Foundation
import UIKit
import WebKit
import Observation

/// The live side of one tab: its WKWebView, made only when the tab is shown, and what the bar needs to know.
/// A tab that has not been looked at for a while goes to sleep: the page is dropped and its back/forward history kept,
/// so waking it reloads the page where it was.
@MainActor
@Observable
final class TabSession: NSObject {
    let id: UUID
    let isPrivate: Bool

    var url: URL?
    var title: String = ""
    var progress: Double = 0
    var isLoading = false
    var canGoBack = false
    var canGoForward = false
    var isSecure = true
    var themeColor: UIColor?
    /// The theme colour the page itself names, and nothing when it names none.
    var siteColor: UIColor?
    /// The colour the page shows behind its content and past its ends, when it has one of its own. Prism's edges and the
    /// clock take their tone from it.
    var pageColor: UIColor?
    var desktopMode = false
    var readerAvailable = false
    var shieldOn = true
    var isAwake: Bool { webView != nil }

    @ObservationIgnored private(set) var webView: WKWebView?
    @ObservationIgnored weak var store: BrowserStore?
    @ObservationIgnored private let dataStore: WKWebsiteDataStore
    @ObservationIgnored private var pendingConfiguration: WKWebViewConfiguration?
    @ObservationIgnored private var observations: [NSKeyValueObservation] = []
    /// Back/forward history while asleep (WKWebView.interactionState), also saved between launches.
    @ObservationIgnored var interactionState: Data?
    @ObservationIgnored var lastShown = Date()
    /// How the page last looked, for the overview, swiping between tabs, and while a sleeping tab loads again.
    var picture: UIImage?
    var isWaking = false

    init(id: UUID, url: URL?, title: String, dataStore: WKWebsiteDataStore, isPrivate: Bool, store: BrowserStore) {
        self.id = id
        self.url = url
        self.title = title
        self.dataStore = dataStore
        self.isPrivate = isPrivate
        self.store = store
        super.init()
    }

    /// A tab a page opened itself (target=_blank, window.open): WebKit hands over the configuration to use.
    convenience init(id: UUID, opener configuration: WKWebViewConfiguration, isPrivate: Bool, store: BrowserStore) {
        self.init(id: id, url: nil, title: "", dataStore: configuration.websiteDataStore, isPrivate: isPrivate, store: store)
        pendingConfiguration = configuration
    }

    // MARK: Web view

    @discardableResult
    func wake() -> WKWebView {
        if let webView { return webView }
        let config = pendingConfiguration ?? makeConfiguration()
        pendingConfiguration = nil
        let wv = WKWebView(frame: .zero, configuration: config)
        wv.navigationDelegate = self
        wv.uiDelegate = self
        wv.allowsBackForwardNavigationGestures = true
        wv.allowsLinkPreview = true
        wv.isFindInteractionEnabled = true
        wv.scrollView.keyboardDismissMode = .interactive
        wv.isOpaque = false
        wv.backgroundColor = pageColor ?? .systemBackground
        #if DEBUG
        if #available(iOS 16.4, *) { wv.isInspectable = true }
        #endif
        observe(wv)
        webView = wv
        applyZoom()
        installRefresh()
        isWaking = (interactionState != nil || url != nil) && picture != nil
        if let interactionState {
            wv.interactionState = interactionState as NSData
            self.interactionState = nil
            if wv.url == nil, let url { wv.load(URLRequest(url: url)) }
        } else if let url {
            wv.load(URLRequest(url: url))
        }
        return wv
    }

    /// Opener-made tabs must return their web view to WebKit straight away.
    func webViewForOpener() -> WKWebView { wake() }

    func sleep() {
        guard let wv = webView, store?.activeSession !== self else { return }
        if PageTranslator.shared.isOn(self) { PageTranslator.shared.restore() }
        if let state = wv.interactionState as? Data { interactionState = state }
        observations.removeAll()
        isWaking = false
        wv.stopLoading()
        wv.navigationDelegate = nil
        wv.uiDelegate = nil
        wv.removeFromSuperview()
        webView = nil
        isLoading = false
        progress = 0
    }

    func savedInteractionState() -> Data? {
        if let wv = webView, let state = wv.interactionState as? Data { return state }
        return interactionState
    }

    private func makeConfiguration() -> WKWebViewConfiguration {
        let c = WKWebViewConfiguration()
        c.websiteDataStore = dataStore
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = .audio
        c.allowsPictureInPictureMediaPlayback = true
        c.allowsAirPlayForMediaPlayback = true
        c.dataDetectorTypes = [.phoneNumber, .link, .address, .calendarEvent]
        c.defaultWebpagePreferences.allowsContentJavaScript = true
        c.preferences.isFraudulentWebsiteWarningEnabled = true
        c.preferences.javaScriptCanOpenWindowsAutomatically = false
        // A page's own full-screen button (a player's, a game's, a slide show's) fills the screen.
        c.preferences.isElementFullscreenEnabled = true
        c.applicationNameForUserAgent = "Version/26.0 Mobile/15E148 Safari/604.1"
        PageScripts.install(in: c.userContentController, session: self)
        PasswordVault.shared.install(in: c.userContentController, handler: PasswordMessages(session: self))
        FormFill.shared.install(in: c.userContentController)
        // Nothing made in Private should outlive it.
        if !isPrivate { Passkeys.install(in: c.userContentController) }
        shieldOn = store?.shieldEnabled(for: url) ?? true
        Shield.shared.apply(to: c.userContentController, enabled: shieldOn)
        return c
    }

    private func observe(_ wv: WKWebView) {
        observations = [
            wv.observe(\.title, options: [.new]) { [weak self] wv, _ in
                MainActor.assumeIsolated { self?.titleChanged(wv.title ?? "") }
            },
            wv.observe(\.url, options: [.new]) { [weak self] wv, _ in
                MainActor.assumeIsolated { self?.urlChanged(wv.url) }
            },
            wv.observe(\.estimatedProgress, options: [.new]) { [weak self] wv, _ in
                MainActor.assumeIsolated { self?.progress = wv.estimatedProgress }
            },
            wv.observe(\.isLoading, options: [.new]) { [weak self] wv, _ in
                MainActor.assumeIsolated { self?.isLoading = wv.isLoading }
            },
            wv.observe(\.canGoBack, options: [.new]) { [weak self] wv, _ in
                MainActor.assumeIsolated { self?.canGoBack = wv.canGoBack }
            },
            wv.observe(\.canGoForward, options: [.new]) { [weak self] wv, _ in
                MainActor.assumeIsolated { self?.canGoForward = wv.canGoForward }
            },
            wv.observe(\.hasOnlySecureContent, options: [.new]) { [weak self] wv, _ in
                MainActor.assumeIsolated { self?.isSecure = wv.hasOnlySecureContent }
            },
            wv.observe(\.themeColor, options: [.new]) { [weak self] wv, _ in
                MainActor.assumeIsolated {
                    self?.themeColor = wv.themeColor ?? wv.underPageBackgroundColor
                    self?.siteColor = wv.themeColor
                }
            },
        ]
    }

    /// The page has said what colour it stands on: "red,green,blue", or nothing when it takes the phone's own ground.
    /// Past the page's ends the web view then shows that colour and not the phone's: a white page on a dark phone had a
    /// black strip above it, behind the clock.
    func groundSaid(_ said: String, by wv: WKWebView?) {
        guard let wv, wv === webView else { return }
        let parts = said.split(separator: ",").compactMap { Double($0) }
        ground(parts.count == 3 ? UIColor(red: parts[0] / 255, green: parts[1] / 255, blue: parts[2] / 255, alpha: 1) : nil, in: wv)
    }

    private func ground(_ color: UIColor?, in wv: WKWebView) {
        if pageColor != color { pageColor = color }
        let ground = color ?? .systemBackground
        if wv.backgroundColor != ground { wv.backgroundColor = ground }
    }

    private func titleChanged(_ t: String) {
        guard !t.isEmpty else { return }
        title = t
        store?.tabChanged(self)
    }

    private func urlChanged(_ u: URL?) {
        guard let u else { return }
        url = u
        store?.tabChanged(self)
    }

    // MARK: Actions

    func load(_ target: URL) {
        url = target
        wake().load(URLRequest(url: target))
    }

    func goBack() { webView?.goBack() }
    func goForward() { webView?.goForward() }
    func reload() {
        guard let wv = webView else { wake(); return }
        if isLoading { wv.stopLoading() } else { wv.reload() }
    }

    /// Shield is turned on or off for a site (or Shield's lists finished compiling): the rules change for this tab.
    func refreshShield(reload: Bool) {
        let on = store?.shieldEnabled(for: url) ?? true
        guard let wv = webView else { shieldOn = on; return }
        if on != shieldOn || !reload {
            shieldOn = on
            Shield.shared.apply(to: wv.configuration.userContentController, enabled: on)
            if reload { wv.reload() }
        }
    }

    func applyZoom() {
        guard let wv = webView else { return }
        let zoom = store?.zoom(for: wv.url ?? url) ?? 1
        if abs(wv.pageZoom - zoom) > 0.001 { wv.pageZoom = zoom }
    }

    func installRefresh() {
        guard let scroll = webView?.scrollView else { return }
        guard store?.settings.pullToRefresh ?? true else { scroll.refreshControl = nil; return }
        guard scroll.refreshControl == nil else { return }
        let control = UIRefreshControl()
        control.addAction(UIAction { [weak self] _ in
            Haptics.tap()
            self?.webView?.reload()
        }, for: .valueChanged)
        scroll.refreshControl = control
    }

    /// Keeps the page's look as it leaves the screen.
    func takePicture() async {
        guard let wv = webView, wv.window != nil, let image = await snapshot() else { return }
        picture = image
        store?.pictureTaken(image, of: self)
    }

    /// The page exactly as it is on screen, at once, for a gesture that is about to move it. WebKit's own snapshot takes a
    /// few frames, in which the page would show an older look of itself.
    func pictureNow() {
        guard !isWaking, let holder = webView?.superview, holder.window != nil, holder.bounds.width > 1 else { return }
        let format = UIGraphicsImageRendererFormat()
        format.scale = min(2, holder.traitCollection.displayScale)
        format.opaque = true
        var drawn = false
        let image = UIGraphicsImageRenderer(bounds: holder.bounds, format: format).image { context in
            UIColor.systemBackground.setFill()
            context.fill(holder.bounds)
            drawn = holder.drawHierarchy(in: holder.bounds, afterScreenUpdates: false)
        }
        // One flat colour means the web page itself wasn't in it.
        guard drawn, !image.isPlain else { Task { await takePicture() }; return }
        picture = image
        store?.pictureTaken(image, of: self)
    }

    /// Pages to go back to, nearest first, for the menu under the Back button.
    var backPages: [WKBackForwardListItem] { (webView?.backForwardList.backList ?? []).suffix(12).reversed() }
    func go(to item: WKBackForwardListItem) { webView?.go(to: item) }

    func toggleDesktopMode() {
        desktopMode.toggle()
        webView?.reload()
    }

    func findOnPage() {
        webView?.findInteraction?.presentFindNavigator(showingReplace: false)
    }

    /// The visible page as a picture, 390 points wide, or at full size (for picking colors).
    func snapshot(full: Bool = false) async -> UIImage? {
        guard let wv = webView else { return nil }
        let config = WKSnapshotConfiguration()
        if !full { config.snapshotWidth = 390 }
        return try? await wv.takeSnapshot(configuration: config)
    }
}

private extension UIImage {
    /// Nothing but one colour, judged from a few hundred points of it.
    var isPlain: Bool {
        guard let cgImage else { return true }
        let side = 24
        var points = [UInt8](repeating: 0, count: side * side * 4)
        guard let context = CGContext(data: &points, width: side, height: side, bitsPerComponent: 8, bytesPerRow: side * 4, space: CGColorSpaceCreateDeviceRGB(),
                                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
        context.interpolationQuality = .low
        context.draw(cgImage, in: CGRect(x: 0, y: 0, width: side, height: side))
        return stride(from: 4, to: points.count, by: 4).allSatisfy { i in (0..<3).allSatisfy { abs(Int(points[i + $0]) - Int(points[$0])) < 3 } }
    }
}

// MARK: - WKNavigationDelegate

extension TabSession: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 preferences: WKWebpagePreferences) async -> (WKNavigationActionPolicy, WKWebpagePreferences) {
        preferences.preferredContentMode = desktopMode ? .desktop : .mobile
        guard let url = navigationAction.request.url, let scheme = url.scheme?.lowercased() else { return (.allow, preferences) }
        if ["http", "https", "about", "data", "blob", "file"].contains(scheme) {
            if navigationAction.shouldPerformDownload { return (.download, preferences) }
            if navigationAction.targetFrame?.isMainFrame == true, let store {
                let on = store.shieldEnabled(for: url)
                if on != shieldOn { shieldOn = on; Shield.shared.apply(to: webView.configuration.userContentController, enabled: on) }
            }
            return (.allow, preferences)
        }
        // mailto:, tel:, maps, App Store and other apps' links open outside.
        if scheme == "prism" { store?.handleOpenURL(url, fromPage: true); return (.cancel, preferences) }
        if navigationAction.navigationType == .linkActivated || navigationAction.targetFrame?.isMainFrame == true {
            await UIApplication.shared.open(url)
        }
        return (.cancel, preferences)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse) async -> WKNavigationResponsePolicy {
        if let http = navigationResponse.response as? HTTPURLResponse,
           let disposition = http.value(forHTTPHeaderField: "Content-Disposition"), disposition.lowercased().hasPrefix("attachment") {
            return .download
        }
        return navigationResponse.canShowMIMEType ? .allow : .download
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = Downloads.shared
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = Downloads.shared
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        readerAvailable = false
        if PasswordVault.shared.fillTarget === webView { PasswordVault.shared.fillChoices = [] }
        FormFill.shared.left(webView)
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        applyZoom()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        isWaking = false
        // The whole page is there: it says its colour once more. A file that is no page (a PDF, a picture) can't answer,
        // and the colour of the page before it goes.
        webView.evaluateJavaScript("window.__prismGroundNow ? window.__prismGroundNow() : false", in: nil, in: .defaultClient) { [weak self, weak webView] result in
            guard let self, let webView else { return }
            if case .success(let answer) = result, answer as? Bool == true { return }
            self.ground(nil, in: webView)
        }
        webView.scrollView.refreshControl?.endRefreshing()
        store?.pageFinished(self)
        Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(900))
            await self?.takePicture()
        }
        Reader.probe(in: webView) { [weak self] ok in self?.readerAvailable = ok }
        PageScripts.readFavicon(in: webView) { [weak self] icon in
            guard let self, let icon, let host = self.url?.host() else { return }
            self.store?.setFavicon(icon, for: host)
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        isLoading = false
        isWaking = false
        webView.scrollView.refreshControl?.endRefreshing()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        isLoading = false
        isWaking = false
        webView.scrollView.refreshControl?.endRefreshing()
        let e = error as NSError
        guard e.code != NSURLErrorCancelled, e.domain != "WebKitErrorDomain" || e.code != 102 else { return }
        let failed = (e.userInfo[NSURLErrorFailingURLErrorKey] as? URL) ?? url
        webView.loadHTMLString(ErrorPage.html(for: e, url: failed), baseURL: failed)
    }

    /// A server asks for a name and password: the sign-in box, for a page the person can see. See SignIn.
    func webView(_ webView: WKWebView, respondTo challenge: URLAuthenticationChallenge) async -> (URLSession.AuthChallengeDisposition, URLCredential?) {
        await SignIn.answer(challenge, visible: webView.window != nil)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // iOS took the page's memory back; load it again the next time it is shown.
        webView.reload()
    }
}

// MARK: - WKUIDelegate

extension TabSession: WKUIDelegate {
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let store else { return nil }
        return store.openFromPage(configuration: configuration, opener: self)
    }

    func webViewDidClose(_ webView: WKWebView) {
        store?.close(tabID: id)
    }

    func webView(_ webView: WKWebView, contextMenuConfigurationForElement elementInfo: WKContextMenuElementInfo) async -> UIContextMenuConfiguration? {
        guard let link = elementInfo.linkURL else { return nil }
        return UIContextMenuConfiguration(identifier: nil, previewProvider: nil) { [weak self] suggested in
            guard let self else { return UIMenu(children: suggested) }
            let newTab = UIAction(title: T("Open in New Tab"), image: UIImage(systemName: "plus.square.on.square")) { _ in
                self.store?.newTab(url: link, background: false)
            }
            let background = UIAction(title: T("Open in Background"), image: UIImage(systemName: "square.on.square.dashed")) { _ in
                self.store?.newTab(url: link, background: true)
            }
            let copy = UIAction(title: T("Copy Link"), image: UIImage(systemName: "link")) { _ in
                UIPasteboard.general.url = link
            }
            let favorite = UIAction(title: T("Add to Favorites"), image: UIImage(systemName: "star")) { _ in
                self.store?.addFavorite(url: link, title: link.displayHost)
            }
            let lens = UIAction(title: T("Open in Lens"), image: UIImage(systemName: "circle.circle")) { _ in
                self.store?.lensURL = link
            }
            let later = UIAction(title: T("Add to Reading List"), image: UIImage(systemName: "eyeglasses")) { _ in
                Library.shared.readLater(url: link, title: "")
            }
            let keep = UIMenu(title: T("Add to…"), image: UIImage(systemName: "plus.square.on.square"), children: self.isPrivate ? [favorite] : [favorite, later])
            let ours = UIMenu(options: .displayInline, children: [lens, newTab, background, copy, keep])
            let rest = suggested.filter { ($0 as? UIAction)?.identifier.rawValue.contains("Open") != true }
            return UIMenu(children: [ours] + rest)
        }
    }

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        .prompt
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo) async {
        await Dialogs.alert(message: message, host: frame.securityOrigin.host)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo) async -> Bool {
        await Dialogs.confirm(message: message, host: frame.securityOrigin.host)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                 initiatedByFrame frame: WKFrameInfo) async -> String? {
        await Dialogs.prompt(message: prompt, defaultText: defaultText, host: frame.securityOrigin.host)
    }
}

extension TabSession: Identifiable {}
