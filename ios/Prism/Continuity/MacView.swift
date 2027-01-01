import AVFoundation
import SwiftUI
import VisionKit

/// Settings → Your Mac: scan the Mac's code once, and see what comes over from then on.
struct MacView: View {
    @Environment(BrowserStore.self) private var store
    @State private var picking = false
    @State private var scanning = false
    private let direct = MacDirect.shared

    var body: some View {
        @Bindable var store = store
        let mac = store.mac
        PrismForm {
            if mac.connected {
                Section {
                    LabeledContent(T("Last sync")) {
                        if mac.busy { ProgressView() } else { Text(mac.lastSync?.formatted(.relative(presentation: .named)) ?? T("Not yet")) }
                    }
                    ForEach(mac.devices) { device in
                        LabeledContent(device.name) { Text(device.tabs.count == 1 ? T("1 tab") : TF("{n} tabs", ["n": "\(device.tabs.count)"])) }
                    }
                    Button(T("Sync Now")) { Task { await mac.sync() } }.disabled(mac.busy)
                    Button(T("Disconnect"), role: .destructive) { Task { await mac.disconnect() } }
                } footer: { connectedNote(mac) }
                if mac.linkedName != nil { kinds(mac) }
                if mac.problem == .notAllowed { Section { allowButton } }
                if mac.problem == .unreachable { Section { Button(T("Pick the Folder Again")) { picking = true } } }
                if mac.linkedName == nil || mac.problem == .unknownLink { Section { scanButton(mac) } }
            } else {
                Section {
                    step(1, T("On your Mac, open Prism's Settings → General → Imports and press Show Code next to Connect iPhone."))
                    step(2, T("Scan the code. From then on the two sync by themselves on the same Wi-Fi."))
                    scanButton(mac)
                } footer: {
                    if let trouble = trouble(mac.problem) { Text(trouble).foregroundStyle(.red) } else { Text(privacy) }
                }
                if mac.problem == .notAllowed { Section { allowButton } }
            }
            if !mac.usesFolder {
                Section {
                    Button(T("Use iCloud Drive Too…")) { picking = true }
                } footer: {
                    if mac.problem == .notPrism { Text(T("Prism's folder isn't there. Pick iCloud Drive → Prism → Sync.")).foregroundStyle(.red) }
                    else { Text(T("Syncs away from home as well. Turn on Sync with iCloud in Prism on your Mac, then pick iCloud Drive → Prism → Sync here.")) }
                }
            }
            Section {
                Toggle(T("Handoff"), isOn: $store.settings.handoff)
            } footer: {
                Text(T("The page you're on shows in your Mac's Dock, and opens there in its default browser."))
            }
        }
        .navigationTitle(T("Your Mac"))
        .navigationBarTitleDisplayMode(.inline)
        .fileImporter(isPresented: $picking, allowedContentTypes: [.folder]) { result in
            if case .success(let url) = result { Task { await store.mac.connect(url) } }
        }
        .sheet(isPresented: $scanning) {
            CodeScanner { link in
                scanning = false
                Task { await store.mac.connect(link) }
            }
        }
    }

    private var privacy: String { T("They sync straight with each other, encrypted. Private tabs are never shared.") }

    /// Bookmarks and tabs always sync; the rest each has a switch.
    @ViewBuilder
    private func kinds(_ mac: MacSync) -> some View {
        Section {
            ForEach(MacDirect.Kind.allCases.filter { !$0.secret }) { toggle($0) }
        } header: { Text(T("Also Sync")) } footer: {
            if direct.outdated { Text(T("Update Prism on your Mac to sync these.")).foregroundStyle(.red) }
        }
        Section {
            let secrets = MacDirect.Kind.allCases.filter(\.secret), off = secrets.filter { !direct.kinds.contains($0) }
            if off.count > 1 {
                Button(T("Turn All On")) { Task { await direct.set(off, on: true) } }.accessibilityIdentifier("sync-all-secrets")
            }
            ForEach(secrets) { toggle($0) }
        } header: { Text(T("Passwords and Sign-ins")) } footer: {
            if direct.older { Text(T("Update Prism on your Mac to sync these.")).foregroundStyle(.red) }
            else if direct.asking { Text(T("These start once you approve them on your Mac. It is asking now.")) }
            else if direct.declined { Text(T("This wasn't approved on your Mac. Turn it on again when you're at it.")).foregroundStyle(.red) }
            else { Text(T("They go only from one device to the other, encrypted, never through iCloud. A site you're signed in to on one device opens signed in on the other; a few sites may still ask again.")) }
        }
    }

    private func toggle(_ kind: MacDirect.Kind) -> some View {
        Toggle(isOn: Binding(get: { direct.kinds.contains(kind) }, set: { on in Task { await direct.set(kind, on: on) } })) {
            Label(Self.name(kind), systemImage: Self.symbol(kind))
        }
        .accessibilityIdentifier("sync-" + kind.rawValue)
    }

    private static func name(_ kind: MacDirect.Kind) -> String {
        switch kind {
        case .passwords: T("Passwords")
        case .cards: T("Cards and Contacts")
        case .passkeys: T("Passkeys")
        case .signins: T("Site Sign-ins")
        case .spaces: T("Spaces")
        case .history: T("History")
        case .reading: T("Reading List")
        case .notes: T("Notes")
        case .boards: T("Boards")
        case .spectrum: "Spectrum"
        }
    }

    private static func symbol(_ kind: MacDirect.Kind) -> String {
        switch kind {
        case .passwords: "key"
        case .cards: "creditcard"
        case .passkeys: "person.badge.key"
        case .signins: "person.crop.circle.badge.checkmark"
        case .spaces: "square.stack.3d.up"
        case .history: "clock"
        case .reading: "eyeglasses"
        case .notes: "note.text"
        case .boards: "square.grid.2x2"
        case .spectrum: "chart.bar.xaxis"
        }
    }

    private func trouble(_ problem: MacSync.Problem?) -> String? {
        switch problem {
        case .away: T("Couldn't reach your Mac. Check that both are on the same Wi-Fi and the code is still showing.")
        case .notAllowed: T("iOS isn't letting Prism look for your Mac. Turn on Local Network for Prism.")
        case .unknownLink: T("That code has run out. Show a new one on your Mac.")
        case .unreachable: T("The folder can't be reached. Check that iCloud Drive is on, or pick it again.")
        case .notPrism, nil: nil
        }
    }

    @ViewBuilder
    private func connectedNote(_ mac: MacSync) -> some View {
        switch mac.problem {
        case .away: Text(T("Your Mac isn't on this Wi-Fi, or Prism isn't open there. It syncs by itself when it is."))
        case .unknownLink: Text(T("Your Mac no longer knows this iPhone. Scan its code again.")).foregroundStyle(.red)
        case let problem: if let text = trouble(problem) { Text(text).foregroundStyle(.red) } else { Text(privacy) }
        }
    }

    private func scanButton(_ mac: MacSync) -> some View {
        Button { scanning = true } label: {
            HStack {
                Label(T("Scan the Code"), systemImage: "qrcode.viewfinder").fontWeight(.semibold)
                Spacer()
                if mac.linking { ProgressView() }
            }
        }
        .disabled(mac.linking)
        .accessibilityIdentifier("mac-scan")
    }

    private var allowButton: some View {
        Button(T("Open iPhone Settings")) {
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        }
    }

    private func step(_ n: Int, _ text: String) -> some View {
        Label { Text(text) } icon: { Image(systemName: "\(n).circle.fill").foregroundStyle(store.theme.accent) }
    }
}

/// The camera, looking only for the code Prism shows on the Mac.
private struct CodeScanner: View {
    let found: (MacLink) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var ready: Bool?

    var body: some View {
        NavigationStack {
            Group {
                switch ready {
                case true: Camera(found: found).ignoresSafeArea()
                case false:
                    ContentUnavailableView(T("Prism can't use the camera"), systemImage: "qrcode.viewfinder",
                                           description: Text(T("Point the iPhone's own Camera app at the code instead, and open it in Prism.")))
                default: Color.clear
                }
            }
            .navigationTitle(T("Scan the Code"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(T("Cancel")) { dismiss() } } }
        }
        .task { ready = DataScannerViewController.isSupported ? await AVCaptureDevice.requestAccess(for: .video) : false }
    }

    private struct Camera: UIViewControllerRepresentable {
        let found: (MacLink) -> Void

        func makeUIViewController(context: Context) -> DataScannerViewController {
            let camera = DataScannerViewController(recognizedDataTypes: [.barcode(symbologies: [.qr])], qualityLevel: .balanced, isHighlightingEnabled: true)
            camera.delegate = context.coordinator
            return camera
        }

        func updateUIViewController(_ camera: DataScannerViewController, context: Context) {
            if !camera.isScanning { try? camera.startScanning() }
        }

        static func dismantleUIViewController(_ camera: DataScannerViewController, coordinator: Coordinator) { camera.stopScanning() }

        func makeCoordinator() -> Coordinator { Coordinator(found: found) }

        final class Coordinator: NSObject, DataScannerViewControllerDelegate {
            private var found: ((MacLink) -> Void)?
            init(found: @escaping (MacLink) -> Void) { self.found = found }

            func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) {
                for case .barcode(let code) in addedItems {
                    guard let text = code.payloadStringValue, let url = URL(string: text), let link = MacLink(code: url), let found else { continue }
                    self.found = nil
                    Haptics.tick()
                    found(link)
                }
            }
        }
    }
}
