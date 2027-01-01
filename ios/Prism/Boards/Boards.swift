import CryptoKit
import Observation
import SwiftUI

/// Boards: pictures, colours, links and notes gathered while browsing, as on the Mac. They stay on this iPhone and on
/// the linked Mac (MacDirect), which also brings palettes and fonts.
struct Board: Codable, Identifiable, Hashable {
    struct Item: Codable, Identifiable, Hashable {
        enum Kind: String, Codable { case image, color, link, note, palette, font }
        /// The Mac's ids are lowercase, so these are too.
        var id = UUID().uuidString.lowercased()
        var kind: Kind
        /// The colour's hex, the link's title, the font's name or the note itself.
        var text = ""
        /// Where a picture came from, or where a link goes.
        var url: URL?
        /// The picture's file and its height for a width of 1.
        var file: String?
        var shape: Double = 1
        var added = Date()
        var colors: [String]?
        /// The picture's fingerprint, the same on both devices, and the tile as the Mac sent it.
        var pic: String?
        var record: String?
    }
    var id = UUID().uuidString.lowercased()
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

    private init() {
        guard persist else { return }
        all = Persistence.load([Board].self, "boards.json") ?? []
        // Until 0.6 these were written in capitals.
        for b in all.indices {
            all[b].id = all[b].id.lowercased()
            for i in all[b].items.indices { all[b].items[i].id = all[b].items[i].id.lowercased() }
        }
    }

    private func save(fromMac: Bool = false) {
        guard persist else { return }
        Persistence.save(all, "boards.json")
        if !fromMac { MacDirect.shared.changed() }
    }

    @discardableResult
    func create(_ name: String) -> String {
        let board = Board(name: name.trimmingCharacters(in: .whitespaces).isEmpty ? T("Board") : name)
        all.insert(board, at: 0)
        save()
        return board.id
    }

    func rename(_ id: String, to name: String) {
        guard let i = all.firstIndex(where: { $0.id == id }), !name.trimmingCharacters(in: .whitespaces).isEmpty else { return }
        all[i].name = name
        save()
    }

    func delete(_ id: String) {
        guard let i = all.firstIndex(where: { $0.id == id }) else { return }
        MacDirect.shared.deleted("items", all[i].items.map { ["board": id, "id": $0.id] })
        MacDirect.shared.deleted("boards", [["id": id]])
        let gone = all.remove(at: i)
        for item in gone.items { removeFile(item) }
        save()
    }

    /// Into the board used last, which comes to the front; the first save makes one.
    func add(_ item: Board.Item, to id: String? = nil) {
        if all.isEmpty { create(T("My Board")) }
        let i = id.flatMap { id in all.firstIndex { $0.id == id } } ?? 0
        all[i].items.insert(item, at: 0)
        let board = all.remove(at: i)
        all.insert(board, at: 0)
        save()
        Haptics.soften()
        Toast.show(TF("Added to {name}", ["name": board.name]), symbol: "square.grid.2x2")
    }

    func addPicture(_ data: Data, size: CGSize, ext: String, from url: URL?, to id: String? = nil) {
        let file = UUID().uuidString + "." + ext
        guard (try? data.write(to: Self.folder.appending(path: file), options: .atomic)) != nil else { return }
        add(.init(kind: .image, url: url, file: file, shape: size.width > 0 ? size.height / size.width : 1, pic: Self.print(of: data)), to: id)
    }

    func remove(_ item: String, from board: String) {
        guard let b = all.firstIndex(where: { $0.id == board }), let i = all[b].items.firstIndex(where: { $0.id == item }) else { return }
        MacDirect.shared.deleted("items", [["board": board, "id": item]])
        removeFile(all[b].items.remove(at: i))
        save()
    }

    // MARK: With the Mac

    /// What src/references.cjs calls a picture's sha.
    nonisolated private static func print(of data: Data) -> String { SHA256.hash(data: data).prefix(16).map { String(format: "%02x", $0) }.joined() }

    var hasPictures: Bool { all.contains { $0.items.contains { $0.file != nil } } }

    /// Pictures whose file is here, by fingerprint.
    var pictures: [String: Board.Item] {
        Dictionary(all.flatMap(\.items).filter { $0.kind == .image && $0.file != nil }.compactMap { item in item.pic.map { ($0, item) } }, uniquingKeysWith: { a, _ in a })
    }

    /// Fingerprints of pictures whose file hasn't come over yet.
    var missing: [String] { Array(Set(all.flatMap(\.items).filter { $0.kind == .image && $0.file == nil }.compactMap(\.pic))) }

    /// Pictures saved before 0.6 get their fingerprint once.
    func fingerprint() async {
        let files = Set(all.flatMap(\.items).filter { $0.kind == .image && $0.pic == nil }.compactMap(\.file))
        guard !files.isEmpty else { return }
        let folder = Self.folder
        let prints = await Task.detached { files.reduce(into: [String: String]()) { out, file in out[file] = (try? Data(contentsOf: folder.appending(path: file))).map(Self.print) } }.value
        for b in all.indices { for i in all[b].items.indices { if let file = all[b].items[i].file, all[b].items[i].pic == nil { all[b].items[i].pic = prints[file] } } }
        save(fromMac: true)
    }

    func received(_ data: Data, ext: String, pic: String) {
        let file = pic + "." + ext
        guard (try? data.write(to: Self.folder.appending(path: file), options: .atomic)) != nil else { return }
        for b in all.indices { for i in all[b].items.indices where all[b].items[i].pic == pic && all[b].items[i].file == nil { all[b].items[i].file = file } }
        save(fromMac: true)
    }

    func takeBoards(_ rows: [MacDirect.Row], gone: Set<String>) {
        for board in all where gone.contains(board.id) { all.removeAll { $0.id == board.id }; board.items.forEach(removeFile) }
        for row in rows {
            guard let id = row["id"] as? String, let name = row["name"] as? String else { continue }
            if let i = all.firstIndex(where: { $0.id == id }) { all[i].name = name } else { all.append(Board(id: id, name: name)) }
        }
        save(fromMac: true)
    }

    /// `gone` holds "board/tile".
    func takeItems(_ rows: [MacDirect.Row], gone: Set<String>) {
        var dropped: [Board.Item] = []
        for b in all.indices {
            let board = all[b].id
            dropped += all[b].items.filter { gone.contains(board + "/" + $0.id) }
            all[b].items.removeAll { gone.contains(board + "/" + $0.id) }
        }
        for (board, list) in Dictionary(grouping: rows, by: { $0["board"] as? String ?? "" }) {
            guard let b = all.firstIndex(where: { $0.id == board }) else { continue }
            for var item in list.compactMap(Board.Item.init(row:)) {
                if let i = all[b].items.firstIndex(where: { $0.id == item.id }) {
                    if all[b].items[i].pic == item.pic { item.file = all[b].items[i].file }
                    all[b].items[i] = item
                } else { all[b].items.append(item) }
            }
            all[b].items.sort { $0.added > $1.added }
        }
        dropped.forEach(removeFile)
        save(fromMac: true)
    }

    /// Two tiles can show the same file; it goes with the last one.
    private func removeFile(_ item: Board.Item) {
        guard let file = item.file, !all.contains(where: { $0.items.contains { $0.file == file } }) else { return }
        try? FileManager.default.removeItem(at: Self.folder.appending(path: file))
    }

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
            PrismList {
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
            .navigationDestination(for: String.self) { BoardView(id: $0) }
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
    let id: String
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
        case .palette: 0.7
        case .font: 0.62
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
        case .color, .note, .palette, .font: copy(item)
        }
    }

    private func visit(_ item: Board.Item) {
        guard let url = item.url else { return }
        store.open(url, newTab: true)
        BrowserUI.shared.boards = false
        BrowserUI.shared.closeSidebar()
    }

    private func copy(_ item: Board.Item) {
        UIPasteboard.general.string = item.colors?.joined(separator: " ") ?? item.text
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
                .task(id: [item.id, item.file]) { image = await Boards.shared.picture(item) }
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
        case .palette:
            HStack(spacing: 0) { ForEach(Array((item.colors ?? []).enumerated()), id: \.offset) { Color(hex: $1) } }
                .accessibilityLabel((item.colors ?? []).joined(separator: " "))
        case .font:
            store.theme.surface.overlay(alignment: small ? .center : .topLeading) {
                VStack(alignment: .leading, spacing: 6) {
                    // The font itself when iOS has it.
                    Text("Aa").font(.custom(item.text, size: small ? 16 : 34))
                    if !small { Text(item.text).font(.caption).foregroundStyle(.secondary).lineLimit(1) }
                }
                .foregroundStyle(store.theme.text)
                .padding(small ? 4 : 14)
            }
        case .note:
            store.theme.accent.opacity(0.14).overlay(alignment: .topLeading) {
                Text(item.text).font(small ? .system(size: 6) : .subheadline).foregroundStyle(store.theme.text).multilineTextAlignment(.leading).padding(small ? 4 : 14)
            }
        }
    }
}
