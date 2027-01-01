import SwiftUI
import UniformTypeIdentifiers

/// The iPhone's own passwords, cards, bookmarks and history: iOS lets no app read them, but it exports them to a file.
struct SafariImportView: View {
    @Environment(BrowserStore.self) private var store
    @State private var picking = false
    @State private var busy = false
    @State private var found: SafariExport.Found?
    @State private var files: [URL] = []

    var body: some View {
        PrismForm {
            Section {
                step(1, T("Open iPhone Settings → Apps → Safari and tap Export, near History and Website Data."))
                step(2, T("Leave everything on and save the file to Files."))
                step(3, T("Come back here and choose it."))
                Button { picking = true } label: {
                    HStack {
                        Label(T("Choose the File"), systemImage: "doc.zipper").fontWeight(.semibold)
                        Spacer()
                        if busy { ProgressView() }
                    }
                }
                .disabled(busy)
                .accessibilityIdentifier("safari-import")
            } footer: { Text(T("Passwords, cards, bookmarks and history come in and stay on this iPhone. Apple leaves passkeys and open sign-ins out of the file.")) }
            if let found {
                Section(T("Brought in")) {
                    LabeledContent(T("Passwords")) { Text("\(found.passwords)") }
                    LabeledContent(T("Cards")) { Text("\(found.cards)") }
                    LabeledContent(T("Bookmarks")) { Text("\(found.bookmarks)") }
                    LabeledContent(T("History")) { Text("\(found.history)") }
                }
                if !files.isEmpty {
                    Section {
                        Button(T("Delete the File"), role: .destructive) { deleteFiles() }
                    } footer: { Text(T("Anyone who opens this file can read your passwords, so don't keep it.")) }
                }
            }
        }
        .navigationTitle(T("Import from Safari"))
        .navigationBarTitleDisplayMode(.inline)
        .fileImporter(isPresented: $picking, allowedContentTypes: [.zip, .commaSeparatedText, .json, .html], allowsMultipleSelection: true) { result in
            if case .success(let urls) = result { Task { await bringIn(urls) } }
        }
    }

    private func bringIn(_ urls: [URL]) async {
        busy = true
        defer { busy = false }
        let read = await Task.detached { () -> [(name: String, data: Data)] in
            urls.compactMap { url in
                let ok = url.startAccessingSecurityScopedResource()
                defer { if ok { url.stopAccessingSecurityScopedResource() } }
                return (try? Data(contentsOf: url)).map { (url.lastPathComponent, $0) }
            }
        }.value
        let result = SafariExport.bringIn(read, store: store)
        guard result != SafariExport.Found() else { Toast.show(T("Nothing new in this file"), symbol: "doc"); return }
        files = urls
        withAnimation { found = result }
        Haptics.tick()
    }

    private func deleteFiles() {
        files.removeAll { url in
            let ok = url.startAccessingSecurityScopedResource()
            defer { if ok { url.stopAccessingSecurityScopedResource() } }
            return (try? FileManager.default.removeItem(at: url)) != nil
        }
        Toast.show(files.isEmpty ? T("File deleted") : T("Couldn't delete it. Delete it in the Files app."), symbol: files.isEmpty ? "trash" : "exclamationmark.triangle")
    }

    private func step(_ n: Int, _ text: String) -> some View {
        Label { Text(text) } icon: { Image(systemName: "\(n).circle.fill").foregroundStyle(store.theme.accent) }
    }
}
