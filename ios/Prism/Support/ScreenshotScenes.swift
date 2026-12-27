import Foundation

/// States for the screenshots the cloud build takes in the simulator (launch argument -PrismScreenshot <scene>).
/// They use real sites, nothing drawn: start, page, beam, sidebar, settings, private.
@MainActor
enum ScreenshotScenes {
    static func prepare(_ scene: String, store: BrowserStore) {
        let personal = store.spaces[0].id
        let sites = ["https://www.apple.com/iphone/", "https://en.wikipedia.org/wiki/Prism", "https://github.com/batuarchv/Prism-Browser",
                     "https://www.youtube.com", "https://news.ycombinator.com"]
        let titles = ["iPhone - Apple", "Prism - Wikipedia", "batuarchv/Prism-Browser", "YouTube", "Hacker News"]
        if scene != "start" && scene != "private" {
            for (i, s) in sites.enumerated().reversed() {
                if let id = store.newTab(url: URL(string: s), background: true, inSpace: personal),
                   let si = store.spaces.firstIndex(where: { $0.id == personal }),
                   let ti = store.spaces[si].tabs.firstIndex(where: { $0.id == id }) {
                    store.spaces[si].tabs[ti].title = titles[i]
                    store.spaces[si].tabs[ti].lastActive = Date().addingTimeInterval(Double(-i) * 60)
                }
            }
            if let si = store.spaces.firstIndex(where: { $0.id == personal }) {
                store.spaces[si].activeTab = store.spaces[si].tabs.first?.id
                store.togglePin(tabID: store.spaces[si].tabs[2].id)
            }
            for (i, s) in sites.enumerated() {
                store.history.append(HistoryEntry(url: URL(string: s)!, title: titles[i], visits: 8 - i, lastVisit: Date()))
            }
        }
        if scene == "private", let priv = store.spaces.first(where: \.isPrivate) {
            store.activeSpaceID = priv.id
        }
        Toast.shared.text = nil
    }
}
