import ImageIO
import JavaScriptCore
import Photos
import PDFKit
import SwiftUI
import UniformTypeIdentifiers
import WebKit

/// The tools that work on the page itself: Pick Color, Inspect Fonts and Save Image. The page questions are in
/// page-tools.js; the larger-picture addresses and the color text come from the Mac app's src/image-pick.cjs and
/// src/color-tools.cjs.
enum PageTool: String, Identifiable {
    case color, fonts, image
    var id: String { rawValue }
}

struct PageBox: Decodable, Equatable {
    let x, y, width, height: Double
    var rect: CGRect { CGRect(x: x, y: y, width: width, height: height) }
}

struct FontInfo: Decodable, Equatable {
    let box: PageBox
    let family: String
    let stack: String
    let weight: Int
    let italic: Bool
    let size: Double
    let lineHeight: Double
    let letterSpacing: Double
    let color: String

    var css: String {
        var out = "font-family: \(stack);\nfont-size: \(size.trimmed)px;\nfont-weight: \(weight);\nline-height: \(lineHeight.trimmed)px;"
        if italic { out += "\nfont-style: italic;" }
        if letterSpacing != 0 { out += "\nletter-spacing: \(letterSpacing.trimmed)px;" }
        return out + "\ncolor: \(color);"
    }
}

struct PickedImage: Decodable { let box: PageBox; let urls: [String]; let alt: String }

struct FoundImage {
    let data: Data
    let image: UIImage
    let width: Int
    let height: Int
    let fileExtension: String
}

struct ColorText: Decodable, Equatable { let hex: String; let rgb: String; let oklch: String }

extension Double {
    var trimmed: String { formatted(.number.precision(.fractionLength(0...2)).grouping(.never).locale(Locale(identifier: "en_US_POSIX"))) }
}

@MainActor
enum PageTools {
    // MARK: Asking the page

    static func font(at p: CGPoint, in wv: WKWebView) async -> FontInfo? {
        await ask("PrismTools.font(x, y)", at: p, in: wv)
    }

    static func picture(at p: CGPoint, in wv: WKWebView) async -> PickedImage? {
        await ask("await PrismTools.image(x, y, PrismImages.candidates)", at: p, in: wv)
    }

    static func text(in wv: WKWebView, limit: Int) async -> String {
        let value = try? await wv.callAsyncJavaScript(script + "\nreturn PrismTools.text(limit);", arguments: ["limit": limit], contentWorld: .defaultClient)
        return value as? String ?? ""
    }

    private static func ask<Answer: Decodable>(_ call: String, at p: CGPoint, in wv: WKWebView) async -> Answer? {
        let page = pagePoint(p, in: wv)
        let value = try? await wv.callAsyncJavaScript(script + "\nreturn JSON.stringify(\(call));",
                                                      arguments: ["x": page.x, "y": page.y], contentWorld: .defaultClient)
        guard let json = value as? String else { return nil }
        return try? JSONDecoder().decode(Answer.self, from: Data(json.utf8))
    }

    /// A point on the web view → the same point in the document, whatever the zoom and scroll.
    static func pagePoint(_ p: CGPoint, in wv: WKWebView) -> CGPoint {
        let s = wv.scrollView
        return CGPoint(x: (p.x + s.contentOffset.x) / s.zoomScale, y: (p.y + s.contentOffset.y) / s.zoomScale)
    }

    static func viewRect(_ r: CGRect, in wv: WKWebView) -> CGRect {
        let s = wv.scrollView
        return CGRect(x: r.minX * s.zoomScale - s.contentOffset.x, y: r.minY * s.zoomScale - s.contentOffset.y,
                      width: r.width * s.zoomScale, height: r.height * s.zoomScale)
    }

    private static let script: String = {
        let images = source("image-pick", "cjs")
        let ctx = JSContext()
        ctx?.evaluateScript("var module={exports:{}};")
        ctx?.evaluateScript(images)
        let sources = ctx?.evaluateScript("module.exports.SOURCES")?.toString() ?? ""
        return "const PrismImages = (() => { const module = {exports: {}};\n" + images + "\nreturn module.exports; })();\n"
            + source("page-tools", "js").replacingOccurrences(of: "/*SOURCES*/\n", with: sources + "\n")
    }()

    private static func source(_ name: String, _ ext: String) -> String {
        Bundle.main.url(forResource: name, withExtension: ext).flatMap { try? String(contentsOf: $0, encoding: .utf8) } ?? ""
    }

    // MARK: Colors

    private static let colors: JSContext? = {
        let ctx = JSContext()
        ctx?.evaluateScript("var module={exports:{}};")
        ctx?.evaluateScript(source("color-tools", "cjs"))
        ctx?.evaluateScript("function __formats(r,g,b){return JSON.stringify(module.exports.formats([r,g,b]));}")
        return ctx
    }()

    static func formats(_ c: RGB) -> ColorText? {
        guard let json = colors?.objectForKeyedSubscript("__formats")?.call(withArguments: [Int(c.r), Int(c.g), Int(c.b)])?.toString() else { return nil }
        return try? JSONDecoder().decode(ColorText.self, from: Data(json.utf8))
    }

    // MARK: The biggest version of a picture

    /// Fetches the likely addresses with the tab's own cookies and keeps the one with the most pixels.
    static func biggest(of pick: PickedImage, in wv: WKWebView) async -> FoundImage? {
        let cookies = await wv.configuration.websiteDataStore.httpCookieStore.allCookies()
        let agent = (try? await wv.evaluateJavaScript("navigator.userAgent")) as? String
        let referer = wv.url
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 15
        config.httpShouldSetCookies = false
        let net = URLSession(configuration: config)
        defer { net.finishTasksAndInvalidate() }

        let remote = pick.urls.compactMap(URL.init(string:)).filter { $0.scheme?.hasPrefix("http") == true }.prefix(6)
        var found = await withTaskGroup(of: Data?.self) { group in
            for url in remote {
                var req = URLRequest(url: url)
                for (k, v) in HTTPCookie.requestHeaderFields(with: cookies.filter { matches($0, url) }) { req.setValue(v, forHTTPHeaderField: k) }
                if let agent { req.setValue(agent, forHTTPHeaderField: "User-Agent") }
                // Like Safari: other sites only learn which site asked, not the page.
                if let referer, let host = referer.host() {
                    req.setValue(url.host() == host ? referer.absoluteString : "\(referer.scheme ?? "https")://\(host)/", forHTTPHeaderField: "Referer")
                }
                group.addTask {
                    guard let (data, res) = try? await net.data(for: req), (res as? HTTPURLResponse).map({ 200..<300 ~= $0.statusCode }) ?? false else { return nil }
                    return data
                }
            }
            var out: [Data] = []
            for await d in group { if let d { out.append(d) } }
            return out
        }
        if found.isEmpty, let inline = pick.urls.first(where: { $0.hasPrefix("data:image/") }), let url = URL(string: inline),
           let data = try? Data(contentsOf: url) { found = [data] }

        let best = found.compactMap { d in pixels(d).map { (d, $0) } }
            .max { ($0.1.width * $0.1.height, $0.0.count) < ($1.1.width * $1.1.height, $1.0.count) }
        guard let (data, size) = best, let image = UIImage(data: data) else { return nil }
        return FoundImage(data: data, image: image, width: size.width, height: size.height, fileExtension: size.ext)
    }

    private static func matches(_ c: HTTPCookie, _ url: URL) -> Bool {
        guard let host = url.host()?.lowercased() else { return false }
        if c.isSecure && url.scheme != "https" { return false }
        let domain = c.domain.lowercased()
        let path = url.path().isEmpty ? "/" : url.path()
        let pathOK = path == c.path || path.hasPrefix(c.path.hasSuffix("/") ? c.path : c.path + "/")
        return pathOK && (domain.hasPrefix(".") ? host == domain.dropFirst() || host.hasSuffix(domain) : host == domain)
    }

    private static func pixels(_ data: Data) -> (width: Int, height: Int, ext: String)? {
        guard let src = CGImageSourceCreateWithData(data as CFData, nil),
              let props = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any],
              let w = props[kCGImagePropertyPixelWidth] as? Int, let h = props[kCGImagePropertyPixelHeight] as? Int else { return nil }
        let type = (CGImageSourceGetType(src) as String?).flatMap { UTType($0)?.preferredFilenameExtension }
        return (w, h, type ?? "jpg")
    }

    /// Not on the main actor: Photos runs the change on its own queue.
    nonisolated static func saveToPhotos(_ data: Data) async -> Bool {
        guard await PHPhotoLibrary.requestAuthorization(for: .addOnly) == .authorized else { return false }
        do {
            try await PHPhotoLibrary.shared().performChanges {
                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: nil)
            }
            return true
        } catch { return false }
    }

    // MARK: The whole page

    static func fullPagePDF(_ wv: WKWebView) async -> URL? {
        guard let data = try? await wv.pdf(configuration: WKPDFConfiguration()) else { return nil }
        return write(data, name: fileName(wv), ext: "pdf")
    }

    /// The whole page as one picture. Very long pages come out at a lower scale, so the phone has the memory for them.
    static func fullPageImage(_ wv: WKWebView) async -> URL? {
        guard let data = try? await wv.pdf(configuration: WKPDFConfiguration()),
              let page = PDFDocument(data: data)?.page(at: 0) else { return nil }
        let size = page.bounds(for: .mediaBox).size
        guard size.width > 0, size.height > 0 else { return nil }
        let format = UIGraphicsImageRendererFormat()
        format.scale = min(wv.traitCollection.displayScale, 16000 / size.height, (40_000_000 / (size.width * size.height)).squareRoot())
        format.opaque = true
        format.preferredRange = .standard
        let background = wv.underPageBackgroundColor ?? .white
        let png = UIGraphicsImageRenderer(size: size, format: format).pngData { ctx in
            background.setFill()
            ctx.fill(CGRect(origin: .zero, size: size))
            ctx.cgContext.translateBy(x: 0, y: size.height)
            ctx.cgContext.scaleBy(x: 1, y: -1)
            page.draw(with: .mediaBox, to: ctx.cgContext)
        }
        return write(png, name: fileName(wv), ext: "png")
    }

    static func write(_ data: Data, name: String, ext: String) -> URL? {
        let dir = FileManager.default.temporaryDirectory.appending(path: "Share", directoryHint: .isDirectory)
        try? FileManager.default.removeItem(at: dir)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appending(path: name + "." + ext)
        do { try data.write(to: url, options: .atomic); return url } catch { return nil }
    }

    static func fileName(_ wv: WKWebView) -> String {
        clean(wv.title ?? "", or: wv.url?.host() ?? "Prism")
    }

    static func clean(_ s: String, or fallback: String) -> String {
        let name = s.components(separatedBy: CharacterSet(charactersIn: "/\\:?%*|\"<>\n\r\t")).joined(separator: " ")
            .trimmingCharacters(in: CharacterSet(charactersIn: " ."))
        return name.isEmpty ? fallback : String(name.prefix(80))
    }
}

struct RGB: Equatable { let r, g, b: UInt8 }

/// The page's pixels as sRGB bytes, for the color loupe.
struct PixelMap {
    let image: UIImage
    let width: Int
    let height: Int
    private let bytes: [UInt8]

    init?(_ image: UIImage) {
        guard let cg = image.cgImage, let space = CGColorSpace(name: CGColorSpace.sRGB) else { return nil }
        let w = cg.width, h = cg.height
        var buffer = [UInt8](repeating: 0, count: w * h * 4)
        let drawn = buffer.withUnsafeMutableBytes { p -> Bool in
            guard let ctx = CGContext(data: p.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: space,
                                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
            ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
            return true
        }
        guard drawn else { return nil }
        self.image = image
        width = w
        height = h
        bytes = buffer
    }

    func color(x: Int, y: Int) -> RGB {
        let i = (min(max(y, 0), height - 1) * width + min(max(x, 0), width - 1)) * 4
        return RGB(r: bytes[i], g: bytes[i + 1], b: bytes[i + 2])
    }
}
