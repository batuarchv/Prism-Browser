import Observation
import SwiftUI
import UIKit

/// What is open on screen and where the fingers have it right now. Kept apart from the store, which is what is saved.
@MainActor
@Observable
final class BrowserUI {
    static let shared = BrowserUI()

    /// 0 closed, 1 open; in between while a finger pulls it.
    var sidebar: CGFloat = 0
    /// The sidebar is in the view tree: from the first touch until it has slid away.
    private(set) var sidebarMounted = false
    var beam = false
    var beamNewTab = false
    var overview = false
    var settings = false
    var spectrumCard = false
    var downloads = false
    var library = false
    var boards = false
    /// The note on the page in front.
    var note = false
    /// The bar at its small size, while reading down a page.
    var smallBar = false
    /// How far the address bar is pulled up towards the tab overview, 0 to 1.
    var pull: CGFloat = 0
    /// The page following a sideways swipe on the address bar, in points.
    var tabDrag: CGFloat = 0

    func openBeam(newTab: Bool = false) {
        beamNewTab = newTab
        beam = true
    }

    func openSidebar() {
        Haptics.tap()
        mountSidebar()
        // One turn later, so the sidebar is there to slide in.
        DispatchQueue.main.async {
            withAnimation(.spring(duration: 0.38, bounce: 0.1)) { self.sidebar = 1 }
        }
    }

    func closeSidebar() {
        withAnimation(.spring(duration: 0.32, bounce: 0)) { sidebar = 0 } completion: {
            if self.sidebar == 0 { self.sidebarMounted = false }
        }
    }

    private func mountSidebar() { if !sidebarMounted { sidebarMounted = true } }

    /// A finger pulls the sidebar out; `share` is how much of it shows.
    func pullSidebar(_ share: CGFloat) {
        mountSidebar()
        sidebar = min(1, max(0.001, share))
    }

    func releaseSidebar(open: Bool) {
        if open {
            Haptics.tap()
            withAnimation(.spring(duration: 0.34, bounce: 0.1)) { sidebar = 1 }
        } else {
            closeSidebar()
        }
    }

    func openOverview() {
        guard !overview else { return }
        Haptics.tap()
        withAnimation(.spring(duration: 0.38, bounce: 0.1)) { overview = true; pull = 0; smallBar = false }
    }

    func closeOverview() {
        withAnimation(.spring(duration: 0.34, bounce: 0.06)) { overview = false }
    }
}

/// Small taps under the finger when a gesture takes. One switch in Settings turns them all off.
@MainActor
enum Haptics {
    private static let light = UIImpactFeedbackGenerator(style: .light)
    private static let soft = UIImpactFeedbackGenerator(style: .soft)
    private static let selection = UISelectionFeedbackGenerator()
    private static var on: Bool { BrowserStore.shared.settings.haptics }

    static func tap() { if on { light.impactOccurred() } }
    static func soften() { if on { soft.impactOccurred() } }
    static func tick() { if on { selection.selectionChanged() } }
    static func done() { if on { UINotificationFeedbackGenerator().notificationOccurred(.success) } }
}
