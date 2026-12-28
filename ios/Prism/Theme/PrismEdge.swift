import SwiftUI

/// The Mac's Prizma glass, in SwiftUI. Its edges are never a flat line: a bright hairline along the top (light falling on
/// the glass), a darker one along the bottom, and a soft shadow under it, as in src/prizma.css (--pz-hi, --pz-lo, --pz-sh).
/// One sweep of spectral light runs round an edge when something opens, then it is gone (liquid.css .rim-sweep).
enum PrismGlassInk {
    static func hi(_ dark: Bool) -> Color { .white.opacity(dark ? 0.24 : 0.95) }
    static func lo(_ dark: Bool) -> Color { .black.opacity(dark ? 0.5 : 0.12) }
    static func shadow(_ dark: Bool) -> Color { dark ? .black.opacity(0.42) : Color(red: 30 / 255, green: 30 / 255, blue: 60 / 255).opacity(0.18) }
    /// A capsule's fill: white glass in light mode, a breath of white in dark mode.
    static func cap(_ dark: Bool) -> Color { .white.opacity(dark ? 0.075 : 0.62) }
    /// The selected row's raised lens.
    static func lens(_ dark: Bool) -> Color { .white.opacity(dark ? 0.13 : 0.74) }
    /// Prism's spectrum, the colours of the logo's light, in order.
    static let spectrum: [Color] = [Color(hex: "#ff8fb1"), Color(hex: "#ffc46b"), Color(hex: "#7fe0b0"), Color(hex: "#6cb8ff"), Color(hex: "#9b8cff")]
}

/// The lit hairline round a glass shape: bright on top, gone at the sides, dark at the bottom.
struct PrismEdgeLine<S: InsettableShape>: View {
    let shape: S
    var strength: Double = 1
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let dark = scheme == .dark
        shape.strokeBorder(
            LinearGradient(stops: [
                .init(color: PrismGlassInk.hi(dark), location: 0),
                .init(color: PrismGlassInk.hi(dark).opacity(0.25), location: 0.22),
                .init(color: .clear, location: 0.5),
                .init(color: PrismGlassInk.lo(dark).opacity(0.5), location: 0.82),
                .init(color: PrismGlassInk.lo(dark), location: 1),
            ], startPoint: .top, endPoint: .bottom),
            lineWidth: 0.75
        )
        .opacity(strength)
        .allowsHitTesting(false)
    }
}

extension View {
    /// A Prizma capsule or tile: white glass fill, lit edge, a fine shadow; `raised` adds the lens's soft drop shadow.
    func prismEdge<S: InsettableShape>(_ shape: S, fill: Color? = nil, raised: Bool = false) -> some View {
        modifier(PrismEdgeModifier(shape: shape, fill: fill, raised: raised))
    }

    /// One sweep of spectral light round the shape each time `trigger` changes.
    func rimSweep<S: InsettableShape, V: Equatable>(_ shape: S, trigger: V, width: CGFloat = 1.5) -> some View {
        overlay { RimSweep(shape: shape, trigger: trigger, width: width) }
    }
}

private struct PrismEdgeModifier<S: InsettableShape>: ViewModifier {
    let shape: S
    let fill: Color?
    let raised: Bool
    @Environment(\.colorScheme) private var scheme

    func body(content: Content) -> some View {
        let dark = scheme == .dark
        content
            .background {
                // Only a raised lens casts a real shadow; a flat tile's lower edge is the dark line of its glass edge.
                // Shadows are drawn again on every frame anything moves, and the sidebar holds a dozen tiles.
                if raised {
                    shape.fill(fill ?? PrismGlassInk.cap(dark)).shadow(color: PrismGlassInk.shadow(dark), radius: 6, y: 3)
                } else {
                    shape.fill(fill ?? PrismGlassInk.cap(dark))
                }
            }
            .overlay { PrismEdgeLine(shape: shape) }
    }
}

/// A short arc of the spectrum that runs once round the edge and fades. Never runs with Reduce Motion or calm motion.
struct RimSweep<S: InsettableShape, V: Equatable>: View {
    let shape: S
    let trigger: V
    var width: CGFloat = 1.5
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var turn: Double = -40
    @State private var shown: Double = 0
    /// In the view tree only while it sweeps, so a resting edge costs nothing.
    @State private var sweeping = false

    var body: some View {
        ZStack {
            if sweeping { ring }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
        .onChange(of: trigger) { sweep() }
    }

    private var ring: some View {
        shape.strokeBorder(
            AngularGradient(stops: [
                .init(color: .clear, location: 0),
                .init(color: PrismGlassInk.spectrum[0], location: 24 / 360),
                .init(color: PrismGlassInk.spectrum[1], location: 48 / 360),
                .init(color: PrismGlassInk.spectrum[2], location: 72 / 360),
                .init(color: PrismGlassInk.spectrum[3], location: 96 / 360),
                .init(color: PrismGlassInk.spectrum[4], location: 120 / 360),
                .init(color: .clear, location: 150 / 360),
                .init(color: .clear, location: 1),
            ], center: .center, angle: .degrees(turn)),
            lineWidth: width
        )
        .blendMode(.plusLighter)
        .opacity(shown)
    }

    private func sweep() {
        guard !reduce, PrismMotion.lively else { return }
        turn = -40
        shown = 0
        sweeping = true
        // One turn later, once the ring is on screen at its start, or it would appear already at its end.
        DispatchQueue.main.async {
            withAnimation(.easeOut(duration: 0.12)) { shown = 1 }
            withAnimation(.timingCurve(0.2, 0.8, 0.3, 1, duration: 0.76)) { turn = 320 }
            withAnimation(.easeIn(duration: 0.24).delay(0.52)) { shown = 0 } completion: { sweeping = false }
        }
    }
}

/// How much Prism moves, from Settings → Appearance → Motion.
@MainActor
enum PrismMotion {
    /// Slower than life for a film of the moves in the simulator (launch argument -PrismSlow 12); 1 for everyone else.
    static let pace: Double = {
        let args = ProcessInfo.processInfo.arguments
        guard let i = args.firstIndex(of: "-PrismSlow"), args.indices.contains(i + 1) else { return 1 }
        return min(40, max(1, Double(args[i + 1]) ?? 1))
    }()
    static var lively: Bool { BrowserStore.shared.settings.motion != .calm && !UIAccessibility.isReduceMotionEnabled }
    /// The spring a gesture hands over to, as in UIKit: it starts at the finger's speed and settles at `to`, so nothing
    /// jumps or stops dead when the finger lifts. `velocity` is in the same units as the value, per second.
    /// `limit` caps that speed for a move whose other parts have further to go than the one the finger drove.
    static func fling(from: CGFloat, to: CGFloat, velocity: CGFloat, duration: Double = 0.42, bounce: Double = 0, limit: CGFloat = 30) -> Animation {
        guard lively else { return .easeOut(duration: duration * 0.7 * pace) }
        let distance = to - from
        let relative = abs(distance) < 0.0001 ? 0 : Double(min(limit, max(-limit, velocity / distance))) / pace
        return .interpolatingSpring(duration: duration * pace, bounce: bounce, initialVelocity: relative)
    }

    /// A spring for a gesture's end, softer when motion is calm.
    static func spring(_ duration: Double, bounce: Double = 0.1) -> Animation {
        lively ? .spring(duration: duration * pace, bounce: bounce) : .easeOut(duration: duration * 0.7 * pace)
    }
}

/// A press that answers at once: the thing under the finger sinks a little and comes back on a spring (Mac press feedback).
struct PrismPress: ButtonStyle {
    var scale: CGFloat = 0.95

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed && PrismMotion.lively ? scale : 1)
            .brightness(configuration.isPressed ? -0.02 : 0)
            .animation(configuration.isPressed ? .spring(duration: 0.12, bounce: 0) : .spring(duration: 0.36, bounce: 0.35), value: configuration.isPressed)
    }
}
