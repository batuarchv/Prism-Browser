import Foundation
import WebKit
import CryptoKit

/// Prism Shield on iPhone: the Mac app's filter lists turned into WebKit content rules at build time
/// (scripts/ios-content-rules.cjs), compiled once on the phone and kept by WebKit between launches.
/// Turned off for a site, its tabs load without the rules.
@MainActor
final class Shield {
    static let shared = Shield()
    private(set) var lists: [WKContentRuleList] = []
    private(set) var isReady = false
    private(set) var ruleCount = 0
    private var preparing: Task<Void, Never>?
    var onReady: (() -> Void)?

    private var bundled: [URL] {
        (Bundle.main.urls(forResourcesWithExtension: "json", subdirectory: nil) ?? [])
            .filter { $0.lastPathComponent.hasPrefix("shield-") && $0.lastPathComponent != "shield-summary.json" }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }
    }

    /// The summary's hash names this build of the rules, so new lists replace old ones and the same lists aren't compiled twice.
    private var version: String {
        guard let url = Bundle.main.url(forResource: "shield-summary", withExtension: "json"), let data = try? Data(contentsOf: url) else { return "none" }
        if let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            ruleCount = (obj["block"] as? Int ?? 0) + (obj["specific"] as? Int ?? 0) + (obj["genericSelectors"] as? Int ?? 0)
        }
        return SHA256.hash(data: data).prefix(6).map { String(format: "%02x", $0) }.joined()
    }

    func prepare() {
        guard preparing == nil else { return }
        preparing = Task {
            let store = WKContentRuleListStore.default()!
            let tag = version
            let wanted = bundled.map { ($0, "shield-\(tag)-\($0.deletingPathExtension().lastPathComponent)") }
            // Lists from an older build are removed.
            if let existing = await store.availableIdentifiers() {
                for id in existing where id.hasPrefix("shield-") && !wanted.contains(where: { $0.1 == id }) {
                    try? await store.removeContentRuleList(forIdentifier: id)
                }
            }
            var ready: [WKContentRuleList] = []
            for (url, id) in wanted {
                if let list = try? await store.contentRuleList(forIdentifier: id) {
                    ready.append(list)
                    continue
                }
                // The first launch compiles megabytes of rules: read beside the main thread, one list at a time, so
                // the first page and the first taps go before them.
                try? await Task.sleep(for: .milliseconds(ready.isEmpty ? 900 : 120))
                guard let json = await Task.detached(priority: .utility, operation: { try? String(contentsOf: url, encoding: .utf8) }).value else { continue }
                do {
                    if let list = try await store.compileContentRuleList(forIdentifier: id, encodedContentRuleList: json) { ready.append(list) }
                } catch {
                    // One chunk that WebKit refuses costs only that chunk.
                    print("Shield: \(url.lastPathComponent) failed: \(error.localizedDescription)")
                }
            }
            lists = ready
            isReady = true
            onReady?()
        }
    }

    func apply(to controller: WKUserContentController, enabled: Bool) {
        controller.removeAllContentRuleLists()
        guard enabled else { return }
        for list in lists { controller.add(list) }
    }
}

private extension WKContentRuleListStore {
    func availableIdentifiers() async -> [String]? {
        await withCheckedContinuation { c in getAvailableContentRuleListIdentifiers { c.resume(returning: $0) } }
    }
}
