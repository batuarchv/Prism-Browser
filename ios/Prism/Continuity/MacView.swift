import SwiftUI

/// Settings → Your Mac: point at the folder the Mac shares, and see what came over.
struct MacView: View {
    @Environment(BrowserStore.self) private var store
    @State private var picking = false

    var body: some View {
        @Bindable var store = store
        let mac = store.mac
        Form {
            if mac.connected {
                Section {
                    LabeledContent(T("Last sync")) {
                        if mac.busy { ProgressView() } else { Text(mac.lastSync?.formatted(.relative(presentation: .named)) ?? T("Not yet")) }
                    }
                    ForEach(mac.devices) { device in
                        LabeledContent(device.name) { Text(TF("{n} tabs", ["n": "\(device.tabs.count)"])) }
                    }
                    Button(T("Sync Now")) { Task { await mac.sync() } }.disabled(mac.busy)
                    Button(T("Disconnect"), role: .destructive) { Task { await mac.disconnect() } }
                } footer: {
                    if mac.problem != nil { Text(T("The folder can't be reached. Check that iCloud Drive is on, or pick it again.")).foregroundStyle(.red) }
                    else { Text(T("Bookmarks and open tabs. Private tabs, passwords and history are never shared.")) }
                }
                if mac.problem != nil { Section { Button(T("Pick the Folder Again")) { picking = true } } }
            } else {
                Section {
                    step(1, T("On your Mac, open Prism's Settings → Imports → iCloud and turn on Sync with iCloud."))
                    step(2, T("Here, pick iCloud Drive → Prism → Sync."))
                    Button(T("Pick the Folder")) { picking = true }.fontWeight(.semibold)
                } footer: {
                    if mac.problem == .notPrism { Text(T("Prism's folder isn't there. Pick iCloud Drive → Prism → Sync.")).foregroundStyle(.red) }
                    else { Text(T("Bookmarks and open tabs. Private tabs, passwords and history are never shared.")) }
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
    }

    private func step(_ n: Int, _ text: String) -> some View {
        Label { Text(text) } icon: { Image(systemName: "\(n).circle.fill").foregroundStyle(store.theme.accent) }
    }
}
