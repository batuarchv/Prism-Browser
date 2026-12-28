import Observation
import SwiftUI

/// Boards: pictures, colours, links and notes gathered while browsing, as on the Mac. They stay on this iPhone.
struct Board: Codable, Identifiable, Hashable {
    struct Item: Codable, Identifiable, Hashable {
        enum Kind: String, Codable { case image, color, link, note }
        var id = UUID()
        var kind: Kind
        /// The colour's hex, the link's title or the note itself.
        var text = ""
        /// Where a picture came from, or where a link goes.
        var url: URL?
        /// The picture's file and its height for a width of 1.
        var file: String?
        var shape: Double = 1
        var added = Date()
    }
    var id = UUID()
    var name: String
    var items: [Item] = []
}

@MainActor
@Observable
final class Boards {
    static let shared = Boards()
    private(set) var all: [Board] = []
    @ObservationIgnored private let persist = LaunchOptions.screenshotScene == nil
    @ObservationIgnored private let thumbnails = NSCache<NSString, UIImage>()

    private static let folder: URL = {
        let dir = Persistence.folder.appending(path: "Boards", directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }()

    private init() { if persist { all = Persistence.load([Board].self, "boards.json") ?? [] } }
    private func save() { if persist { Persistence.save(all, "boards.json") } }

    @discardableResult
    func create(_ name: String) -> UUID {
        let board = Board(name: name.trimmingCharacters(in: .whitespaces).isEmpty ? T("Board") : name)
        all.insert(board, at: 0)
        save()
        return board.id
    }

    func rename(_ id: UUID, to name: String) {
        guard let i = all.firstIndex(where: { $0.id == id }), !name.trimmingCharacters(in: .whitespaces).isEmpty else { return }
        all[i].name = name
        save()
    }

    func delete(_ id: UUID) {
        guard let i = all.firstIndex(where: { $0.id == id }) else { return }
        for item in all[i].items { removeFile(item) }
        all.remove(at: i)
        save()
    }

    /// Into the board used last, which comes to the front; the first save makes one.
    func add(_ item: Board.Item, to id: UUID? = nil) {
        if all.isEmpty { create(T("My Board")) }
        let i = id.flatMap { id in all.firstIndex { $0.id == id } } ?? 0
        all[i].items.insert(item, at: 0)
        let board = all.remove(at: i)
        all.insert(board, at: 0)
        save()
        Haptics.soften()
        Toast.show(TF("Added to {name}", ["name": board.name]), symbol: "square.grid.2x2")
    }

    func addPicture(_ data: Data, size: CGSize, ext: String, from url: URL?, to id: UUID? = nil) {
        let file = UUID().uuidString + "." + ext
        guard (try? data.write(to: Self.folder.appending(path: file), options: .atomic)) != nil else { return }
        add(.init(kind: .image, url: url, file: file, shape: size.width > 0 ? size.height / size.width : 1), to: id)
    }

    func remove(_ item: UUID, from board: UUID) {
        guard let b = all.firstIndex(where: { $0.id == board }), let i = all[b].items.firstIndex(where: { $0.id == item }) else { return }
        removeFile(all[b].items[i])
        all[b].items.remove(at: i)
        save()
    }

    private func removeFile(_ item: Board.Item) { if let url = Self.file(item) { try? FileManager.default.removeItem(at: url) } }

    static func file(_ item: Board.Item) -> URL? { item.file.map { folder.appending(path: $0) } }

    func ready(_ item: Board.Item) -> UIImage? { item.file.flatMap { thumbnails.object(forKey: $0 as NSString) } }

    /// A picture at the size a board shows it; the full file stays on disk.
    func picture(_ item: Board.Item) async -> UIImage? {
        if let known = ready(item) { return known }
        guard let url = Self.file(item), let name = item.file else { return nil }
        let shape = item.shape
        let image = await Task.detached(priority: .userInitiated) { UIImage(contentsOfFile: url.path(percentEncoded: false))?.preparingThumbnail(of: CGSize(width: 600, height: 600 * shape)) }.value
        if let image { thumbnails.setObject(image, forKey: name as NSString) }
        return image
    }
}

/// Every board, newest use first.
struct BoardsView: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var naming = false
    @State private var name = ""
    private let boards = Boards.shared

    var body: some View {
        NavigationStack {
            List {
                ForEach(boards.all) { board in
                    NavigationLink(value: board.id) {
                        HStack(spacing: 14) {
                            HStack(spacing: 3) {
                                ForEach(board.items.prefix(3)) { BoardTile(item: $0, small: true).frame(width: 40, height: 52).clipShape(RoundedRectangle(cornerRadius: 9, style: .continuous)) }
                            }
                            Text(board.name).lineLimit(1)
                            Spacer(minLength: 0)
                            Text("\(board.items.count)").foregroundStyle(.secondary).monospacedDigit()
                        }
                    }
                }
                .onDelete { rows in for id in rows.map({ boards.all[$0].id }) { boards.delete(id) } }
            }
            .overlay {
                if boards.all.isEmpty {
                    ContentUnavailableView(T("No boards yet"), systemImage: "square.grid.2x2", description: Text(T("Save pictures, colors and links from the … menu.")))
                }
            }
            .navigationDestination(for: UUID.self) { BoardView(id: $0) }
            .navigationTitle(T("Boards"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button(T("Done")) { dismiss() } }
                ToolbarItem(placement: .primaryAction) { Button { name = ""; naming = true } label: { Image(systemName: "plus") }.accessibilityLabel(T("New Board")) }
            }
            .alert(T("New Board"), isPresented: $naming) {
                TextField(T("Name"), text: $name)
                Button(T("Create")) { boards.create(name) }
                Button(T("Cancel"), role: .cancel) {}
            }
        }
    }
}

/// One board as a wall: two columns (more on an iPad), each picture at its own height.
struct BoardView: View {
    @Environment(BrowserStore.self) private var store
    let id: UUID
    @State private var renaming = false
    @State private var writing = false
    @State private var text = ""
    @State private var file: IdentifiedURL?
    private let boards = Boards.shared

    var body: some View {
        let board = boards.all.first { $0.id == id }
        GeometryReader { geo in
            ScrollView {
                if let board { wall(board, width: geo.size.width) }
            }
        }
        .overlay { if board?.items.isEmpty == true { ContentUnavailableView(T("Nothing here yet"), systemImage: "square.grid.2x2") } }
        .background(store.theme.canvas.ignoresSafeArea())
        .navigationTitle(board?.name ?? "")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            Menu {
                Button { text = ""; writing = true } label: { Label(T("Add Note"), systemImage: "note.text.badge.plus") }
                Button { text = board?.name ?? ""; renaming = true } label: { Label(T("Rename"), systemImage: "pencil") }
                Button { if let board { export(board) } } label: { Label(T("Share as Picture"), systemImage: "square.and.arrow.up") }.disabled(board?.items.isEmpty != false)
            } label: { Image(systemName: "ellipsis.circle") }
            .accessibilityLabel(T("More"))
        }
        .alert(T("Rename"), isPresented: $renaming) {
            TextField(T("Name"), text: $text)
            Button(T("Save")) { boards.rename(id, to: text) }
            Button(T("Cancel"), role: .cancel) {}
        }
        .alert(T("Add Note"), isPresented: $writing) {
            TextField(T("Note"), text: $text, axis: .vertical)
            Button(T("Save")) { if !text.isEmpty { boards.add(.init(kind: .note, text: text), to: id) } }
            Button(T("Cancel"), role: .cancel) {}
        }
        .sheet(item: $file) { ShareSheet(url: $0.url) }
    }

    private func wall(_ board: Board, width: CGFloat) -> some View {
        let count = max(2, Int(width / 220)), gap: CGFloat = 10, each = (width - 24 - gap * CGFloat(count - 1)) / CGFloat(count)
        return HStack(alignment: .top, spacing: gap) {
            ForEach(Array(Self.columns(board.items, count).enumerated()), id: \.offset) { _, items in
                VStack(spacing: gap) {
                    ForEach(items) { item in
                        Button { open(item) } label: {
                            BoardTile(item: item)
                                .frame(width: each, height: each * Self.height(item))
                                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                                .contentShape(.contextMenuPreview, RoundedRectangle(cornerRadius: 18, style: .continuous))
                        }
                        .buttonStyle(.plain)
                        .contextMenu { menu(item) }
                    }
                }
            }
        }
        .padding(12)
    }

    private static func height(_ item: Board.Item) -> CGFloat {
        switch item.kind {
        case .image: min(2.4, max(0.45, item.shape))
        case .color: 1.1
        case .link: 0.62
        case .note: min(1.6, 0.4 + CGFloat(item.text.count) / 130)
        }
    }

    /// Each item goes to the shortest column, so the wall stays even.
    private static func columns(_ items: [Board.Item], _ count: Int) -> [[Board.Item]] {
        var out = Array(repeating: [Board.Item](), count: count), heights = Array(repeating: CGFloat(0), count: count)
        for item in items {
            let i = heights.indices.min { heights[$0] < heights[$1] } ?? 0
            out[i].append(item)
            heights[i] += height(item) + 0.05
        }
        return out
    }

    private func open(_ item: Board.Item) {
        switch item.kind {
        case .image: file = Boards.file(item).map(IdentifiedURL.init)
        case .link: visit(item)
        case .color, .note: copy(item)
        }
    }

    private func visit(_ item: Board.Item) {
        guard let url = item.url else { return }
        store.open(url, newTab: true)
        BrowserUI.shared.boards = false
        BrowserUI.shared.closeSidebar()
    }

    private func copy(_ item: Board.Item) {
        UIPasteboard.general.string = item.text
        Toast.show(T("Copied"), symbol: "doc.on.doc")
    }

    @ViewBuilder
    private func menu(_ item: Board.Item) -> some View {
        if item.url != nil { Button { visit(item) } label: { Label(item.kind == .link ? T("Open in New Tab") : T("Open the Page It Came From"), systemImage: "arrow.up.right") } }
        if let url = Boards.file(item) { ShareLink(item: url) { Label(T("Share"), systemImage: "square.and.arrow.up") } } else {
            Button { copy(item) } label: { Label(T("Copy"), systemImage: "doc.on.doc") }
        }
        Button(role: .destructive) { withAnimation(.snappy) { boards.remove(item.id, from: id) } } label: { Label(T("Delete"), systemImage: "trash") }
    }

    private func export(_ board: Board) {
        Task {
            for item in board.items where item.kind == .image { _ = await boards.picture(item) }
            let renderer = ImageRenderer(content: wall(board, width: 900).frame(width: 900).background(store.theme.canvas).environment(store))
            renderer.scale = 2
            guard let data = renderer.uiImage?.jpegData(compressionQuality: 0.92) else { Toast.show(T("Couldn't make the picture"), symbol: "exclamationmark.triangle"); return }
            file = PageTools.write(data, name: PageTools.clean(board.name, or: "Prism"), ext: "jpg").map(IdentifiedURL.init)
        }
    }
}

struct BoardTile: View {
    @Environment(BrowserStore.self) private var store
    let item: Board.Item
    var small = false
    @State private var image: UIImage?

    var body: some View {
        switch item.kind {
        case .image:
            store.theme.surface
                .overlay { if let shown = image ?? Boards.shared.ready(item) { Image(uiImage: shown).resizable().scaledToFill() } }
                .clipped()
                .task(id: item.id) { image = await Boards.shared.picture(item) }
                .accessibilityLabel(T("Image"))
        case .color:
            Color(hex: item.text).overlay(alignment: .bottomLeading) {
                if !small {
                    Text(item.text.uppercased()).font(.footnote.weight(.semibold).monospaced()).padding(.horizontal, 10).padding(.vertical, 5)
                        .background(.regularMaterial, in: Capsule()).padding(10)
                }
            }
        case .link:
            store.theme.surface.overlay(alignment: small ? .center : .topLeading) {
                VStack(alignment: .leading, spacing: 8) {
                    FaviconView(url: item.url, size: small ? 20 : 26)
                    if !small {
                        Text(item.text).font(.subheadline.weight(.semibold)).foregroundStyle(store.theme.text).lineLimit(2)
                        Text(item.url?.displayHost ?? "").font(.caption).foregroundStyle(.secondary).lineLimit(1)
                    }
                }
                .multilineTextAlignment(.leading)
                .padding(small ? 4 : 14)
            }
        case .note:
            store.theme.accent.opacity(0.14).overlay(alignment: .topLeading) {
                Text(item.text).font(small ? .system(size: 6) : .subheadline).foregroundStyle(store.theme.text).multilineTextAlignment(.leading).padding(small ? 4 : 14)
            }
        }
    }
}
