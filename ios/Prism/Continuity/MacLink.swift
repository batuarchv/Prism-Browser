import CryptoKit
import Foundation
import Network

/// The way to one Mac over the home network: the phone's side of src/phone-link.cjs, which describes the messages.
/// The code in the Mac's Settings carries a first one; linking swaps its key for one that was never on screen.
struct MacLink: Codable, Equatable {
    var id: Data
    var key: Data
    var name: String
    var host: String
    var port: UInt16
    var addresses: [String]

    enum Failure: Error {
        /// No answer at any of its addresses: another Wi-Fi, asleep, or Prism isn't open there.
        case away
        /// iOS isn't letting Prism on the local network.
        case notAllowed
        /// The Mac doesn't know this link: unlinked there, or a code that has run out.
        case unknown
        /// Something answered, but not with this link's key.
        case broken
    }

    /// Reads prism://link?h=…&p=…&a=…&i=…&k=…&n=…. Another app can open such an address, so it may only point at the home network.
    init?(code url: URL) {
        guard url.scheme == "prism", url.host() == "link", let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else { return nil }
        // The Mac writes spaces as +.
        let value = { (name: String) in items.first { $0.name == name }?.value?.replacingOccurrences(of: "+", with: " ") ?? "" }
        guard let id = Data(base64url: value("i")), id.count == 16, let key = Data(base64url: value("k")), key.count == 32, let port = UInt16(value("p")), port >= 1024 else { return nil }
        self.id = id
        self.key = key
        self.port = port
        name = String(value("n").prefix(80))
        host = Self.isLocal(value("h")) ? value("h") : ""
        addresses = Self.home(value("a").split(separator: ",").map(String.init))
        if host.isEmpty && addresses.isEmpty { return nil }
    }

    /// Where the Mac says it is now, and the lasting key after linking.
    mutating func update(from reply: [String: Any]) {
        if let id = (reply["id"] as? String).flatMap(Data.init(base64url:)), id.count == 16, let key = (reply["key"] as? String).flatMap(Data.init(base64url:)), key.count == 32 {
            self.id = id
            self.key = key
        }
        guard let mac = reply["mac"] as? [String: Any] else { return }
        if let name = mac["name"] as? String, !name.isEmpty { self.name = String(name.prefix(80)) }
        if let host = mac["host"] as? String, Self.isLocal(host) { self.host = host }
        if let port = mac["port"] as? Int, port >= 1024, let port = UInt16(exactly: port) { self.port = port }
        if let list = mac["addresses"] as? [String] { addresses = Self.home(list) }
    }

    private static func isLocal(_ host: String) -> Bool { host.wholeMatch(of: #/[A-Za-z0-9\-]{1,63}\.local/#) != nil }

    private static func home(_ list: [String]) -> [String] {
        Array(list.filter { address in
            #if DEBUG
            // The simulator and a Mac on the same machine.
            if address == "127.0.0.1" { return true }
            #endif
            return IPv4Address(address) != nil && address.firstMatch(of: #/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/#) != nil
        }.prefix(3))
    }

    // MARK: Asking

    /// One question, one answer. Keeps looking for the Mac for `patience` seconds.
    func ask(_ message: [String: Any], patience: Double) async throws -> [String: Any] {
        let body = try JSONSerialization.data(withJSONObject: message), secret = SymmetricKey(data: key)
        let (line, challenge) = try await reach(patience: patience)
        defer { line.close() }
        return try await Self.within(30) {
            guard let sealed = try AES.GCM.seal(body, using: secret, authenticating: Data("phone".utf8) + challenge).combined else { throw Failure.broken }
            try await line.send(Self.length(id.count + sealed.count) + id + sealed)
            let size = try await line.read(4).reduce(0) { $0 << 8 | Int($1) }
            guard size > 0 else { throw Failure.unknown }
            guard size <= 32 * 1024 * 1024 else { throw Failure.broken }
            let answer = try await line.read(size)
            guard let box = try? AES.GCM.SealedBox(combined: answer),
                  let plain = try? AES.GCM.open(box, using: secret, authenticating: Data("mac".utf8) + challenge + sealed.suffix(16)),
                  let reply = try? JSONSerialization.jsonObject(with: plain) as? [String: Any] else { throw Failure.broken }
            return reply
        }
    }

    private static func length(_ n: Int) -> Data { withUnsafeBytes(of: UInt32(n).bigEndian) { Data($0) } }

    /// Calls the .local name and the last known addresses together and keeps the first that answers as Prism does.
    /// While iOS asks about the local network the first tries fail, so it goes on trying.
    private func reach(patience: Double) async throws -> (Line, Data) {
        let deadline = Date(timeIntervalSinceNow: patience), hosts = ([host] + addresses).filter { !$0.isEmpty }, port = port
        var failure = Failure.away
        repeat {
            let round = Date()
            let found = await withTaskGroup(of: (Line, Data)?.self) { group -> (Line, Data)? in
                for host in hosts {
                    group.addTask {
                        let line = Line(host: host, port: port)
                        do {
                            let hello = try await Self.within(min(6, patience)) {
                                try await line.open()
                                return try await line.read(21)
                            }
                            if hello.prefix(5) == Data("PRSM1".utf8) { return (line, Data(hello.suffix(16))) }
                        } catch {}
                        line.close()
                        return nil
                    }
                }
                var first: (Line, Data)?
                for await answer in group {
                    guard let answer else { continue }
                    if first == nil { first = answer; group.cancelAll() } else { answer.0.close() }
                }
                return first
            }
            if let found { return found }
            try Task.checkCancellation()
            failure = Line.refused ? .notAllowed : .away
            // A Mac that answers "not here" does so at once; don't hammer it.
            let spent = Date().timeIntervalSince(round)
            if spent < 1 { try await Task.sleep(for: .seconds(1 - spent)) }
        } while Date() < deadline
        throw failure
    }

    private static func within<Answer>(_ seconds: Double, _ work: @escaping () async throws -> Answer) async throws -> Answer {
        try await withThrowingTaskGroup(of: Answer.self) { group in
            group.addTask { try await work() }
            group.addTask {
                try await Task.sleep(for: .seconds(seconds))
                throw Failure.away
            }
            defer { group.cancelAll() }
            guard let answer = try await group.next() else { throw Failure.away }
            return answer
        }
    }
}

/// A TCP connection that is waited for with async/await. Cancelling the task closes it, which ends every wait.
private final class Line: @unchecked Sendable {
    /// iOS turned the last connection down because of the Local Network permission.
    nonisolated(unsafe) static var refused = false
    private static let queue = DispatchQueue(label: "prism.link")

    private let connection: NWConnection
    private var waiting: CheckedContinuation<Void, Error>?
    private var closed = false

    init(host: String, port: UInt16) {
        let options = NWParameters.tcp
        // The Mac is never at the other end of the mobile network.
        options.prohibitedInterfaceTypes = [.cellular]
        connection = NWConnection(host: NWEndpoint.Host(host), port: NWEndpoint.Port(rawValue: port) ?? .any, using: options)
    }

    func close() { connection.cancel() }

    func open() async throws {
        try await withTaskCancellationHandler {
            try await withCheckedThrowingContinuation { (c: CheckedContinuation<Void, Error>) in
                Self.queue.async { [self] in
                    guard !closed else { c.resume(throwing: CancellationError()); return }
                    waiting = c
                    connection.stateUpdateHandler = { [weak self] state in
                        guard let self else { return }
                        switch state {
                        case .ready:
                            Self.refused = false
                            settle(.success(()))
                        case .waiting: Self.refused = connection.currentPath?.unsatisfiedReason == .localNetworkDenied
                        case .failed(let error): settle(.failure(error))
                        case .cancelled: settle(.failure(CancellationError()))
                        default: break
                        }
                    }
                    connection.start(queue: Self.queue)
                }
            }
        } onCancel: {
            // Can come before the start above, on the same queue.
            Self.queue.async { [self] in
                closed = true
                connection.cancel()
                settle(.failure(CancellationError()))
            }
        }
    }

    private func settle(_ result: Result<Void, Error>) {
        waiting?.resume(with: result)
        waiting = nil
    }

    func send(_ data: Data) async throws {
        try await ending {
            try await withCheckedThrowingContinuation { (c: CheckedContinuation<Void, Error>) in
                self.connection.send(content: data, completion: .contentProcessed { error in
                    if let error { c.resume(throwing: error) } else { c.resume() }
                })
            }
        }
    }

    func read(_ count: Int) async throws -> Data {
        try await ending {
            var data = Data()
            while data.count < count {
                let left = count - data.count
                data += try await withCheckedThrowingContinuation { (c: CheckedContinuation<Data, Error>) in
                    self.connection.receive(minimumIncompleteLength: 1, maximumLength: min(left, 65536)) { part, _, _, error in
                        if let part, !part.isEmpty { c.resume(returning: part) } else { c.resume(throwing: error ?? MacLink.Failure.broken) }
                    }
                }
            }
            return data
        }
    }

    private func ending<Answer>(_ work: () async throws -> Answer) async throws -> Answer {
        try await withTaskCancellationHandler(operation: work) { connection.cancel() }
    }
}

private extension Data {
    init?(base64url text: String) {
        var s = text.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        s += String(repeating: "=", count: (4 - s.count % 4) % 4)
        self.init(base64Encoded: s)
    }
}
