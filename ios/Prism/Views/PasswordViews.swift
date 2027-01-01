import SwiftUI
import UniformTypeIdentifiers

/// Above the bar: "Save password?" after a sign-in, or the saved accounts, cards or contacts for the field you're in.
struct PasswordBanner: View {
    @Environment(BrowserStore.self) private var store
    @State private var vault = PasswordVault.shared
    private let forms = FormFill.shared

    var body: some View {
        #if DEBUG
        let _ = NSLog("PRISMDEBUG banner: offer %d, choices %d", vault.offer == nil ? 0 : 1, vault.fillChoices.count)
        #endif
        if let offer = vault.offer {
            HStack(spacing: 12) {
                Image(systemName: "key.fill").foregroundStyle(store.theme.accent)
                VStack(alignment: .leading, spacing: 1) {
                    // Which site it is matters more than one line.
                    Text(String(format: T("Save password for %@?"), offer.host)).font(.subheadline.weight(.semibold)).lineLimit(3).fixedSize(horizontal: false, vertical: true)
                    if !offer.username.isEmpty { Text(offer.username).font(.caption).foregroundStyle(.secondary).lineLimit(1) }
                }
                Spacer(minLength: 4)
                Button(T("Not Now")) { withAnimation { vault.offer = nil } }
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                Button(T("Save")) {
                    vault.save(offer)
                    withAnimation { vault.offer = nil }
                    Toast.show(T("Password saved"), symbol: "key.fill")
                }
                .font(.subheadline.weight(.semibold))
                .buttonStyle(.borderedProminent)
                .buttonBorderShape(.capsule)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .prismGlass(in: RoundedRectangle(cornerRadius: 24, style: .continuous), style: store.settings.glass)
            .padding(.horizontal, 12)
            .transition(.move(edge: .bottom).combined(with: .opacity))
        } else if !vault.fillChoices.isEmpty {
            choices {
                ForEach(vault.fillChoices) { login in chip(login.username.isEmpty ? login.host : login.username, "key.fill") { vault.fill(login) } }
            } close: { vault.fillChoices = [] }
        } else if !forms.cards.isEmpty || !forms.contacts.isEmpty {
            choices {
                ForEach(forms.cards) { card in chip(card.label, "creditcard.fill") { Task { await forms.fill(card) } } }
                ForEach(forms.contacts) { contact in chip(contact.label, "person.crop.circle.fill") { forms.fill(contact) } }
            } close: { forms.dismiss() }
        }
    }

    private func choices(@ViewBuilder _ content: () -> some View, close: @escaping () -> Void) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                content()
                Button { withAnimation { close() } } label: {
                    Image(systemName: "xmark").font(.system(size: 13, weight: .semibold)).frame(width: 40, height: 40)
                }
                .buttonStyle(.plain)
                .prismGlass(in: Circle(), style: store.settings.glass, interactive: true)
                .accessibilityLabel(T("Close"))
            }
            .padding(.horizontal, 12)
        }
        .transition(.move(edge: .bottom).combined(with: .opacity))
    }

    private func chip(_ title: String, _ symbol: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: symbol)
                .font(.subheadline.weight(.medium))
                .lineLimit(1)
                .padding(.horizontal, 14)
                .frame(height: 40)
        }
        .buttonStyle(.plain)
        .prismGlass(in: Capsule(), style: store.settings.glass, interactive: true)
    }
}

/// Settings → Passwords, behind Face ID.
struct PasswordsView: View {
    @State private var vault = PasswordVault.shared
    @State private var unlocked = false
    @State private var search = ""
    @State private var adding = false
    @State private var importing = false
    @State private var shown: Set<UUID> = []

    var body: some View {
        Group {
            if unlocked {
                PrismList {
                    let list = vault.logins.filter { search.isEmpty || $0.host.localizedCaseInsensitiveContains(search) || $0.username.localizedCaseInsensitiveContains(search) }
                        .sorted { $0.host < $1.host }
                    if search.isEmpty {
                        Section {
                            NavigationLink { CardsView() } label: { count(T("Cards"), "creditcard", Wallet.shared.cards.count) }
                            NavigationLink { ContactsView() } label: { count(T("Contacts"), "person.crop.circle", Wallet.shared.contacts.count) }
                            NavigationLink { PasskeysView() } label: { count(T("Passkeys"), "person.badge.key", Passkeys.shared.all.count) }
                            if !vault.logins.isEmpty { NavigationLink { PasswordCheckupView() } label: { Label(T("Password Checkup"), systemImage: "checkmark.shield") } }
                            NavigationLink { SafariImportView() } label: { Label(T("Import from Safari"), systemImage: "square.and.arrow.down") }
                        }
                    }
                    if list.isEmpty {
                        Text(T("No saved passwords")).foregroundStyle(.secondary)
                    }
                    ForEach(list) { login in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(login.host).font(.body.weight(.medium))
                            Text(login.username).font(.subheadline).foregroundStyle(.secondary)
                            Text(shown.contains(login.id) ? login.password : String(repeating: "•", count: 10))
                                .font(.system(.subheadline, design: .monospaced))
                                .onTapGesture { if shown.contains(login.id) { shown.remove(login.id) } else { shown.insert(login.id) } }
                        }
                        .contextMenu {
                            Button { UIPasteboard.general.string = login.username } label: { Label(T("Copy User Name"), systemImage: "person") }
                            Button {
                                UIPasteboard.general.setItems([[UTType.plainText.identifier: login.password]],
                                                              options: [.localOnly: true, .expirationDate: Date().addingTimeInterval(90)])
                            } label: { Label(T("Copy Password"), systemImage: "key") }
                        }
                    }
                    .onDelete { idx in vault.delete(Set(idx.map { list[$0].id })) }
                }
                .searchable(text: $search)
                .toolbar {
                    ToolbarItem(placement: .primaryAction) {
                        Menu {
                            Button { adding = true } label: { Label(T("Add Password"), systemImage: "plus") }
                            Button { importing = true } label: { Label(T("Import from CSV…"), systemImage: "square.and.arrow.down") }
                        } label: { Image(systemName: "plus") }
                    }
                }
                .fileImporter(isPresented: $importing, allowedContentTypes: [.commaSeparatedText, .plainText]) { result in
                    guard case .success(let url) = result else { return }
                    let ok = url.startAccessingSecurityScopedResource()
                    defer { if ok { url.stopAccessingSecurityScopedResource() } }
                    let n = (try? String(contentsOf: url, encoding: .utf8)).map { vault.importCSV($0) } ?? 0
                    Toast.show(String(format: T("%d passwords imported"), n), symbol: "key.fill")
                }
                .sheet(isPresented: $adding) { AddLogin() }
            } else {
                ContentUnavailableView {
                    Label(T("Passwords"), systemImage: "lock")
                } actions: {
                    Button(T("Unlock")) { Task { await unlock() } }.buttonStyle(.borderedProminent)
                }
                .prismGround()
            }
        }
        .navigationTitle(T("Passwords"))
        .task { if !unlocked { await unlock() } }
    }

    private func count(_ title: String, _ symbol: String, _ n: Int) -> some View {
        LabeledContent { Text("\(n)") } label: { Label(title, systemImage: symbol) }
    }

    private func unlock() async {
        unlocked = await PasswordVault.authenticate(reason: T("Show your saved passwords"))
    }
}

private struct AddLogin: View {
    @Environment(\.dismiss) private var dismiss
    @State private var site = ""
    @State private var user = ""
    @State private var pass = ""
    var body: some View {
        NavigationStack {
            PrismForm {
                TextField(T("Website"), text: $site).textInputAutocapitalization(.never).keyboardType(.URL)
                TextField(T("User Name"), text: $user).textInputAutocapitalization(.never).textContentType(.username)
                SecureField(T("Password"), text: $pass)
            }
            .navigationTitle(T("Add Password"))
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(T("Cancel")) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(T("Save")) {
                        let host = URLResolver.url(from: site)?.host() ?? site
                        PasswordVault.shared.save(Login(host: host, username: user, password: pass))
                        dismiss()
                    }
                    .disabled(site.isEmpty || pass.isEmpty)
                }
            }
        }
    }
}
