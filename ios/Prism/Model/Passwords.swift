import Foundation
import Security
import LocalAuthentication
import WebKit
import Observation
import SwiftUI

struct Login: Codable, Identifiable, Hashable {
    var id = UUID()
    var host: String
    var username: String
    var password: String
    var created = Date()
    /// The site exactly as the Mac keeps it, for logins that came from there.
    var origin: String?
}

/// Passwords in one encrypted Keychain item on this iPhone, never in backups. With a linked Mac they can sync, straight
/// to it and only when switched on (MacDirect).
/// Filling a saved login needs no Face ID, as on the Mac since 0.60; opening the list does.
@MainActor
@Observable
final class PasswordVault {
    static let shared = PasswordVault()
    private(set) var logins: [Login] = []
    /// A login a page just submitted, waiting for Save or Not Now.
    var offer: Login?
    /// Saved logins for the field the person is in, shown above the bar.
    var fillChoices: [Login] = []
    @ObservationIgnored weak var fillTarget: WKWebView?
    /// The frame that field is in, and the host WebKit says that frame has. A login goes to that frame and no other.
    @ObservationIgnored private var fillFrame: WKFrameInfo?
    @ObservationIgnored private var fillHost = ""

    private let service = "local.prism.browser.vault"
    private let account = "logins"

    /// The Keychain couldn't be read, as when the phone is still locked: an empty list then means nothing.
    @ObservationIgnored private(set) var closed = false

    init() { logins = load() }

    func logins(for host: String) -> [Login] {
        let h = Self.site(host)
        // The Mac keeps www.site.com and login.site.com apart; the same account is offered once.
        var seen = Set<[String]>()
        return logins.filter { Self.site($0.host) == h && seen.insert([$0.username, $0.password]).inserted }
    }

    /// apple.com for www.apple.com and appleid.apple.com, so a login works across one site's hosts; but
    /// ada.github.io for ada.github.io, because every name under github.io is someone else's. The Mac's own rule
    /// (src/site-key.cjs) with the Public Suffix List, so both name a site the same way. If the rule can't be read,
    /// a host only matches itself.
    static func site(_ host: String) -> String {
        let h = host.lowercased()
        if let known = sites[h] { return known }
        let answer = rule.call("PrismSite", "key", h) ?? h
        sites[h] = answer
        return answer
    }

    /// A name other people register under (co.uk, github.io), which is nobody's own site. The same rule as the Mac.
    static func publicSuffix(_ host: String) -> Bool { rule.call("PrismSite", "suffix", host.lowercased()) == "yes" }

    private static var sites: [String: String] = [:]
    private static let rule: JSRuntime = {
        let js = JSRuntime(storage: { _ in nil }, save: { _, _ in })
        js.context.evaluateScript("globalThis.PrismSite={key:host=>String(require('site-key.cjs').siteKey(host)),suffix:host=>require('site-key.cjs').publicSuffix(host)?'yes':'no'}")
        return js
    }()

    func save(_ login: Login) { save([login]) }

    func save(_ news: [Login]) {
        guard readable() else { return }
        var known = Dictionary(grouping: logins.indices) { Self.site(logins[$0].host) + "\n" + logins[$0].username }
        for login in news {
            let key = Self.site(login.host) + "\n" + login.username
            if let same = known[key] { for i in same { logins[i].password = login.password } } else {
                known[key] = [logins.count]
                logins.append(login)
            }
        }
        persist()
        MacDirect.shared.changed()
    }

    func replace(_ change: (inout [Login]) -> Void) {
        guard readable() else { return }
        change(&logins)
        persist()
    }

    /// Reads the Keychain again when it was closed at launch.
    func readable() -> Bool {
        if closed { logins = load() }
        return !closed
    }

    func delete(_ ids: Set<UUID>) {
        MacDirect.shared.deleted("passwords", logins.filter { ids.contains($0.id) }.map { ["origin": $0.site, "username": $0.username] })
        logins.removeAll { ids.contains($0.id) }
        persist()
    }

    /// Chrome, Safari, Firefox and 1Password CSV exports: a header row naming url/username/password columns.
    func importCSV(_ text: String) -> Int {
        var rows = CSV.parse(text)
        guard let header = rows.first?.map({ $0.lowercased() }) else { return 0 }
        rows.removeFirst()
        let url = header.firstIndex { ["url", "website", "login_uri", "login url"].contains($0) }
        let user = header.firstIndex { ["username", "login", "login_username", "user name"].contains($0) }
        let pass = header.firstIndex { ["password", "login_password"].contains($0) }
        guard let url, let user, let pass else { return 0 }
        var found: [Login] = []
        for r in rows where r.count > max(url, user, pass) {
            guard let host = URL(string: r[url])?.host() ?? (r[url].isEmpty ? nil : r[url]), !r[pass].isEmpty else { continue }
            found.append(Login(host: host, username: r[user], password: r[pass]))
        }
        if !found.isEmpty { save(found) }
        return found.count
    }

    static func authenticate(reason: String) async -> Bool {
        let ctx = LAContext()
        var error: NSError?
        guard ctx.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else { return true }
        return (try? await ctx.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason)) ?? false
    }

    // MARK: Keychain

    private func load() -> [Login] {
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service,
                                kSecAttrAccount as String: account, kSecReturnData as String: true]
        var out: CFTypeRef?
        let status = SecItemCopyMatching(q as CFDictionary, &out)
        closed = status != errSecSuccess && status != errSecItemNotFound
        guard status == errSecSuccess, let data = out as? Data else { return [] }
        return (try? JSONDecoder().decode([Login].self, from: data)) ?? []
    }

    private func persist() {
        guard !closed, let data = try? JSONEncoder().encode(logins) else { return }
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service,
                                kSecAttrAccount as String: account]
        let attrs: [String: Any] = [kSecValueData as String: data,
                                    kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly]
        if SecItemUpdate(q as CFDictionary, attrs as CFDictionary) == errSecItemNotFound {
            SecItemAdd(q.merging(attrs) { $1 } as CFDictionary, nil)
        }
    }

    // MARK: Page side

    static let world = WKContentWorld.world(name: "prism-passwords")

    /// Watches forms in an isolated world: a submitted password is offered for saving; focusing a login field asks
    /// Prism whether it knows a login for this site. Which site that is comes from WebKit (the frame the message came
    /// from), never from the message, and only pages loaded over https take part, as on the Mac.
    static let script = """
    (()=>{if(window.__prismPw)return;window.__prismPw=1;
    const post=m=>{try{webkit.messageHandlers.prismPasswords.postMessage(m)}catch(e){}};
    const pw=()=>[...document.querySelectorAll('input[type=password]')].filter(i=>i.offsetParent!==null);
    const userOf=p=>{const f=p.form||document;const c=[...f.querySelectorAll('input')].filter(i=>/^(text|email|tel|)$/.test(i.type)&&i.offsetParent!==null);
      const before=c.filter(i=>i.compareDocumentPosition(p)&Node.DOCUMENT_POSITION_FOLLOWING);return (before.pop()||c.find(i=>/user|mail|login/i.test(i.name+i.id+i.autocomplete))||{}).value||'';};
    const grab=()=>{const p=pw().find(i=>i.value);if(p)post({kind:'submit',host:location.hostname,username:userOf(p),password:p.value});};
    document.addEventListener('submit',grab,true);
    document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button,input[type=submit],[role=button]');if(b&&pw().some(i=>i.value))setTimeout(grab,0);},true);
    document.addEventListener('focusin',e=>{const t=e.target;if(!(t instanceof HTMLInputElement))return;
      if(t.type==='password'||/user|mail|login|account/i.test((t.autocomplete||'')+t.name+t.id)&&pw().length)post({kind:'focus',host:location.hostname});},true);
    window.__prismFill=(u,p,h)=>{if(location.protocol!=='https:'||location.hostname.toLowerCase()!==h)return;const set=(i,v)=>{if(!i)return;const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(i,v);i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));};
      const p0=pw()[0];if(p0){set(p0,p);const f=p0.form||document;const u0=[...f.querySelectorAll('input')].filter(i=>/^(text|email|tel|)$/.test(i.type)&&i.offsetParent!==null&&(i.compareDocumentPosition(p0)&Node.DOCUMENT_POSITION_FOLLOWING)).pop();set(u0,u);}
      else{const u0=document.activeElement instanceof HTMLInputElement?document.activeElement:null;set(u0,u);}};
    })();
    """

    func install(in controller: WKUserContentController, handler: WKScriptMessageHandler) {
        controller.addUserScript(WKUserScript(source: Self.script, injectionTime: .atDocumentEnd, forMainFrameOnly: false, in: Self.world))
        controller.add(handler, contentWorld: Self.world, name: "prismPasswords")
    }

    func received(_ body: Any, from webView: WKWebView?, frame: WKFrameInfo, isPrivate: Bool) {
        guard let m = body as? [String: Any], let kind = m["kind"] as? String else { return }
        let origin = frame.securityOrigin, host = origin.host.lowercased()
        guard origin.protocol == "https", !host.isEmpty else {
            // A field on a page that isn't secure: nothing is offered, and an earlier offer for this page goes away.
            if kind == "focus", fillTarget === webView { withAnimation { fillChoices = [] } }
            return
        }
        if kind == "submit", !isPrivate, let password = m["password"] as? String, !password.isEmpty {
            let username = m["username"] as? String ?? ""
            if logins(for: host).contains(where: { $0.username == username && $0.password == password }) { return }
            withAnimation(.spring(duration: 0.35)) { offer = Login(host: host, username: username, password: password) }
        } else if kind == "focus" {
            let found = logins(for: host)
            fillTarget = webView
            fillFrame = frame
            fillHost = host
            withAnimation(.spring(duration: 0.3)) { fillChoices = found }
        }
    }

    func fill(_ login: Login) {
        defer { withAnimation { fillChoices = [] } }
        // Into the frame that asked, and only while the login is still one of that frame's site. The page side
        // checks once more where it is, in case the frame has moved on since.
        guard let wv = fillTarget, let frame = fillFrame, !fillHost.isEmpty, Self.site(login.host) == Self.site(fillHost) else { return }
        let u = Self.jsString(login.username), p = Self.jsString(login.password), h = Self.jsString(fillHost)
        wv.evaluateJavaScript("window.__prismFill && window.__prismFill(\(u), \(p), \(h))", in: frame, in: Self.world)
    }

    static func jsString(_ s: String) -> String {
        let data = (try? JSONSerialization.data(withJSONObject: [s])) ?? Data("[\"\"]".utf8)
        let arr = String(data: data, encoding: .utf8) ?? "[\"\"]"
        return String(arr.dropFirst().dropLast())
    }
}

/// Weak bridge so a web view's content controller doesn't keep its tab alive.
final class PasswordMessages: NSObject, WKScriptMessageHandler {
    weak var session: TabSession?
    init(session: TabSession) { self.session = session }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        let body = message.body
        let wv = message.webView
        let frame = message.frameInfo
        Task { @MainActor in
            PasswordVault.shared.received(body, from: wv, frame: frame, isPrivate: session?.isPrivate ?? false)
        }
    }
}

enum CSV {
    static func parse(_ text: String) -> [[String]] {
        var rows: [[String]] = [], row: [String] = [], field = "", quoted = false
        var it = Array(text.replacingOccurrences(of: "\r\n", with: "\n")).makeIterator()
        var pending: Character? = nil
        while let c = pending ?? it.next() {
            pending = nil
            if quoted {
                if c == "\"" {
                    if let n = it.next() { if n == "\"" { field.append("\"") } else { quoted = false; pending = n } } else { quoted = false }
                } else { field.append(c) }
            } else if c == "\"" { quoted = true }
            else if c == "," { row.append(field); field = "" }
            else if c == "\n" { row.append(field); rows.append(row); row = []; field = "" }
            else { field.append(c) }
        }
        if !field.isEmpty || !row.isEmpty { row.append(field); rows.append(row) }
        return rows
    }
}
