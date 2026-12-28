import QuickLook
import SwiftUI

/// Every bookmark, by folder, shared with the Mac when it is connected.
struct BookmarksView: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var search = ""

    var body: some View {
        let shown = store.bookmarks.filter { search.isEmpty || "\($0.title) \($0.url.absoluteString) \($0.folder)".localizedCaseInsensitiveContains(search) }
        let folders = [""] + Array(Set(shown.map(\.folder))).filter { !$0.isEmpty }.sorted { $0.localizedCompare($1) == .orderedAscending }
        NavigationStack {
            List {
                ForEach(folders, id: \.self) { folder in
                    let marks = shown.filter { $0.folder == folder }
                    if !marks.isEmpty {
                        Section(folder.isEmpty ? T("Bookmarks") : folder) { ForEach(marks) { row($0) } }
                    }
                }
            }
            .overlay {
                if shown.isEmpty { ContentUnavailableView(search.isEmpty ? T("No bookmarks yet") : T("Nothing found"), systemImage: "bookmark") }
            }
            .searchable(text: $search, prompt: T("Search bookmarks"))
            .navigationTitle(T("Bookmarks"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(T("Done")) { dismiss() } } }
        }
    }

    private func row(_ mark: Bookmark) -> some View {
        Button {
            store.openOrSwitch(mark.url)
            BrowserUI.shared.closeSidebar()
            dismiss()
        } label: {
            HStack(spacing: 12) {
                FaviconView(url: mark.url, size: 24)
                VStack(alignment: .leading, spacing: 1) {
                    Text(mark.title.isEmpty ? mark.url.displayHost : mark.title).foregroundStyle(store.theme.text)
                    Text(mark.url.displayHost).font(.caption).foregroundStyle(.secondary)
                }
                .lineLimit(1)
                Spacer(minLength: 0)
                if mark.favorite { Image(systemName: "star.fill").font(.caption).foregroundStyle(.secondary).accessibilityLabel(T("Favorites")) }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .swipeActions(edge: .trailing) { Button(role: .destructive) { store.deleteBookmark(mark.id) } label: { Label(T("Delete"), systemImage: "trash") } }
        .swipeActions(edge: .leading) {
            Button { mark.favorite ? store.removeFavorite(mark.id) : store.addFavorite(url: mark.url, title: mark.title) } label: {
                Label(mark.favorite ? T("Remove from Favorites") : T("Add to Favorites"), systemImage: mark.favorite ? "star.slash" : "star")
            }
            .tint(store.theme.accent)
        }
    }
}

/// Files pages gave you. They live in Files → On My iPhone → Prism → Downloads.
struct DownloadsView: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var files: [File] = []
    @State private var open: URL?

    struct File: Identifiable {
        let url: URL, size: Int, date: Date
        var id: URL { url }
    }

    var body: some View {
        NavigationStack {
            List {
                ForEach(files) { file in
                    Button { open = file.url } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "doc").font(.system(size: 20)).foregroundStyle(store.theme.accent).frame(width: 28)
                            VStack(alignment: .leading, spacing: 1) {
                                Text(file.url.lastPathComponent).foregroundStyle(store.theme.text).lineLimit(1).truncationMode(.middle)
                                Text("\(Int64(file.size).formatted(.byteCount(style: .file))) · \(file.date.formatted(.relative(presentation: .named)))").font(.caption).foregroundStyle(.secondary)
                            }
                            Spacer(minLength: 0)
                        }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .contextMenu { ShareLink(item: file.url) { Label(T("Share"), systemImage: "square.and.arrow.up") } }
                }
                .onDelete { rows in
                    for i in rows { try? FileManager.default.removeItem(at: files[i].url) }
                    files.remove(atOffsets: rows)
                }
            }
            .overlay { if files.isEmpty { ContentUnavailableView(T("No downloads yet"), systemImage: "arrow.down.to.line") } }
            .quickLookPreview($open)
            .navigationTitle(T("Downloads"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(T("Done")) { dismiss() } } }
            .onAppear(perform: load)
        }
    }

    private func load() {
        let keys: [URLResourceKey] = [.fileSizeKey, .contentModificationDateKey]
        let found = (try? FileManager.default.contentsOfDirectory(at: Downloads.folder, includingPropertiesForKeys: keys, options: .skipsHiddenFiles)) ?? []
        files = found.map { url in
            let v = try? url.resourceValues(forKeys: Set(keys))
            return File(url: url, size: v?.fileSize ?? 0, date: v?.contentModificationDate ?? .distantPast)
        }
        .sorted { $0.date > $1.date }
    }
}
