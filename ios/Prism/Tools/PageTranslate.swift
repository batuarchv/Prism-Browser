import NaturalLanguage
import SwiftUI
import Translation
import WebKit

/// Translate this page in place, on the phone: Apple's Translation framework with the Mac app's own page script
/// (src/page-translate.cjs), which swaps only the text and can put the original back. Works in Private too.
@MainActor
@Observable
final class PageTranslator {
    static let shared = PageTranslator()
    enum State { case working, on }
    private(set) var tab: UUID?
    private(set) var state: State?
    /// Changing this is what starts the system's translation session (see `translates()`).
    fileprivate var configuration: TranslationSession.Configuration?

    @ObservationIgnored private weak var page: WKWebView?
    private static let world = WKContentWorld.world(name: "prism-translate")
    @ObservationIgnored private lazy var pageSide: String = {
        let js = JSRuntime(storage: { _ in nil }, save: { _, _ in })
        js.context.evaluateScript("globalThis.PrismTranslate={source:()=>String(require('page-translate.cjs').pageSide)}")
        return js.call("PrismTranslate", "source") ?? ""
    }()

    func isOn(_ session: TabSession) -> Bool { tab == session.id && state != nil }

    func toggle(_ session: TabSession) { isOn(session) ? restore() : start(session) }

    private func start(_ session: TabSession) {
        guard let wv = session.webView else { return }
        restore()
        Task {
            let text = await PageTools.text(in: wv, limit: 2500)
            let target = Locale.Language(identifier: Locale.preferredLanguages.first ?? "en")
            let found = NLLanguageRecognizer.dominantLanguage(for: text).map { Locale.Language(identifier: $0.rawValue) }
            guard found?.languageCode != target.languageCode else { Toast.show(T("This page is already in your language"), symbol: "translate"); return }
            page = wv
            tab = session.id
            state = .working
            if configuration == nil { configuration = .init(source: found, target: target) } else {
                configuration?.source = found
                configuration?.target = target
                configuration?.invalidate()
            }
        }
    }

    func restore() {
        guard state != nil else { return }
        let old = page
        end()
        Task { _ = try? await old?.callAsyncJavaScript("window.__prismT&&window.__prismT.restore()", arguments: [:], contentWorld: Self.world) }
    }

    private func end() {
        state = nil
        tab = nil
        page = nil
    }

    fileprivate func run(with session: TranslationSession) async {
        guard let wv = page, state == .working else { return }
        do {
            try await session.prepareTranslation()
            _ = try await ask("(\(pageSide))();return window.__prismT.scan()", wv)
            try await pump(session, wv)
            guard wv === page else { return }
            state = .on
            // What the page adds later (scrolling a feed, opening a menu) is translated too, until it is left or put back.
            while wv === page, state == .on, !Task.isCancelled {
                try await Task.sleep(for: .milliseconds(1500))
                let more = try await ask("return window.__prismT?(window.__prismT.dirty()?window.__prismT.scan():0):-1", wv) as? Int ?? -1
                if more < 0 { if wv === page { end() }; return }
                if more > 0 { try await pump(session, wv) }
            }
        } catch is CancellationError {
        } catch {
            guard wv === page else { return }
            restore()
            Toast.show(T("Couldn't translate this page"), symbol: "exclamationmark.triangle")
        }
    }

    /// First what is on screen, in a small batch so it changes at once, then the rest.
    private func pump(_ session: TranslationSession, _ wv: WKWebView) async throws {
        var first = true
        while wv === page {
            let batch = try await ask("return window.__prismT?window.__prismT.next(\(first ? "24,1600" : "90,5000")):[]", wv) as? [[String: Any]] ?? []
            first = false
            let requests = batch.compactMap { item -> TranslationSession.Request? in
                guard let id = item["id"] as? Int, let text = item["text"] as? String else { return nil }
                return .init(sourceText: text, clientIdentifier: String(id))
            }
            if requests.isEmpty { return }
            let done: [[Any]] = try await session.translations(from: requests).compactMap { r in r.clientIdentifier.flatMap(Int.init).map { [$0, r.targetText] } }
            guard wv === page else { return }
            _ = try await wv.callAsyncJavaScript("window.__prismT&&window.__prismT.apply(pairs)", arguments: ["pairs": done], contentWorld: Self.world)
        }
    }

    private func ask(_ js: String, _ wv: WKWebView) async throws -> Any? {
        try await wv.callAsyncJavaScript(js, arguments: [:], contentWorld: Self.world)
    }
}

extension View {
    /// The system hands out translation sessions only to a view, so the browser carries this one.
    func translatesPages() -> some View { modifier(TranslatesPages()) }
}

private struct TranslatesPages: ViewModifier {
    private let translator = PageTranslator.shared
    func body(content: Content) -> some View {
        content.translationTask(translator.configuration) { session in await translator.run(with: session) }
    }
}
