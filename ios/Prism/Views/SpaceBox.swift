import SwiftUI

/// The Mac's space header: every space's name shares one glass box beside the pyramid, lit from its left end in the
/// current space's colour. `position` is the space in front, in between while a swipe moves; names and light follow it.
struct SpaceBox: View {
    @Environment(BrowserStore.self) private var store
    let position: CGFloat
    let choose: (Space) -> Void
    let edit: (Space) -> Void
    let create: () -> Void
    @State private var widths: [UUID: CGFloat] = [:]
    @State private var spin = PrismSpin()
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let spaces = store.spaces, at = Int(position.rounded())
        HStack(spacing: 4) {
            PrismLogo(size: 28, spin: spin).padding(.leading, 10)
                .accessibilityHidden(true)
                .onAppear { spin.follow(position, jump: true) }
                .onChange(of: position) { spin.follow(position) }
            GeometryReader { geo in
                HStack(spacing: 4) {
                    ForEach(Array(spaces.enumerated()), id: \.element.id) { i, space in
                        name(space, current: i == at)
                            .opacity(1 - min(1, abs(position - CGFloat(i))) * 0.42)
                            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { widths[space.id] = $0 }
                    }
                }
                .frame(height: geo.size.height)
                .fixedSize()
                .offset(x: -offset(spaces))
            }
            .mask {
                HStack(spacing: 0) {
                    LinearGradient(colors: [.clear, .black], startPoint: .leading, endPoint: .trailing).frame(width: 8)
                    Color.black
                    LinearGradient(colors: [.black, .clear], startPoint: .leading, endPoint: .trailing).frame(width: 40)
                }
            }
            Menu {
                ForEach(spaces) { s in Button { choose(s) } label: { Label(s.name, systemImage: s.symbol) } }
                Divider()
                if let current = spaces[safe: at] { Button { edit(current) } label: { Label(T("Edit Space…"), systemImage: "pencil") } }
                Button(action: create) { Label(T("New Space…"), systemImage: "plus") }
            } label: {
                Image(systemName: "chevron.down").font(.system(size: 13, weight: .semibold)).foregroundStyle(store.theme.secondary)
                    .frame(width: 40, height: 48).contentShape(Rectangle())
            }
            .accessibilityLabel(T("Spaces"))
        }
        .frame(height: 48)
        .background { SpaceLight(position: position, colors: spaces.map { UIColor(hex: $0.colorHex) }).padding(-12).allowsHitTesting(false) }
        .contentShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .highPriorityGesture(
            DragGesture(minimumDistance: 14).onEnded { v in
                let w = v.translation.width
                guard abs(w) > 40, abs(w) > abs(v.translation.height), let next = store.spaces[safe: at + (w < 0 ? 1 : -1)] else { return }
                choose(next)
            }
        )
        .accessibilityElement(children: .contain)
    }

    private func name(_ space: Space, current: Bool) -> some View {
        Button { if current { edit(space) } else { choose(space) } } label: {
            HStack(spacing: 7) {
                Image(systemName: space.symbol).font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(current ? AnyShapeStyle(OKLCH.ink(space.colorHex, dark: scheme == .dark)) : AnyShapeStyle(store.theme.secondary))
                Text(space.name).font(.system(size: 17, weight: current ? .semibold : .medium))
                    .foregroundStyle(current ? store.theme.text : store.theme.secondary)
            }
            .padding(.horizontal, 8)
            .frame(height: 48)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(current ? .isSelected : [])
    }

    /// How far the row of names has moved, sliding between two names while a swipe is under way.
    private func offset(_ spaces: [Space]) -> CGFloat {
        let clamped = min(max(position, 0), CGFloat(max(0, spaces.count - 1))), whole = Int(clamped)
        let start = spaces.prefix(whole).reduce(0) { $0 + (widths[$1.id] ?? 90) + 4 }
        return start + (clamped - CGFloat(whole)) * ((spaces[safe: whole].flatMap { widths[$0.id] } ?? 90) + 4)
    }
}

/// The light in the box. Each space is a lamp: at rest on the left end, coming in from the right, leaving to the left.
private struct SpaceLight: View, Animatable {
    var position: CGFloat
    let colors: [UIColor]
    @Environment(\.colorScheme) private var scheme

    var animatableData: CGFloat {
        get { position }
        set { position = newValue }
    }

    var body: some View {
        Canvas { ctx, size in
            let box = CGRect(origin: .zero, size: size).insetBy(dx: 12, dy: 12), dark = scheme == .dark
            let shape = Path(roundedRect: box, cornerRadius: 16, style: .continuous)
            // A Prizma glass box: white glass, lit along the top and darker along the bottom instead of a flat outline.
            ctx.fill(shape, with: .color(PrismGlassInk.cap(dark).opacity(dark ? 1 : 0.7)))
            ctx.stroke(shape, with: .linearGradient(
                Gradient(stops: [.init(color: PrismGlassInk.hi(dark), location: 0), .init(color: PrismGlassInk.hi(dark).opacity(0.25), location: 0.3),
                                 .init(color: .clear, location: 0.55), .init(color: PrismGlassInk.lo(dark), location: 1)]),
                startPoint: CGPoint(x: box.midX, y: box.minY), endPoint: CGPoint(x: box.midX, y: box.maxY)), lineWidth: 0.75)
            for (i, color) in colors.enumerated() {
                let p = CGFloat(i) - position
                guard p > -1, p < 1 else { continue }
                let strength = Double(p >= 0 ? min(1, (1 - p) / 0.16) : 1 + p)
                let center = CGPoint(x: box.minX + box.width * (p >= 0 ? p * 1.94 : p * 0.85), y: box.midY)
                func lamp(_ c: inout GraphicsContext) {
                    // An ellipse almost twice as wide as the box, so the colour runs out just before the right end.
                    c.translateBy(x: center.x, y: center.y)
                    c.scaleBy(x: box.width * 0.94 / 100, y: (box.height / 2 + 60) / 100)
                    c.fill(Path(CGRect(x: -100, y: -100, width: 200, height: 200)), with: .radialGradient(Self.gradient(color, dark: dark), center: .zero, startRadius: 0, endRadius: 100))
                }
                // The glow round the lit edge: two wider, fainter strokes instead of a blur, which cost a full pass on every
                // frame of a swipe between spaces.
                for (line, alpha) in [(9.0, 0.22), (5.0, 0.4)] {
                    ctx.drawLayer { c in
                        c.opacity = strength * (dark ? 0.9 : 0.6) * alpha
                        c.clip(to: shape.strokedPath(StrokeStyle(lineWidth: line)))
                        lamp(&c)
                    }
                }
                ctx.drawLayer { c in
                    c.opacity = strength * (dark ? 0.24 : 0.18)
                    c.clip(to: shape)
                    lamp(&c)
                }
                ctx.drawLayer { c in
                    c.opacity = strength
                    c.clip(to: shape.strokedPath(StrokeStyle(lineWidth: 1.8)))
                    lamp(&c)
                }
            }
        }
    }

    private static func gradient(_ color: UIColor, dark: Bool) -> Gradient {
        let base = OKLCH(color), keep = dark ? 0.58 : 0.94
        let core = OKLCH(l: base.l * keep + (1 - keep), c: base.c * keep, h: base.h)
        return Gradient(stops: [
            .init(color: core.color, location: 0), .init(color: base.color, location: 0.26),
            .init(color: OKLCH(l: base.l, c: base.c, h: base.h + 30).color.opacity(0.75), location: 0.56),
            .init(color: OKLCH(l: base.l, c: base.c, h: base.h + 42).color.opacity(0), location: 1),
        ])
    }
}
