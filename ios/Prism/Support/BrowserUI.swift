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
    /// How far the bar follows a finger pulling it down, before it shrinks.
    var barDrop: CGFloat = 0

    func openBeam(newTab: Bool = false) {
        beamNewTab = newTab
        beam = true
    }

    func openSidebar() {
        Haptics.tap()
        mountSidebar()
        // One turn later, so the sidebar is there to slide in.
        DispatchQueue.main.async {
            withAnimation(PrismMotion.spring(0.42, bounce: 0.14)) { self.sidebar = 1 }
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
        // Past fully open the glass gives a little, like a rubber band, and springs back on release.
        sidebar = share > 1 ? 1 + min(0.05, (share - 1) * 0.12) : max(0.001, share)
    }

    /// Let go: the sidebar carries on at the finger's speed (`velocity` in sidebar widths per second) and settles.
    func releaseSidebar(open: Bool, velocity: CGFloat = 0) {
        if open {
            Haptics.tap()
            withAnimation(PrismMotion.fling(from: sidebar, to: 1, velocity: velocity, duration: 0.46, bounce: sidebar > 1 ? 0.3 : 0.16)) { sidebar = 1 }
        } else {
            withAnimation(PrismMotion.fling(from: sidebar, to: 0, velocity: velocity, duration: 0.36)) { sidebar = 0 } completion: {
                if self.sidebar == 0 { self.sidebarMounted = false }
            }
        }
    }

    /// The page goes on shrinking into the overview from wherever the finger left it, like an app into the app
    /// switcher, and the overview grows in around it.
    func openOverview(velocity: CGFloat = 0) {
        guard !overview else { return }
        Haptics.tap()
        withAnimation(PrismMotion.fling(from: pull, to: 1, velocity: velocity, duration: 0.42, bounce: 0.08)) { overview = true; pull = 1; smallBar = false } completion: {
            // Hidden under the overview by now.
            if self.overview { self.pull = 0 }
        }
    }

    /// The other way: the page grows back out of the overview to fill the screen.
    func closeOverview() {
        guard overview else { return }
        pull = 0.85
        withAnimation(PrismMotion.spring(0.4, bounce: 0.08)) { overview = false; pull = 0 }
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
