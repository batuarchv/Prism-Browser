import SwiftUI
import WebKit

/// Reader: the article found by the Mac app's own src/reader-extract.js, laid out in pages like a book.
/// The extractor returns a small tree of allowed elements, never HTML, and the reader page builds it with DOM calls.
@MainActor
enum Reader {
    static let extractor: String = {
        guard let url = Bundle.main.url(forResource: "reader-extract", withExtension: "js"),
              let s = try? String(contentsOf: url, encoding: .utf8) else { return "" }
        return s
    }()

    /// Runs in its own content world, so the page's scripts can't see or change it.
    static func probe(in webView: WKWebView, done: @escaping (Bool) -> Void) {
        guard !extractor.isEmpty, let scheme = webView.url?.scheme, scheme.hasPrefix("http") else { done(false); return }
        webView.evaluateJavaScript(extractor + "\n;PrismReader.probe(document)", in: nil, in: .defaultClient) { result in
            if case .success(let v) = result { done((v as? Bool) == true) } else { done(false) }
        }
    }

    static func extract(in webView: WKWebView) async -> String? {
        let js = extractor + "\n;JSON.stringify(PrismReader.extract(document, location.href))"
        let value = try? await webView.evaluateJavaScript(js, contentWorld: .defaultClient)
        return value as? String
    }
}

struct ReaderView: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let session: TabSession
    @State private var article: String?
    @State private var failed = false

    private static let themes: [(String, String, Color)] = [
        ("original", "Original", .white), ("paper", "Paper", Color(hex: "#f1efea")),
        ("sepia", "Sepia", Color(hex: "#efe3cb")), ("dark", "Night", Color(hex: "#141416")),
    ]

    var body: some View {
        @Bindable var store = store
        NavigationStack {
            ZStack {
                (Self.themes.first { $0.0 == store.settings.readerTheme }?.2 ?? .white).ignoresSafeArea()
                if let article {
                    ReaderPage(article: article, theme: store.settings.readerTheme, size: store.settings.readerSize,
                               pages: store.settings.readerPages) { link in
                        store.open(link, newTab: true)
                        dismiss()
                    }
                    .ignoresSafeArea(edges: .bottom)
                } else if failed {
                    ContentUnavailableView(T("No article on this page"), systemImage: "doc.text.magnifyingglass")
                } else {
                    ProgressView()
                }
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(T("Done")) { dismiss() }
                }
                ToolbarItem(placement: .primaryAction) {
                    Menu {
                        Picker(T("Theme"), selection: $store.settings.readerTheme) {
                            ForEach(Self.themes, id: \.0) { Text($0.1).tag($0.0) }
                        }
                        Section {
                            Button { store.settings.readerSize = min(30, store.settings.readerSize + 2) } label: { Label(T("Bigger Text"), systemImage: "textformat.size.larger") }
                            Button { store.settings.readerSize = max(14, store.settings.readerSize - 2) } label: { Label(T("Smaller Text"), systemImage: "textformat.size.smaller") }
                        }
                        Toggle(isOn: $store.settings.readerPages) { Label(T("Pages"), systemImage: "book") }
                    } label: { Image(systemName: "textformat.size") }
                    .accessibilityLabel(T("Reader Settings"))
                }
            }
            .toolbarBackground(.hidden, for: .navigationBar)
        }
        .task {
            guard let wv = session.webView, let json = await Reader.extract(in: wv), json != "null" else { failed = true; return }
            article = json
        }
    }
}

/// The book page: a WKWebView with Prism's reader layout. In pages mode the article is cut into columns exactly one
/// screen wide and the scroll view pages through them.
struct ReaderPage: UIViewRepresentable {
    let article: String
    let theme: String
    let size: Int
    let pages: Bool
    let openLink: (URL) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(openLink: openLink) }

    func makeUIView(context: Context) -> WKWebView {
        let c = WKWebViewConfiguration()
        c.websiteDataStore = .nonPersistent()
        c.defaultWebpagePreferences.allowsContentJavaScript = true
        let wv = WKWebView(frame: .zero, configuration: c)
        wv.isOpaque = false
        wv.backgroundColor = .clear
        wv.navigationDelegate = context.coordinator
        context.coordinator.pending = article
        wv.loadHTMLString(Self.html, baseURL: nil)
        return wv
    }

    func updateUIView(_ wv: WKWebView, context: Context) {
        wv.scrollView.isPagingEnabled = pages
        wv.scrollView.showsHorizontalScrollIndicator = false
        let js = "setLook('\(theme)', \(size), \(pages))"
        if context.coordinator.loaded { wv.evaluateJavaScript(js) } else { context.coordinator.look = js }
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        let openLink: (URL) -> Void
        var pending: String?
        var look: String?
        var loaded = false
        init(openLink: @escaping (URL) -> Void) { self.openLink = openLink }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            guard !loaded else { return }
            loaded = true
            if let look { webView.evaluateJavaScript(look) }
            if let pending { webView.evaluateJavaScript("render(\(pending))") }
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            if action.navigationType == .linkActivated, let url = action.request.url {
                await MainActor.run { openLink(url) }
                return .cancel
            }
            return .allow
        }
    }

    static let html = """
    <!doctype html><html><head><meta name=viewport content="width=device-width,initial-scale=1,maximum-scale=1">
    <style>
    :root{--paper:#fff;--ink:#1d1d1f;--muted:#86868b;--link:#0a64d6;--size:19px;--face:"New York",ui-serif,"Iowan Old Style",Georgia,serif;color-scheme:light}
    :root[data-t=paper]{--paper:#f1efea;--ink:#2a2826;--muted:#8b8780}
    :root[data-t=sepia]{--paper:#efe3cb;--ink:#3f3122;--muted:#8a7559;--link:#8e5a17}
    :root[data-t=dark]{--paper:#141416;--ink:#d6d6db;--muted:#86868b;--link:#6fb1ff;color-scheme:dark}
    *{box-sizing:border-box}html,body{margin:0;background:var(--paper);color:var(--ink);-webkit-text-size-adjust:100%}
    #a{font:400 var(--size)/1.58 var(--face);hyphens:auto;-webkit-hyphens:auto;text-align:justify;padding:8px 24px 60px}
    :root[data-p=true] body{height:100vh;overflow-y:hidden}
    :root[data-p=true] #a{height:calc(100vh - 110px);column-width:calc(100vw - 48px);column-gap:48px;column-fill:auto;padding:8px 24px 0}
    h1{font-size:1.6em;line-height:1.15;text-align:center;margin:1.2em 0 .4em;text-wrap:balance;hyphens:manual}
    .site{font:600 11px -apple-system,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);text-align:center;margin-top:2em}
    .meta{font:13px -apple-system,sans-serif;color:var(--muted);text-align:center;margin-bottom:2em}
    img{max-width:100%;height:auto;border-radius:10px;display:block;margin:1em auto;break-inside:avoid}
    figure{margin:1.2em 0;break-inside:avoid}figcaption{font:13px/1.4 -apple-system,sans-serif;color:var(--muted);text-align:center}
    a{color:var(--link);text-decoration:none}blockquote{margin:1em 0;padding-left:1em;border-left:2px solid var(--muted);font-style:italic}
    pre{white-space:pre-wrap;font-size:.8em;background:#8881;padding:10px;border-radius:8px;text-align:left}h2,h3{line-height:1.25;text-align:left;break-after:avoid}
    table{border-collapse:collapse;font-size:.85em}td,th{border:1px solid #8884;padding:4px 6px}
    </style></head><body><article id=a></article><script>
    function el(t,a,k){const e=document.createElement(t);if(a){if(a.href&&/^https?:/i.test(a.href))e.href=a.href;if(a.src&&/^(https?:|data:image)/i.test(a.src))e.src=a.src;if(a.alt)e.alt=a.alt;}(k||[]).forEach(c=>e.appendChild(c));return e;}
    function build(n){if(typeof n==='string')return document.createTextNode(n);if(!Array.isArray(n))return document.createTextNode('');
     if(typeof n[0]!=='string'){const f=document.createDocumentFragment();n.forEach(c=>f.appendChild(build(c)));return f;}
     const [t,a,...k]=n;const ok=/^(p|h[1-6]|ul|ol|li|blockquote|pre|code|em|i|strong|b|u|s|sub|sup|small|mark|br|hr|a|img|figure|figcaption|table|thead|tbody|tr|td|th|caption|dl|dt|dd|q|cite|time|abbr|kbd|var|samp|del|ins)$/.test(t)?t:'span';
     return el(ok,a,k.map(build));}
    function txt(c,s){const e=document.createElement('div');e.className=c;e.textContent=s;return e;}
    function render(d){const a=document.getElementById('a');a.textContent='';if(!d)return;document.documentElement.lang=d.lang||'';a.dir=d.dir||'ltr';
     a.appendChild(txt('site',d.site||''));const h=document.createElement('h1');h.textContent=d.title||'';a.appendChild(h);
     a.appendChild(txt('meta',[d.byline,d.minutes?d.minutes+' min':''].filter(Boolean).join(' · ')));
     if(d.lead)a.appendChild(el('img',{src:d.lead,alt:''}));(Array.isArray(d.tree)?d.tree:[]).forEach(c=>a.appendChild(build(c)));}
    function setLook(t,s,p){const r=document.documentElement;r.dataset.t=t;r.dataset.p=p;r.style.setProperty('--size',s+'px');}
    </script></body></html>
    """
}
