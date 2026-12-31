import Foundation
import UIKit
import WebKit

/// Scripts Prism adds to every page. Kept small: each feature that needs the page adds its own here.
@MainActor
enum PageScripts {
    static func install(in controller: WKUserContentController, session: TabSession) {
        // Pages that set no theme-color still give the bar a tint: the body's background colour.
        let tint = WKUserScript(source: """
        (()=>{if(document.querySelector('meta[name="theme-color"]'))return;const bg=getComputedStyle(document.body||document.documentElement).backgroundColor;
        if(!bg||bg==='rgba(0, 0, 0, 0)')return;const m=document.createElement('meta');m.name='theme-color';m.content=bg;m.dataset.prism='1';document.head&&document.head.appendChild(m);})();
        """, injectionTime: .atDocumentEnd, forMainFrameOnly: true)
        controller.addUserScript(tint)
    }

    /// The page's best icon: apple-touch-icon first (sharp at tile size), then the largest declared icon, then /favicon.ico.
    static func readFavicon(in webView: WKWebView, done: @escaping (URL?) -> Void) {
        let js = """
        (()=>{const l=[...document.querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"],link[rel="apple-touch-icon-precomposed"],link[rel="shortcut icon"]')];
        const size=x=>parseInt(((x.sizes&&x.sizes.value)||'0').split('x')[0])||0;
        const touch=l.find(x=>/apple-touch/.test(x.rel));if(touch)return touch.href;
        const best=l.filter(x=>!/\\.svg/.test(x.href)).sort((a,b)=>size(b)-size(a))[0];return best?best.href:location.origin+'/favicon.ico';})()
        """
        webView.evaluateJavaScript(js) { value, _ in
            done((value as? String).flatMap(URL.init(string:)))
        }
    }
}

enum ErrorPage {
    static func html(for error: NSError, url: URL?) -> String {
        let host = url?.displayHost ?? ""
        let title: String
        switch error.code {
        case NSURLErrorNotConnectedToInternet: title = T("You're offline")
        case NSURLErrorCannotFindHost, NSURLErrorDNSLookupFailed: title = T("Can't find this site")
        case NSURLErrorTimedOut: title = T("The site took too long to answer")
        case NSURLErrorSecureConnectionFailed, NSURLErrorServerCertificateUntrusted, NSURLErrorServerCertificateHasBadDate,
             NSURLErrorServerCertificateNotYetValid, NSURLErrorServerCertificateHasUnknownRoot:
            title = T("This connection isn't private")
        default: title = T("Can't open this page")
        }
        let esc: (String) -> String = { $0.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;") }
        return """
        <!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><meta name=color-scheme content="light dark">
        <style>body{font:17px -apple-system;margin:0;display:grid;place-items:center;min-height:90vh;text-align:center;color:#6b7280}
        h1{font-size:22px;color:CanvasText;margin:0 0 8px}p{margin:0 24px}button{margin-top:22px;font:600 16px -apple-system;border:0;border-radius:999px;padding:12px 22px;background:#386f9d;color:#fff}</style>
        <div><h1>\(esc(title))</h1><p>\(esc(host))</p><p style="font-size:14px;margin-top:8px">\(esc(error.localizedDescription))</p>
        <button onclick="location.reload()">\(esc(T("Try Again")))</button></div>
        """
    }
}

/// Files a page downloads go to Prism's folder in the Files app (On My iPhone → Prism → Downloads).
final class Downloads: NSObject, WKDownloadDelegate {
    static let shared = Downloads()

    static var folder: URL {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let dir = docs.appendingPathComponent("Downloads", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String) async -> URL? {
        var target = Self.folder.appendingPathComponent(suggestedFilename)
        let base = target.deletingPathExtension().lastPathComponent, ext = target.pathExtension
        var n = 2
        while FileManager.default.fileExists(atPath: target.path) {
            target = Self.folder.appendingPathComponent(ext.isEmpty ? "\(base) \(n)" : "\(base) \(n).\(ext)")
            n += 1
        }
        return target
    }

    func downloadDidFinish(_ download: WKDownload) {
        Task { @MainActor in Toast.show(T("Downloaded to Files → Prism"), symbol: "arrow.down.circle") }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        Task { @MainActor in Toast.show(T("Download failed"), symbol: "exclamationmark.triangle") }
    }
}

/// JavaScript alert/confirm/prompt as system alerts over the browser.
@MainActor
enum Dialogs {
    private static var top: UIViewController? {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        var vc = scene?.keyWindow?.rootViewController
        while let next = vc?.presentedViewController { vc = next }
        return vc
    }

    static func alert(message: String, host: String) async {
        await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in
            let a = UIAlertController(title: host, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in c.resume() })
            guard let top else { c.resume(); return }
            top.present(a, animated: true)
        }
    }

    static func confirm(message: String, host: String) async -> Bool {
        await withCheckedContinuation { c in
            let a = UIAlertController(title: host, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: T("Cancel"), style: .cancel) { _ in c.resume(returning: false) })
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in c.resume(returning: true) })
            guard let top else { c.resume(returning: false); return }
            top.present(a, animated: true)
        }
    }

    /// One of the options, or nil for Cancel.
    static func choose(title: String, message: String, options: [String]) async -> Int? {
        await withCheckedContinuation { c in
            let a = UIAlertController(title: title, message: message, preferredStyle: .alert)
            for (i, option) in options.enumerated() { a.addAction(UIAlertAction(title: option, style: .default) { _ in c.resume(returning: i) }) }
            a.addAction(UIAlertAction(title: T("Cancel"), style: .cancel) { _ in c.resume(returning: nil) })
            guard let top else { c.resume(returning: nil); return }
            top.present(a, animated: true)
        }
    }

    static func prompt(message: String, defaultText: String?, host: String) async -> String? {
        await withCheckedContinuation { c in
            let a = UIAlertController(title: host, message: message, preferredStyle: .alert)
            a.addTextField { $0.text = defaultText }
            a.addAction(UIAlertAction(title: T("Cancel"), style: .cancel) { _ in c.resume(returning: nil) })
            a.addAction(UIAlertAction(title: "OK", style: .default) { [weak a] _ in c.resume(returning: a?.textFields?.first?.text ?? "") })
            guard let top else { c.resume(returning: nil); return }
            top.present(a, animated: true)
        }
    }
}
