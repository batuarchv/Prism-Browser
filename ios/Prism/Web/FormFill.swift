import Observation
import SwiftUI
import WebKit

/// Saved cards and contacts for the form the person is in. Finding and filling the fields is the Mac's own page code
/// (src/autofill-fields.cjs): only visible fields, never security codes, and nothing is submitted.
@MainActor
@Observable
final class FormFill {
    static let shared = FormFill()
    private(set) var cards: [PayCard] = []
    private(set) var contacts: [ContactCard] = []

    @ObservationIgnored private weak var page: WKWebView?
    @ObservationIgnored private var frame: WKFrameInfo?
    /// Filling moves through the fields itself, and Face ID hands the page its field back a moment later.
    @ObservationIgnored private var filled = Date.distantPast
    @ObservationIgnored private lazy var js: JSRuntime = {
        let js = JSRuntime(storage: { _ in nil }, save: { _, _ in })
        js.context.evaluateScript("globalThis.PrismFill={script:payload=>require('autofill-fields.cjs').fillScript(JSON.parse(payload))}")
        return js
    }()

    private static let world = WKContentWorld.world(name: "prism-forms")
    private static let script = """
    (()=>{if(window.__prismForms)return;window.__prismForms=1;
    addEventListener('focusin',e=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)try{webkit.messageHandlers.prismForms.postMessage(0)}catch{}},true);
    })();
    """

    func install(in controller: WKUserContentController) {
        controller.addUserScript(WKUserScript(source: Self.script, injectionTime: .atDocumentEnd, forMainFrameOnly: false, in: Self.world))
        controller.add(FormMessages(), contentWorld: Self.world, name: "prismForms")
    }

    fileprivate func focused(in frame: WKFrameInfo, of webView: WKWebView?) {
        let wallet = Wallet.shared
        guard let webView, Date().timeIntervalSince(filled) > 2.5, wallet.readable(), !(wallet.cards.isEmpty && wallet.contacts.isEmpty), let probe = script(["probe": true, "contacts": true]) else { return }
        webView.evaluateJavaScript(probe, in: frame, in: Self.world) { [weak self, weak webView] result in
            MainActor.assumeIsolated {
                guard let self, let webView else { return }
                let kind = ((try? result.get()) as? [String: Any])?["kind"] as? String
                self.offer(cards: kind == "card" ? wallet.cardChoices : [], contacts: kind == "contact" ? wallet.contactChoices : [], frame: frame, in: webView)
            }
        }
    }

    private func offer(cards: [PayCard], contacts: [ContactCard], frame: WKFrameInfo, in webView: WKWebView) {
        self.frame = frame
        page = webView
        // A saved login for the field comes before a contact's email address.
        let logins = PasswordVault.shared.fillTarget === webView && !PasswordVault.shared.fillChoices.isEmpty
        let contacts = logins ? [] : contacts
        guard cards != self.cards || contacts != self.contacts else { return }
        if !cards.isEmpty || !contacts.isEmpty { PasswordVault.shared.fillChoices = [] }
        withAnimation(.spring(duration: 0.3)) { (self.cards, self.contacts) = (cards, contacts) }
    }

    func dismiss() { withAnimation { (cards, contacts) = ([], []) } }

    func left(_ webView: WKWebView) { if page === webView, !cards.isEmpty || !contacts.isEmpty { dismiss() } }

    /// A card needs Face ID each time, as Touch ID on the Mac.
    func fill(_ card: PayCard) async {
        guard frame?.securityOrigin.protocol == "https" else { Toast.show(T("This page isn't secure, so Prism won't fill in a card"), symbol: "lock.open"); return }
        guard await PasswordVault.authenticate(reason: TF("Use {card}", ["card": card.label])) else { return }
        Wallet.shared.used(card: card.id)
        put(["kind": "card", "allowNumber": true, "data": ["number": card.number, "month": card.month, "year": card.year].merging(card.name.isEmpty ? [:] : ["name": card.name]) { $1 } as [String: Any]])
    }

    func fill(_ contact: ContactCard) {
        Wallet.shared.used(contact: contact.id)
        put(["kind": "contact", "data": contact.values])
    }

    private func put(_ payload: [String: Any]) {
        filled = Date()
        if let page, let frame, let script = script(payload) { page.evaluateJavaScript(script, in: frame, in: Self.world) }
        dismiss()
    }

    private func script(_ payload: [String: Any]) -> String? { MacDirect.json(payload).flatMap { js.call("PrismFill", "script", $0) } }
}

private final class FormMessages: NSObject, WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let frame = message.frameInfo, webView = message.webView
        Task { @MainActor in FormFill.shared.focused(in: frame, of: webView) }
    }
}
