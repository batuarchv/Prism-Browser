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
    @ObservationIgnored private lazy var js: JSRuntime = {
        let js = JSRuntime(storage: { _ in nil }, save: { _, _ in })
        js.context.evaluateScript("globalThis.PrismFill={script:payload=>require('autofill-fields.cjs').fillScript(JSON.parse(payload))}")
        return js
    }()

    private static let world = WKContentWorld.world(name: "prism-forms")
    /// Says which kind of field got the focus. A contact is offered where a form asks for at least two parts of one, and
    /// not next to a password, where a saved login is what helps.
    private static let script = """
    (()=>{if(window.__prismForms)return;window.__prismForms=1;
    const part=/name|address|street|city|town|zip|postal|phone|mobile|country|province|(^|[^a-z])tel|adres|şehir|ilçe|posta|telefon|soyad|ülke/i,not=/user.?name|nick|search|card|coupon|promo|kart|one-time/i;
    const words=i=>[i.autocomplete,i.name,i.id,i.placeholder,i.getAttribute('aria-label'),...[...(i.labels||[])].map(l=>l.textContent)].join(' ').slice(0,300);
    const asks=i=>i.offsetParent!==null&&!i.readOnly&&!/^(password|hidden|search|checkbox|radio|submit|button|file)$/.test(i.type)&&!not.test(words(i))&&(i.type==='email'||i.type==='tel'||part.test(words(i)));
    document.addEventListener('focusin',e=>{const t=e.target;if(!(t instanceof HTMLInputElement||t instanceof HTMLTextAreaElement))return;
      const all=[...(t.form||document).querySelectorAll('input,textarea')];
      const contact=asks(t)&&!all.some(i=>i.type==='password'&&i.offsetParent!==null)&&all.filter(asks).length>1;
      try{webkit.messageHandlers.prismForms.postMessage({contact})}catch(e){}},true);
    })();
    """

    func install(in controller: WKUserContentController) {
        controller.addUserScript(WKUserScript(source: Self.script, injectionTime: .atDocumentEnd, forMainFrameOnly: false, in: Self.world))
        controller.add(FormMessages(), contentWorld: Self.world, name: "prismForms")
    }

    fileprivate func focused(_ body: Any, frame: WKFrameInfo, in webView: WKWebView?) {
        guard let webView else { return }
        let contact = (body as? [String: Any])?["contact"] as? Bool == true, wallet = Wallet.shared
        guard wallet.readable(), !wallet.cards.isEmpty, let probe = script(["probe": true]) else {
            offer(cards: [], contacts: contact ? wallet.contactChoices : [], frame: frame, in: webView)
            return
        }
        webView.evaluateJavaScript(probe, in: frame, in: Self.world) { [weak self, weak webView] result in
            MainActor.assumeIsolated {
                guard let self, let webView else { return }
                let kind = ((try? result.get()) as? [String: Any])?["kind"] as? String
                self.offer(cards: kind == "card" ? wallet.cardChoices : [], contacts: kind != "card" && contact ? wallet.contactChoices : [], frame: frame, in: webView)
            }
        }
    }

    private func offer(cards: [PayCard], contacts: [ContactCard], frame: WKFrameInfo, in webView: WKWebView) {
        self.frame = frame
        page = webView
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
        if let page, let frame, let script = script(payload) { page.evaluateJavaScript(script, in: frame, in: Self.world) }
        dismiss()
    }

    private func script(_ payload: [String: Any]) -> String? { MacDirect.json(payload).flatMap { js.call("PrismFill", "script", $0) } }
}

private final class FormMessages: NSObject, WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let body = message.body, frame = message.frameInfo, webView = message.webView
        Task { @MainActor in FormFill.shared.focused(body, frame: frame, in: webView) }
    }
}
