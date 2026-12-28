import CryptoKit
import Foundation
import JavaScriptCore

/// Runs Prism's own Mac modules (src/*.cjs) in JavaScriptCore, with the few Node functions they use (runtime.js).
@MainActor
final class JSRuntime {
    let context: JSContext
    var onEvent: ((String, String) -> Void)?
    private var timers: [Int32: DispatchWorkItem] = [:]
    private var nextTimer: Int32 = 1

    init(storage: @escaping (String) -> String?, save: @escaping (String, String) -> Void) {
        context = JSContext()!
        context.exceptionHandler = { _, e in
            #if DEBUG
            print("Prism JS:", e?.toString() ?? "", e?.objectForKeyedSubscript("stack")?.toString() ?? "")
            #endif
        }
        let source: @convention(block) (String) -> Any? = { name in Self.resource(name) ?? NSNull() }
        let load: @convention(block) (String) -> Any? = { name in storage(name) ?? NSNull() }
        let store: @convention(block) (String, String) -> Void = { name, text in save(name, text) }
        let hash: @convention(block) (String) -> String = { text in
            Data(SHA256.hash(data: Data(text.utf8))).base64EncodedString()
                .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
        }
        let parse: @convention(block) (String) -> Any? = { text in Self.parseURL(text) ?? NSNull() }
        let event: @convention(block) (String, String) -> Void = { [weak self] name, detail in
            MainActor.assumeIsolated { self?.onEvent?(name, detail) }
        }
        let setTimer: @convention(block) (JSValue, Double) -> Int32 = { [weak self] run, ms in
            MainActor.assumeIsolated { self?.schedule(run, after: ms) ?? 0 }
        }
        let clearTimer: @convention(block) (Int32) -> Void = { [weak self] id in
            MainActor.assumeIsolated { _ = self?.timers.removeValue(forKey: id).map { $0.cancel() } }
        }
        // Blocks go in as the objects they are; inside `Any` Swift could wrap them, and JavaScriptCore wouldn't see a function.
        let blocks: [(String, AnyObject)] = [
            ("__source", unsafeBitCast(source, to: AnyObject.self)), ("__load", unsafeBitCast(load, to: AnyObject.self)),
            ("__save", unsafeBitCast(store, to: AnyObject.self)), ("__sha256", unsafeBitCast(hash, to: AnyObject.self)),
            ("__parseURL", unsafeBitCast(parse, to: AnyObject.self)), ("__event", unsafeBitCast(event, to: AnyObject.self)),
            ("__setTimeout", unsafeBitCast(setTimer, to: AnyObject.self)), ("__clearTimeout", unsafeBitCast(clearTimer, to: AnyObject.self)),
        ]
        for (name, block) in blocks { context.setObject(block, forKeyedSubscript: name as NSString) }
        run("runtime.js")
    }

    func run(_ file: String) {
        guard let source = Self.resource(file) else { return }
        context.evaluateScript(source, withSourceURL: URL(string: "prism:///" + file))
    }

    /// Calls `object.method(arguments…)` and gives back its text (these all answer in JSON).
    @discardableResult
    func call(_ object: String, _ method: String, _ arguments: Any...) -> String? {
        guard let target = context.objectForKeyedSubscript(object), target.isObject,
              let value = target.invokeMethod(method, withArguments: arguments), value.isString else { return nil }
        return value.toString()
    }

    func decode<T: Decodable>(_ type: T.Type, _ object: String, _ method: String, _ arguments: Any...) -> T? {
        guard let target = context.objectForKeyedSubscript(object), target.isObject,
              let value = target.invokeMethod(method, withArguments: arguments), value.isString, let text = value.toString() else { return nil }
        return try? JSONDecoder().decode(type, from: Data(text.utf8))
    }

    private func schedule(_ run: JSValue, after ms: Double) -> Int32 {
        let id = nextTimer
        nextTimer += 1
        let item = DispatchWorkItem { [weak self] in
            MainActor.assumeIsolated {
                guard self?.timers.removeValue(forKey: id) != nil else { return }
                run.call(withArguments: [])
            }
        }
        timers[id] = item
        DispatchQueue.main.asyncAfter(deadline: .now() + max(0, ms) / 1000, execute: item)
        return id
    }

    nonisolated static func resource(_ name: String) -> String? {
        let file = name as NSString
        guard let url = Bundle.main.url(forResource: file.deletingPathExtension, withExtension: file.pathExtension) else { return nil }
        return try? String(contentsOf: url, encoding: .utf8)
    }

    /// What `new URL()` answers for the web addresses these modules look at.
    nonisolated private static func parseURL(_ text: String) -> String? {
        guard var parts = URLComponents(string: text.trimmingCharacters(in: .whitespacesAndNewlines)), let scheme = parts.scheme?.lowercased() else { return nil }
        parts.scheme = scheme
        let host = parts.host?.lowercased() ?? ""
        if scheme == "http" || scheme == "https" {
            guard !host.isEmpty else { return nil }
            parts.host = host
            if parts.percentEncodedPath.isEmpty { parts.percentEncodedPath = "/" }
        }
        guard let href = parts.string,
              let data = try? JSONSerialization.data(withJSONObject: ["href": href, "protocol": scheme + ":", "hostname": host]) else { return nil }
        return String(data: data, encoding: .utf8)
    }
}
