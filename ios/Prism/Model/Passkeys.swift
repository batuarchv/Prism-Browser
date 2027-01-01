import CryptoKit
import Foundation
import LocalAuthentication
import Observation
import WebKit

/// A passkey as Prism on the Mac keeps it (src/passkeys.cjs), so one made on either signs in on both.
struct Passkey: Codable, Identifiable, Hashable {
    var credentialId: String
    var rpId: String
    /// P-256, PKCS#8.
    var privateKey: String
    var userHandle: String?
    var userName = ""
    var userDisplayName = ""
    var created: String
    var used: Date?
    var id: String { credentialId }
    var account: String { userName.isEmpty ? userDisplayName : userName }

    var row: MacDirect.Row {
        ["credentialId": credentialId, "rpId": rpId, "privateKey": privateKey, "userHandle": userHandle ?? "", "userName": userName, "userDisplayName": userDisplayName, "created": created]
    }
}

/// Passkeys on the phone. iOS keeps its own for browsers with Apple's permission, so, as on the Mac, Prism is the
/// authenticator: it makes the keys, asks for Face ID and signs. Pages only see public keys and signatures.
@MainActor
@Observable
final class Passkeys {
    static let shared = Passkeys()
    private(set) var all: [Passkey]
    @ObservationIgnored private var file: VaultFile<Passkey>
    @ObservationIgnored private var related: [String: [String]] = [:]
    @ObservationIgnored private var busy = false

    init() {
        var file = VaultFile<Passkey>("passkeys")
        all = file.load()
        self.file = file
    }

    func readable() -> Bool {
        if file.closed { all = file.load() }
        return !file.closed
    }

    func delete(_ ids: Set<String>) {
        guard readable() else { return }
        MacDirect.shared.deleted("passkeys", ids.map { ["credentialId": $0] })
        all.removeAll { ids.contains($0.id) }
        file.save(all)
    }

    func take(_ rows: [MacDirect.Row], gone: Set<String>) {
        guard readable() else { return }
        all.removeAll { gone.contains($0.id) }
        for row in rows {
            let text = { (name: String) in row[name] as? String ?? "" }
            guard !text("credentialId").isEmpty, !text("privateKey").isEmpty else { continue }
            let key = Passkey(credentialId: text("credentialId"), rpId: text("rpId"), privateKey: text("privateKey"), userHandle: row["userHandle"] as? String,
                              userName: text("userName"), userDisplayName: text("userDisplayName"), created: text("created"), used: all.first { $0.id == text("credentialId") }?.used)
            if let i = all.firstIndex(where: { $0.id == key.id }) { all[i] = key } else { all.append(key) }
        }
        file.save(all)
    }

    // MARK: A page asks

    private struct Request: Decodable {
        struct Options: Decodable {
            struct Credential: Decodable { let id: String? }
            struct User: Decodable { let id, name, displayName: String? }
            struct Parameter: Decodable { let alg: Int? }
            struct Extensions: Decodable { let credProps: Bool? }
            let challenge: String?
            let allowCredentials, excludeCredentials: [Credential]?
            let user: User?
            let pubKeyCredParams: [Parameter]?
            let extensions: Extensions?
        }
        let kind, rpId: String
        let mediation: String?
        let activate: Bool?
        let publicKey: Options
    }

    /// Answers in the JSON passkeys-page.js expects, or "conditional" to leave a background request waiting.
    func answer(_ text: String, origin: WKSecurityOrigin, top: URL?) async -> String {
        guard let request = try? JSONDecoder().decode(Request.self, from: Data(text.utf8)), readable() else { return Self.failed("NotAllowedError") }
        let host = origin.host.lowercased(), rpId = request.rpId.lowercased(), options = request.publicKey
        let local = origin.protocol == "http" && host == "localhost"
        guard origin.protocol == "https" || local else { return Self.failed("NotAllowedError") }
        let port = origin.port == 0 || origin.port == 443 && !local ? "" : ":\(origin.port)", site = "\(origin.protocol)://\(host)\(port)"
        // The site itself, a domain of its own above it (never one that others register under, like co.uk), or one that
        // names this site as its own (instagram.com with accounts.meta.com).
        let own = (host == rpId || host.hasSuffix("." + rpId) && !PasswordVault.publicSuffix(rpId)) && rpId.contains(".") == host.contains(".")
        if !own { guard await relatedOrigins(of: rpId).contains(site) else { return Self.failed("SecurityError") } }
        let data = { (type: String) in Self.clientData(type, options.challenge ?? "", site, top: top) }

        if request.kind == "create" {
            let excluded = Set((options.excludeCredentials ?? []).compactMap { $0.id.map(Self.bytes) })
            guard !all.contains(where: { $0.rpId == rpId && excluded.contains(Self.bytes($0.credentialId)) }) else { return Self.failed("InvalidStateError") }
            let kinds = (options.pubKeyCredParams ?? []).compactMap(\.alg), user = Self.bytes(options.user?.id ?? "")
            guard kinds.isEmpty || kinds.contains(-7) else { return Self.failed("NotSupportedError") }
            guard (1...64).contains(user.count) else { return Self.failed("TypeError") }
            guard let sure = await confirm(TF("Save a passkey for {site}?", ["site": rpId]), accounts: [options.user?.name ?? ""], action: T("Save")) else { return Self.failed("NotAllowedError") }
            return create(rpId: rpId, user: user, options: options, clientData: data("webauthn.create"), verified: sure.verified)
        }
        let allowed = Set((options.allowCredentials ?? []).compactMap { $0.id.map(Self.bytes) })
        let found = all.filter { $0.rpId == rpId && (allowed.isEmpty || allowed.contains(Self.bytes($0.credentialId))) }.sorted { ($0.used ?? .distantPast) > ($1.used ?? .distantPast) }
        if request.mediation == "conditional", request.activate != true { return found.isEmpty ? Self.failed("NotAllowedError") : "conditional" }
        guard !found.isEmpty else {
            Toast.show(TF("No passkey for {site} in Prism", ["site": rpId]), symbol: "person.badge.key")
            return Self.failed("NotAllowedError")
        }
        guard let sure = await confirm(TF("Sign in to {site}?", ["site": rpId]), accounts: found.map(\.account), action: T("Continue")), found.indices.contains(sure.choice) else { return Self.failed("NotAllowedError") }
        return sign(found[sure.choice], clientData: data("webauthn.get"), verified: sure.verified)
    }

    /// Which site and account, then Face ID, because Face ID alone doesn't say what it is for.
    private func confirm(_ title: String, accounts: [String], action: String) async -> (choice: Int, verified: Bool)? {
        guard !busy else { return nil }
        busy = true
        defer { busy = false }
        guard let choice = await Dialogs.choose(title: title, message: accounts.count == 1 ? accounts[0] : T("Choose an account"), options: accounts.count == 1 ? [action] : accounts) else { return nil }
        let context = LAContext()
        // Without a passcode there is nothing to check, and the site is told so.
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) else { return (choice, false) }
        guard (try? await context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: title)) == true else { return nil }
        return (choice, true)
    }

    private func relatedOrigins(of rpId: String) async -> [String] {
        guard rpId.wholeMatch(of: #/[a-z0-9.-]+\.[a-z]{2,}/#) != nil, let url = URL(string: "https://\(rpId)/.well-known/webauthn") else { return [] }
        if let known = related[rpId] { return known }
        struct List: Decodable { let origins: [String] }
        guard let (data, response) = try? await URLSession(configuration: .ephemeral).data(for: URLRequest(url: url, timeoutInterval: 8)),
              (response as? HTTPURLResponse)?.statusCode == 200, data.count < 65536, let list = try? JSONDecoder().decode(List.self, from: data) else { return [] }
        related[rpId] = list.origins
        return list.origins
    }

    // MARK: WebAuthn

    private func create(rpId: String, user: Data, options: Request.Options, clientData: Data, verified: Bool) -> String {
        let key = P256.Signing.PrivateKey(), id = Data((0..<16).map { _ in UInt8.random(in: .min ... .max) }), point = key.publicKey.x963Representation
        let cose = CBOR.map([(.int(1), .int(2)), (.int(3), .int(-7)), (.int(-1), .int(1)), (.int(-2), .bytes(point[1..<33])), (.int(-3), .bytes(point[33..<65]))])
        var auth = Self.authenticatorData(rpId, flags: 0x41 | (verified ? 0x04 : 0))
        auth.append(Data(count: 16))
        auth.append(contentsOf: [0, UInt8(id.count)])
        auth.append(id)
        auth.append(cose.encoded)
        let attestation = CBOR.map([(.text("fmt"), .text("none")), (.text("attStmt"), .map([])), (.text("authData"), .bytes(auth))]).encoded
        let made = Passkey(credentialId: id.base64EncodedString(), rpId: rpId, privateKey: key.derRepresentation.base64EncodedString(), userHandle: user.base64EncodedString(),
                           userName: String((options.user?.name ?? "").prefix(256)), userDisplayName: String((options.user?.displayName ?? "").prefix(256)), created: Date().ISO8601Format())
        // One per account and site: a new one takes the place of the old.
        let old = Set(all.filter { $0.rpId == rpId && $0.userHandle == made.userHandle }.map(\.id))
        if !old.isEmpty { delete(old) }
        all.append(made)
        file.save(all)
        MacDirect.shared.changed()
        Toast.show(T("Passkey saved"), symbol: "person.badge.key")
        var result: [String: Any] = ["kind": "create", "id": Self.text(id), "clientDataJSON": Self.text(clientData), "attestationObject": Self.text(attestation), "authenticatorData": Self.text(auth),
                                     "publicKey": Self.text(key.publicKey.derRepresentation), "publicKeyAlgorithm": -7, "transports": ["internal", "hybrid"]]
        if options.extensions?.credProps == true { result["credProps"] = ["rk": true] }
        return MacDirect.json(["result": result]) ?? Self.failed("NotAllowedError")
    }

    private func sign(_ passkey: Passkey, clientData: Data, verified: Bool) -> String {
        let auth = Self.authenticatorData(passkey.rpId, flags: 0x01 | (verified ? 0x04 : 0))
        guard let key = try? P256.Signing.PrivateKey(derRepresentation: Self.bytes(passkey.privateKey)),
              let signature = try? key.signature(for: auth + Data(SHA256.hash(data: clientData))) else { return Self.failed("NotAllowedError") }
        if let i = all.firstIndex(where: { $0.id == passkey.id }) {
            all[i].used = Date()
            file.save(all)
        }
        let result: [String: Any] = ["kind": "get", "id": Self.text(Self.bytes(passkey.credentialId)), "clientDataJSON": Self.text(clientData), "authenticatorData": Self.text(auth),
                                     "signature": Self.text(signature.derRepresentation), "userHandle": passkey.userHandle.map { Self.text(Self.bytes($0)) } ?? NSNull()]
        return MacDirect.json(["result": result]) ?? Self.failed("NotAllowedError")
    }

    /// Which site, what was checked, and a counter that stays 0, as passkeys that live on more than one device do.
    private static func authenticatorData(_ rpId: String, flags: UInt8) -> Data { Data(SHA256.hash(data: Data(rpId.utf8))) + Data([flags, 0, 0, 0, 0]) }

    /// In the order the standard writes it; some sites compare text.
    private static func clientData(_ type: String, _ challenge: String, _ origin: String, top: URL?) -> Data {
        var topOrigin = ""
        if let top, let scheme = top.scheme?.lowercased(), let host = top.host()?.lowercased() { topOrigin = "\(scheme)://\(host)" + (top.port.map { ":\($0)" } ?? "") }
        let quoted = { (s: String) in PasswordVault.jsString(s).replacingOccurrences(of: "\\/", with: "/") }
        let cross = !topOrigin.isEmpty && topOrigin != origin
        return Data("{\"type\":\(quoted(type)),\"challenge\":\(quoted(challenge)),\"origin\":\(quoted(origin)),\"crossOrigin\":\(cross)\(cross ? ",\"topOrigin\":" + quoted(topOrigin) : "")}".utf8)
    }

    private static func failed(_ name: String) -> String { "{\"error\":\"\(name)\"}" }

    /// Base64 in either alphabet, padded or not.
    private static func bytes(_ text: String) -> Data {
        let plain = text.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/").replacingOccurrences(of: "=", with: "")
        return Data(base64Encoded: plain + String(repeating: "=", count: (4 - plain.count % 4) % 4)) ?? Data()
    }

    private static func text(_ data: Data) -> String {
        data.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }

    // MARK: Page side

    static let world = WKContentWorld.world(name: "prism-passkeys")
    private static let scripts = (page: JSRuntime.resource("passkeys-page.js") ?? "", bridge: JSRuntime.resource("passkeys-bridge.js") ?? "")
    // Apple's own sign-in pages offer passkeys whenever they see this, and Prism has none for them.
    private static let apple = "if(/(^|\\.)(apple\\.com|icloud\\.com)$/i.test(location.hostname)){try{delete window.PublicKeyCredential}catch{}}else{\n"
    // WebKit forgets what a script added to navigator.credentials once nothing holds that object, and hands pages a plain
    // one: this listener holds it for as long as the page lives.
    private static let hold = "\n;{const held=navigator.credentials;addEventListener('prism-passkey-result',()=>held);}\n}"

    static func install(in controller: WKUserContentController) {
        controller.addUserScript(WKUserScript(source: scripts.bridge, injectionTime: .atDocumentStart, forMainFrameOnly: false, in: world))
        controller.addUserScript(WKUserScript(source: apple + scripts.page + hold, injectionTime: .atDocumentStart, forMainFrameOnly: false, in: .page))
        controller.addScriptMessageHandler(PasskeyMessages(), contentWorld: world, name: "prismPasskeys")
    }
}

private final class PasskeyMessages: NSObject, WKScriptMessageHandlerWithReply {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        (await Passkeys.shared.answer(message.body as? String ?? "", origin: message.frameInfo.securityOrigin, top: message.webView?.url), nil)
    }
}

/// The little of CBOR (RFC 8949) that a passkey needs.
private indirect enum CBOR {
    case int(Int), bytes(Data), text(String), map([(CBOR, CBOR)])

    var encoded: Data {
        switch self {
        case .int(let n): n >= 0 ? Self.head(0, n) : Self.head(1, -1 - n)
        case .bytes(let data): Self.head(2, data.count) + data
        case .text(let text): Self.head(3, text.utf8.count) + Data(text.utf8)
        case .map(let pairs): pairs.reduce(Self.head(5, pairs.count)) { $0 + $1.0.encoded + $1.1.encoded }
        }
    }

    private static func head(_ major: UInt8, _ n: Int) -> Data {
        switch n {
        case ..<24: Data([major << 5 | UInt8(n)])
        case ..<256: Data([major << 5 | 24, UInt8(n)])
        default: Data([major << 5 | 25, UInt8(n >> 8 & 255), UInt8(n & 255)])
        }
    }
}
