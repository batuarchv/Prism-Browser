import SwiftUI

struct SettingsView: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var confirmClear = false
    @State private var spin = PrismSpin()

    var body: some View {
        @Bindable var store = store
        NavigationStack {
            Form {
                Section(T("Look")) {
                    Picker(T("Appearance"), selection: $store.settings.appearance) {
                        ForEach(Appearance.allCases) { Text($0.label).tag($0) }
                    }
                    Picker(T("Glass"), selection: $store.settings.glass) {
                        ForEach(GlassStyle.allCases) { Text($0.label).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    themes
                }

                Section {
                    NavigationLink { PasswordsView() } label: { Label(T("Passwords"), systemImage: "key") }
                    NavigationLink { AssistantView() } label: { Label(T("Assistant"), systemImage: "sparkles") }
                    NavigationLink { MacView() } label: { Label(T("Your Mac"), systemImage: "laptopcomputer.and.iphone") }
                    NavigationLink { GesturesView() } label: { Label(T("Gestures"), systemImage: "hand.draw") }
                }

                Section {
                    Toggle(T("Prism Shield"), isOn: $store.settings.shield)
                    if !store.settings.shieldOffHosts.isEmpty {
                        NavigationLink(T("Sites without Shield")) {
                            List {
                                ForEach(store.settings.shieldOffHosts, id: \.self) { Text($0) }
                                    .onDelete { store.settings.shieldOffHosts.remove(atOffsets: $0) }
                            }
                            .navigationTitle(T("Sites without Shield"))
                        }
                    }
                } header: {
                    Text(T("Shield"))
                } footer: {
                    Text(T("Blocks ads and trackers with the same EasyList and uBlock Origin lists as Prism for Mac."))
                }

                Section(T("Browsing")) {
                    Picker(T("Search Engine"), selection: $store.settings.search) {
                        ForEach(SearchEngine.allCases) { Text($0.name).tag($0) }
                    }
                    Toggle(T("Open links from pages in the background"), isOn: $store.settings.openLinksInBackground)
                    Toggle(T("Show Spectrum in the sidebar"), isOn: $store.settings.showSpectrum)
                }

                Section {
                    Button(T("Clear History…"), role: .destructive) { confirmClear = true }
                    Button(T("Clear Website Data"), role: .destructive) {
                        Task { await store.clearWebsiteData(); Toast.show(T("Website data cleared"), symbol: "trash") }
                    }
                } header: {
                    Text(T("Privacy"))
                } footer: {
                    Text(T("History, Spectrum and what Beam learns stay on this iPhone. Private tabs are never saved."))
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
            .confirmationDialog(T("Clear history, Spectrum and what Beam learned?"), isPresented: $confirmClear, titleVisibility: .visible) {
                Button(T("Clear History"), role: .destructive) { store.clearHistory() }
            }
        }
    }

    private var themes: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 12) {
                ForEach(ThemeLibrary.presets) { p in
                    let chosen = p.name == store.settings.themeName
                    Button { store.settings.themeName = p.name } label: {
                        VStack(spacing: 6) {
                            ZStack(alignment: .bottomTrailing) {
                                RoundedRectangle(cornerRadius: 12, style: .continuous)
                                    .fill(LinearGradient(colors: [Color(hex: p.light[1]), Color(hex: p.dark[1])], startPoint: .topLeading, endPoint: .bottomTrailing))
                                Circle().fill(Color(hex: p.light[6])).frame(width: 16, height: 16).padding(6)
                            }
                            .frame(width: 58, height: 58)
                            .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).stroke(chosen ? Color.accentColor : .clear, lineWidth: 2.5))
                            Text(p.name).font(.caption).foregroundStyle(chosen ? .primary : .secondary)
                        }
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(p.name), \(p.note)")
                    .accessibilityAddTraits(chosen ? .isSelected : [])
                }
            }
            .padding(.vertical, 6)
        }
    }
}

/// What the fingers can do, with a switch for each one that can get in the way.
struct GesturesView: View {
    @Environment(BrowserStore.self) private var store

    var body: some View {
        @Bindable var store = store
        Form {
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

/// Name, symbol and colour of a space. Own sign-ins can only be chosen when the space is made.
struct SpaceEditor: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State var space: Space
    let isNew: Bool
    @State private var ownSignIns = false
    @State private var confirmDelete = false

    private let symbols = ["sun.max", "briefcase", "paintpalette", "book", "music.note", "camera", "gamecontroller", "graduationcap",
                           "heart", "leaf", "airplane", "cart", "house", "hammer", "sparkles", "moon.stars", "circle.hexagongrid", "eye.slash"]

    var body: some View {
        NavigationStack {
            Form {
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
                    Section {
                        Toggle(T("Private"), isOn: $space.isPrivate)
                        if !space.isPrivate {
                            Toggle(T("Own sign-ins"), isOn: $ownSignIns)
                        }
                    } footer: {
                        Text(space.isPrivate ? T("Nothing from this space is saved.")
                             : T("With own sign-ins, this space keeps its own cookies and accounts, separate from your other spaces."))
                    }
                } else if space.profile != nil {
                    Section { Label(T("This space has its own sign-ins."), systemImage: "person.crop.circle.badge.checkmark") }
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
                        if isNew {
                            store.addSpace(name: name.isEmpty ? T("Space") : name, symbol: space.symbol, colorHex: space.colorHex,
                                           ownSignIns: ownSignIns, isPrivate: space.isPrivate, making: space.making)
                        } else {
                            var s = space
                            s.name = name.isEmpty ? T("Space") : name
                            store.updateSpace(s)
                        }
                        dismiss()
                    }
                }
            }
            .confirmationDialog(T("Delete this space and its tabs?"), isPresented: $confirmDelete, titleVisibility: .visible) {
                Button(T("Delete Space"), role: .destructive) { store.deleteSpace(space.id); dismiss() }
            }
        }
    }
}
