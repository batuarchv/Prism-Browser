import Foundation

/// What Safari and Apple Passwords give out in Settings → Apps → Safari → Export: one ZIP with passwords, cards,
/// bookmarks and history, readable by anyone who has the file.
@MainActor
enum SafariExport {
    struct Found: Equatable { var passwords = 0, cards = 0, bookmarks = 0, history = 0 }

    static func bringIn(_ files: [(name: String, data: Data)], store: BrowserStore) -> Found {
        var found = Found()
        for file in files {
            switch (file.name as NSString).pathExtension.lowercased() {
            case "zip":
                let inside = bringIn(Zip.read(file.data), store: store)
                found.passwords += inside.passwords; found.cards += inside.cards; found.bookmarks += inside.bookmarks; found.history += inside.history
            case "csv": found.passwords += PasswordVault.shared.importCSV(String(decoding: file.data, as: UTF8.self))
            case "html", "htm": found.bookmarks += store.importBookmarks(String(decoding: file.data, as: UTF8.self))
            case "json":
                // File names follow the phone's language; what is inside doesn't.
                guard let all = try? JSONSerialization.jsonObject(with: file.data) as? [String: Any] else { continue }
                if let cards = all["payment_cards"] as? [[String: Any]] { found.cards += cards.filter(card).count }
                if let visits = all["history"] as? [[String: Any]] { found.history += store.importHistory(visits.compactMap(visit)) }
            default: break
            }
        }
        return found
    }

    private static func card(_ row: [String: Any]) -> Bool {
        let number = PayCard.digits(row["card_number"] as? String ?? "")
        guard let month = (row["card_expiration_month"] as? NSNumber)?.intValue, let year = (row["card_expiration_year"] as? NSNumber)?.intValue else { return false }
        let holder = row["cardholder_name"] as? String ?? ""
        var card = Wallet.shared.cards.first { $0.number == number } ?? PayCard(number: number, name: holder, month: month, year: year, nickname: row["card_name"] as? String ?? "")
        (card.month, card.year) = (month, year)
        if !holder.isEmpty { card.name = holder }
        return Wallet.shared.save(card)
    }

    private static func visit(_ row: [String: Any]) -> HistoryEntry? {
        guard let url = (row["url"] as? String).flatMap(URL.init(string:)), ["http", "https"].contains(url.scheme?.lowercased() ?? ""), let time = (row["time_usec"] as? NSNumber)?.doubleValue else { return nil }
        return HistoryEntry(url: url, title: row["title"] as? String ?? "", visits: max(1, (row["visits_count"] as? NSNumber)?.intValue ?? 1), lastVisit: Date(timeIntervalSince1970: time / 1_000_000))
    }
}

/// Reads a ZIP file; iOS has no public way to.
enum Zip {
    static func read(_ data: Data) -> [(name: String, data: Data)] {
        let bytes = [UInt8](data)
        let number = { (at: Int, size: Int) -> Int in at >= 0 && at + size <= bytes.count ? (0..<size).reduce(0) { $0 | Int(bytes[at + $1]) << (8 * $1) } : 0 }
        // The list of files is at the end, after which only a short remark may come.
        guard bytes.count >= 22, let end = stride(from: bytes.count - 22, through: max(0, bytes.count - 65_557), by: -1).first(where: { number($0, 4) == 0x0605_4b50 }) else { return [] }
        var out: [(name: String, data: Data)] = [], at = number(end + 16, 4)
        for _ in 0..<number(end + 10, 2) {
            guard number(at, 4) == 0x0201_4b50 else { break }
            let method = number(at + 10, 2), packed = number(at + 20, 4), size = number(at + 24, 4), nameEnd = at + 46 + number(at + 28, 2), local = number(at + 42, 4)
            guard nameEnd <= bytes.count else { break }
            let name = (String(decoding: bytes[(at + 46)..<nameEnd], as: UTF8.self) as NSString).lastPathComponent
            at = nameEnd + number(at + 30, 2) + number(at + 32, 2)
            let start = local + 30 + number(local + 26, 2) + number(local + 28, 2)
            // Nothing in such an export is this big, so a file that claims to be isn't one.
            guard number(local, 4) == 0x0403_4b50, start + packed <= bytes.count, size < 300_000_000, !name.isEmpty, !name.hasPrefix(".") else { continue }
            let part = Data(bytes[start..<(start + packed)])
            if method == 0 { out.append((name, part)) } else if method == 8, packed > 0, let plain = try? (part as NSData).decompressed(using: .zlib) { out.append((name, plain as Data)) }
        }
        return out
    }
}
