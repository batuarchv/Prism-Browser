import SwiftUI

/// Where a moment of the day sits on the ribbon. As on the Mac, pauses of ten minutes or more shrink to a short break,
/// so the ribbon is about the time really spent.
struct BandMap {
    private struct Part { let gap: Bool; let x0, x1, t0, t1: Double }
    private var parts: [Part] = []
    private static let pause = 600_000.0, share = 0.022

    init?(_ day: SpectrumDay) {
        guard let first = day.segments.first else { return nil }
        var pieces: [(Double, Double)] = []
        var from = first.from, to = first.to
        for s in day.segments.dropFirst() {
            if s.from - to >= Self.pause { pieces.append((from, to)); from = s.from }
            to = max(to, s.to)
        }
        let quiet = day.now - to >= Self.pause
        pieces.append((from, quiet ? to : day.now))
        let breaks = Double(pieces.count - 1 + (quiet ? 1 : 0))
        let live = pieces.reduce(0) { $0 + max(1, $1.1 - $1.0) }
        let scale = max(0.05, 1 - breaks * Self.share) / live
        var x = 0.0
        for (i, piece) in pieces.enumerated() {
            if i > 0 {
                parts.append(Part(gap: true, x0: x, x1: x + Self.share, t0: pieces[i - 1].1, t1: piece.0))
                x += Self.share
            }
            let w = max(1, piece.1 - piece.0) * scale
            parts.append(Part(gap: false, x0: x, x1: x + w, t0: piece.0, t1: piece.1))
            x += w
        }
        if quiet { parts.append(Part(gap: true, x0: x, x1: 1, t0: to, t1: day.now)) }
    }

    func x(of time: Double) -> Double {
        for p in parts where time <= p.t1 { return p.gap ? p.x0 : p.x0 + (p.x1 - p.x0) * max(0, (time - p.t0) / max(1, p.t1 - p.t0)) }
        return 1
    }

    func time(at x: Double) -> Double {
        for p in parts where x <= p.x1 { return p.gap ? p.t0 : p.t0 + (p.t1 - p.t0) * max(0, (x - p.x0) / max(1e-9, p.x1 - p.x0)) }
        return parts.last?.t1 ?? 0
    }

    /// The day's light from left to right: sites melt into each other, breaks are see-through.
    func gradient(_ day: SpectrumDay) -> Gradient {
        let blend = 0.004
        var marks: [(Double, [(Color, Double)])] = day.segments.map { s in
            let a = x(of: s.from), b = max(x(of: s.to), a + 0.006), c = SpectrumLight.site(s.host, kind: s.kind)
            return (a, [(c, a + blend), (c, max(a + blend, b - blend))])
        }
        marks += parts.filter(\.gap).map { ($0.x0, [(.clear, $0.x0), (.clear, $0.x1)]) }
        var last = 0.0
        let stops = marks.sorted { $0.0 < $1.0 }.flatMap(\.1).map { color, at -> Gradient.Stop in
            last = min(1, max(last, at))
            return Gradient.Stop(color: color, location: last)
        }
        return Gradient(stops: stops)
    }
}

/// The ribbon at the foot of the sidebar. Slide a finger along it to look back through the day; tap it for the whole card.
struct SpectrumBand: View {
    @Environment(BrowserStore.self) private var store
    let day: SpectrumDay
    let focus: FocusTimer?
    let open: () -> Void
    @State private var scrub: Double?
    @State private var lastHost = ""

    var body: some View {
        let map = BandMap(day)
        VStack(spacing: 8) {
            if let scrub, let map { glance(at: map.time(at: scrub)) }
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    if let map {
                        let light = LinearGradient(gradient: map.gradient(day), startPoint: .leading, endPoint: .trailing)
                        Capsule().fill(light).blur(radius: 6).opacity(0.45)
                        Capsule().fill(light).frame(height: scrub == nil ? 4 : 9)
                    } else {
                        Capsule().fill(.primary.opacity(0.1)).frame(height: 4)
                    }
                    if let focus {
                        TimelineView(.periodic(from: .now, by: 10)) { _ in
                            Capsule()
                                .fill(LinearGradient(colors: [.white.opacity(0), .white.opacity(0.95)], startPoint: .leading, endPoint: .trailing))
                                .frame(width: max(6, geo.size.width * focus.progress), height: 5)
                                .overlay(alignment: .trailing) { bead }
                        }
                    } else if scrub == nil, map != nil {
                        bead.offset(x: geo.size.width - 5)
                    }
                    if let scrub {
                        Capsule().fill(store.theme.text).frame(width: 2.5, height: 20).offset(x: geo.size.width * scrub - 1.25)
                    }
                }
                .frame(maxHeight: .infinity)
                .contentShape(Rectangle())
                .onTapGesture(perform: open)
                .gesture(
                    LongPressGesture(minimumDuration: 0.12).sequenced(before: DragGesture(minimumDistance: 0))
                        .onChanged { value in
                            guard map != nil, case .second(true, let drag?) = value else { return }
                            withAnimation(.snappy(duration: 0.18)) { scrub = min(1, max(0, drag.location.x / max(1, geo.size.width))) }
                        }
                        .onEnded { _ in withAnimation(.snappy(duration: 0.25)) { scrub = nil } }
                )
            }
            .frame(height: 24)
        }
        .animation(.snappy(duration: 0.25), value: scrub == nil)
        .accessibilityElement()
        .accessibilityLabel("Spectrum")
        .accessibilityValue(Spectrum.duration(day.active))
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { open() }
    }

    private var bead: some View {
        Circle().fill(.white).frame(width: 6, height: 6).shadow(color: store.theme.accent.opacity(0.8), radius: 4)
    }

    private func glance(at time: Double) -> some View {
        let segment = day.segments.first { time >= $0.from - 1000 && time <= $0.to + 1000 }
        return HStack(spacing: 8) {
            Circle().fill(segment.map { SpectrumLight.site($0.host, kind: $0.kind) } ?? .clear)
                .overlay(Circle().strokeBorder(.primary.opacity(segment == nil ? 0.35 : 0)))
                .frame(width: 9, height: 9)
            Text(Spectrum.clock(time)).font(.subheadline.weight(.semibold).monospacedDigit())
            Text(segment.map { "\(Spectrum.name($0.kind)) · \($0.host)" } ?? T("Away")).font(.subheadline).foregroundStyle(store.theme.secondary).lineLimit(1)
            Spacer(minLength: 0)
        }
        .foregroundStyle(store.theme.text)
        .padding(.horizontal, 12)
        .frame(height: 38)
        .background(store.theme.surface.opacity(0.75), in: Capsule())
        .transition(.opacity.combined(with: .scale(scale: 0.96, anchor: .bottom)))
        .onChange(of: segment?.host) { Haptics.tick() }
    }
}
