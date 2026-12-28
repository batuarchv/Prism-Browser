import XCTest

/// Moves real fingers over the app in the simulator: every gesture the Gestures page in Settings promises.
final class GestureTests: XCTestCase {
    private var app: XCUIApplication!
    /// The cloud's simulator can take most of a minute for a step.
    private let slow: TimeInterval = 60

    override func setUp() {
        continueAfterFailure = false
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

    func testLeftEdgeOpensTheSidebarAndASwipeClosesIt() {
        open("page")
        waitForPage()
        let edge = app.coordinate(withNormalizedOffset: CGVector(dx: 0.002, dy: 0.45))
        edge.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.85, dy: 0.45)), withVelocity: 900, thenHoldForDuration: 0)
        XCTAssertTrue(element("sidebar-gearshape").waitForExistence(timeout: slow))
        picture("sidebar-from-edge")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
        XCTAssertTrue(element("sidebar-gearshape").waitForNonExistence(timeout: slow))
    }

    func testASwipeInTheSidebarChangesTheSpace() {
        open("sidebar")
        XCTAssertTrue(element("sidebar-gearshape").waitForExistence(timeout: slow))
        let work = app.buttons["Work"].firstMatch
        XCTAssertTrue(work.waitForExistence(timeout: slow))
        XCTAssertFalse(work.isSelected)
        let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.7, dy: 0.65))
        from.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.1, dy: 0.65)), withVelocity: 900, thenHoldForDuration: 0)
        wait(for: [expectation(for: NSPredicate(format: "isSelected == true"), evaluatedWith: work)], timeout: slow)
        picture("next-space")
        app.buttons["Personal"].firstMatch.tap()
        wait(for: [expectation(for: NSPredicate(format: "isSelected == false"), evaluatedWith: work)], timeout: slow)
        picture("space-from-its-name")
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

    func testPinchShowsAllTabs() {
        open("page")
        waitForPage()
        app.webViews.firstMatch.pinch(withScale: 0.4, velocity: -2)
        XCTAssertTrue(element("overview-checkmark").waitForExistence(timeout: slow))
    }

    func testASidewaysSwipeOnThePageKeepsTheTab() {
        open("page")
        waitForPage()
        app.swipeLeft()
        waitForLabel("address", "apple.com")
    }
}
