import Observation
import SwiftUI
import UserNotifications

/// Spectrum: the day as light. The Mac app's own engine (src/spectrum.cjs) keeps the count: stretches per site, chapters,
/// the usual day and the week. It stays on the phone and the linked Mac, whose own day joins in; private tabs are never counted.
struct SpectrumDay: Decodable {
    struct Segment: Decodable { let from, to: Double; let host, kind: String; let making: Bool? }
    struct Site: Decodable { let host: String; let ms: Double }
    struct Chapter: Decodable, Identifiable { let from, to, active: Double; let kind: String; let sites: [Site]; let title: String; var id: Double { from } }
    struct Kind: Decodable, Identifiable { let kind: String; let ms: Double; var id: String { kind } }
    struct Typical: Decodable { let soFar, day: Double; let days: Int; let hours: [Double] }
    struct Glance: Decodable { let making, browsing: Double; let hours: [Double]; let kinds: [Kind]; let typical: Typical? }
    struct Note: Decodable {
        let type: String
        let tone, kind, host: String?
        let time, usual, from, to, minutes: Double?
        let record: Bool?
        let count, hour: Int?
    }
    struct WeekDay: Decodable, Identifiable { let day: String; let weekday: Int; let active, making: Double; let today: Bool; var id: String { day } }
    struct Usual: Decodable, Identifiable { let host, url: String; var id: String { host } }

    let now, active: Double
    let segments: [Segment]
    let chapters: [Chapter]
    let summary: String
    let usual: [Usual]
    let glance: Glance
    let notes: [Note]
    let week: [WeekDay]
}

struct SpectrumMoment: Codable {
    struct Tab: Codable { let url, title, space: String }
    let at: Double
    let tabs: [Tab]
}

struct FocusTimer: Decodable, Equatable {
    let from, until, length: Double
    let host: String
    var progress: Double { min(1, max(0, (Date().timeIntervalSince1970 * 1000 - from) / max(1, until - from))) }
    var minutesLeft: Int { max(1, Int(((until - Date().timeIntervalSince1970 * 1000) / 60000).rounded(.up))) }
}

@MainActor
@Observable
final class Spectrum {
    /// Today in the space in front, for the sidebar.
    private(set) var today: SpectrumDay?
    private(set) var focus: FocusTimer?
    @ObservationIgnored private let js: JSRuntime
    @ObservationIgnored private var shownSpace = ""

    /// `sample`: a day to show in screenshots; then nothing is read or written.
    init(sample: String? = nil) {
        js = JSRuntime(
            storage: { name in
                if let sample { return name == "day.json" ? sample : nil }
                return Persistence.text("spectrum-" + name)
            },
            save: { name, text in if sample == nil { Persistence.saveText(text, "spectrum-" + name) } })
        js.run("day.js")
        js.onEvent = { [weak self] name, detail in self?.event(name, detail) }
        focus = js.decode(FocusTimer.self, "PrismDay", "focus")
    }

    static let privateSpace = "private"

    private func event(_ name: String, _ detail: String) {
        focus = js.decode(FocusTimer.self, "PrismDay", "focus")
        guard name == "focus-end", let done = try? JSONDecoder().decode([String: AnyMinutes].self, from: Data(detail.utf8))["minutes"]?.value else { return }
        // Later, because a timer that ran out while Prism was closed ends while the store is still being made.
        Task {
            Haptics.done()
            Toast.show(TF("Focus done · {m} min", ["m": "\(Int(done))"]), symbol: "checkmark.circle")
        }
    }

    private struct AnyMinutes: Decodable {
        let value: Double
        init(from decoder: Decoder) throws { value = (try? decoder.singleValueContainer().decode(Double.self)) ?? 0 }
    }

    // MARK: What is in front

    func presence(url: URL?, space: String, title: String) {
        js.call("PrismDay", "presence", url?.absoluteString ?? "", space, title)
        refresh(space: space)
    }

    /// Prism came to the front or went away; time away is a gap in the day.
    func window(_ on: Bool, url: URL?, space: String, title: String) {
        js.call("PrismDay", "window", on, url?.absoluteString ?? "", space, title)
        if !on { js.call("PrismDay", "flush") }
        focus = js.decode(FocusTimer.self, "PrismDay", "focus")
        refresh(space: space)
    }

    func moment(_ tabs: [SpectrumMoment.Tab]) {
        guard let data = try? JSONEncoder().encode(tabs), let text = String(data: data, encoding: .utf8) else { return }
        js.call("PrismDay", "moment", text)
    }

    func refresh(space: String? = nil) {
        if let space { shownSpace = space }
        today = shownSpace == Self.privateSpace ? nil : day(space: shownSpace)
    }

    /// The whole view of a day: one space, or every space with an empty name.
    func day(space: String, openHosts: [String] = []) -> SpectrumDay? {
        let hosts = (try? JSONEncoder().encode(openHosts)).flatMap { String(data: $0, encoding: .utf8) } ?? "[]"
        return js.decode(SpectrumDay.self, "PrismDay", "view", space, hosts)
    }

    func tabs(at time: Double, space: String) -> SpectrumMoment? { js.decode(SpectrumMoment.self, "PrismDay", "at", time, space) }

    func setSpaces(making: [String], names: [String: String]) {
        guard let making = MacDirect.json(making), let names = MacDirect.json(names) else { return }
        js.call("PrismDay", "names", names)
        js.call("PrismDay", "making", making)
    }

    // MARK: The Mac's day

    func records(device: String) -> [String] { js.decode([String].self, "PrismDay", "records", device) ?? [] }
    func setOther(_ device: String, _ record: String) { js.call("PrismDay", "setOther", device, record); refresh() }
    func forgetOthers() { js.call("PrismDay", "forgetOthers"); refresh() }

    func clear() { js.call("PrismDay", "clear"); refresh() }
    func save() { js.call("PrismDay", "flush") }

    // MARK: Focus

    /// "focus 50", "odak 25 dk": minutes (nil when only "focus" was typed), or no answer when it isn't about focus.
    func focusAsk(_ text: String) -> Int?? {
        struct Ask: Decodable { let minutes: Int? }
        guard let ask = js.decode(Ask.self, "PrismDay", "ask", text) else { return nil }
        return .some(ask.minutes)
    }

    func startFocus(_ minutes: Int, host: String, space: String) {
        js.call("PrismDay", "startFocus", minutes, host, space)
        Haptics.tap()
        notifyAtEnd()
    }

    func extendFocus() { js.call("PrismDay", "extendFocus", 10); Haptics.tick(); notifyAtEnd() }

    func stopFocus() {
        js.call("PrismDay", "stopFocus")
        Haptics.soften()
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["focus"])
    }

    /// The phone may be locked when the time is up, so the end is also a notification.
    private func notifyAtEnd() {
        guard let focus else { return }
        let left = (focus.until - Date().timeIntervalSince1970 * 1000) / 1000, minutes = Int((focus.length / 60000).rounded())
        Task {
            let center = UNUserNotificationCenter.current()
            guard left > 1, (try? await center.requestAuthorization(options: [.alert, .sound])) == true else { return }
            let content = UNMutableNotificationContent()
            content.title = TF("Focus done · {m} min", ["m": "\(minutes)"])
            content.sound = .default
            try? await center.add(UNNotificationRequest(identifier: "focus", content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: left, repeats: false)))
        }
    }

    // MARK: Words

    static func name(_ kind: String) -> String {
        T(["mail": "Mail", "ai": "Asking AI", "code": "Coding", "work": "Working", "video": "Watching", "music": "Listening", "social": "Social",
           "news": "Catching up on news", "shopping": "Shopping", "learning": "Learning", "travel": "Planning travel", "money": "Money matters"][kind] ?? "Browsing")
    }

    static func duration(_ ms: Double) -> String {
        let m = max(1, Int((ms / 60000).rounded()))
        return m >= 60 ? TF("{h} h {m} min", ["h": "\(m / 60)", "m": "\(m % 60)"]) : TF("{m} min", ["m": "\(m)"])
    }

    static func clock(_ ms: Double) -> String { Date(timeIntervalSince1970: ms / 1000).formatted(date: .omitted, time: .shortened) }
    static func range(_ a: Double, _ b: Double) -> String { clock(a) + " – " + clock(b) }

    static func hour(_ h: Int) -> String {
        (Calendar.current.date(bySettingHour: h % 24, minute: 0, second: 0, of: Date()) ?? Date()).formatted(.dateTime.hour())
    }
}
