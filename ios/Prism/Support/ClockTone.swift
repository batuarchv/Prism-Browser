import ObjectiveC
import SwiftUI
import UIKit

extension UIColor {
    /// Light or dark, as the eye takes it. Nothing for a colour that lets what is behind it through.
    var tone: ColorScheme? {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        guard getRed(&r, green: &g, blue: &b, alpha: &a), a > 0.9 else { return nil }
        return 0.299 * r + 0.587 * g + 0.114 * b > 0.5 ? .light : .dark
    }
}

extension TabSession {
    /// The colour under the clock over this page: the site's own theme colour, or else the page's ground.
    var topColor: UIColor? {
        if let siteColor, siteColor.tone != nil { return siteColor }
        return pageColor
    }
}

/// What the clock shows right now, for the controller that answers the system. Only touched on the main thread.
private var clockStyle = UIStatusBarStyle.default

/// The clock over a page takes that page's tone, as in Safari: dark on a white page on a dark phone, light on a dark
/// page on a light one. SwiftUI has no way to ask for this, so the window's own controller is taught to answer with
/// Prism's wish, the way key-value observing teaches an object: a subclass of its class made here, for this one object.
/// Prism only counts on it once the system has said that the clock did change. Until then the ground under the
/// clock stays Prism's own colour, where the clock can always be read.
@MainActor
@Observable
final class ClockTone {
    static let shared = ClockTone()

    /// The tone of the ground Prism asked the clock to fit. Nothing leaves the clock to the system.
    private(set) var asked: ColorScheme?
    /// The system has shown that the clock takes what Prism asks for.
    private(set) var follows = false
    @ObservationIgnored private weak var controller: UIViewController?
    @ObservationIgnored private var taught = false

    func ask(_ tone: ColorScheme?, in window: UIWindow?) {
        var fresh = false
        if let root = window?.rootViewController, root !== controller {
            controller = root
            taught = Self.teach(root)
            fresh = true
        }
        guard fresh || tone != asked else { return }
        if tone != asked { asked = tone }
        switch tone {
        case .light?: clockStyle = .darkContent
        case .dark?: clockStyle = .lightContent
        default: clockStyle = .default
        }
        guard taught, let controller else { return }
        UIView.animate(withDuration: 0.2) { controller.setNeedsStatusBarAppearanceUpdate() }
        confirm(tries: 4)
    }

    /// The system's own word on what the clock shows now.
    private func confirm(tries: Int) {
        guard !follows, clockStyle != .default, let controller else { return }
        if controller.viewIfLoaded?.window?.windowScene?.statusBarManager?.statusBarStyle == clockStyle {
            follows = true
            return
        }
        guard tries > 0 else { return }
        let style = clockStyle
        Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(120))
            guard let self, clockStyle == style else { return }
            self.confirm(tries: tries - 1)
        }
    }

    /// Gives this one controller a class of its own that asks Prism first and its real class otherwise. The real class
    /// and every other controller stay as they are. False when it can't be done: then nothing has changed.
    private static func teach(_ controller: UIViewController) -> Bool {
        guard let parent: AnyClass = object_getClass(controller) else { return false }
        let before = NSStringFromClass(parent), name = "PrismClock_" + before
        if before.hasPrefix("PrismClock_") { return true }
        // A second window of the same kind gets the class the first one made.
        if let made: AnyClass = objc_lookUpClass(name) {
            object_setClass(controller, made)
            return true
        }
        let style = #selector(getter: UIViewController.preferredStatusBarStyle)
        let child = #selector(getter: UIViewController.childForStatusBarStyle)
        typealias StyleOf = @convention(c) (AnyObject, Selector) -> Int
        typealias ChildOf = @convention(c) (AnyObject, Selector) -> AnyObject?
        guard let styleWas = class_getMethodImplementation(parent, style), let childWas = class_getMethodImplementation(parent, child),
              let made: AnyClass = objc_allocateClassPair(parent, name, 0) else { return false }
        let styleBefore = unsafeBitCast(styleWas, to: StyleOf.self), childBefore = unsafeBitCast(childWas, to: ChildOf.self)
        let newStyle: @convention(block) (AnyObject) -> Int = { me in
            clockStyle == .default ? styleBefore(me, style) : clockStyle.rawValue
        }
        let newChild: @convention(block) (AnyObject) -> AnyObject? = { me in
            clockStyle == .default ? childBefore(me, child) : nil
        }
        let added = class_addMethod(made, style, imp_implementationWithBlock(unsafeBitCast(newStyle, to: AnyObject.self)), "q@:")
            && class_addMethod(made, child, imp_implementationWithBlock(unsafeBitCast(newChild, to: AnyObject.self)), "@@:")
        guard added else { return false }
        objc_registerClassPair(made)
        object_setClass(controller, made)
        return true
    }
}

/// Tells the clock which tone to take, from inside the browser's own window.
struct ClockAnchor: UIViewRepresentable {
    let tone: ColorScheme?

    func makeUIView(context: Context) -> Anchor { Anchor() }

    func updateUIView(_ view: Anchor, context: Context) {
        guard view.tone != tone || !view.told else { return }
        view.tone = tone
        view.tell()
    }

    final class Anchor: UIView {
        var tone: ColorScheme?
        var told = false

        override init(frame: CGRect) {
            super.init(frame: frame)
            isUserInteractionEnabled = false
            isHidden = true
        }

        required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

        override func didMoveToWindow() { super.didMoveToWindow(); tell() }

        /// After this pass of drawing, never in the middle of it.
        func tell() {
            guard window != nil else { return }
            told = true
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                ClockTone.shared.ask(self.tone, in: self.window)
            }
        }
    }
}
