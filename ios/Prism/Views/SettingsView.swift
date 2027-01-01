import SwiftUI

struct SettingsView: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var spin = PrismSpin()

    var body: some View {
        @Bindable var store = store
        NavigationStack {
            PrismForm {
                // Laid out like Prism for Mac's Settings: one row per pane, each with its coloured badge.
                Section {
                    NavigationLink { AppearanceSettings() } label: { SettingsBadge(title: T("Appearance"), symbol: "paintbrush.pointed.fill", color: .indigo) }
                    NavigationLink { TabsSettings() } label: { SettingsBadge(title: T("Tabs"), symbol: "square.on.square", color: .blue) }
                    NavigationLink { StartPageSettings() } label: { SettingsBadge(title: T("Start Page"), symbol: "pyramid.fill", color: .teal) }
                    NavigationLink { GesturesView() } label: { SettingsBadge(title: T("Gestures"), symbol: "hand.draw.fill", color: .orange) }
                    NavigationLink { AccessibilitySettings() } label: { SettingsBadge(title: T("Accessibility"), symbol: "accessibility", color: .cyan) }
                }

                Section(T("Browsing")) {
                    Picker(selection: $store.settings.search) {
                        ForEach(SearchEngine.allCases) { Text($0.name).tag($0) }
                    } label: { SettingsBadge(title: T("Search Engine"), symbol: "magnifyingglass", color: .gray) }
                    Toggle(isOn: $store.settings.showSpectrum) { SettingsBadge(title: T("Show Spectrum in the sidebar"), symbol: "chart.bar.xaxis", color: .pink) }
                }

                Section {
                    NavigationLink { PasswordsView() } label: { SettingsBadge(title: T("Passwords"), symbol: "key.fill", color: .gray) }
                    NavigationLink { AssistantView() } label: { SettingsBadge(title: T("Assistant"), symbol: "sparkles", color: .purple) }
                    NavigationLink { MacView() } label: { SettingsBadge(title: T("Your Mac"), symbol: "laptopcomputer.and.iphone", color: .blue) }
                }

                Section(T("Privacy")) {
                    NavigationLink { ShieldSettings() } label: {
                        LabeledContent { Text(store.settings.shield ? T("On") : T("Off")) } label: { SettingsBadge(title: T("Prism Shield"), symbol: "shield.lefthalf.filled", color: .green) }
                    }
                    NavigationLink { PrivacySettings() } label: { SettingsBadge(title: T("Privacy"), symbol: "hand.raised.fill", color: .blue) }
                    NavigationLink { SiteSettings() } label: { SettingsBadge(title: T("Website Settings"), symbol: "globe", color: .mint) }
                }

                Section {
                    LabeledContent {
                        Text("Prism 0.1 Beta (\(Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "1"))")
                    } label: {
                        Label { Text(T("Version")) } icon: { PrismLogo(size: 26, spin: spin).onAppear { spin.enter() } }
                    }
                    Link(destination: URL(string: "https://github.com/batuarchv/Prism-Browser")!) {
                        Label(T("Source code on GitHub"), systemImage: "chevron.left.forwardslash.chevron.right")
                    }
                    Link(destination: URL(string: "https://github.com/batuarchv/Prism-Browser/issues/new?template=bug_report.yml")!) {
                        Label(T("Report a Problem"), systemImage: "exclamationmark.bubble")
                    }
                } header: { Text(T("About")) }
            }
            .navigationTitle(T("Settings"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button(T("Done")) { dismiss() } }
            }
        }
    }
}

/// What the fingers can do, with a switch for each one that can get in the way.
struct GesturesView: View {
    @Environment(BrowserStore.self) private var store

    var body: some View {
        @Bindable var store = store
        PrismForm {
            Section(T("Hand")) {
                Picker(T("Hand"), selection: $store.settings.leftHanded) {
                    Text(T("Left")).tag(true)
                    Text(T("Right")).tag(false)
                }
                .pickerStyle(.segmented)
                .labelsHidden()
                Toggle(T("Haptics"), isOn: $store.settings.haptics)
            }
            Section(T("Address bar")) {
                line("arrow.left.and.right", T("Swipe sideways"), T("Next or previous tab"))
                line("arrow.up", T("Swipe up"), T("All tabs"))
                line("hand.tap", T("Hold Back"), T("Pages behind this one"))
                Toggle(isOn: $store.settings.shrinkBar) { label("arrow.down.right.and.arrow.up.left", T("Shrink while reading")) }
            }
            Section(T("Page")) {
                line("chevron.backward.2", T("Swipe from the left edge"), T("Back, or the sidebar on the first page"))
                Toggle(isOn: $store.settings.pullToRefresh) { label("arrow.clockwise", T("Pull down to reload")) }
                Toggle(isOn: $store.settings.twoFingerSpaces) { label("hand.draw", T("Two fingers sideways changes the space")) }
                Toggle(isOn: $store.settings.pinchOverview) { label("arrow.up.left.and.arrow.down.right", T("Pinch in for all tabs")) }
            }
            Section(T("Start page")) {
                line("pyramid", T("Swipe across the glass pyramid"), T("Spin it"))
                line("hand.tap", T("Tap it"), T("Light on or off"))
            }
            Section(T("Sidebar")) {
                line("arrow.left.and.right", T("Swipe across"), T("Next space"))
                line("arrow.left", T("Swipe a tab left"), T("Close"))
                line("arrow.right", T("Swipe a tab right"), T("Pin"))
            }
        }
        .navigationTitle(T("Gestures"))
        .navigationBarTitleDisplayMode(.inline)
    }

    private func line(_ symbol: String, _ gesture: String, _ result: String) -> some View {
        LabeledContent { Text(result).multilineTextAlignment(.trailing) } label: { label(symbol, gesture) }
    }

    private func label(_ symbol: String, _ text: String) -> some View { Label(text, systemImage: symbol) }
}

/// Name, symbol, colour and sign-ins of a space. Profiles are shown only here, as on the Mac.
struct SpaceEditor: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State var space: Space
    let isNew: Bool
    @State private var profileName = ""
    @State private var confirmDelete = false
    @State private var confirmProfile = false

    private static let newProfile = UUID()
    private var symbols: [String] { Space.icons.map(\.symbol) + ["eye.slash"] }

    var body: some View {
        NavigationStack {
            PrismForm {
                Section {
                    TextField(T("Name"), text: $space.name)
                }
                Section(T("Symbol")) {
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 6), spacing: 12) {
                        ForEach(symbols, id: \.self) { s in
                            Button { space.symbol = s } label: {
                                Image(systemName: s)
                                    .font(.system(size: 18))
                                    .frame(width: 40, height: 40)
                                    .background(space.symbol == s ? Color(hex: space.colorHex).opacity(0.2) : .clear, in: Circle())
                                    .foregroundStyle(space.symbol == s ? Color(hex: space.colorHex) : .secondary)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                Section(T("Colour")) {
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 6), spacing: 12) {
                        ForEach(SpaceColors.all, id: \.self) { hex in
                            Button { space.colorHex = hex } label: {
                                Circle().fill(Color(hex: hex)).frame(width: 30, height: 30)
                                    .overlay(Circle().stroke(.primary.opacity(space.colorHex == hex ? 0.6 : 0), lineWidth: 2).padding(-4))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                if isNew {
                    Section { Toggle(T("Private"), isOn: $space.isPrivate) } footer: {
                        if space.isPrivate { Text(T("Nothing from this space is saved.")) }
                    }
                }
                if !space.isPrivate {
                    Section {
                        Picker(T("Sign-ins"), selection: $space.profile) {
                            Text(T("Shared")).tag(UUID?.none)
                            ForEach(store.profiles) { Text($0.name).tag(UUID?.some($0.store)) }
                            Text(T("New Profile…")).tag(UUID?.some(Self.newProfile))
                        }
                        .accessibilityIdentifier("space-profile")
                        if space.profile == Self.newProfile { TextField(T("Profile name"), text: $profileName) } else if chosenProfile != nil {
                            Button(T("Delete Profile…"), role: .destructive) { confirmProfile = true }
                        }
                    } footer: {
                        Text(T("A profile keeps its own cookies and accounts, separate from your other spaces. Changing it reloads this space's tabs."))
                    }
                }
                if !space.isPrivate {
                    Section {
                        Toggle(T("Making space"), isOn: Binding(get: { space.making == true }, set: { space.making = $0 ? true : nil }))
                    } footer: {
                        Text(T("Time here counts as making in Spectrum."))
                    }
                }
                if !isNew, store.spaces.count > 1 {
                    Section { Button(T("Delete Space"), role: .destructive) { confirmDelete = true } }
                }
            }
            .navigationTitle(isNew ? T("New Space") : T("Edit Space"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(T("Cancel")) { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button(isNew ? T("Create") : T("Done")) {
                        let name = space.name.trimmingCharacters(in: .whitespaces)
                        var s = space
                        s.name = name.isEmpty ? T("Space") : name
                        if s.isPrivate { (s.profile, s.making) = (nil, nil) } else if s.profile == Self.newProfile {
                            let given = profileName.trimmingCharacters(in: .whitespaces)
                            s.profile = store.addProfile(name: given.isEmpty ? s.name : given).store
                        }
                        if isNew { store.addSpace(s) } else { store.updateSpace(s) }
                        dismiss()
                    }
                }
            }
            .confirmationDialog(T("Delete this space and its tabs?"), isPresented: $confirmDelete, titleVisibility: .visible) {
                Button(T("Delete Space"), role: .destructive) { store.deleteSpace(space.id); dismiss() }
            }
            .confirmationDialog(TF("Delete the profile “{name}”? It signs you out of its sites and erases their data.", ["name": chosenProfile?.name ?? ""]), isPresented: $confirmProfile, titleVisibility: .visible) {
                Button(T("Delete Profile"), role: .destructive) {
                    if let chosenProfile { store.deleteProfile(chosenProfile.store) }
                    space.profile = nil
                }
            }
        }
    }

    private var chosenProfile: Profile? { store.profiles.first { $0.store == space.profile } }
}
