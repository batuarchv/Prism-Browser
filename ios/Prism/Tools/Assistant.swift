import Foundation
import Security
import SwiftUI

/// Who answers about a page: Apple Intelligence on the phone, or Claude or OpenAI with the person's own key. Page text
/// goes to Claude or OpenAI only when the person asks something, and never from Private.
enum AssistantKind: String, CaseIterable, Identifiable, Codable {
    case apple, claude, openai
    var id: String { rawValue }
    var name: String { switch self { case .apple: "Apple Intelligence"; case .claude: "Claude"; case .openai: "OpenAI" } }
    var keyPage: URL? {
        switch self {
        case .apple: nil
        case .claude: URL(string: "https://platform.claude.com/settings/keys")
        case .openai: URL(string: "https://platform.openai.com/api-keys")
        }
    }
}

enum Assistant {
    enum Problem: Error { case noKey, badKey, busy, offline, declined, failed }

    // The same models as Prism on the Mac (src/claude.cjs, src/page-assistant.cjs).
    private static let claudeModel = "claude-opus-5-5", openaiModel = "gpt-4.1-mini"

    static func ask(_ kind: AssistantKind, instructions: String, input: String) async throws -> String {
        guard let key = AssistantKeys.read(kind), !key.isEmpty else { throw Problem.noKey }
        var request: URLRequest, body: [String: Any]
        switch kind {
        case .apple: throw Problem.failed
        case .claude:
            request = URLRequest(url: URL(string: "https://api.anthropic.com/v1/messages")!)
            request.setValue(key, forHTTPHeaderField: "x-api-key")
            request.setValue("2023-06-01", forHTTPHeaderField: "anthropic-version")
            request.setValue("server-side-fallback-2026-07-01", forHTTPHeaderField: "anthropic-beta")
            body = ["model": claudeModel, "max_tokens": 1800, "fallbacks": "default", "system": instructions, "output_config": ["effort": "low"],
                    "messages": [["role": "user", "content": input]]]
        case .openai:
            request = URLRequest(url: URL(string: "https://api.openai.com/v1/responses")!)
            request.setValue("Bearer " + key, forHTTPHeaderField: "Authorization")
            body = ["model": openaiModel, "store": false, "max_output_tokens": 1800, "instructions": instructions, "input": input]
        }
        request.httpMethod = "POST"
        request.timeoutInterval = 60
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)

        let data: Data, response: URLResponse
        do { (data, response) = try await URLSession.shared.data(for: request) } catch is CancellationError { throw CancellationError() } catch { throw Problem.offline }
        switch (response as? HTTPURLResponse)?.statusCode ?? 0 {
        case 200..<300: break
        case 401, 403: throw Problem.badKey
        case 429, 529: throw Problem.busy
        default: throw Problem.failed
        }
        guard let answer = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { throw Problem.failed }
        if answer["stop_reason"] as? String == "refusal" { throw Problem.declined }
        let blocks = kind == .claude ? answer["content"] as? [[String: Any]] ?? []
            : (answer["output"] as? [[String: Any]] ?? []).flatMap { $0["content"] as? [[String: Any]] ?? [] }
        let text = blocks.filter { ["text", "output_text"].contains($0["type"] as? String ?? "") }.compactMap { $0["text"] as? String }.joined(separator: "\n")
        guard !text.isEmpty else { throw Problem.failed }
        return text.trimmingCharacters(in: .whitespacesAndNewlines)
    }
}

/// API keys in the Keychain, on this iPhone only.
enum AssistantKeys {
    private static func query(_ kind: AssistantKind) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "local.prism.browser.assistant", kSecAttrAccount as String: kind.rawValue]
    }

    static func read(_ kind: AssistantKind) -> String? {
        var out: CFTypeRef?
        guard SecItemCopyMatching(query(kind).merging([kSecReturnData as String: true]) { $1 } as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func save(_ key: String?, for kind: AssistantKind) {
        SecItemDelete(query(kind) as CFDictionary)
        guard let key, !key.isEmpty else { return }
        SecItemAdd(query(kind).merging([kSecValueData as String: Data(key.utf8), kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly]) { $1 } as CFDictionary, nil)
    }
}

/// Settings → Assistant.
struct AssistantView: View {
    @Environment(BrowserStore.self) private var store
    @State private var key = ""
    @State private var saved = false

    var body: some View {
        @Bindable var store = store
        let kind = store.settings.assistant
        PrismForm {
            Section {
                Picker(T("Assistant"), selection: $store.settings.assistant) {
                    ForEach(AssistantKind.allCases) { Text($0.name).tag($0) }
                }
                .pickerStyle(.inline)
                .labelsHidden()
            } footer: {
                Text(kind == .apple ? T("Works on this iPhone. The page's text goes nowhere.") : TF("When you ask about a page, its text goes to {name} with your key. Never from Private.", ["name": kind.name]))
            }
            if kind != .apple {
                Section(T("API key")) {
                    if saved {
                        LabeledContent(T("Key saved")) { Button(T("Remove"), role: .destructive) { AssistantKeys.save(nil, for: kind); saved = false } }
                    } else {
                        SecureField(T("Paste your key"), text: $key).autocorrectionDisabled().textInputAutocapitalization(.never).onSubmit(keep)
                        Button(T("Save"), action: keep).disabled(key.trimmingCharacters(in: .whitespacesAndNewlines).count < 10)
                        if let page = kind.keyPage {
                            Button(T("Get a key…")) {
                                store.open(page, newTab: true)
                                BrowserUI.shared.settings = false
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle(T("Assistant"))
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { saved = AssistantKeys.read(kind) != nil }
        .onChange(of: kind) { _, now in key = ""; saved = AssistantKeys.read(now) != nil }
    }

    private func keep() {
        AssistantKeys.save(key.trimmingCharacters(in: .whitespacesAndNewlines), for: store.settings.assistant)
        key = ""
        saved = true
    }
}
