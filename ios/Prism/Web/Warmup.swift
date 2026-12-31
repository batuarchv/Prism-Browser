import WebKit

/// Two head starts. A hidden page made right after launch gets WebKit's processes going, so the first tab doesn't wait
/// for them; and while an address is typed in Beam, that page opens a connection to the site at the top of the list
/// (name lookup and handshake only, no request), as Safari does for its top hit. Never from a private space.
@MainActor
final class Warmup {
    static let shared = Warmup()
    private var page: WKWebView?
    private var ready = Set<String>()
    private var next: Task<Void, Never>?

    func start() {
        guard page == nil else { return }
        let c = WKWebViewConfiguration()
        c.websiteDataStore = .default()
        let wv = WKWebView(frame: CGRect(x: 0, y: 0, width: 10, height: 10), configuration: c)
        wv.loadHTMLString("<!doctype html><title></title>", baseURL: nil)
        page = wv
    }

    func connect(to url: URL?) {
        next?.cancel()
        guard let url, url.scheme == "https", let host = url.host(), !ready.contains(host) else { return }
        next = Task {
            try? await Task.sleep(for: .milliseconds(180))
            guard !Task.isCancelled else { return }
            start()
            ready.insert(host)
            _ = try? await page?.callAsyncJavaScript(
                "const l=document.createElement('link');l.rel='preconnect';l.href=origin;document.head.append(l);setTimeout(()=>l.remove(),9000)",
                arguments: ["origin": "https://" + host], contentWorld: .defaultClient)
            // Connections close after a while, so the site may be warmed again later.
            try? await Task.sleep(for: .seconds(30))
            ready.remove(host)
        }
    }

    func release() { page = nil; ready = [] }
}
