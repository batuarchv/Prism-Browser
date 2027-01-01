import SwiftUI

/// Cards, contacts and passkeys: inside Settings → Passwords, so already behind Face ID.
struct CardsView: View {
    private let wallet = Wallet.shared
    @State private var editing: PayCard?

    var body: some View {
        PrismList {
            Section {
                ForEach(wallet.cards) { card in
                    Button { editing = card } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "creditcard.fill").foregroundStyle(.secondary)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(card.label).font(.body.weight(.medium)).monospacedDigit()
                                Text(card.name.isEmpty ? T("No name yet") : card.name).font(.subheadline).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Text(card.expiry).font(.subheadline).monospacedDigit().foregroundStyle(card.expired ? .red : .secondary)
                        }
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                }
                .onDelete { wallet.delete(cards: Set($0.map { wallet.cards[$0].id })) }
                if wallet.cards.isEmpty { Text(T("No saved cards")).foregroundStyle(.secondary) }
            } footer: { Text(T("Prism fills in a card after Face ID, only on secure pages. The security code is never saved.")) }
        }
        .navigationTitle(T("Cards"))
        .toolbar { ToolbarItem(placement: .primaryAction) { Button(T("Add Card"), systemImage: "plus") { editing = PayCard(number: "", name: "", month: 0, year: 0) } } }
        .sheet(item: $editing) { CardEditor(card: $0) }
    }
}

private struct CardEditor: View {
    @Environment(\.dismiss) private var dismiss
    @State var card: PayCard
    @State private var number = ""
    @State private var expiry = ""

    private var month: Int { Int(PayCard.digits(expiry).prefix(2)) ?? 0 }
    private var year: Int { Int(PayCard.digits(expiry).dropFirst(2)) ?? 0 }
    private var ready: Bool {
        PayCard.valid(PayCard.digits(number)) && (1...12).contains(month) && [2, 4].contains(PayCard.digits(expiry).count - 2) && !card.name.trimmingCharacters(in: .whitespaces).isEmpty
    }

    var body: some View {
        NavigationStack {
            PrismForm {
                Section {
                    TextField(T("Card Number"), text: $number).keyboardType(.numberPad).textContentType(.creditCardNumber).monospacedDigit().accessibilityIdentifier("card-number")
                    TextField(T("Name on Card"), text: $card.name).textContentType(.creditCardName).autocorrectionDisabled().accessibilityIdentifier("card-name")
                    TextField(T("Expires (MM/YY)"), text: $expiry).keyboardType(.numbersAndPunctuation).textContentType(.creditCardExpiration).monospacedDigit().accessibilityIdentifier("card-expiry")
                    TextField(T("Nickname (optional)"), text: $card.nickname)
                } footer: {
                    if PayCard.digits(number).count >= 12, !PayCard.valid(PayCard.digits(number)) { Text(T("Check the number: a digit seems to be wrong.")).foregroundStyle(.red) }
                }
            }
            .navigationTitle(card.number.isEmpty ? T("Add Card") : T("Edit Card"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(T("Cancel")) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(T("Save")) {
                        (card.number, card.month, card.year) = (number, month, year)
                        Wallet.shared.save(card)
                        dismiss()
                    }
                    .disabled(!ready)
                }
            }
            .onAppear {
                guard !card.number.isEmpty else { return }
                (number, expiry) = (card.number, card.expiry)
            }
        }
    }
}

struct ContactsView: View {
    private let wallet = Wallet.shared
    @State private var editing: ContactCard?

    var body: some View {
        PrismList {
            Section {
                ForEach(wallet.contacts) { contact in
                    Button { editing = contact } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(contact.label).font(.body.weight(.medium))
                            if !contact.detail.isEmpty { Text(contact.detail).font(.subheadline).foregroundStyle(.secondary) }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                }
                .onDelete { wallet.delete(contacts: Set($0.map { wallet.contacts[$0].id })) }
                if wallet.contacts.isEmpty { Text(T("No saved contacts")).foregroundStyle(.secondary) }
            } footer: { Text(T("Offered above the bar when a form asks for a name, address or phone number.")) }
        }
        .navigationTitle(T("Contacts"))
        .toolbar { ToolbarItem(placement: .primaryAction) { Button(T("Add Contact"), systemImage: "plus") { editing = ContactCard() } } }
        .sheet(item: $editing) { ContactEditor(contact: $0) }
    }
}

private struct ContactEditor: View {
    @Environment(\.dismiss) private var dismiss
    @State var contact: ContactCard

    var body: some View {
        NavigationStack {
            PrismForm {
                Section {
                    TextField(T("Full Name"), text: $contact.name).textContentType(.name)
                    TextField(T("Company"), text: $contact.organization).textContentType(.organizationName)
                }
                Section {
                    TextField(T("Email"), text: $contact.email).textContentType(.emailAddress).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
                    TextField(T("Phone"), text: $contact.phone).textContentType(.telephoneNumber).keyboardType(.phonePad)
                }
                Section(T("Address")) {
                    TextField(T("Street"), text: $contact.street, axis: .vertical).textContentType(.fullStreetAddress)
                    TextField(T("District"), text: $contact.district).textContentType(.sublocality)
                    TextField(T("City"), text: $contact.city).textContentType(.addressCity)
                    TextField(T("State or Province"), text: $contact.state).textContentType(.addressState)
                    TextField(T("Postal Code"), text: $contact.postalCode).textContentType(.postalCode)
                    TextField(T("Country"), text: $contact.country).textContentType(.countryName)
                }
            }
            .navigationTitle(Wallet.shared.contacts.contains { $0.id == contact.id } ? T("Edit Contact") : T("Add Contact"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(T("Cancel")) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button(T("Save")) { save() }.disabled(!contact.usable) }
            }
        }
    }

    private func save() {
        // First and last name were split for the old name.
        if let old = Wallet.shared.contacts.first(where: { $0.id == contact.id }), old.name != contact.name { (contact.given, contact.family) = ("", "") }
        Wallet.shared.save(contact)
        dismiss()
    }
}

struct PasskeysView: View {
    private let passkeys = Passkeys.shared

    var body: some View {
        let list = passkeys.all.sorted { $0.rpId < $1.rpId }
        PrismList {
            Section {
                ForEach(list) { key in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(key.rpId).font(.body.weight(.medium))
                        if !key.account.isEmpty { Text(key.account).font(.subheadline).foregroundStyle(.secondary) }
                    }
                }
                .onDelete { passkeys.delete(Set($0.map { list[$0].id })) }
                if list.isEmpty { Text(T("No passkeys yet")).foregroundStyle(.secondary) }
            } footer: {
                Text(T("Passkeys you make in Prism, here or on your Mac. Apple doesn't let the ones in Apple Passwords leave it: on those sites, sign in another way once and add a passkey in Prism. Deleting one here doesn't remove it from the site."))
            }
        }
        .navigationTitle(T("Passkeys"))
    }
}
