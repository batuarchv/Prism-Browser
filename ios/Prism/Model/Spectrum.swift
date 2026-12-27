import SwiftUI
import Observation

/// Spectrum: the day in colour. Every half minute the page in front is filed under a kind (reading, watching,
/// making…), and the sidebar draws the hours as a thin band. Private tabs are never counted. Stays on the phone.
@MainActor
@Observable
final class Spectrum {
    enum Kind: Int, Codable, CaseIterable {
        case read, watch, make, talk, shop, other
        var color: Color {
            switch self {
            case .read: Color(hex: "#4f8cff")
            case .watch: Color(hex: "#ff5a6e")
            case .make: Color(hex: "#a970ff")
            case .talk: Color(hex: "#33c48d")
            case .shop: Color(hex: "#ffb02e")
            case .other: Color(hex: "#9aa3b2")
            }
        }
        var label: String {
            switch self {
            case .read: T("Reading")
            case .watch: T("Watching")
            case .make: T("Making")
            case .talk: T("Talking")
            case .shop: T("Shopping")
            case .other: T("Browsing")
            }
        }
    }

    /// day ("2026-12-27") → minute of day → kind
    private(set) var days: [String: [Int: Kind]] = [:]
    @ObservationIgnored private var lastHost: String?
    @ObservationIgnored private var lastTitle = ""

    init() {
        days = Persistence.load([String: [Int: Kind]].self, "spectrum.json") ?? [:]
    }

    static func dayKey(_ date: Date = Date()) -> String {
        let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    func visited(url: URL, title: String) {
        lastHost = url.displayHost
        lastTitle = title
    }

    /// Called every 30 s while Prism is open and a normal tab is in front.
    func tick(url: URL?, title: String) {
        guard let url, ["http", "https"].contains(url.scheme ?? "") else { return }
        let now = Date()
        let c = Calendar.current.dateComponents([.hour, .minute], from: now)
        let minute = (c.hour ?? 0) * 60 + (c.minute ?? 0)
        days[Self.dayKey(now), default: [:]][minute] = Self.kind(host: url.displayHost, title: title)
        if days.count > 8 {
            for key in days.keys.sorted().dropLast(8) { days.removeValue(forKey: key) }
        }
    }

    func clear() { days.removeAll(); save() }
    func save() { Persistence.save(days, "spectrum.json") }

    var today: [Int: Kind] { days[Self.dayKey()] ?? [:] }

    /// Minutes per kind today, biggest first.
    var todayTotals: [(Kind, Int)] {
        var t: [Kind: Int] = [:]
        for k in today.values { t[k, default: 0] += 1 }
        return t.sorted { $0.value > $1.value }
    }

    static func kind(host: String, title: String) -> Kind {
        let h = host.lowercased()
        let lists: [(Kind, [String])] = [
            (.watch, ["youtube.", "netflix.", "twitch.", "vimeo.", "disneyplus.", "primevideo.", "tv.apple", "music.apple", "spotify.", "soundcloud."]),
            (.make, ["figma.", "github.", "gitlab.", "notion.", "docs.google", "canva.", "codepen.", "claude.ai", "chatgpt.", "linear.app", "framer."]),
            (.talk, ["mail.", "gmail.", "outlook.", "discord.", "slack.", "web.whatsapp", "telegram.", "x.com", "twitter.", "instagram.", "facebook.", "reddit.", "threads.", "bsky."]),
            (.shop, ["amazon.", "trendyol.", "hepsiburada.", "etsy.", "ebay.", "apple.com/shop", "aliexpress.", "n11."]),
            (.read, ["wikipedia.", "medium.", "substack.", "news", "nytimes.", "theverge.", "bbc.", "arxiv.", "wired.", "hurriyet.", "sozcu.", "ekşi", "eksisozluk."]),
        ]
        for (kind, needles) in lists where needles.contains(where: { h.contains($0) }) { return kind }
        return .other
    }
}

/// The thin band: 24 hours left to right, each minute in its kind's colour.
struct SpectrumBand: View {
    let spectrum: Spectrum
    var height: CGFloat = 8

    var body: some View {
        Canvas { ctx, size in
            let today = spectrum.today
            let w = size.width / 1440
            ctx.fill(Path(roundedRect: CGRect(origin: .zero, size: size), cornerRadius: size.height / 2), with: .color(.primary.opacity(0.07)))
            for (minute, kind) in today {
                let rect = CGRect(x: CGFloat(minute) * w, y: 0, width: max(w, 1.2), height: size.height)
                ctx.fill(Path(rect), with: .color(kind.color))
            }
            let c = Calendar.current.dateComponents([.hour, .minute], from: Date())
            let x = CGFloat((c.hour ?? 0) * 60 + (c.minute ?? 0)) * w
            ctx.fill(Path(CGRect(x: x, y: -2, width: 1.5, height: size.height + 4)), with: .color(.primary.opacity(0.5)))
        }
        .frame(height: height)
        .clipShape(Capsule())
        .accessibilityLabel(T("Spectrum, your day in colour"))
    }
}
