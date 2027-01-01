import CryptoKit
import SwiftUI

/// Which saved passwords are leaked, reused or weak. Weak and reused are worked out on the phone with the Mac app's own
/// rules (src/password-health.cjs). For leaks, only the first five characters of a password's SHA-1 go to Have I Been
/// Pwned, which answers with every ending it knows; the comparison happens here. Runs only when asked.
@MainActor
@Observable
final class PasswordCheckup {
    struct Finding: Identifiable {
        let login: Login
        let leaked: Int?
        let reused: Int
        let weak: Bool
        var id: UUID { login.id }
        var rank: Int { ((leaked ?? 0) > 0 ? 4 : 0) + (reused > 0 ? 2 : 0) + (weak ? 1 : 0) }
    }

    private(set) var findings: [Finding]?
    private(set) var checking = false
    private(set) var unreachable = false

    @ObservationIgnored private lazy var js: JSRuntime = {
        let js = JSRuntime(storage: { _ in nil }, save: { _, _ in })
        js.context.evaluateScript("globalThis.PrismHealth={weak:(password,username,origin)=>String(require('password-health.cjs').strength(password,{username,origin}).weak)}")
        return js
    }()

    func check(_ logins: [Login]) async {
        guard !checking else { return }
        checking = true
        defer { checking = false }
        let hashes = logins.map { Insecure.SHA1.hash(data: Data($0.password.utf8)).map { String(format: "%02X", $0) }.joined() }
        let known = await Self.leaks(Set(hashes.map { String($0.prefix(5)) }))
        unreachable = known.isEmpty && !logins.isEmpty
        let uses = Dictionary(grouping: logins, by: \.password).mapValues(\.count)
        findings = zip(logins, hashes).map { login, hash in
            Finding(login: login, leaked: known[String(hash.prefix(5))].map { $0[String(hash.dropFirst(5))] ?? 0 }, reused: (uses[login.password] ?? 1) - 1,
                    weak: js.call("PrismHealth", "weak", login.password, login.username, "https://" + login.host) == "true")
        }
        .filter { $0.rank > 0 }
        .sorted { $0.rank != $1.rank ? $0.rank > $1.rank : $0.login.host < $1.login.host }
    }

    nonisolated private static func leaks(_ prefixes: Set<String>) async -> [String: [String: Int]] {
        await withTaskGroup(of: (String, [String: Int])?.self) { group in
            for prefix in prefixes {
                group.addTask {
                    var request = URLRequest(url: URL(string: "https://api.pwnedpasswords.com/range/" + prefix)!, timeoutInterval: 10)
                    request.setValue("true", forHTTPHeaderField: "Add-Padding")
                    guard let (data, response) = try? await URLSession.shared.data(for: request), (response as? HTTPURLResponse)?.statusCode == 200 else { return nil }
                    var table: [String: Int] = [:]
                    for line in String(decoding: data, as: UTF8.self).split(whereSeparator: \.isNewline) {
                        let parts = line.split(separator: ":")
                        if parts.count == 2, let n = Int(parts[1].trimmingCharacters(in: .whitespaces)), n > 0 { table[parts[0].uppercased()] = n }
                    }
                    return (prefix, table)
                }
            }
            var all: [String: [String: Int]] = [:]
            for await answer in group { if let answer { all[answer.0] = answer.1 } }
            return all
        }
    }
}

struct PasswordCheckupView: View {
    @Environment(BrowserStore.self) private var store
    @State private var checkup = PasswordCheckup()
    private let vault = PasswordVault.shared

    var body: some View {
        PrismList {
            if let findings = checkup.findings {
                Section {
                    if findings.isEmpty {
                        Label(T("No problems found"), systemImage: "checkmark.shield").foregroundStyle(.secondary)
                    }
                    ForEach(findings) { finding in
                        Button { change(finding.login) } label: {
                            HStack(spacing: 12) {
                                FaviconView(url: URL(string: "https://" + finding.login.host), size: 24)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(finding.login.host).foregroundStyle(store.theme.text)
                                    if !finding.login.username.isEmpty { Text(finding.login.username).font(.caption).foregroundStyle(.secondary) }
                                    Text(words(finding)).font(.caption.weight(.medium)).foregroundStyle((finding.leaked ?? 0) > 0 ? .red : .orange)
                                }
                                Spacer(minLength: 0)
                                Text(T("Change")).font(.subheadline).foregroundStyle(store.theme.accent)
                            }
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                    }
                } footer: {
                    if checkup.unreachable { Text(T("The leak list couldn't be reached, so leaks weren't checked.")) }
                }
            }
            Section {
                Button { Task { await checkup.check(vault.logins) } } label: {
                    HStack {
                        Text(checkup.findings == nil ? T("Check Passwords") : T("Check Again"))
                        Spacer()
                        if checkup.checking { ProgressView() }
                    }
                }
                .disabled(checkup.checking || vault.logins.isEmpty)
            } footer: {
                Text(T("Passwords never leave this iPhone. Only the first five characters of a scrambled copy are sent to Have I Been Pwned."))
            }
        }
        .navigationTitle(T("Password Checkup"))
        .navigationBarTitleDisplayMode(.inline)
    }

    private func words(_ f: PasswordCheckup.Finding) -> String {
        var out: [String] = []
        if (f.leaked ?? 0) > 0 { out.append(T("In a known leak")) }
        if f.reused > 0 { out.append(T("Used on more than one site")) }
        if f.weak { out.append(T("Easy to guess")) }
        return out.joined(separator: " · ")
    }

    /// Sites that follow the standard send this address to their own change-password page.
    private func change(_ login: Login) {
        guard let url = URL(string: "https://\(login.host)/.well-known/change-password") else { return }
        store.open(url, newTab: true)
        BrowserUI.shared.settings = false
    }
}
