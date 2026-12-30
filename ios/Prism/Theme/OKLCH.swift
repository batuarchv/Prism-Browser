import SwiftUI
import UIKit

/// The Mac app writes Spectrum's colours in OKLCH, so the phone does the same sums to get the same light.
struct OKLCH {
    var l: Double
    var c: Double
    var h: Double

    init(l: Double, c: Double, h: Double) { self.l = l; self.c = c; self.h = h }

    init(_ color: UIColor) {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        color.getRed(&r, green: &g, blue: &b, alpha: &a)
        func linear(_ v: CGFloat) -> Double { v <= 0.04045 ? Double(v) / 12.92 : pow((Double(v) + 0.055) / 1.055, 2.4) }
        let R = linear(r), G = linear(g), B = linear(b)
        let x = cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
        let y = cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
        let z = cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
        l = 0.2104542553 * x + 0.7936177850 * y - 0.0040720468 * z
        let A = 1.9779984951 * x - 2.4285922050 * y + 0.4505937099 * z
        let D = 0.0259040371 * x + 0.7827717662 * y - 0.8086757660 * z
        c = (A * A + D * D).squareRoot()
        h = atan2(D, A) * 180 / .pi
    }

    var uiColor: UIColor {
        let a = c * cos(h * .pi / 180), b = c * sin(h * .pi / 180)
        let x = pow(l + 0.3963377774 * a + 0.2158037573 * b, 3)
        let y = pow(l - 0.1055613458 * a - 0.0638541728 * b, 3)
        let z = pow(l - 0.0894841775 * a - 1.2914855480 * b, 3)
        func gamma(_ v: Double) -> CGFloat { CGFloat(min(1, max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * pow(v, 1 / 2.4) - 0.055))) }
        return UIColor(red: gamma(4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z),
                       green: gamma(-1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z),
                       blue: gamma(-0.0041960863 * x - 0.7034186147 * y + 1.7076147010 * z), alpha: 1)
    }

    var color: Color { Color(uiColor) }

    /// A space's colour for a small symbol, light enough to read in the dark.
    static func ink(_ hex: String, dark: Bool) -> Color {
        var tone = OKLCH(UIColor(hex: hex))
        if dark { tone.l = max(tone.l, 0.78) }
        return tone.color
    }
}

/// Each kind of site has its own hue, in the order light leaves a prism (src/spectrum-ui.js and spectrum.css).
enum SpectrumLight {
    static let hues: [String: Double] = ["video": 22, "music": 356, "social": 52, "news": 76, "shopping": 96, "money": 122, "travel": 152,
                                         "learning": 186, "mail": 226, "work": 254, "code": 278, "ai": 304]
    private static let shades = [0, 0.05, -0.04, 0.025]

    static func hue(_ degrees: Double, chroma: Double? = nil, shade: Double = 0) -> Color {
        Color(UIColor { traits in
            let dark = traits.userInterfaceStyle == .dark
            return OKLCH(l: (dark ? 0.76 : 0.70) + shade, c: chroma ?? (dark ? 0.125 : 0.135), h: degrees).uiColor
        })
    }

    static func kind(_ kind: String, shade: Double = 0) -> Color {
        guard let h = hues[kind] else { return hue(250, chroma: 0.02, shade: shade) }
        return hue(h, shade: shade)
    }

    /// A site is its kind's hue, a little lighter or darker, so neighbours of one kind stay apart.
    static func site(_ host: String, kind: String) -> Color {
        var hash: UInt32 = 2166136261
        for unit in host.utf16 { hash = (hash ^ UInt32(unit)) &* 16777619 }
        return self.kind(kind, shade: shades[Int(hash % 4)])
    }

    static var whole: [Color] { [22, 76, 152, 226, 304].map { hue($0) } }
}
