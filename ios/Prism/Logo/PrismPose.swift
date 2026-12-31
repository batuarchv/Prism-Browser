import Foundation
import simd

/// Where the glass pyramid stands and how its light runs: the camera, frames and light of the Mac's src/prism-live.js.
struct PrismPose {
    /// The still images' two framings: the pyramid alone, or smaller with room for its light.
    enum Frame { case small, large }

    /// Room around the image box for the corners while they turn, as a part of the box.
    static let pad = 0.34
    private static let height = 0.86179
    private static let rows = [SIMD3(0.970518, -0.240343, -0.018146), SIMD3(-0.040254, -0.087399, -0.99536), SIMD3(0.237642, 0.966745, -0.094497)]
    private static let move = SIMD3(-0.014823, 0.347573, 5.57576)
    private static let corners = [SIMD3(0.5, 0.5, 0), SIMD3(0.5, -0.5, 0), SIMD3(-0.5, -0.5, 0), SIMD3(-0.5, 0.5, 0), SIMD3(0, 0, height)]
    private static let rest = { () -> (x0: Double, x1: Double, y0: Double, y1: Double) in
        let p = corners.map(project), x = p.map(\.x), y = p.map(\.y)
        return (x.min()!, x.max()!, y.min()!, y.max()!)
    }()

    var view = SIMD4<Float>(), camera = [SIMD3<Float>](), eye = SIMD3<Float>(), look = SIMD4<Float>(), ray = SIMD4<Float>(), fan = SIMD4<Float>()

    /// box: the image's side in pixels. yaw turns the pyramid, tilt nods it, light is how bright its beam is (0 to 1).
    init(frame: Frame, box: Double, yaw: Double, tilt: Double, light: Double, dark: Bool) {
        let place: (x0: Double, x1: Double, y: Double) = frame == .small ? (0.018, 0.975, 0.508) : (0.203, 0.797, 0.498)
        let rest = Self.rest, scale = (place.x1 - place.x0) * box / (rest.x1 - rest.x0), pad = Self.pad * box
        let cx = pad + place.x0 * box - rest.x0 * scale, cy = pad + place.y * box - (rest.y0 + rest.y1) / 2 * scale
        view = SIMD4(Float(scale), Float(cx), Float(cy), Float(box))

        // The camera in the glass's own space: the nod about the screen's x axis, then the turn.
        let middle = SIMD3(0, 0, Self.height * 0.4), away = simd_normalize(SIMD3(-Self.rows[2].x, -Self.rows[2].y, 0)), axis = SIMD3(away.y, -away.x, 0)
        let nod = { (v: SIMD3<Double>) -> SIMD3<Double> in
            let r = v - middle
            return r * cos(tilt) + simd_cross(axis, r) * sin(tilt) + axis * simd_dot(axis, r) * (1 - cos(tilt)) + middle
        }
        let eye0 = -(Self.rows[0] * Self.move.x + Self.rows[1] * Self.move.y + Self.rows[2] * Self.move.z)
        eye = SIMD3<Float>(Self.spin(nod(eye0), -yaw))
        camera = Self.rows.map { SIMD3<Float>(Self.spin(nod(eye0 + $0) - nod(eye0), -yaw)) }

        // The light is part of the same picture: a white ray rising through the body, colours leaving where it crosses the outline.
        let slope = -0.31, from = SIMD2(-0.02 + (pad - cx) / box, 0.704 + (pad - cy) / box)
        let hull = Self.outline(yaw).map { $0 * scale / box }
        let hit = light > 0.003 ? Self.crossing(hull, from: from, slope: slope) : nil
        if let hit { ray = SIMD4(Float(hit.0.x), Float(hit.0.y), Float(hit.1.x), Float(hit.1.y)) }
        // The colours sway with the turn and come back to the logo's own fan every quarter turn.
        fan = SIMD4(Float(-0.40 + 0.24 * sin(4 * yaw)), Float(0.215 * (1.12 - 0.12 * cos(4 * yaw))), 0.026, Float((pad + box - cx) / box))
        look = SIMD4(Float(yaw.truncatingRemainder(dividingBy: 2 * .pi)), dark ? 1 : 0, hit == nil ? 0 : Float(light), 1)
    }

    private static func spin(_ v: SIMD3<Double>, _ a: Double) -> SIMD3<Double> {
        SIMD3(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a), v.z)
    }

    private static func project(_ v: SIMD3<Double>) -> SIMD2<Double> {
        let c = SIMD3(simd_dot(rows[0], v), simd_dot(rows[1], v), simd_dot(rows[2], v)) + move
        return SIMD2(c.x / c.z, c.y / c.z)
    }

    /// The turned pyramid's outline on the image plane.
    private static func outline(_ yaw: Double) -> [SIMD2<Double>] {
        let q = corners.map { project(spin($0, yaw)) }.sorted { ($0.x, $0.y) < ($1.x, $1.y) }
        return half(q) + half(q.reversed())
    }

    private static func half(_ list: [SIMD2<Double>]) -> [SIMD2<Double>] {
        var h: [SIMD2<Double>] = []
        for p in list {
            while h.count > 1 {
                let a = h[h.count - 1] - h[h.count - 2], b = p - h[h.count - 2]
                if a.x * b.y - a.y * b.x > 0 { break }
                h.removeLast()
            }
            h.append(p)
        }
        return Array(h.dropLast())
    }

    /// Where a ray (a point and a slope) enters and leaves the outline.
    private static func crossing(_ hull: [SIMD2<Double>], from: SIMD2<Double>, slope: Double) -> (SIMD2<Double>, SIMD2<Double>)? {
        let off = { (p: SIMD2<Double>) in p.y - from.y - slope * (p.x - from.x) }
        var points: [SIMD2<Double>] = []
        for (i, a) in hull.enumerated() {
            let b = hull[(i + 1) % hull.count], x = off(a), y = off(b)
            if x * y > 0 || x == y { continue }
            points.append(a + (b - a) * (x / (x - y)))
        }
        guard let lo = points.min(by: { $0.x < $1.x }), let hi = points.max(by: { $0.x < $1.x }) else { return nil }
        return (lo, hi)
    }
}
