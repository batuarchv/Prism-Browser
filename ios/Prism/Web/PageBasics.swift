import UIKit
import WebKit

// What a page expects of any browser and the phone didn't do yet: go on paper, and answer a server that asks for a
// name and password. (A page's own full-screen button is one line in TabSession's configuration, with WebContainer
// leaving the page alone while it is up there.)

extension TabSession {
    /// The page on paper, through the phone's own print sheet.
    func printPage() {
        guard let wv = webView, UIPrintInteractionController.isPrintingAvailable else { return }
        let info = UIPrintInfo(dictionary: nil)
        info.outputType = .general
        info.jobName = title.isEmpty ? (url?.displayHost ?? "Prism") : title
        let sheet = UIPrintInteractionController.shared
        sheet.printInfo = info
        sheet.printFormatter = wv.viewPrintFormatter()
        _ = sheet.present(animated: true)
    }
}

/// The name and password box a server asks for (HTTP sign-in), worded as on the Mac.
@MainActor
enum SignIn {
    typealias Answer = (URLSession.AuthChallengeDisposition, URLCredential?)

    /// The kinds of sign-in a person answers by typing. Certificates and everything else stay with the system.
    nonisolated static func asks(_ method: String) -> Bool {
        [NSURLAuthenticationMethodHTTPBasic, NSURLAuthenticationMethodHTTPDigest, NSURLAuthenticationMethodNTLM].contains(method)
    }

    /// The box that is up or waiting its turn: one at a time.
    private static var line: Task<Void, Never>?
    /// The last answer, for the few seconds in which the same server asks again for the page's other parts.
    private static var last: (place: String, credential: URLCredential, at: Date)?

    static func answer(_ challenge: URLAuthenticationChallenge, visible: Bool) async -> Answer {
        let space = challenge.protectionSpace
        guard asks(space.authenticationMethod) else { return (.performDefaultHandling, nil) }
        let first = challenge.previousFailureCount == 0
        // What this visit already has for the server answers before the person is asked.
        if first, let kept = challenge.proposedCredential, kept.hasPassword { return (.useCredential, kept) }
        // A page nobody is looking at puts no box over another page. It shows the server's refusal, and asks once it is
        // loaded in front.
        guard visible else { return (.rejectProtectionSpace, nil) }
        let place = "\(space.host):\(space.port) \(space.realm ?? "")"
        let before = Self.line
        let mine = Task { @MainActor () -> URLCredential? in
            await before?.value
            if first, let kept = Self.last, kept.place == place, Date().timeIntervalSince(kept.at) < 20 { return kept.credential }
            let typed = await Self.ask(space)
            Self.last = typed.map { (place: place, credential: $0, at: Date()) }
            return typed
        }
        Self.line = Task { @MainActor in _ = await mine.value }
        guard let credential = await mine.value else { return (.rejectProtectionSpace, nil) }
        return (.useCredential, credential)
    }

    private static var top: UIViewController? {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        var vc = scene?.keyWindow?.rootViewController
        while let next = vc?.presentedViewController { vc = next }
        return vc
    }

    /// What the person typed, kept until Prism is closed and never written down, or nil for Cancel.
    private static func ask(_ space: URLProtectionSpace) async -> URLCredential? {
        await withCheckedContinuation { (c: CheckedContinuation<URLCredential?, Never>) in
            let realm = String((space.realm ?? "").prefix(120))
            var says = realm.isEmpty ? T("This site needs a user name and password.") : TF("The site says: “{realm}”", ["realm": realm])
            if !space.receivesCredentialSecurely, !space.isProxy() { says += " " + T("Your password is sent without encryption.") }
            let a = UIAlertController(title: TF("Sign in to {site}", ["site": space.host]), message: says, preferredStyle: .alert)
            a.addTextField {
                $0.placeholder = T("User name")
                $0.textContentType = .username
                $0.autocapitalizationType = .none
                $0.autocorrectionType = .no
            }
            a.addTextField {
                $0.placeholder = T("Password")
                $0.textContentType = .password
                $0.isSecureTextEntry = true
            }
            a.addAction(UIAlertAction(title: T("Cancel"), style: .cancel) { _ in c.resume(returning: nil) })
            let go = UIAlertAction(title: T("Sign In"), style: .default) { [weak a] _ in
                let name = a?.textFields?.first?.text ?? "", password = a?.textFields?.last?.text ?? ""
                c.resume(returning: URLCredential(user: name, password: password, persistence: .forSession))
            }
            a.addAction(go)
            a.preferredAction = go
            guard let top = Self.top else { c.resume(returning: nil); return }
            top.present(a, animated: true)
        }
    }
}
