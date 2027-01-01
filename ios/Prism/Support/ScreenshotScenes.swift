import UIKit

/// States for the screenshots the cloud build takes in the simulator (launch argument -PrismScreenshot <scene>).
/// They use real sites, nothing drawn: start, page, sidebar, spectrum, overview, beam, settings, private.
@MainActor
enum ScreenshotScenes {
    static let space = UUID(uuidString: "5B0C6E0A-58C4-4F0F-9B3B-0C6B6F0E7A11")!

    /// A day of browsing up to now, with a week behind it, in the engine's own format.
    static var day: String {
        let calendar = Calendar.current, now = Date(), id = space.uuidString
        let key = { (d: Date) in let c = calendar.dateComponents([.year, .month, .day], from: d); return "\(c.year!)-\(c.month!)-\(c.day!)" }
        let midnight = calendar.startOfDay(for: now).timeIntervalSince1970
        let parts: [(Double, Double, String, String)] = [
            (9.1, 9.35, "mail.google.com", ""), (9.35, 9.6, "nytimes.com", ""), (9.6, 10.7, "figma.com", "making"), (10.72, 11.3, "github.com", "making"),
            (11.3, 11.45, "x.com", ""), (11.45, 12.2, "figma.com", "making"), (13.3, 13.7, "youtube.com", ""), (13.7, 14.9, "github.com", "making"),
            (14.9, 15.1, "claude.ai", ""), (15.1, 16.2, "docs.google.com", "making"), (16.7, 17.0, "en.wikipedia.org", ""), (17.0, 17.5, "open.spotify.com", ""), (17.5, 17.9, "x.com", ""),
        ]
        let segments = parts.map { p -> [String: Any] in
            var s: [String: Any] = ["from": (midnight + p.0 * 3600) * 1000, "to": (midnight + p.1 * 3600) * 1000, "host": p.2, "space": id]
            if p.3 == "making" { s["mk"] = true }
            return s
        }.filter { ($0["to"] as! Double) < now.timeIntervalSince1970 * 1000 }
        let history = (1...7).reversed().map { back -> [String: Any] in
            let hours = (0..<24).map { h in (9..<22).contains(h) ? (h * 17 + back * 23) % 46 : 0 }, active = hours.reduce(0, +)
            let record: [String: Any] = ["active": active, "making": active * (30 + back * 5) / 100, "hours": hours, "kinds": ["work": active / 2, "code": active / 4, "social": active / 8], "focus": 34, "switches": 60]
            return ["day": key(calendar.date(byAdding: .day, value: -back, to: now)!), "by": ["": record, id: record]]
        }
        let data: [String: Any] = ["day": key(now), "segments": segments, "moments": [] as [Any], "habits": [String: Any](), "history": history]
        return (try? JSONSerialization.data(withJSONObject: data)).flatMap { String(data: $0, encoding: .utf8) } ?? "null"
    }

    /// For the tests: a finger catches a move halfway (with -PrismSlow, so there is a halfway), and what it holds must be
    /// where it was on screen. XCUITest waits for moves to end, so it can't do this with its own fingers.
    private static func catchMoves(_ ui: BrowserUI) async {
        let pause = { (seconds: Double) in try? await Task.sleep(for: .seconds(seconds)) }
        var found: [String] = []
        func check(_ name: String, _ before: CGFloat, _ after: CGFloat, halfway: Bool) {
            found.append("\(name) \(!halfway ? "NOT HALFWAY" : abs(before - after) < 1 ? "caught" : "JUMPED") \(Int(before)) \(Int(after))")
        }
        /// The simulator can need seconds to start a move, so this looks for the middle of it instead of counting on a time.
        func halfway(_ reached: () -> Bool) async {
            for _ in 0..<1200 where !reached() { await pause(0.008) }
        }
        await pause(3)
        let step = ui.screen.width + BrowserView.tabGap
        ui.dragSide(.tabs, by: 0); ui.dragSide(.tabs, by: -200); ui.releaseSide(velocity: -600)
        await halfway { ui.seen.tabDrag < -230 }
        var before = ui.seen.tabDrag
        ui.dragSide(.tabs, by: 0)
        check("tab", before + step, ui.tabDrag, halfway: before < -200 && before > -step)
        ui.releaseSide(velocity: 0)
        await pause(8)
        ui.openSidebar()
        await halfway { ui.seen.sidebar > 0.2 }
        before = ui.seen.sidebar * 1000
        ui.dragSidebar(by: 0)
        check("sidebar", before, ui.sidebar * 1000, halfway: before > 1 && before < 999)
        ui.releaseSidebar(velocity: -3)
        await pause(8)
        // A main thread held up for longer than the whole move draws nothing between its ends, and then there is nothing to
        // catch: the page is home already. That says nothing about catching, so the move is made again.
        for attempt in 1...3 {
            ui.openOverview()
            await pause(9)
            let card = ui.seen.page.width
            ui.closeOverview()
            await halfway { ui.seen.page.width > card + 40 || ui.flying == nil }
            before = ui.seen.page.width
            let running = ui.flying != nil && before > card + 40 && before < ui.screen.width - 1
            if running || attempt == 3 {
                ui.lift(); ui.raise(up: 0, aside: 0)
                check("page", before, ui.page.width, halfway: running)
                ui.drop()
            }
            await pause(8)
            if running { break }
        }
        // Beam's keyboard goes with Beam, once, and doesn't come up again behind it.
        final class Count: @unchecked Sendable { var shown = 0 }
        let keyboards = Count()
        let watch = NotificationCenter.default.addObserver(forName: UIResponder.keyboardWillShowNotification, object: nil, queue: .main) { _ in keyboards.shown += 1 }
        ui.openBeam()
        await halfway { keyboards.shown > 0 }
        await pause(8)
        let shown = keyboards.shown
        ui.closeBeam()
        await pause(8)
        NotificationCenter.default.removeObserver(watch)
        found.append(shown == 0 ? "NO KEYBOARD" : keyboards.shown == shown ? "keyboard gone" : "KEYBOARD CAME BACK")
        found.append(ui.beam || ui.overviewMounted || ui.flying != nil || ui.sidebarMounted ? "LEFTOVERS" : "all put away")
        ui.report = found.joined(separator: ", ")
        // The test waits for this and doesn't look before: reading the screen for it would hold up the very moves it is about.
        CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName("local.prism.browser.ios.caught" as CFString), nil, nil, true)
    }

    /// A page of its own, with nothing to load. Its name is in its address, for a test to tell it by.
    private static func page(_ name: String, _ body: String) -> String {
        let html = "<meta name=viewport content=\"width=device-width\"><body style=\"color-scheme:light dark;margin:0;padding:8px;font:20px system-ui\">" + body
        return "data:text/html;charset=utf-8;name=\(name);base64," + Data(html.utf8).base64EncodedString()
    }

    static func prepare(_ scene: String, store: BrowserStore) {
        let personal = store.spaces[0].id
        // For the tests of a finger's moves alone: pages that cost nothing, so a slow simulator keeps up with the finger.
        let light = ["catch", "light", "split-light"].contains(scene)
        let sites = light ? (1...5).map { Self.page("page\($0)", "<p>Page \($0)</p><div style=\"height:3000px\"></div>") } : ["https://www.apple.com/iphone/", "https://en.wikipedia.org/wiki/Prism", "https://github.com/batuarchv/Prism-Browser",
                     "https://www.youtube.com", "https://news.ycombinator.com"]
        let titles = ["iPhone - Apple", "Prism - Wikipedia", "batuarchv/Prism-Browser", "YouTube", "Hacker News"]
        // The start page with everything on it, and one page of a given tone, have no five sites behind them.
        let bare = ["start", "private", "start-sites"].contains(scene) || scene.hasPrefix("tone-")
        if !bare {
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
                if !scene.hasPrefix("split") { store.togglePin(tabID: store.spaces[si].tabs[2].id) }
            }
            for (i, s) in sites.enumerated() {
                store.history.append(HistoryEntry(url: URL(string: s)!, title: titles[i], visits: 8 - i, lastVisit: Date()))
            }
        }
        if scene == "start-sites" {
            for (i, s) in sites.enumerated() {
                store.history.append(HistoryEntry(url: URL(string: s)!, title: titles[i], visits: 8 - i, lastVisit: Date()))
            }
        }
        // For the tests: a white page, a dark page and a page that sets no colours at all, for Prism's edges and the clock.
        if scene.hasPrefix("tone-") {
            let look = ["tone-white": "background:#fff;color:#111;", "tone-dark": "background:#10241c;color:#eee;"][scene] ?? ""
            let html = "<meta name=viewport content=\"width=device-width\"><body style=\"\(look)margin:0;padding:8px;font:20px system-ui\"><p>Page</p><div style=\"height:3000px\"></div>"
            if let url = URL(string: "data:text/html;charset=utf-8;name=\(scene);base64," + Data(html.utf8).base64EncodedString()) { store.newTab(url: url) }
        }
        // The phone's appearance for a test, whatever the simulator is set to.
        let arguments = ProcessInfo.processInfo.arguments
        if let i = arguments.firstIndex(of: "-PrismAppearance"), arguments.indices.contains(i + 1), let appearance = Appearance(rawValue: arguments[i + 1]) {
            store.settings.appearance = appearance
        }
        // For the tests: a site with its own menu pinned to the bottom of the screen, like Instagram's.
        if scene == "pinned" {
            let html = """
            <meta name=viewport content="width=device-width"><body style="margin:0;font:20px system-ui"><p id=said>Site</p><div style="height:4000px"></div>
            <button style="position:fixed;left:0;right:0;bottom:0;height:50px" onclick="n=(window.n||0)+1;this.textContent='Tapped '+n">Site menu</button>
            """
            if let url = URL(string: "data:text/html;charset=utf-8;base64," + Data(html.utf8).base64EncodedString()) { store.newTab(url: url) }
        }
        // For the tests: a site with buttons in its header and a page that ends, for the top and the bottom of the page.
        if scene == "header" {
            let html = """
            <meta name=viewport content="width=device-width"><body style="margin:0;font:20px system-ui">
            <header style="display:flex;gap:8px;padding:8px"><button style="height:44px" onclick="n=(window.n||0)+1;this.textContent='Header tapped '+n">Header button</button></header>
            <div style="height:3000px;background:linear-gradient(#fff,#ddd)"></div><p style="margin:0;padding:8px">End of page</p>
            """
            if let url = URL(string: "data:text/html;charset=utf-8;base64," + Data(html.utf8).base64EncodedString()) { store.newTab(url: url) }
        }
        // Two pages side by side for a wide screen: Apple's and Wikipedia's, or two light ones for the test.
        if scene.hasPrefix("split"), let si = store.spaces.firstIndex(where: { $0.id == personal }), store.spaces[si].tabs.count > 1 {
            let tabs = store.spaces[si].tabs
            store.spaces[si].split = SplitPair(leading: tabs[0].id, trailing: tabs[1].id, leadingFront: true)
        }
        if scene == "private", let priv = store.spaces.first(where: \.isPrivate) {
            store.activeSpaceID = priv.id
        }
        // Once the store is there to be used.
        Task {
            try? await Task.sleep(for: .seconds(1))
            let ui = BrowserUI.shared
            switch scene {
            case "sidebar": ui.openSidebar()
            case "spectrum": ui.spectrumCard = true
            case "beam", "beam-page": ui.openBeam()
            case "settings": ui.settings = true
            case "catch": await catchMoves(ui)
            case "overview":
                // Each page is opened and pictured, as it is in use.
                for tab in (store.activeSpace?.tabs ?? []).reversed() {
                    store.select(tabID: tab.id)
                    try? await Task.sleep(for: .seconds(5))
                    await store.activeSession?.takePicture()
                }
                ui.openOverview()
            default: break
            }
        }
    }
}
