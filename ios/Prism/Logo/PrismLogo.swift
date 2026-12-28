import CoreMotion
import SwiftUI

/// The live Prism logo: a glass pyramid in 3D, as on the Mac. The Mac's leans toward the pointer; this one leans as the
/// phone is tilted. It draws only while something moves.
struct PrismLogo: View {
    let size: CGFloat
    var frame: PrismPose.Frame = .small
    let spin: PrismSpin
    @Environment(\.colorScheme) private var scheme
    @Environment(\.displayScale) private var scale

    var body: some View {
        let room = size * (1 + PrismPose.pad * 2)
        // Alone, the small pyramid is always clear glass; with its light it turns dark in dark mode.
        let pose = PrismPose(frame: frame, box: size * scale, yaw: spin.yaw, tilt: spin.tilt, light: frame == .large ? spin.glow : 0, dark: frame == .large && scheme == .dark)
        Color.clear
            .frame(width: size, height: size)
            .overlay {
                Rectangle().fill(.white)
                    .frame(width: room, height: room)
                    .colorEffect(Self.shader(pose, pixels: scale))
                    .allowsHitTesting(false)
            }
            .onAppear { spin.show() }
            .onDisappear { spin.hide() }
    }

    private static func shader(_ p: PrismPose, pixels: CGFloat) -> Shader {
        ShaderLibrary.prismGlass(
            .float(pixels), .float4(p.view.x, p.view.y, p.view.z, p.view.w),
            .float3(p.camera[0].x, p.camera[0].y, p.camera[0].z), .float3(p.camera[1].x, p.camera[1].y, p.camera[1].z), .float3(p.camera[2].x, p.camera[2].y, p.camera[2].z),
            .float3(p.eye.x, p.eye.y, p.eye.z), .float4(p.look.x, p.look.y, p.look.z, p.look.w),
            .float4(p.ray.x, p.ray.y, p.ray.z, p.ray.w), .float4(p.fan.x, p.fan.y, p.fan.z, p.fan.w)
        )
    }

    /// Made ready while the app opens, so the first logo is there with the first screen.
    static func prepare() {
        let pose = PrismPose(frame: .small, box: 84, yaw: 0, tilt: 0, light: 0, dark: false)
        Task { try? await shader(pose, pixels: 3).compile(as: .colorEffect) }
    }
}

/// How a logo turns: springs from the Mac's prism-live.js. It looks the same every quarter turn, so it rests on any of them.
@MainActor
@Observable
final class PrismSpin {
    /// Shared by the empty tabs in the overview.
    static let tabs = PrismSpin()

    private(set) var yaw = 0.0
    private(set) var tilt = 0.0
    private(set) var glow = 1.0
    @ObservationIgnored private var speed = 0.0
    @ObservationIgnored private var home = 0.0
    @ObservationIgnored private var following = false
    @ObservationIgnored private var held = false
    @ObservationIgnored private var lit = true
    @ObservationIgnored private var shown = 0
    @ObservationIgnored private var link: DisplayLink?

    private var still: Bool { UIAccessibility.isReduceMotionEnabled }

    /// Keeps to the space in front: a quarter turn for each, following the finger in between.
    func follow(_ position: CGFloat, jump: Bool = false) {
        home = -Double(position) * .pi / 2
        following = true
        if jump { yaw = home; speed = 0 } else { go() }
    }

    /// Comes in turning.
    func enter() {
        guard !still else { return }
        yaw = home - .pi * 0.75
        speed = 1
        go()
    }

    func toggleLight() {
        lit.toggle()
        if still { glow = lit ? 1 : 0 } else { go() }
    }

    /// Turned by hand: half a turn across its own width.
    func drag(by width: CGFloat) {
        guard !still else { return }
        held = true
        following = false
        yaw += Double(width) * .pi
        speed = 0
        go()
    }

    /// Let go: it runs on and settles on the nearest quarter.
    func release(speed s: CGFloat) {
        guard held else { return }
        held = false
        speed = min(16, max(-16, Double(s) * .pi))
        home = ((yaw + speed * 0.18) / (.pi / 2)).rounded() * .pi / 2
        go()
    }

    fileprivate func show() {
        shown += 1
        if shown == 1 { Lean.shared.add(self); go() }
    }

    fileprivate func hide() {
        shown = max(0, shown - 1)
        guard shown == 0 else { return }
        Lean.shared.remove(self)
        link = nil
        held = false
        yaw = home
        speed = 0
        tilt = 0
        glow = lit ? 1 : 0
    }

    fileprivate func leaned() { go() }

    private func go() {
        if still { yaw = home }
        guard !still, shown > 0 else { return }
        if link == nil { link = DisplayLink { [weak self] in self?.step($0) } }
    }

    private func step(_ time: Double) {
        let lean = Lean.shared, dt = min(0.04, time), to = home + lean.turn
        // Springs in small steps, so a slow frame cannot make them jump.
        for _ in 0..<2 {
            let h = dt / 2
            if !held {
                speed += ((to - yaw) * (following ? 160 : abs(to - yaw) > 1.2 ? 26 : 46) - speed * (following ? 22 : 7.4)) * h
                yaw += speed * h
            }
            tilt += (lean.nod - tilt) * min(1, h * 9)
            glow += ((lit ? 1 : 0) - glow) * min(1, h * 8)
        }
        let quiet = !held && abs(yaw - to) < 0.0015 && abs(speed) < 0.004 && abs(tilt - lean.nod) < 0.002 && abs(glow - (lit ? 1 : 0)) < 0.01
        guard quiet else { return }
        link = nil
        glow = lit ? 1 : 0
        if lean.turn == 0, lean.nod == 0 { yaw = home; tilt = 0; speed = 0 }
    }
}

/// How the phone is being tilted, for the logos on screen. A lean fades back to nothing when the phone is held still, and
/// Low Power Mode leaves the gyroscope off.
@MainActor
private final class Lean {
    static let shared = Lean()
    private(set) var turn = 0.0
    private(set) var nod = 0.0
    private let motion = CMMotionManager()
    private var logos: [ObjectIdentifier: PrismSpin] = [:]

    func add(_ logo: PrismSpin) {
        logos[ObjectIdentifier(logo)] = logo
        guard motion.isDeviceMotionAvailable, !motion.isDeviceMotionActive, !UIAccessibility.isReduceMotionEnabled, !ProcessInfo.processInfo.isLowPowerModeEnabled else { return }
        motion.deviceMotionUpdateInterval = 1 / 20
        motion.startDeviceMotionUpdates(to: .main) { [weak self] now, _ in
            guard let rate = now?.rotationRate else { return }
            MainActor.assumeIsolated { self?.moved(rate) }
        }
    }

    func remove(_ logo: PrismSpin) {
        logos[ObjectIdentifier(logo)] = nil
        guard logos.isEmpty else { return }
        motion.stopDeviceMotionUpdates()
        turn = 0
        nod = 0
    }

    /// The glass stays facing the room while the phone turns around it, then comes along.
    private func moved(_ rate: CMRotationRate) {
        let way = UIApplication.shared.connectedScenes.lazy.compactMap { $0 as? UIWindowScene }.first?.interfaceOrientation ?? .portrait
        var side = rate.y, up = rate.x
        switch way {
        case .landscapeLeft: (side, up) = (-rate.x, rate.y)
        case .landscapeRight: (side, up) = (rate.x, -rate.y)
        case .portraitUpsideDown: (side, up) = (-rate.y, -rate.x)
        default: break
        }
        // A hand is never quite still; below this it doesn't count.
        let real = { (x: Double) in abs(x) < 0.14 ? 0 : x }, before = (turn, nod)
        turn = settled(turn * 0.948 - real(side) / 20 * 1.1, most: 0.5)
        nod = settled(nod * 0.948 - real(up) / 20 * 0.5, most: 0.16)
        if before != (turn, nod) { for logo in logos.values { logo.leaned() } }
    }

    private func settled(_ x: Double, most: Double) -> Double { abs(x) < 0.004 ? 0 : min(most, max(-most, x)) }
}

/// Calls back before each frame until it is let go of, also while a list scrolls.
@MainActor
private final class DisplayLink {
    private final class Target: NSObject {
        let run: (Double) -> Void
        init(_ run: @escaping (Double) -> Void) { self.run = run }
        @objc func tick(_ link: CADisplayLink) { run(link.targetTimestamp - link.timestamp) }
    }

    private let link: CADisplayLink

    init(_ run: @escaping (Double) -> Void) {
        let target = Target(run)
        link = CADisplayLink(target: target, selector: #selector(Target.tick(_:)))
        // 60 a second is smooth for a turning logo; 120 kept the screen at its top rate and the GPU busy with every
        // pixel of the glass while a page scrolled beside it.
        link.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60)
        link.add(to: .main, forMode: .common)
    }

    deinit { link.invalidate() }
}
