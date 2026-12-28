import SwiftUI
import UIKit
import JavaScriptCore

/// The twelve Prism themes, read from the Mac app's own src/theme-presets.js so both apps always match.
struct ThemePreset: Identifiable, Hashable, Decodable {
    let name: String
    let note: String
    let light: [String]
    let dark: [String]
    var id: String { name }
}

enum ThemeLibrary {
    static let presets: [ThemePreset] = {
        guard let url = Bundle.main.url(forResource: "theme-presets", withExtension: "js"),
              let source = try? String(contentsOf: url, encoding: .utf8),
              let ctx = JSContext() else { return [fallback] }
        ctx.evaluateScript(source)
        guard let json = ctx.evaluateScript("JSON.stringify(prismPresets)")?.toString(),
              let data = json.data(using: .utf8),
              let list = try? JSONDecoder().decode([ThemePreset].self, from: data), !list.isEmpty else { return [fallback] }
        return list
    }()

    static let fallback = ThemePreset(name: "Glacier", note: "Cool blue · clear and quiet",
        light: ["#f3f7fb", "#e4edf6", "#ffffff", "#223144", "#586d84", "#cad8e6", "#386f9d"],
        dark: ["#141d29", "#1b2939", "#243548", "#edf5ff", "#afc5df", "#3c536e", "#89bcec"])

    static func preset(named name: String) -> ThemePreset {
        presets.first { $0.name == name } ?? presets[0]
    }
}

/// Colours of the chosen theme, each one following light and dark mode by itself.
struct Theme {
    let preset: ThemePreset
    /// A colour picked in Settings → Appearance instead of the theme's own accent.
    var accentHex: String? = nil
    private func pair(_ i: Int) -> Color {
        let l = UIColor(hex: preset.light[i]), d = UIColor(hex: preset.dark[i])
        return Color(UIColor { $0.userInterfaceStyle == .dark ? d : l })
    }
    var canvas: Color { pair(0) }
    var sidebar: Color { pair(1) }
    var surface: Color { pair(2) }
    var text: Color { pair(3) }
    var secondary: Color { pair(4) }
    var border: Color { pair(5) }
    var accent: Color { accentHex.map { Color(hex: $0) } ?? pair(6) }
}

extension UIColor {
    convenience init(hex: String) {
        var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        if s.count == 3 { s = s.map { "\($0)\($0)" }.joined() }
        var v: UInt64 = 0
        Scanner(string: s).scanHexInt64(&v)
        self.init(red: CGFloat((v >> 16) & 0xff) / 255, green: CGFloat((v >> 8) & 0xff) / 255,
                  blue: CGFloat(v & 0xff) / 255, alpha: 1)
    }
}

extension Color {
    init(hex: String) { self.init(UIColor(hex: hex)) }
}

/// Space colours to pick from: the accent colours of the presets.
enum SpaceColors {
    static var all: [String] { ThemeLibrary.presets.map { $0.light[6] } }
}

// MARK: - Liquid Glass

extension View {
    /// Real Liquid Glass on iOS 26, a material on older systems, with the Prizma lit edge (bright on top, dark at the
    /// bottom) instead of a flat outline. On iOS 26 the system glass has its own highlight, so the edge is fainter there.
    @ViewBuilder
    /// Shapes with the same `id` in one namespace melt into each other when one replaces the other (iOS 26), as Safari's
    /// bar does when it shrinks.
    func prismGlass<S: InsettableShape>(in shape: S, style: GlassStyle = .tinted, tint: Color? = nil, interactive: Bool = false, edge: Bool = true,
                                        id: String? = nil, namespace: Namespace.ID? = nil) -> some View {
        if #available(iOS 26.0, *) {
            let base: Glass = style == .clear ? .clear : .regular
            if let id, let namespace {
                self.glassEffect(interactive ? base.tint(tint).interactive() : base.tint(tint), in: shape)
                    .glassEffectID(id, in: namespace)
                    .overlay { if edge { PrismEdgeLine(shape: shape, strength: 0.6) } }
            } else {
                self.glassEffect(interactive ? base.tint(tint).interactive() : base.tint(tint), in: shape)
                    .overlay { if edge { PrismEdgeLine(shape: shape, strength: 0.6) } }
            }
        } else {
            self.background(style == .clear ? AnyShapeStyle(.ultraThinMaterial) : AnyShapeStyle(.regularMaterial), in: shape)
                .overlay { if edge { PrismEdgeLine(shape: shape) } }
        }
    }

    /// Groups glass shapes so they blend into each other when close (iOS 26).
    @ViewBuilder
    func glassGroup(spacing: CGFloat = 12) -> some View {
        if #available(iOS 26.0, *) {
            GlassEffectContainer(spacing: spacing) { self }
        } else {
            self
        }
    }
}
