import Foundation

/// A space as the Mac writes it (src/spaces.cjs): its id, one of the Mac's 40 icons and its own way of naming colours.
extension Space {
    /// The two spaces both apps start with.
    static let starters = ["personal": "Personal", "work": "Work"]

    var syncID: String { wire ?? id.uuidString.lowercased() }

    static func name(_ spaces: inout [Space]) {
        for i in spaces.indices where spaces[i].wire == nil && !spaces[i].isPrivate {
            let starter = starters.first { id, name in [name, T(name)].contains(spaces[i].name) && !spaces.contains { $0.wire == id } }
            spaces[i].wire = starter?.key ?? spaces[i].syncID
        }
    }

    func row(_ profiles: [Profile]) -> MacDirect.Row {
        let id = syncID, starter = Self.starters[id]
        var out: MacDirect.Row = ["id": id, "name": starter.map { name == T($0) ? $0 : name } ?? name, "icon": Self.icon(for: symbol), "color": colorHex == macHex ? macColor ?? "" : colorHex]
        if let own = profile, let profile = profiles.first(where: { $0.store == own }) { out["profile"] = profile.id }
        if making == true { out["making"] = true }
        return out
    }

    mutating func take(icon: String, color: String) {
        // Several of the phone's symbols share one of the Mac's icons: the person's own choice stays.
        if Self.icon(for: symbol) != icon, let new = Self.icons.first(where: { $0.icon == icon }) { symbol = new.symbol }
        macColor = color
        if color.hasPrefix("#") { colorHex = color } else if color.hasPrefix("preset:"), let i = ThemeLibrary.presets.firstIndex(where: { $0.name == color.dropFirst(7) }) { colorHex = ThemeLibrary.presets[i].light[6] }
        // The Mac's own theme colour ('') has no counterpart here, so the phone keeps the one it had.
        macHex = colorHex
    }

    private static func icon(for symbol: String) -> String { icons.first { $0.symbol == symbol }?.icon ?? "star" }

    /// The first symbol of an icon is what one from the Mac looks like here.
    static let icons: [(icon: String, symbol: String)] = [
        ("person", "person"), ("briefcase", "briefcase"), ("house", "house"), ("star", "star"), ("heart", "heart"), ("bolt", "bolt"), ("leaf", "leaf"), ("flame", "flame"),
        ("moon", "moon.stars"), ("sun", "sun.max"), ("cloud", "cloud"), ("drop", "drop"), ("globe", "globe"), ("plane", "airplane"), ("car", "car"), ("map", "map"),
        ("book", "book"), ("pencil", "pencil"), ("code", "chevron.left.forwardslash.chevron.right"), ("terminal", "terminal"), ("flask", "flask"), ("palette", "paintpalette"),
        ("camera", "camera"), ("film", "film"), ("music", "music.note"), ("headphones", "headphones"), ("game", "gamecontroller"), ("cart", "cart"), ("gift", "gift"),
        ("coffee", "cup.and.saucer"), ("fork", "fork.knife"), ("dumbbell", "dumbbell"), ("paw", "pawprint"), ("flower", "camera.macro"), ("mountain", "mountain.2"),
        ("wave", "water.waves"), ("rocket", "paperplane"), ("graduation", "graduationcap"), ("money", "banknote"), ("chat", "bubble.left"),
        ("bolt", "hammer"), ("star", "sparkles"), ("globe", "circle.hexagongrid"),
    ]
}
