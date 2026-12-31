import SwiftUI
import WebKit

/// Shared by the layer over the page and the panel in the bar's place while a page tool is on.
@MainActor
@Observable
final class PageToolState {
    let tool: PageTool
    let session: TabSession
    var pixels: PixelMap?
    var point: CGPoint?
    var color: RGB?
    var font: FontInfo?
    var image: FoundImage?
    var imageName = ""
    var box: CGRect?
    var busy = false
    var missed = false

    init(tool: PageTool, session: TabSession) {
        self.tool = tool
        self.session = session
    }

    func start() async {
        guard tool == .color, let shot = await session.snapshot(full: true) else { return }
        pixels = PixelMap(shot)
    }

    func pick(at p: CGPoint, in size: CGSize) {
        guard let pixels, size.width > 0, size.height > 0 else { return }
        point = CGPoint(x: min(max(p.x, 0), size.width - 1), y: min(max(p.y, 0), size.height - 1))
        color = pixels.color(x: Int(point!.x / size.width * CGFloat(pixels.width)), y: Int(point!.y / size.height * CGFloat(pixels.height)))
    }

    func tap(at p: CGPoint) async {
        guard !busy, let wv = session.webView else { return }
        busy = true
        missed = false
        defer { busy = false }
        if tool == .fonts {
            font = await PageTools.font(at: p, in: wv)
            box = font.map { PageTools.viewRect($0.box.rect, in: wv) }
            missed = font == nil
        } else {
            image = nil
            let pick = await PageTools.picture(at: p, in: wv)
            box = pick.map { PageTools.viewRect($0.box.rect, in: wv) }
            guard let pick else { missed = true; return }
            imageName = PageTools.clean(pick.alt, or: PageTools.fileName(wv))
            image = await PageTools.biggest(of: pick, in: wv)
            missed = image == nil
        }
    }
}

/// Lies over the page while a tool is on. The page holds still under it, so what you point at doesn't move.
struct PageToolLayer: View {
    let state: PageToolState

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .topLeading) {
                if state.tool == .color {
                    if let shot = state.pixels?.image {
                        Image(uiImage: shot).resizable().frame(width: geo.size.width, height: geo.size.height)
                    }
                } else {
                    Color.black.opacity(0.001)
                }
                if let box = state.box {
                    RoundedRectangle(cornerRadius: 6, style: .continuous)
                        .strokeBorder(Color.accentColor, lineWidth: 2.5)
                        .frame(width: max(box.width, 8) + 8, height: max(box.height, 8) + 8)
                        .offset(x: box.minX - 4, y: box.minY - 4)
                        .allowsHitTesting(false)
                }
                if let p = state.point, let pixels = state.pixels, let color = state.color {
                    Loupe(pixels: pixels, point: p, size: geo.size, color: color)
                        // Above the finger, or below it near the top of the page.
                        .position(x: min(max(p.x, 62), geo.size.width - 62), y: p.y > 150 ? p.y - 92 : p.y + 92)
                        .allowsHitTesting(false)
                }
            }
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { v in if state.tool == .color { state.pick(at: v.location, in: geo.size) } }
                    .onEnded { v in
                        if state.tool == .color { state.pick(at: v.location, in: geo.size) } else { Task { await state.tap(at: v.location) } }
                    }
            )
        }
        .clipped()
        .task { await state.start() }
    }
}

/// An 11 × 11 pixel magnifier with the picked pixel in the middle.
private struct Loupe: View {
    let pixels: PixelMap
    let point: CGPoint
    let size: CGSize
    let color: RGB

    var body: some View {
        let cx = Int(point.x / size.width * CGFloat(pixels.width)), cy = Int(point.y / size.height * CGFloat(pixels.height))
        Canvas { ctx, area in
            let cell = area.width / 11
            for row in 0..<11 {
                for col in 0..<11 {
                    let r = CGRect(x: CGFloat(col) * cell, y: CGFloat(row) * cell, width: cell + 0.5, height: cell + 0.5)
                    ctx.fill(Path(r), with: .color(Color(pixels.color(x: cx + col - 5, y: cy + row - 5))))
                }
            }
            ctx.stroke(Path(CGRect(x: 5 * cell, y: 5 * cell, width: cell, height: cell)), with: .color(.white), lineWidth: 2)
        }
        .frame(width: 110, height: 110)
        .clipShape(Circle())
        .overlay(Circle().strokeBorder(Color(color), lineWidth: 7))
        .overlay(Circle().strokeBorder(.white, lineWidth: 1.5))
        .shadow(color: .black.opacity(0.3), radius: 12, y: 4)
    }
}

extension Color {
    init(_ c: RGB) { self.init(.sRGB, red: Double(c.r) / 255, green: Double(c.g) / 255, blue: Double(c.b) / 255) }
}

/// Stands where the bar is while a tool is on: what to do first, then the result.
struct PageToolPanel: View {
    @Environment(BrowserStore.self) private var store
    let state: PageToolState

    var body: some View {
        HStack(alignment: .center, spacing: 12) {
            content.frame(maxWidth: .infinity, alignment: .leading)
            Button { store.pageTool = nil } label: {
                Image(systemName: "xmark").font(.system(size: 15, weight: .semibold)).frame(width: 36, height: 36).contentShape(Circle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(T("Done"))
        }
        .foregroundStyle(store.theme.text)
        .padding(.leading, 16)
        .padding(.trailing, 8)
        .padding(.vertical, 10)
        .prismGlass(in: RoundedRectangle(cornerRadius: 26, style: .continuous), style: store.settings.glass)
        .padding(.horizontal, 12)
        .padding(.bottom, 4)
        .animation(.snappy(duration: 0.25), value: state.busy)
    }

    @ViewBuilder
    private var content: some View {
        if state.tool == .color, let c = state.color, let text = PageTools.formats(c) {
            HStack(spacing: 12) {
                RoundedRectangle(cornerRadius: 10, style: .continuous).fill(Color(c)).frame(width: 40, height: 40)
                    .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous).strokeBorder(.primary.opacity(0.15)))
                VStack(alignment: .leading, spacing: 6) {
                    copyText(text.hex, font: .headline.monospaced())
                    HStack(spacing: 14) {
                        copyText(text.rgb, font: .caption.monospaced())
                        copyText(text.oklch, font: .caption.monospaced())
                    }
                    .foregroundStyle(store.theme.secondary)
                }
                Spacer(minLength: 0)
                Button { Boards.shared.add(.init(kind: .color, text: text.hex, url: state.session.url)) } label: { Image(systemName: "square.grid.2x2").frame(width: 40, height: 40).contentShape(Rectangle()) }
                    .buttonStyle(.plain)
                    .accessibilityLabel(T("Add to Board"))
            }
        } else if state.tool == .fonts, let f = state.font {
            VStack(alignment: .leading, spacing: 3) {
                Text(f.family).font(.headline).lineLimit(1)
                Text("\(f.weight)\(f.italic ? " " + T("Italic") : "") · \(f.size.trimmed)/\(f.lineHeight.trimmed) px\(f.letterSpacing == 0 ? "" : " · \(f.letterSpacing.trimmed) px")")
                    .font(.caption.monospacedDigit())
                Text(f.color).font(.caption.monospaced())
                Button(T("Copy CSS")) { copy(f.css) }.font(.subheadline.weight(.semibold)).padding(.top, 3)
            }
        } else if state.tool == .image, let found = state.image {
            HStack(spacing: 12) {
                Image(uiImage: found.image).resizable().scaledToFill().frame(width: 52, height: 52)
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                VStack(alignment: .leading, spacing: 5) {
                    Text(verbatim: "\(found.width) × \(found.height)").font(.headline.monospacedDigit())
                    HStack(spacing: 16) {
                        Button(T("Save to Photos")) {
                            Task {
                                let ok = await PageTools.saveToPhotos(found.data)
                                Toast.show(ok ? T("Saved to Photos") : T("Couldn't save. Allow Photos access in Settings."), symbol: ok ? "checkmark" : "exclamationmark.triangle")
                                if ok { store.pageTool = nil }
                            }
                        }
                        Button(T("Board")) {
                            Boards.shared.addPicture(found.data, size: CGSize(width: found.width, height: found.height), ext: found.fileExtension, from: state.session.url)
                            store.pageTool = nil
                        }
                        Button(T("Share")) {
                            store.sharedFile = PageTools.write(found.data, name: state.imageName, ext: found.fileExtension)
                        }
                    }
                    .font(.subheadline.weight(.semibold))
                }
            }
        } else if state.busy {
            HStack(spacing: 10) {
                ProgressView()
                Text(state.tool == .image ? T("Looking for the biggest version…") : T("Reading…")).font(.subheadline)
            }
        } else {
            Text(state.missed ? missedText : hint).font(.subheadline.weight(.medium)).fixedSize(horizontal: false, vertical: true)
        }
    }

    private var hint: String {
        switch state.tool {
        case .color: T("Drag over the page to pick a color")
        case .fonts: T("Tap any text to see its font")
        case .image: T("Tap a picture to save its biggest version")
        }
    }

    private var missedText: String {
        state.tool == .fonts ? T("No text there. Tap another spot.") : T("No picture found there. Tap another one.")
    }

    private func copyText(_ s: String, font: Font) -> some View {
        Button { copy(s) } label: { Text(verbatim: s).font(font).lineLimit(1).minimumScaleFactor(0.7) }
            .buttonStyle(.plain)
            .accessibilityHint(T("Copy"))
    }

    private func copy(_ s: String) {
        UIPasteboard.general.string = s
        Toast.show(T("Copied"), symbol: "doc.on.doc")
    }
}

/// The system share sheet for a file Prism just made.
struct ShareSheet: UIViewControllerRepresentable {
    let url: URL
    func makeUIViewController(context: Context) -> UIActivityViewController { UIActivityViewController(activityItems: [url], applicationActivities: nil) }
    func updateUIViewController(_ vc: UIActivityViewController, context: Context) {}
}
