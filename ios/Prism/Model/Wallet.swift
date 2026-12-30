import Foundation
import Observation

/// A payment card, with the fields of the Mac's wallet (src/wallet.cjs). The security code is never kept.
struct PayCard: Codable, Identifiable, Hashable {
    var id = UUID()
    var number: String
    var name: String
    var month: Int
    var year: Int
    var nickname = ""
    var used: Date?

    var last4: String { String(number.suffix(4)) }
    var brand: String {
        let two = Int(number.prefix(2)) ?? 0, four = Int(number.prefix(4)) ?? 0
        switch true {
        case two == 34 || two == 37: return "American Express"
        case number.hasPrefix("4"): return "Visa"
        case (51...55).contains(two) || (2221...2720).contains(four): return "Mastercard"
        case four == 9792: return "Troy"
        case (2200...2204).contains(four): return "Mir"
        case four == 6011 || two == 65 || (644...649).contains(four / 10): return "Discover"
        case two == 62: return "UnionPay"
        case (3528...3589).contains(four): return "JCB"
        case two == 36 || two == 38 || (300...305).contains(four / 10): return "Diners Club"
        case two == 50 || (56...58).contains(two) || two / 10 == 6: return "Maestro"
        default: return T("Card")
        }
    }
    var label: String { (nickname.isEmpty ? brand : nickname) + " •••• " + last4 }
    var expiry: String { String(format: "%02d/%02d", month, year % 100) }
    var expired: Bool {
        let now = Calendar(identifier: .gregorian).dateComponents([.year, .month], from: Date())
        return year < now.year! || year == now.year! && month < now.month!
    }

    static func digits(_ text: String) -> String { text.filter { ("0"..."9").contains($0) } }

    /// Lengths and check digit, as every card has them.
    static func valid(_ number: String) -> Bool {
        let n = number.compactMap(\.wholeNumberValue)
        guard (12...19).contains(n.count), n.count == number.count else { return false }
        return n.reversed().enumerated().reduce(0) { sum, d in
            let v = d.offset % 2 == 1 ? d.element * 2 : d.element
            return sum + (v > 9 ? v - 9 : v)
        } % 10 == 0
    }
}

/// A contact for filling in forms: name, address, phone. The field names are the Mac's.
struct ContactCard: Codable, Identifiable, Hashable {
    var id = UUID()
    var name = "", given = "", family = "", organization = "", email = "", phone = ""
    var street = "", district = "", city = "", state = "", postalCode = "", country = ""
    var used: Date?

    static let fields: [(key: String, path: WritableKeyPath<ContactCard, String>)] = [
        ("name", \.name), ("given", \.given), ("family", \.family), ("organization", \.organization), ("email", \.email), ("phone", \.phone),
        ("street", \.street), ("district", \.district), ("city", \.city), ("state", \.state), ("postalCode", \.postalCode), ("country", \.country),
    ]

    var label: String { [name, email, phone, street].first { !$0.isEmpty } ?? T("Contact") }
    var detail: String { [street.split(separator: "\n").first.map(String.init) ?? "", city, email].filter { !$0.isEmpty && $0 != label }.joined(separator: ", ") }
    var usable: Bool { ![name, email, phone, street].allSatisfy(\.isEmpty) }

    var values: [String: String] {
        Dictionary(uniqueKeysWithValues: Self.fields.compactMap { f in self[keyPath: f.path].isEmpty ? nil : (f.key, self[keyPath: f.path]) })
    }

    /// The same person at the same address (`person` in src/direct-sync.cjs).
    var key: String {
        let bare = [name, email, street, postalCode].map { $0.lowercased().filter { !$0.isWhitespace && $0 != "," && $0 != "." } }
        return bare.allSatisfy(\.isEmpty) ? "tel:" + phone.filter { ("0"..."9").contains($0) } : bare.joined(separator: "|")
    }

    init() {}
    init(values: [String: Any]) { for f in Self.fields { self[keyPath: f.path] = values[f.key] as? String ?? "" } }
}

/// Cards and contacts for filling in forms. With a linked Mac they sync with its own, straight to it (MacDirect).
@MainActor
@Observable
final class Wallet {
    static let shared = Wallet()
    private(set) var cards: [PayCard]
    private(set) var contacts: [ContactCard]
    @ObservationIgnored private var cardFile: VaultFile<PayCard>
    @ObservationIgnored private var contactFile: VaultFile<ContactCard>

    init() {
        var cardFile = VaultFile<PayCard>("cards"), contactFile = VaultFile<ContactCard>("contacts")
        cards = cardFile.load()
        contacts = contactFile.load()
        self.cardFile = cardFile
        self.contactFile = contactFile
    }

    func readable() -> Bool {
        if cardFile.closed { cards = cardFile.load() }
        if contactFile.closed { contacts = contactFile.load() }
        return !cardFile.closed && !contactFile.closed
    }

    /// Last used first.
    var cardChoices: [PayCard] { cards.filter { !$0.expired }.sorted { ($0.used ?? .distantPast) > ($1.used ?? .distantPast) } }
    var contactChoices: [ContactCard] { contacts.sorted { ($0.used ?? .distantPast) > ($1.used ?? .distantPast) } }

    /// A number is kept once; saving it again changes the card. False when the number can't be right.
    @discardableResult
    func save(_ card: PayCard) -> Bool {
        var card = card
        card.number = PayCard.digits(card.number)
        card.name = card.name.trimmingCharacters(in: .whitespacesAndNewlines)
        if card.year < 100 { card.year += 2000 }
        guard readable(), PayCard.valid(card.number), (1...12).contains(card.month), (2000...2100).contains(card.year) else { return false }
        if let old = cards.first(where: { $0.id == card.id }), old.number != card.number { MacDirect.shared.deleted("cards", [["number": old.number]]) }
        cards.removeAll { $0.number == card.number && $0.id != card.id }
        if let i = cards.firstIndex(where: { $0.id == card.id }) { cards[i] = card } else { cards.append(card) }
        cardFile.save(cards)
        MacDirect.shared.changed()
        return true
    }

    @discardableResult
    func save(_ contact: ContactCard) -> Bool {
        guard readable(), contact.usable else { return false }
        if let i = contacts.firstIndex(where: { $0.id == contact.id }) {
            // Another name or address makes it another contact for the Mac: the old one goes.
            if contacts[i].key != contact.key { MacDirect.shared.deleted("contacts", [contacts[i].values]) }
            contacts[i] = contact
        } else if let i = contacts.firstIndex(where: { $0.key == contact.key }) {
            var merged = contact
            merged.id = contacts[i].id
            for f in ContactCard.fields where merged[keyPath: f.path].isEmpty { merged[keyPath: f.path] = contacts[i][keyPath: f.path] }
            contacts[i] = merged
        } else { contacts.append(contact) }
        contactFile.save(contacts)
        MacDirect.shared.changed()
        return true
    }

    func delete(cards ids: Set<UUID>) {
        guard readable() else { return }
        MacDirect.shared.deleted("cards", cards.filter { ids.contains($0.id) }.map { ["number": $0.number] })
        cards.removeAll { ids.contains($0.id) }
        cardFile.save(cards)
    }

    func delete(contacts ids: Set<UUID>) {
        guard readable() else { return }
        MacDirect.shared.deleted("contacts", contacts.filter { ids.contains($0.id) }.map(\.values))
        contacts.removeAll { ids.contains($0.id) }
        contactFile.save(contacts)
    }

    /// Only for the order they are offered in, so it stays on this phone.
    func used(card id: UUID) {
        guard readable(), let i = cards.firstIndex(where: { $0.id == id }) else { return }
        cards[i].used = Date()
        cardFile.save(cards)
    }

    func used(contact id: UUID) {
        guard readable(), let i = contacts.firstIndex(where: { $0.id == id }) else { return }
        contacts[i].used = Date()
        contactFile.save(contacts)
    }

    // MARK: From the Mac

    func takeCards(_ rows: [MacDirect.Row], gone: Set<String>) {
        guard readable() else { return }
        cards.removeAll { gone.contains($0.number) }
        for row in rows {
            guard let number = row["number"] as? String, let name = row["name"] as? String, let month = (row["month"] as? NSNumber)?.intValue, let year = (row["year"] as? NSNumber)?.intValue else { continue }
            var card = cards.first { $0.number == number } ?? PayCard(number: number, name: name, month: month, year: year)
            (card.name, card.month, card.year, card.nickname) = (name, month, year, row["nickname"] as? String ?? "")
            if let i = cards.firstIndex(where: { $0.number == number }) { cards[i] = card } else { cards.append(card) }
        }
        cardFile.save(cards)
    }

    func takeContacts(_ rows: [MacDirect.Row], gone: Set<String>) {
        guard readable() else { return }
        contacts.removeAll { gone.contains($0.key) }
        for row in rows {
            var contact = ContactCard(values: row)
            guard contact.usable else { continue }
            if let i = contacts.firstIndex(where: { $0.key == contact.key }) {
                (contact.id, contact.used) = (contacts[i].id, contacts[i].used)
                contacts[i] = contact
            } else { contacts.append(contact) }
        }
        contactFile.save(contacts)
    }
}

extension PayCard {
    var row: MacDirect.Row { ["number": number, "name": name, "month": month, "year": year, "nickname": nickname] }
}
