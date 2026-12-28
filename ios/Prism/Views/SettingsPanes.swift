import SwiftUI

/// A Settings row as on the Mac: a round coloured badge with the symbol, then the name.
struct SettingsBadge: View {
    let title: String
    let symbol: String
    let color: Color

    var body: some View {
        Label {
            Text(title)
        } icon: {
            Image(systemName: symbol)
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(.white)
                .frame(width: 29, height: 29)
                .background(LinearGradient(colors: [color.mix(with: .white, by: 0.18), color], startPoint: .top, endPoint: .bottom), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                .overlay { PrismEdgeLine(shape: RoundedRectangle(cornerRadius: 8, style: .continuous), strength: 0.7) }
        }
    }
}

// MARK: - Appearance

/// Settings → Appearance: the Mac's Görünüm pane for the phone. Everything changes live, the preview on top included.
struct AppearanceSettings: View {
    @Environment(BrowserStore.self) private var store

    var body: some View {
        @Bindable var store = store
        Form {
            Section { GlassPreview().listRowInsets(EdgeInsets()) }

            Section(T("Appearance")) {
                Picker(T("Appearance"), selection: $store.settings.appearance) {
                    ForEach(Appearance.allCases) { Text($0.label).tag($0) }
                }
                .pickerStyle(.segmented)
                .labelsHidden()
            }

            Section(T("Theme")) {
                ThemeStrip()
                VStack(alignment: .leading, spacing: 10) {
                    Text(T("Accent Colour"))
                    AccentStrip()
                }
                .padding(.vertical, 4)
            }

            Section {
                Picker(T("Glass"), selection: $store.settings.glass) {
                    ForEach(GlassStyle.allCases) { Text($0.label).tag($0) }
                }
                .pickerStyle(.segmented)
                VStack(alignment: .leading, spacing: 4) {
                    Slider(value: $store.settings.glassLevel, in: 0...1) { Text(T("Glass")) } minimumValueLabel: {
                        Image(systemName: "circle.dotted").foregroundStyle(.secondary)
                    } maximumValueLabel: {
                        Image(systemName: "circle.fill").foregroundStyle(.secondary)
                    }
                    HStack { Text(T("Clearer")); Spacer(); Text(T("More solid")) }.font(.caption).foregroundStyle(.secondary)
                }
            } header: {
                Text(T("Glass"))
            } footer: {
                Text(T("Clear lets more of the page show through the sidebar. Tinted adds the theme's colour and the open site's light."))
            }

            Section {
                VStack(alignment: .leading, spacing: 4) {
                    Slider(value: $store.settings.pageLight, in: 0...1) { Text(T("Page light")) } minimumValueLabel: {
                        Image(systemName: "sun.min").foregroundStyle(.secondary)
                    } maximumValueLabel: {
                        Image(systemName: "sun.max.fill").foregroundStyle(.secondary)
                    }
                }
                Toggle(T("Spectral light on the edges"), isOn: $store.settings.spectralEdges)
            } header: {
                Text(T("Page light"))
            } footer: {
                Text(T("The open site's colour lights the sidebar, as on the Mac. A sweep of spectrum runs round the glass when the sidebar or Beam opens."))
            }
        }
        .navigationTitle(T("Appearance"))
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// A small sidebar over something colourful, made the same way as the real one, so the sliders show what they do.
private struct GlassPreview: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let s = store.settings, dark = scheme == .dark, tinted = s.glass == .tinted
        let shape = UnevenRoundedRectangle(bottomTrailingRadius: 22, topTrailingRadius: 22, style: .continuous)
        let veil = dark ? Color(hex: "#14161c").mix(with: store.theme.sidebar, by: 0.55) : Color(hex: "#fbfbfe").mix(with: store.theme.sidebar, by: 0.42)
        let amount = tinted ? 0.34 + s.glassLevel * 0.5 : 0.14 + s.glassLevel * 0.42
        let light = store.theme.accent, level = s.pageLight * (tinted ? 1 : 0.6)
        ZStack(alignment: .leading) {
            // A stand-in page: colour and lines for the glass to show.
            LinearGradient(colors: [Color(hex: "#ff8fb1"), Color(hex: "#ffc46b"), Color(hex: "#6cb8ff")], startPoint: .topLeading, endPoint: .bottomTrailing)
                .overlay(alignment: .topTrailing) {
                    VStack(alignment: .leading, spacing: 8) {
                        ForEach(0..<6, id: \.self) { i in Capsule().fill(.white.opacity(0.75)).frame(width: CGFloat(150 - i * 14), height: 8) }
                    }
                    .padding(22)
                }
            ZStack {
                shape.fill(veil.opacity(min(0.94, amount)))
                if tinted { shape.fill(store.theme.sidebar.opacity(0.35)) }
                shape.fill(EllipticalGradient(colors: [light.opacity(0.7 * level), .clear], center: UnitPoint(x: 0.3, y: 0), startRadiusFraction: 0, endRadiusFraction: 0.75))
                VStack(alignment: .leading, spacing: 9) {
                    Capsule().fill(.primary.opacity(0.75)).frame(width: 70, height: 9)
                    RoundedRectangle(cornerRadius: 9, style: .continuous).frame(height: 26).foregroundStyle(.clear).prismEdge(RoundedRectangle(cornerRadius: 9, style: .continuous))
                    ForEach(0..<3, id: \.self) { i in
                        Capsule().fill(.primary.opacity(i == 0 ? 0.7 : 0.4)).frame(width: CGFloat(90 - i * 12), height: 7).padding(.leading, 4)
                    }
                    Spacer()
                }
                .padding(14)
            }
            .frame(width: 150)
            .prismGlass(in: shape, style: .tinted, tint: tinted ? store.theme.sidebar.opacity(0.3) : nil, edge: false)
            .overlay { PrismEdgeLine(shape: shape) }
        }
        .frame(height: 170)
        .clipped()
        .animation(.easeOut(duration: 0.2), value: store.settings)
        .accessibilityHidden(true)
    }
}

/// The twelve themes of the Mac app.
struct ThemeStrip: View {
    @Environment(BrowserStore.self) private var store

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 12) {
                ForEach(ThemeLibrary.presets) { p in
                    let chosen = p.name == store.settings.themeName
                    Button { withAnimation(.snappy) { store.settings.themeName = p.name } } label: {
                        VStack(spacing: 6) {
                            ZStack(alignment: .bottomTrailing) {
                                RoundedRectangle(cornerRadius: 12, style: .continuous)
                                    .fill(LinearGradient(colors: [Color(hex: p.light[1]), Color(hex: p.dark[1])], startPoint: .topLeading, endPoint: .bottomTrailing))
                                Circle().fill(Color(hex: p.light[6])).frame(width: 16, height: 16).padding(6)
                            }
                            .frame(width: 58, height: 58)
                            .overlay { PrismEdgeLine(shape: RoundedRectangle(cornerRadius: 12, style: .continuous)) }
                            .overlay {
                                RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(store.theme.accent, lineWidth: 2.5).padding(-4).opacity(chosen ? 1 : 0)
                            }
                            .scaleEffect(chosen ? 1 : 0.94)
                            Text(p.name).font(.caption).foregroundStyle(chosen ? .primary : .secondary)
                        }
                    }
                    .buttonStyle(PrismPress(scale: 0.9))
                    .accessibilityLabel("\(p.name), \(p.note)")
                    .accessibilityAddTraits(chosen ? .isSelected : [])
                }
            }
            .padding(.vertical, 8)
            .padding(.horizontal, 4)
        }
    }
}

/// The theme's own accent first, then the accents of the other themes.
private struct AccentStrip: View {
    @Environment(BrowserStore.self) private var store

    var body: some View {
        let own = ThemeLibrary.preset(named: store.settings.themeName).light[6]
        let others = SpaceColors.all.filter { $0.lowercased() != own.lowercased() }
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 12) {
                swatch(nil, own)
                ForEach(others, id: \.self) { swatch($0, $0) }
            }
            .padding(6)
        }
    }

    private func swatch(_ value: String?, _ shown: String) -> some View {
        let chosen = store.settings.accentHex?.lowercased() == value?.lowercased()
        return Button { withAnimation(.snappy) { store.settings.accentHex = value } } label: {
            Circle().fill(Color(hex: shown)).frame(width: 30, height: 30)
                .overlay { PrismEdgeLine(shape: Circle()) }
                .overlay { Circle().strokeBorder(.primary.opacity(0.55), lineWidth: 2).padding(-5).opacity(chosen ? 1 : 0) }
                .overlay { if value == nil { Image(systemName: "paintpalette.fill").font(.system(size: 11)).foregroundStyle(.white) } }
        }
        .buttonStyle(PrismPress(scale: 0.85))
        .accessibilityLabel(value == nil ? T("Theme's colour") : shown)
        .accessibilityAddTraits(chosen ? .isSelected : [])
    }
}

// MARK: - Tabs

struct TabsSettings: View {
    @Environment(BrowserStore.self) private var store

    var body: some View {
        @Bindable var store = store
        Form {
            Section {
                Picker(T("Close Tabs"), selection: $store.settings.closeTabs) {
                    ForEach(AutoClose.allCases) { Text($0.label).tag($0) }
                }
            } footer: {
                Text(T("Tabs you haven't looked at for this long close by themselves. Pinned tabs stay. Closed tabs can be reopened from the … menu."))
            }
            Section {
                Stepper(value: $store.settings.awakeTabs, in: 2...12) {
                    LabeledContent(T("Pages kept awake"), value: "\(store.settings.awakeTabs)")
                }
            } footer: {
                Text(T("Older tabs sleep to save memory and battery. They keep their history and wake when you open them."))
            }
            Section {
                Toggle(T("Open links from pages in the background"), isOn: $store.settings.openLinksInBackground)
            }
        }
        .navigationTitle(T("Tabs"))
        .navigationBarTitleDisplayMode(.inline)
    }
}

// MARK: - Start page

struct StartPageSettings: View {
    @Environment(BrowserStore.self) private var store

    var body: some View {
        @Bindable var store = store
        Form {
            Section {
                Toggle(T("Favorites"), isOn: $store.settings.startFavorites)
                Toggle(T("Frequently Visited"), isOn: $store.settings.startFrequent)
            } footer: {
                Text(T("The glass pyramid and the search field are always there."))
            }
        }
        .navigationTitle(T("Start Page"))
        .navigationBarTitleDisplayMode(.inline)
    }
}

// MARK: - Shield and site settings

struct ShieldSettings: View {
    @Environment(BrowserStore.self) private var store

    var body: some View {
        @Bindable var store = store
        Form {
            Section {
                Toggle(T("Prism Shield"), isOn: $store.settings.shield)
            } footer: {
                Text(T("Blocks ads and trackers with the same EasyList and uBlock Origin lists as Prism for Mac."))
            }
            Section(T("Sites without Shield")) {
                if store.settings.shieldOffHosts.isEmpty {
                    Text(T("None")).foregroundStyle(.secondary)
                }
                ForEach(store.settings.shieldOffHosts, id: \.self) { Text($0) }
                    .onDelete { store.settings.shieldOffHosts.remove(atOffsets: $0) }
            }
        }
        .navigationTitle(T("Shield"))
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct SiteSettings: View {
    @Environment(BrowserStore.self) private var store

    var body: some View {
        let sites = store.settings.zoom.keys.sorted()
        Form {
            Section {
                if sites.isEmpty { Text(T("None")).foregroundStyle(.secondary) }
                ForEach(sites, id: \.self) { host in
                    LabeledContent(host, value: "\(Int(((store.settings.zoom[host] ?? 1) * 100).rounded())) %")
                }
                .onDelete { offsets in for i in offsets { store.settings.zoom[sites[i]] = nil } }
            } header: {
                Text(T("Text Size"))
            } footer: {
                Text(T("Swipe a site to the left to put its text back to normal."))
            }
        }
        .navigationTitle(T("Website Settings"))
        .navigationBarTitleDisplayMode(.inline)
    }
}

// MARK: - Privacy

struct PrivacySettings: View {
    @Environment(BrowserStore.self) private var store
    @State private var confirmClear = false

    var body: some View {
        Form {
            Section {
                Button(T("Clear History…"), role: .destructive) { confirmClear = true }
                Button(T("Clear Website Data"), role: .destructive) {
                    Task { await store.clearWebsiteData(); Toast.show(T("Website data cleared"), symbol: "trash") }
                }
            } footer: {
                Text(T("History and Spectrum stay on this iPhone and the Mac you connect. What Beam learns stays here. Private tabs are never saved."))
            }
        }
        .navigationTitle(T("Privacy"))
        .navigationBarTitleDisplayMode(.inline)
        .confirmationDialog(T("Clear history, Spectrum and what Beam learned?"), isPresented: $confirmClear, titleVisibility: .visible) {
            Button(T("Clear History"), role: .destructive) { store.clearHistory() }
        } message: {
            if MacDirect.shared.sharesHistory { Text(T("History is cleared on your Mac too.")) }
        }
    }
}

// MARK: - Accessibility

struct AccessibilitySettings: View {
    @Environment(BrowserStore.self) private var store

    var body: some View {
        @Bindable var store = store
        Form {
            Section {
                Picker(T("Motion"), selection: $store.settings.motion) {
                    ForEach(MotionLevel.allCases) { Text($0.label).tag($0) }
                }
                .pickerStyle(.segmented)
            } header: {
                Text(T("Motion"))
            } footer: {
                Text(T("Calm uses short fades instead of springs, and no spectral light. Reduce Motion in iOS Settings does the same."))
            }
            Section {
                Toggle(T("Haptics"), isOn: $store.settings.haptics)
            }
        }
        .navigationTitle(T("Accessibility"))
        .navigationBarTitleDisplayMode(.inline)
    }
}
