import SwiftUI
import UIKit

/// The keyboard of the page in front. WebKit lays a row with arrows and Done over it, which SwiftUI doesn't count, so
/// what Prism puts above the keyboard would lie under that row. This measures both; the bar stays where it is, behind
/// the keyboard, as in Safari.
@MainActor
@Observable
final class PageKeyboard {
    static let shared = PageKeyboard()
    /// How far the keyboard and its row reach above the bar's place, while the person types in the page.
    private(set) var cover: CGFloat?
    /// How much taller than its reported frame it was last time, known only once it has come up.
    @ObservationIgnored private var extra: CGFloat = 0

    fileprivate func moved(_ note: Notification, settled: Bool) {
        guard let page = BrowserStore.shared.activeSession?.webView, let window = page.window, let field = page.scrollView.subviews.first(where: \.isFirstResponder),
              let end = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return set(nil) }
        let keys = window.convert(end, from: window.screen.coordinateSpace).minY
        guard keys < window.bounds.height - 1 else { return set(nil) }
        if settled, let row = field.inputAccessoryView, row.window != nil {
            let top = row.convert(row.bounds, to: nil).minY
            extra = (1...120).contains(keys - top) ? keys - top : 0
        }
        set(window.bounds.height - window.safeAreaInsets.bottom - keys + extra)
    }

    fileprivate func gone() {
        set(nil)
        (BrowserStore.shared.activeSession?.webView?.superview as? PageHolder)?.tellPage()
    }

    private func set(_ new: CGFloat?) {
        let new = new.map { max(0, $0.rounded()) }
        if new != cover { withAnimation(PrismMotion.spring(0.32, bounce: 0)) { cover = new } }
    }
}

struct WatchesPageKeyboard: ViewModifier {
    private func said(_ name: Notification.Name) -> NotificationCenter.Publisher { NotificationCenter.default.publisher(for: name) }

    func body(content: Content) -> some View {
        content
            .onReceive(said(UIResponder.keyboardWillShowNotification)) { PageKeyboard.shared.moved($0, settled: false) }
            .onReceive(said(UIResponder.keyboardDidShowNotification)) { PageKeyboard.shared.moved($0, settled: true) }
            .onReceive(said(UIResponder.keyboardDidChangeFrameNotification)) { PageKeyboard.shared.moved($0, settled: true) }
            .onReceive(said(UIResponder.keyboardWillHideNotification)) { _ in PageKeyboard.shared.gone() }
            .onReceive(said(UIResponder.keyboardDidHideNotification)) { _ in PageKeyboard.shared.gone() }
    }
}
