import QuickLook
import SwiftUI

/// What Prism keeps for you, in one place like Safari's: bookmarks, Reading List, history and page notes.
struct LibraryView: View {
    enum Part: String, CaseIterable, Identifiable {
        case bookmarks, reading, history, notes
        var id: String { rawValue }
        var title: String {
            switch self { case .bookmarks: T("Bookmarks"); case .reading: T("Reading List"); case .history: T("History"); case .notes: T("Notes") }
        }
        var symbol: String {
            switch self { case .bookmarks: "bookmark"; case .reading: "eyeglasses"; case .history: "clock"; case .notes: "note.text" }
        }
        var empty: String {
            switch self { case .bookmarks: T("No bookmarks yet"); case .reading: T("Nothing to read yet"); case .history: T("No history yet"); case .notes: T("No notes yet") }
        }
    }

    @Environment(BrowserStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @AppStorage("library-part") private var part = Part.bookmarks
    @State private var search = ""
    @State private var importing = false
    @State private var file: IdentifiedURL?
    private let library = Library.shared

    var body: some View {
        NavigationStack {
            PrismList {
                switch part {
                case .bookmarks: bookmarks
                case .reading: reading
                case .history: history
                case .notes: notes
                }
            }
            .overlay { if isEmpty { ContentUnavailableView(search.isEmpty ? part.empty : T("Nothing found"), systemImage: part.symbol) } }
            .searchable(text: $search, placement: .navigationBarDrawer(displayMode: .always), prompt: T("Search"))
            .safeAreaInset(edge: .bottom) {
                Picker("", selection: $part) {
                    ForEach(Part.allCases) { Image(systemName: $0.symbol).accessibilityLabel($0.title).tag($0) }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal, 20)
                .padding(.vertical, 10)
                .background(.bar)
            }
            .navigationTitle(part.title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button(T("Done")) { dismiss() } }
                ToolbarItem(placement: .cancellationAction) {
                    if part == .bookmarks {
                        Menu {
                            Button { importing = true } label: { Label(T("Import Bookmarks…"), systemImage: "square.and.arrow.down") }
                            Button(action: export) { Label(T("Export Bookmarks…"), systemImage: "square.and.arrow.up") }.disabled(store.bookmarks.isEmpty)
                        } label: { Image(systemName: "ellipsis.circle") }
                        .accessibilityLabel(T("More"))
                    }
                }
            }
            .fileImporter(isPresented: $importing, allowedContentTypes: [.html]) { result in
                guard case .success(let url) = result else { return }
                let open = url.startAccessingSecurityScopedResource()
                defer { if open { url.stopAccessingSecurityScopedResource() } }
                let count = (try? String(contentsOf: url, encoding: .utf8)).map(store.importBookmarks) ?? 0
                Toast.show(TF("{n} bookmarks added", ["n": "\(count)"]), symbol: "bookmark")
            }
            .sheet(item: $file) { ShareSheet(url: $0.url) }
            .onChange(of: part) { Haptics.tick() }
        }
    }

    private func matches(_ text: String...) -> Bool { search.isEmpty || text.joined(separator: " ").localizedCaseInsensitiveContains(search) }
    private var marks: [Bookmark] { store.bookmarks.filter { matches($0.title, $0.url.absoluteString, $0.folder) } }
    private var visits: [HistoryEntry] { Array(store.history.filter { matches($0.title, $0.url.absoluteString) }.sorted { $0.lastVisit > $1.lastVisit }.prefix(400)) }
    private var written: [(String, PageNote)] { library.notes.filter { matches($0.value.title, $0.value.text, $0.value.url.absoluteString) }.sorted { $0.value.updated > $1.value.updated }.map { ($0.key, $0.value) } }

    private var isEmpty: Bool {
        switch part {
        case .bookmarks: marks.isEmpty
        case .reading: library.reading.allSatisfy { !matches($0.title, $0.url.absoluteString) }
        case .history: visits.isEmpty
        case .notes: written.isEmpty
        }
    }

    private func export() {
        file = PageTools.write(Data(BookmarkFile.write(store.bookmarks).utf8), name: "Prism " + T("Bookmarks"), ext: "html").map(IdentifiedURL.init)
    }

    private func go(_ url: URL) {
        store.openOrSwitch(url)
        BrowserUI.shared.closeSidebar()
        dismiss()
    }

    // MARK: Bookmarks

    @ViewBuilder
    private var bookmarks: some View {
        let shown = marks, folders = [""] + Array(Set(shown.map(\.folder))).filter { !$0.isEmpty }.sorted { $0.localizedCompare($1) == .orderedAscending }
        ForEach(folders, id: \.self) { folder in
            let inside = shown.filter { $0.folder == folder }
            if !inside.isEmpty {
                Section(folder.isEmpty ? T("Bookmarks") : folder) {
                    ForEach(inside) { mark in
                        PageRow(url: mark.url, title: mark.title, detail: mark.url.displayHost, trailing: mark.favorite ? "star.fill" : nil) { go(mark.url) }
                            .swipeActions(edge: .trailing) { Button(role: .destructive) { store.deleteBookmark(mark.id) } label: { Label(T("Delete"), systemImage: "trash") } }
                            .swipeActions(edge: .leading) {
                                Button { mark.favorite ? store.removeFavorite(mark.id) : store.addFavorite(url: mark.url, title: mark.title) } label: {
                                    Label(mark.favorite ? T("Remove from Favorites") : T("Add to Favorites"), systemImage: mark.favorite ? "star.slash" : "star")
                                }
                                .tint(store.theme.accent)
                            }
                    }
                }
            }
        }
    }

    // MARK: Reading List

    @ViewBuilder
    private var reading: some View {
        let unread = library.unread.filter { matches($0.title, $0.url.absoluteString) }, read = library.finished.filter { matches($0.title, $0.url.absoluteString) }
        if !unread.isEmpty { Section(T("Unread")) { ForEach(unread) { item($0) } } }
        if !read.isEmpty {
            Section {
                ForEach(read) { item($0) }
            } header: {
                HStack {
                    Text(T("Read"))
                    Spacer()
                    Button(T("Clear Read")) { withAnimation { library.clearRead() } }.font(.footnote)
                }
            }
        }
    }

    private func item(_ item: ReadItem) -> some View {
        let time = item.minutes > 0 ? " · " + TF("{m} min", ["m": "\(item.minutes)"]) : ""
        return PageRow(url: item.url, title: item.title, detail: item.url.displayHost + time, excerpt: item.excerpt, faded: item.read != nil) {
            library.mark(item.id, read: true)
            go(item.url)
        }
        .swipeActions(edge: .trailing) { Button(role: .destructive) { library.removeReading(item.id) } label: { Label(T("Delete"), systemImage: "trash") } }
        .swipeActions(edge: .leading) {
            Button { withAnimation { library.mark(item.id, read: item.read == nil) } } label: {
                Label(item.read == nil ? T("Mark as Read") : T("Mark as Unread"), systemImage: item.read == nil ? "checkmark" : "circle")
            }
            .tint(store.theme.accent)
        }
    }

    // MARK: History

    @ViewBuilder
    private var history: some View {
        let days = Dictionary(grouping: visits) { Calendar.current.startOfDay(for: $0.lastVisit) }.sorted { $0.key > $1.key }
        ForEach(days, id: \.key) { day, pages in
            Section(Self.name(of: day)) {
                ForEach(pages, id: \.url) { page in
                    PageRow(url: page.url, title: page.title, detail: page.url.displayHost + " · " + page.lastVisit.formatted(date: .omitted, time: .shortened)) { go(page.url) }
                        .swipeActions(edge: .trailing) { Button(role: .destructive) { store.forget(page.url) } label: { Label(T("Delete"), systemImage: "trash") } }
                }
            }
        }
    }

    private static func name(of day: Date) -> String {
        if Calendar.current.isDateInToday(day) { return T("Today") }
        if Calendar.current.isDateInYesterday(day) { return T("Yesterday") }
        return day.formatted(.dateTime.weekday(.wide).day().month(.wide))
    }

    // MARK: Notes

    private var notes: some View {
        ForEach(written, id: \.0) { _, note in
            PageRow(url: note.url, title: note.title, detail: note.url.displayHost, excerpt: note.text) { go(note.url) }
                .swipeActions(edge: .trailing) { Button(role: .destructive) { library.setNote("", url: note.url, title: "") } label: { Label(T("Delete"), systemImage: "trash") } }
        }
    }
}

/// One page in a list. The whole row opens it.
struct PageRow: View {
    @Environment(BrowserStore.self) private var store
    let url: URL
    let title: String
    let detail: String
    var excerpt = ""
    var trailing: String?
    var faded = false
    let open: () -> Void

    var body: some View {
        Button(action: open) {
            HStack(alignment: excerpt.isEmpty ? .center : .top, spacing: 12) {
                FaviconView(url: url, size: 24)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title.isEmpty ? url.displayHost : title).foregroundStyle(faded ? store.theme.secondary : store.theme.text).lineLimit(1)
                    Text(detail).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                    if !excerpt.isEmpty { Text(excerpt).font(.subheadline).foregroundStyle(.secondary).lineLimit(3) }
                }
                Spacer(minLength: 0)
                if let trailing { Image(systemName: trailing).font(.caption).foregroundStyle(.secondary) }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// The note on the page in front. It saves by itself.
struct NoteView: View {
    @Environment(\.dismiss) private var dismiss
    let url: URL
    let title: String
    @State private var text = ""
    @FocusState private var writing: Bool

    var body: some View {
        NavigationStack {
            TextEditor(text: $text)
                .focused($writing)
                .scrollContentBackground(.hidden)
                .padding(.horizontal, 14)
                .navigationTitle(title.isEmpty ? url.displayHost : title)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .confirmationAction) { Button(T("Done")) { dismiss() } }
                    ToolbarItem(placement: .cancellationAction) {
                        if !text.isEmpty { ShareLink(item: text) { Image(systemName: "square.and.arrow.up") }.accessibilityLabel(T("Share")) }
                    }
                }
        }
        .presentationDetents([.medium, .large])
        .presentationBackgroundInteraction(.enabled(upThrough: .medium))
        .prismSheet()
        .onAppear {
            text = Library.shared.note(for: url)?.text ?? ""
            writing = true
        }
        .onDisappear { Library.shared.setNote(text, url: url, title: title) }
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
            PrismList {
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
