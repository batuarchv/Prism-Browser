import XCTest

/// Moves real fingers over the app in the simulator: every gesture the Gestures page in Settings promises.
final class GestureTests: XCTestCase {
    private var app: XCUIApplication!
    /// The cloud's simulator can take a minute and more for a step.
    private let slow: TimeInterval = 120

    override func setUp() {
        continueAfterFailure = false
        // Every test begins with the phone upright, whatever the one before left. The Split View test turns it on its
        // side and is skipped there on a phone, and on its side a swipe of 230 points is short of the next tab.
        XCUIDevice.shared.orientation = .portrait
        app = XCUIApplication()
    }

    /// Opens Prism with five tabs of real sites; nothing is saved.
    private func open(_ scene: String) {
        app.launchArguments = ["-PrismScreenshot", scene, "-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launch()
        XCTAssertTrue(element("address").waitForExistence(timeout: slow))
    }

    private func waitForPage() {
        XCTAssertTrue(app.webViews.staticTexts.firstMatch.waitForExistence(timeout: slow * 2))
    }

    private func element(_ id: String) -> XCUIElement { app.descendants(matching: .any).matching(identifier: id).firstMatch }

    private func drag(_ from: XCUIElement, by move: CGVector, start: CGVector = CGVector(dx: 0.5, dy: 0.5)) {
        let a = from.coordinate(withNormalizedOffset: start)
        a.press(forDuration: 0.05, thenDragTo: a.withOffset(move), withVelocity: 900, thenHoldForDuration: 0)
    }

    private func picture(_ name: String) {
        let shot = XCTAttachment(screenshot: app.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    private func waitForLabel(_ id: String, _ text: String) {
        let ready = expectation(for: NSPredicate(format: "label CONTAINS %@", text), evaluatedWith: element(id))
        wait(for: [ready], timeout: slow)
    }

    /// Opens Prism on one scene with the phone's appearance set for it, whatever the simulator's own is.
    private func open(_ scene: String, appearance: String) {
        app.terminate()
        app.launchArguments = ["-PrismScreenshot", scene, "-PrismAppearance", appearance, "-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launch()
        XCTAssertTrue(element("address").waitForExistence(timeout: slow))
    }

    /// The colour of one point of the screen, each part from 0 to 1. The point is given as on the screen, from its top left.
    private func colour(x: CGFloat, y: CGFloat) -> (red: CGFloat, green: CGFloat, blue: CGFloat) {
        let screen = app.windows.firstMatch.frame.size
        guard let picture = app.screenshot().image.cgImage, screen.width > 0, screen.height > 0,
              let space = CGColorSpace(name: CGColorSpace.sRGB),
              let one = CGContext(data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4, space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return (-1, -1, -1) }
        let w = CGFloat(picture.width), h = CGFloat(picture.height)
        let px = min(w - 1, max(0, (x / screen.width * w).rounded(.down))), py = min(h - 1, max(0, (y / screen.height * h).rounded(.down)))
        // Drawn so that the wanted point lands on the one pixel there is. Core Graphics counts rows from the bottom.
        one.draw(picture, in: CGRect(x: -px, y: -(h - 1 - py), width: w, height: h))
        guard let bytes = one.data else { return (-1, -1, -1) }
        let part = { (i: Int) in CGFloat(bytes.load(fromByteOffset: i, as: UInt8.self)) / 255 }
        return (part(0), part(1), part(2))
    }

    private func light(_ c: (red: CGFloat, green: CGFloat, blue: CGFloat)) -> CGFloat { (c.red + c.green + c.blue) / 3 }

    func testSwipeTheAddressForTheNextTabAndBack() {
        open("page")
        waitForLabel("address", "apple.com")
        drag(element("address"), by: CGVector(dx: -230, dy: 0), start: CGVector(dx: 0.75, dy: 0.5))
        waitForLabel("address", "wikipedia.org")
        picture("next-tab")
        drag(element("address"), by: CGVector(dx: 230, dy: 0), start: CGVector(dx: 0.2, dy: 0.5))
        waitForLabel("address", "apple.com")
    }

    func testSwipeTheAddressUpForAllTabs() {
        open("page")
        drag(element("address"), by: CGVector(dx: 0, dy: -260))
        XCTAssertTrue(element("overview-checkmark").waitForExistence(timeout: slow))
        picture("all-tabs")
        element("overview-checkmark").tap()
        XCTAssertTrue(element("overview-checkmark").waitForNonExistence(timeout: slow))
    }

    /// A card in the overview grows back into its page.
    func testPickingACardOpensItsPage() {
        open("page")
        waitForPage()
        drag(element("address"), by: CGVector(dx: 0, dy: -260))
        XCTAssertTrue(element("overview-checkmark").waitForExistence(timeout: slow))
        app.buttons.matching(NSPredicate(format: "label CONTAINS 'Wikipedia'")).firstMatch.tap()
        XCTAssertTrue(element("overview-checkmark").waitForNonExistence(timeout: slow))
        waitForLabel("address", "wikipedia.org")
        XCTAssertTrue(element("address").isHittable)
        picture("picked-card")
    }

    /// Beam comes out of the address and goes back into it.
    func testBeamOpensFromTheAddressAndCloses() {
        open("page")
        waitForPage()
        element("address").tap()
        let cancel = app.buttons["Cancel"].firstMatch
        XCTAssertTrue(cancel.waitForExistence(timeout: slow))
        picture("beam")
        cancel.tap()
        XCTAssertTrue(cancel.waitForNonExistence(timeout: slow))
        XCTAssertTrue(element("address").isHittable)
        picture("beam-closed")
    }

    /// A finger can take hold of a move that is still running, exactly where the thing is on screen.
    func testARunningMoveCanBeCaught() {
        app.launchArguments = ["-PrismScreenshot", "catch", "-PrismSlow", "10", "-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        // Prism says when it is done. Looking for the report meanwhile would hold up its moves, on the same thread.
        let done = XCTDarwinNotificationExpectation(notificationName: "local.prism.browser.ios.caught")
        app.launch()
        wait(for: [done], timeout: slow * 2)
        let report = element("motion-report")
        XCTAssertTrue(report.waitForExistence(timeout: slow * 4))
        print("Caught: \(report.label)")
        for name in ["tab", "sidebar", "page"] { XCTAssertTrue(report.label.contains("\(name) caught"), report.label) }
        XCTAssertTrue(report.label.contains("keyboard gone"), report.label)
        XCTAssertTrue(report.label.contains("all put away"), report.label)
    }

    /// For a film of the moves between their ends ("Film: yes" in the commit message): twelve times slower than life.
    func testTheMovesInSlowMotion() throws {
        guard ProcessInfo.processInfo.environment["PRISM_FILM"] == "1" else { throw XCTSkip("Only for a film") }
        app.launchArguments = ["-PrismScreenshot", "page", "-PrismSlow", "12", "-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launch()
        XCTAssertTrue(element("address").waitForExistence(timeout: slow))
        waitForPage()
        drag(element("address"), by: CGVector(dx: 0, dy: -260))
        XCTAssertTrue(element("overview-checkmark").waitForExistence(timeout: slow))
        app.buttons.matching(NSPredicate(format: "label CONTAINS 'Wikipedia'")).firstMatch.tap()
        XCTAssertTrue(element("overview-checkmark").waitForNonExistence(timeout: slow))
        sleep(4)
        drag(element("address"), by: CGVector(dx: 230, dy: 0), start: CGVector(dx: 0.2, dy: 0.5))
        waitForLabel("address", "apple.com")
        sleep(4)
        element("address").tap()
        let cancel = app.buttons["Cancel"].firstMatch
        XCTAssertTrue(cancel.waitForExistence(timeout: slow))
        cancel.tap()
        XCTAssertTrue(cancel.waitForNonExistence(timeout: slow))
        element("sidebar-button").tap()
        XCTAssertTrue(element("sidebar-gearshape").waitForExistence(timeout: slow))
        picture("sidebar-foot")
    }

    func testLeftEdgeOpensTheSidebarAndASwipeClosesIt() {
        // A light page: a real site can hold up a slow simulator for longer than the finger is on the screen.
        open("light")
        waitForPage()
        let edge = app.coordinate(withNormalizedOffset: CGVector(dx: 0.002, dy: 0.45))
        edge.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.85, dy: 0.45)), withVelocity: 900, thenHoldForDuration: 0)
        XCTAssertTrue(element("sidebar-gearshape").waitForExistence(timeout: slow))
        picture("sidebar-from-edge")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
        XCTAssertTrue(element("sidebar-gearshape").waitForNonExistence(timeout: slow))
    }

    /// The spaces box: a swipe, then a tap on a name.
    func testTheSpacesBoxChangesTheSpace() {
        let work = openSidebar()
        drag(work, by: CGVector(dx: -120, dy: 0))
        waitForSelected(work, true)
        picture("next-space")
        app.buttons["Personal"].firstMatch.tap()
        waitForSelected(work, false)
    }

    func testASwipeOverTheTabsChangesTheSpace() {
        let work = openSidebar()
        swipe(from: CGVector(dx: 0.7, dy: 0.65), to: CGVector(dx: 0.1, dy: 0.65))
        waitForSelected(work, true)
    }

    func testASwipeOverTheAddressInTheSidebarChangesTheSpace() {
        let work = openSidebar()
        swipe(from: CGVector(dx: 0.7, dy: 0.17), to: CGVector(dx: 0.2, dy: 0.17))
        waitForSelected(work, true)
        // The swipe ended on the address it began on, which must not open Beam.
        XCTAssertTrue(element("sidebar-gearshape").exists)
        picture("swiped-over-the-address")
    }

    private func openSidebar() -> XCUIElement {
        open("sidebar")
        XCTAssertTrue(element("sidebar-gearshape").waitForExistence(timeout: slow))
        waitForPage()
        return app.buttons["Work"].firstMatch
    }

    private func swipe(from: CGVector, to: CGVector) {
        app.coordinate(withNormalizedOffset: from).press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: to), withVelocity: 350, thenHoldForDuration: 0.1)
    }

    private func waitForSelected(_ button: XCUIElement, _ on: Bool) {
        wait(for: [expectation(for: NSPredicate(format: "isSelected == %@", NSNumber(value: on)), evaluatedWith: button)], timeout: slow)
    }

    func testReadingDownMakesTheBarSmall() {
        open("page")
        waitForPage()
        app.swipeUp()
        XCTAssertTrue(element("small-address").waitForExistence(timeout: slow))
        picture("small-bar")
        element("small-address").tap()
        XCTAssertTrue(element("address").waitForExistence(timeout: slow))
    }

    /// What a site pins to the bottom stays above Prism's bar and can be tapped, with the bar whole and small.
    func testASitesOwnMenuStaysAboveTheBar() {
        open("pinned")
        let menu = app.webViews.buttons["Site menu"].firstMatch
        XCTAssertTrue(menu.waitForExistence(timeout: slow))
        picture("site-menu")
        XCTAssertLessThanOrEqual(menu.frame.maxY, element("address").frame.minY + 1)
        menu.tap()
        let once = app.webViews.buttons["Tapped 1"].firstMatch
        XCTAssertTrue(once.waitForExistence(timeout: slow))
        app.swipeUp()
        XCTAssertTrue(element("small-address").waitForExistence(timeout: slow))
        picture("site-menu-small-bar")
        once.tap()
        XCTAssertTrue(app.webViews.buttons["Tapped 2"].firstMatch.waitForExistence(timeout: slow))
    }

    /// A site's header sits below the clock and its buttons take taps, before and after reading down the page; the page
    /// ends just above Prism's bar, with no empty band under it.
    func testASitesHeaderCanBeTappedAndThePageEndsAtTheBar() {
        open("header")
        let header = app.webViews.buttons["Header button"].firstMatch
        XCTAssertTrue(header.waitForExistence(timeout: slow))
        picture("header-top")
        XCTAssertGreaterThanOrEqual(header.frame.minY, 40)
        header.tap()
        let once = app.webViews.buttons["Header tapped 1"].firstMatch
        XCTAssertTrue(once.waitForExistence(timeout: slow))
        for _ in 0..<6 { app.swipeUp(velocity: .fast) }
        let end = app.webViews.staticTexts["End of page"].firstMatch
        XCTAssertTrue(end.waitForExistence(timeout: slow))
        sleep(2)
        picture("header-end")
        let bar = element("address").exists ? element("address") : element("small-address")
        XCTAssertLessThanOrEqual(end.frame.maxY, bar.frame.minY + 1)
        XCTAssertGreaterThan(end.frame.maxY, bar.frame.minY - 90)
        for _ in 0..<6 { app.swipeDown(velocity: .fast) }
        sleep(2)
        picture("header-back")
        once.tap()
        XCTAssertTrue(app.webViews.buttons["Header tapped 2"].firstMatch.waitForExistence(timeout: slow))
    }

    /// The start page's glass pyramid: a tap switches its light, a finger spins it, and neither changes the space.
    func testTheGlassPyramidTurnsAndItsLightSwitches() {
        open("start")
        let logo = element("logo")
        XCTAssertTrue(logo.waitForExistence(timeout: slow))
        sleep(12)
        picture("logo-with-light")
        let lit = logo.screenshot().pngRepresentation
        logo.tap()
        sleep(8)
        picture("logo-without-light")
        XCTAssertNotEqual(lit, logo.screenshot().pngRepresentation)
        let middle = logo.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.5))
        middle.press(forDuration: 0.05, thenDragTo: middle.withOffset(CGVector(dx: 90, dy: 0)), withVelocity: 900, thenHoldForDuration: 0)
        picture("logo-spinning")
        XCTAssertTrue(logo.exists)
    }

    /// On its side the phone is short: the sites stand beside the pyramid, and nothing slides under the bar. Upright it
    /// is one column again. The start page has no search field of its own, only the bar's.
    func testTheStartPageOnItsSideStaysAboveTheBar() {
        let device = XCUIDevice.shared
        device.orientation = .landscapeLeft
        open("start-sites")
        let logo = element("logo"), bar = element("address")
        let favorite = app.buttons.matching(NSPredicate(format: "label CONTAINS 'GitHub'")).firstMatch
        let visited = app.buttons.matching(NSPredicate(format: "label CONTAINS 'Hacker News'")).firstMatch
        // Nothing is judged before the phone is upright again, so a failure never leaves it on its side.
        let there = logo.waitForExistence(timeout: slow) && favorite.waitForExistence(timeout: slow) && visited.waitForExistence(timeout: slow)
        for _ in 0..<30 where app.windows.firstMatch.frame.width < app.windows.firstMatch.frame.height { sleep(1) }
        sleep(3)
        picture("start-on-its-side")
        // The app's own picture comes out cut off on a phone on its side in the simulator, so the whole screen's is kept too.
        let screen = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        screen.name = "start-on-its-side-screen"
        screen.lifetime = .keepAlways
        add(screen)
        let onItsSide = app.windows.firstMatch.frame
        let besideEachOther = there && logo.frame.maxX < favorite.frame.minX
        let clearOfTheBar = there && logo.frame.maxY < bar.frame.minY && favorite.frame.maxY < bar.frame.minY && visited.frame.maxY < bar.frame.minY
        // The bar's own field answers to the same words, and to the tests it is a button too: it does not count.
        let fields = app.buttons.matching(NSPredicate(format: "label CONTAINS 'Search or enter address' AND NOT (identifier IN {'address', 'small-address'})")).allElementsBoundByIndex
        let ownField = fields.filter { !bar.frame.insetBy(dx: -8, dy: -8).contains($0.frame) }.count
        device.orientation = .portrait
        for _ in 0..<30 where app.windows.firstMatch.frame.width > app.windows.firstMatch.frame.height { sleep(1) }
        sleep(3)
        picture("start-upright")
        XCTAssertTrue(there, "The pyramid, a favorite and a visited site are on the start page")
        XCTAssertGreaterThan(onItsSide.width, onItsSide.height)
        XCTAssertTrue(besideEachOther, "On its side the sites stand beside the pyramid")
        XCTAssertTrue(clearOfTheBar, "On its side nothing lies under the bar")
        XCTAssertEqual(ownField, 0, "The only search field is the bar's")
        XCTAssertLessThan(logo.frame.maxY, favorite.frame.minY)
        XCTAssertLessThan(visited.frame.maxY, bar.frame.minY)
    }

    /// Over a page, the strip under the clock and the glass under the bar take the page's tone and not the phone's: a
    /// white page on a dark phone has no grey band, a dark page on a light phone no pale one. A page that sets no
    /// colours at all is white, as the web has it.
    func testTheEdgesTakeThePagesTone() {
        for (scene, phone) in [("tone-white", "dark"), ("tone-dark", "light"), ("tone-plain", "dark")] {
            open(scene, appearance: phone)
            waitForPage()
            sleep(5)
            picture("\(scene)-page-on-a-\(phone)-phone")
            let screen = app.windows.firstMatch.frame.size
            // Left of the clock and low in its strip; and the corner under the bar.
            let top = light(colour(x: 6, y: 50)), bottom = light(colour(x: 6, y: screen.height - 6))
            if scene == "tone-dark" {
                XCTAssertLessThan(top, 0.3, "Under the clock: \(scene) on a \(phone) phone")
                XCTAssertLessThan(bottom, 0.4, "Under the bar: \(scene) on a \(phone) phone")
            } else {
                XCTAssertGreaterThan(top, 0.9, "Under the clock: \(scene) on a \(phone) phone")
                XCTAssertGreaterThan(bottom, 0.8, "Under the bar: \(scene) on a \(phone) phone")
            }
        }
    }

    /// In the dark, Settings and its pages stand on Prism's own colour, not the system's grey. And among all tabs the
    /// last row of cards comes to rest above the spaces box.
    func testSettingsAndAllTabsInTheDark() {
        open("settings", appearance: "dark")
        let row = app.staticTexts["Appearance"].firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: slow))
        sleep(3)
        picture("settings-in-the-dark")
        let screen = app.windows.firstMatch.frame.size
        // The ground beside the rows. Prism's is blue in the dark, the system's is grey.
        var ground = colour(x: 5, y: screen.height * 0.6)
        XCTAssertGreaterThan(ground.blue - ground.red, 0.03, "Settings stand on Prism's colour")
        row.tap()
        XCTAssertTrue(app.staticTexts["Accent Colour"].firstMatch.waitForExistence(timeout: slow))
        sleep(3)
        picture("appearance-in-the-dark")
        ground = colour(x: 5, y: screen.height * 0.6)
        XCTAssertGreaterThan(ground.blue - ground.red, 0.03, "A page of Settings stands on Prism's colour")

        open("light", appearance: "dark")
        drag(element("address"), by: CGVector(dx: 0, dy: -260))
        let add = element("overview-plus")
        XCTAssertTrue(add.waitForExistence(timeout: slow))
        sleep(3)
        picture("all-tabs-in-the-dark")
        app.swipeUp()
        sleep(3)
        picture("all-tabs-at-the-end")
        let titles = ["iPhone - Apple", "Prism - Wikipedia", "batuarchv/Prism-Browser", "YouTube", "Hacker News"]
        let cards = titles.map { app.buttons.matching(NSPredicate(format: "label CONTAINS %@", $0)).firstMatch }.filter(\.exists)
        XCTAssertFalse(cards.isEmpty)
        let last = cards.map(\.frame.maxY).max() ?? 0
        // The spaces box lies above the + button, with the room the cards fade out in above it.
        XCTAssertLessThan(last, add.frame.minY - 90, "The last row rests above the spaces box")
    }

    /// Needs a Mac to talk to: ios/Tests/link-mac.cjs, whose code the workflow hands over.
    func testLinksWithAMacAndSyncsByItself() throws {
        guard let code = ProcessInfo.processInfo.environment["PRISM_LINK"], !code.isEmpty else { throw XCTSkip("No Mac to link with") }
        app.launchArguments = ["-PrismLink", code, "-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launch()
        XCTAssertTrue(element("sidebar-button").waitForExistence(timeout: slow))
        element("sidebar-button").tap()
        XCTAssertTrue(element("sidebar-gearshape").waitForExistence(timeout: slow))
        picture("mac-tabs-in-the-sidebar")
        element("sidebar-gearshape").tap()
        XCTAssertTrue(app.buttons["Your Mac"].waitForExistence(timeout: slow))
        app.buttons["Your Mac"].tap()
        XCTAssertTrue(app.staticTexts["Test Mac"].waitForExistence(timeout: slow))
        // Passwords, cards, passkeys and sign-ins wait for a yes on both sides: the passcode here, and the stand-in Mac says yes.
        let all = app.buttons["sync-all-secrets"]
        for _ in 0..<6 where !(all.exists && all.isHittable) { app.swipeUp() }
        // A second try of this test finds them on already.
        if all.exists {
            all.tap()
            // A busy simulator can refuse the question before it shows it; the button is back then.
            if !passcodeField.waitForExistence(timeout: 45), all.exists { all.tap() }
            passcode()
        }
        picture("your-mac")
        app.navigationBars.buttons.firstMatch.tap()
        XCTAssertTrue(app.buttons["Passwords"].waitForExistence(timeout: slow))
        app.buttons["Passwords"].tap()
        passcode()
        XCTAssertTrue(app.staticTexts["login.example"].waitForExistence(timeout: slow))
        app.staticTexts["Cards"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["Mastercard •••• 4444"].waitForExistence(timeout: slow))
        app.navigationBars.buttons.firstMatch.tap()
        app.staticTexts["Passkeys"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["ada-mac"].waitForExistence(timeout: slow))
        picture("passkeys-from-the-mac")
        // The Mac's sign-in to a site and its passkey both work here, and the new sign-in goes back to the Mac.
        app.terminate()
        app.launch()
        openShop()
        XCTAssertTrue(app.webViews.staticTexts["Signed in as Ada of the Mac"].waitForExistence(timeout: slow))
        app.webViews.buttons["Use a passkey"].tap()
        let mine = app.alerts.buttons["ada-mac"], only = app.alerts.buttons["Continue"]
        XCTAssertTrue(app.alerts.firstMatch.waitForExistence(timeout: slow))
        (mine.exists ? mine : only).tap()
        passcode()
        XCTAssertTrue(app.webViews.staticTexts["Passkey accepted"].waitForExistence(timeout: slow))
        // The site keeps this sign-in under another name than the Mac's, so it is news there.
        app.webViews.firstMatch.swipeDown()
        // Everything else is on from the start: the Mac's board, with its picture.
        app.terminate()
        app.launch()
        XCTAssertTrue(element("sidebar-button").waitForExistence(timeout: slow))
        element("sidebar-button").tap()
        XCTAssertTrue(element("sidebar-square.grid.2x2").waitForExistence(timeout: slow))
        picture("spaces-from-the-mac")
        XCTAssertTrue(app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Studio'")).firstMatch.exists)
        element("sidebar-square.grid.2x2").tap()
        let board = app.staticTexts["Board from the Mac"]
        XCTAssertTrue(board.waitForExistence(timeout: slow))
        board.tap()
        XCTAssertTrue(element("Image").waitForExistence(timeout: slow))
        picture("board-from-the-mac")
    }

    private func openShop() {
        XCTAssertTrue(element("address").waitForExistence(timeout: slow) || element("sidebar-button").exists)
        app.open(URL(string: "prism://open?url=https://shop.prism.test:8443/")!)
    }

    /// A passkey is made and used on a site that checks it as real ones do (ios/Tests/shop.cjs), and a saved card fills its form.
    func testPasskeysAndCardsWorkOnASite() throws {
        guard ProcessInfo.processInfo.environment["PRISM_LINK"]?.isEmpty == false else { throw XCTSkip("No site to try it on") }
        app.launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launch()
        XCTAssertTrue(element("sidebar-button").waitForExistence(timeout: slow))
        element("sidebar-button").tap()
        XCTAssertTrue(element("sidebar-gearshape").waitForExistence(timeout: slow))
        element("sidebar-gearshape").tap()
        XCTAssertTrue(app.buttons["Passwords"].waitForExistence(timeout: slow))
        app.buttons["Passwords"].tap()
        passcode()
        XCTAssertTrue(app.staticTexts["Cards"].firstMatch.waitForExistence(timeout: slow))
        picture("passwords")
        app.staticTexts["Cards"].firstMatch.tap()
        XCTAssertTrue(app.buttons["Add Card"].waitForExistence(timeout: slow))
        app.buttons["Add Card"].tap()
        for (field, text) in [("card-number", "4111111111111111"), ("card-name", "Ada Test"), ("card-expiry", "0931")] {
            let box = app.textFields[field]
            XCTAssertTrue(box.waitForExistence(timeout: slow))
            box.tap()
            box.typeText(text)
        }
        picture("add-card")
        app.buttons["Save"].tap()
        XCTAssertTrue(app.staticTexts["Visa •••• 1111"].waitForExistence(timeout: slow))
        app.terminate()
        app.launch()
        openShop()
        let make = app.webViews.buttons["Make a passkey"]
        XCTAssertTrue(make.waitForExistence(timeout: slow))
        make.tap()
        XCTAssertTrue(app.alerts.buttons["Save"].waitForExistence(timeout: slow))
        picture("make-a-passkey")
        app.alerts.buttons["Save"].tap()
        passcode()
        XCTAssertTrue(app.webViews.staticTexts["Passkey made"].waitForExistence(timeout: slow))
        app.webViews.buttons["Use a passkey"].tap()
        // With the Mac's passkey here too (the test before this one), Prism asks which.
        XCTAssertTrue(app.alerts.firstMatch.waitForExistence(timeout: slow))
        (app.alerts.buttons["ada"].exists ? app.alerts.buttons["ada"] : app.alerts.buttons["Continue"]).tap()
        passcode()
        XCTAssertTrue(app.webViews.staticTexts["Passkey accepted"].waitForExistence(timeout: slow))
        app.webViews.textFields["Card number"].tap()
        let card = app.buttons["Visa •••• 1111"]
        XCTAssertTrue(card.waitForExistence(timeout: slow))
        sleep(3)
        picture("card-over-the-keyboard")
        // Clear of the keyboard and of WebKit's row of arrows above it.
        let done = app.buttons["Done"].firstMatch, keys = app.keyboards.firstMatch
        XCTAssertLessThanOrEqual(card.frame.maxY, (done.exists ? done : keys).frame.minY + 1)
        card.tap()
        passcode()
        let filled = app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Form: 4111111111111111, Ada Test, 09'")).firstMatch
        XCTAssertTrue(filled.waitForExistence(timeout: slow))
        picture("card-filled")
    }

    // MARK: Saved passwords, with made-up logins on the sign-in pages of ios/Tests/shop.cjs

    /// A second try of a test meets what the first one saved, so each has its own names.
    private let tag = Int.random(in: 100...999)
    private func name(_ who: String) -> String { "\(who)\(tag)@prism.test" }

    /// Opens the plain sign-in page; the others are links on it.
    private func openSignIn() throws {
        guard ProcessInfo.processInfo.environment["PRISM_LINK"]?.isEmpty == false else { throw XCTSkip("No site to try it on") }
        app.launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launch()
        XCTAssertTrue(element("address").waitForExistence(timeout: slow) || element("sidebar-button").exists)
        app.open(URL(string: "prism://open?url=https://shop.prism.test:8443/in")!)
        says("Ready: /in")
    }

    private func says(_ text: String) {
        let line = app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", text)).firstMatch
        if !line.waitForExistence(timeout: slow) {
            picture("not-there")
            XCTFail("The page never said: \(text)")
        }
    }

    private func go(_ link: String, _ path: String) {
        let there = app.webViews.staticTexts["Ready: " + path]
        app.webViews.links[link].firstMatch.tap()
        // A page that has just come up can miss a tap on the slow simulator.
        if !there.waitForExistence(timeout: 30) { app.webViews.links[link].firstMatch.tap() }
        says("Ready: " + path)
    }

    private func box(_ name: String, secure: Bool = false) -> XCUIElement { (secure ? app.webViews.secureTextFields : app.webViews.textFields)[name].firstMatch }

    private func write(_ text: String, in name: String, secure: Bool = false) {
        let field = box(name, secure: secure)
        XCTAssertTrue(field.waitForExistence(timeout: slow))
        field.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: slow))
        field.typeText(text)
    }

    /// Taps the field and the saved login that Prism shows for it.
    private func pick(_ login: String, in name: String, secure: Bool = false) {
        box(name, secure: secure).tap()
        let chip = app.buttons[login].firstMatch
        let came = chip.waitForExistence(timeout: 30)
        if !came { picture("no-login-for-\(name)") }
        XCTAssertTrue(came, "Prism shows \(login) for \(name)")
        sleep(2)
        chip.tap()
    }

    /// "Save password?" comes up for this account, and the person says yes.
    private func save(_ login: String) {
        XCTAssertTrue(app.staticTexts["Save password for shop.prism.test?"].waitForExistence(timeout: slow))
        XCTAssertTrue(app.staticTexts[login].exists, "It names \(login)")
        picture("save-password")
        app.buttons["Save"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["Save password for shop.prism.test?"].waitForNonExistence(timeout: slow))
    }

    private func asksNothing() {
        sleep(4)
        XCTAssertFalse(app.buttons["Not Now"].exists, "A login Prism knows isn't offered again")
    }

    func testAPasswordIsSavedFilledAndChanged() throws {
        try openSignIn()
        for (login, password) in [(name("ada"), "made-up-1"), (name("bob"), "made-up-2")] {
            write(login, in: "Email")
            write(password, in: "Password", secure: true)
            app.webViews.buttons["Sign in"].tap()
            says("Sent: \(login.prefix { $0 != "@" }), \(password)")
            save(login)
            go("Plain", "/in")
        }
        // Both accounts come up, and the one picked goes in, from either field.
        box("Email").tap()
        XCTAssertTrue(app.buttons[name("ada")].waitForExistence(timeout: slow))
        XCTAssertTrue(app.buttons[name("bob")].exists)
        sleep(2)
        picture("two-accounts-over-the-keyboard")
        app.buttons[name("bob")].firstMatch.tap()
        says("Fields: bob\(tag), made-up-2")
        pick(name("ada"), in: "Password", secure: true)
        says("Fields: ada\(tag), made-up-1")
        picture("password-filled")
        app.webViews.buttons["Sign in"].tap()
        says("Sent: ada\(tag), made-up-1")
        asksNothing()
        // A new password takes the old one's place.
        go("Change password", "/in/change")
        pick(name("ada"), in: "Old password", secure: true)
        says("Fields: ada\(tag), made-up-1, empty, empty")
        write("made-up-3", in: "New password", secure: true)
        XCTAssertFalse(app.buttons[name("ada")].exists, "No saved login for a new password")
        write("made-up-3", in: "Again", secure: true)
        app.webViews.buttons["Change password"].tap()
        says("Sent: ada\(tag), made-up-3")
        save(name("ada"))
        go("Plain", "/in")
        box("Email").tap()
        XCTAssertTrue(app.buttons[name("ada")].waitForExistence(timeout: slow))
        XCTAssertEqual(app.buttons.matching(identifier: name("ada")).count, 1)
        app.buttons[name("ada")].firstMatch.tap()
        says("Fields: ada\(tag), made-up-3")
    }

    func testAPasswordIsSavedAndFilledInTwoSteps() throws {
        try openSignIn()
        go("Two steps", "/in/name")
        write(name("carol"), in: "Email")
        app.webViews.buttons["Next"].tap()
        says("Ready: /in/password")
        write("made-up-4", in: "Password", secure: true)
        app.webViews.buttons["Sign in"].tap()
        says("Sent: nothing, made-up-4")
        save(name("carol"))
        // And back, a step at a time. The field out of sight on the first page gets nothing.
        go("Two steps", "/in/name")
        pick(name("carol"), in: "Email")
        says("Fields: carol\(tag), empty")
        picture("first-step-filled")
        app.webViews.buttons["Next"].tap()
        says("Ready: /in/password")
        pick(name("carol"), in: "Password", secure: true)
        says("Fields: made-up-4")
        app.webViews.buttons["Sign in"].tap()
        says("Sent: nothing, made-up-4")
        asksNothing()
    }

    func testAPasswordStaysWithItsSiteAndForm() throws {
        try openSignIn()
        write(name("dora"), in: "Email")
        write("made-up-5", in: "Password", secure: true)
        app.webViews.buttons["Sign in"].tap()
        says("Sent: dora\(tag), made-up-5")
        save(name("dora"))
        // The form the person is in, not the one to join above it.
        go("Join or sign in", "/in/join")
        pick(name("dora"), in: "Kullanıcı adı")
        says("Fields: empty, empty, dora\(tag), made-up-5")
        picture("the-right-form")
        // Another site gets no login, but the frame of this one inside it does, and only there.
        go("Bank", "/in/bank")
        box("Bank user").tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: slow))
        sleep(5)
        XCTAssertFalse(app.buttons[name("dora")].exists, "bank.test is another site")
        picture("nothing-for-another-site")
        pick(name("dora"), in: "Frame email")
        says("Fields: dora\(tag), made-up-5")
        says("Ready: /in/bank")
        picture("the-frame-filled")
        // Without a secure connection nothing is offered.
        app.webViews.links["Not secure"].firstMatch.tap()
        says("Ready: /in")
        box("Email").tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: slow))
        sleep(5)
        XCTAssertFalse(app.buttons[name("dora")].exists, "Nothing over plain http")
    }

    /// The system asks for the passcode over the app. The simulator has none and takes any.
    private var passcodeField: XCUIElement { XCUIApplication(bundleIdentifier: "com.apple.springboard").secureTextFields.firstMatch }

    private func passcode() {
        let field = passcodeField
        // A busy simulator can refuse the question before it shows it. Passwords has a button to ask again.
        if !field.waitForExistence(timeout: 45), app.buttons["Unlock"].exists { app.buttons["Unlock"].tap() }
        XCTAssertTrue(field.waitForExistence(timeout: slow))
        field.tap()
        field.typeText("1\n")
        XCTAssertTrue(field.waitForNonExistence(timeout: slow))
    }

    func testPinchShowsAllTabs() {
        open("page")
        waitForPage()
        // A wide line in the middle of the page: over the whole page one finger would land on the bar.
        let line = app.webViews.staticTexts.allElementsBoundByIndex.first { $0.frame.width > 200 && $0.frame.minY > 90 && $0.frame.maxY < 700 }
        (line ?? app.webViews.staticTexts.firstMatch).pinch(withScale: 0.3, velocity: -2)
        XCTAssertTrue(element("overview-checkmark").waitForExistence(timeout: slow))
    }

    func testASidewaysSwipeOnThePageKeepsTheTab() {
        open("page")
        waitForPage()
        app.swipeLeft()
        waitForLabel("address", "apple.com")
    }

    /// Split View, on a screen wide enough for two pages (an open iPhone Duo, an iPad): a touch on the page beside brings
    /// it to the front with the bar under it, the divider rests where it is let go, and pushed to the edge it leaves one page.
    func testSplitViewOnAWideScreen() throws {
        let device = XCUIDevice.shared
        var duo = false
        #if compiler(>=6.4)
        if #available(iOS 27.1, *), let hinge = device.hinge {
            // Held upright, the Duo opens like a book and its inner display is wide.
            hinge.angle = .pi
            duo = true
        }
        #endif
        let wide: UIDeviceOrientation = duo ? .portrait : .landscapeLeft
        device.orientation = wide
        // Light pages, so the simulator has time for the fingers: with Apple's page beside Wikipedia's a tap can be lost.
        open("split-light")
        guard element("split-divider").waitForExistence(timeout: 20) else {
            if duo { return XCTFail("Missing divider on the open Duo") }
            throw XCTSkip("Only one page fits on this screen")
        }
        XCTAssertTrue(element("split-caption").exists)
        waitForLabel("address", "name=page1")
        picture("split-side-by-side")
        // The whole bar is on the screen, under its own page.
        let bar = element("address").frame, screen = app.windows.firstMatch.frame
        XCTAssertLessThanOrEqual(bar.maxY, screen.maxY)
        XCTAssertLessThan(bar.maxX, element("split-divider").frame.midX)
        element("split-caption").tap()
        waitForLabel("address", "name=page2")
        let divider = element("split-divider")
        let middle = divider.frame.midX
        drag(divider, by: CGVector(dx: -divider.frame.minX * 0.3, dy: 0))
        XCTAssertTrue(element("split-divider").waitForExistence(timeout: slow))
        XCTAssertEqual(divider.frame.midX, middle * 2 / 3, accuracy: 4)
        picture("split-moved")
        device.orientation = duo ? .landscapeLeft : .portrait
        XCTAssertTrue(element("split-divider").waitForExistence(timeout: slow))
        XCTAssertGreaterThan(divider.frame.width, divider.frame.height)
        picture("split-stacked")
        device.orientation = wide
        let edge = element("split-divider")
        _ = edge.waitForExistence(timeout: slow)
        drag(edge, by: CGVector(dx: -edge.frame.midX + 6, dy: 0))
        XCTAssertTrue(element("split-divider").waitForNonExistence(timeout: slow))
        // The page that was in front, the second, has the screen.
        waitForLabel("address", "name=page2")
    }
}
