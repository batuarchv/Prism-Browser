import XCTest

/// Moves real fingers over the app in the simulator: every gesture the Gestures page in Settings promises.
final class GestureTests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() {
        continueAfterFailure = false
        app = XCUIApplication()
    }

    /// Opens Prism with five tabs of real sites; nothing is saved.
    private func open(_ scene: String) {
        app.launchArguments = ["-PrismScreenshot", scene, "-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launch()
        XCTAssertTrue(element("address").waitForExistence(timeout: 30))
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
        wait(for: [ready], timeout: 10)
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
        XCTAssertTrue(element("overview-checkmark").waitForExistence(timeout: 8))
        picture("all-tabs")
        element("overview-checkmark").tap()
        XCTAssertTrue(element("overview-checkmark").waitForNonExistence(timeout: 8))
    }

    func testLeftEdgeOpensTheSidebarAndASwipeClosesIt() {
        open("page")
        sleep(6)
        let edge = app.coordinate(withNormalizedOffset: CGVector(dx: 0.002, dy: 0.45))
        edge.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.85, dy: 0.45)), withVelocity: 900, thenHoldForDuration: 0)
        XCTAssertTrue(element("sidebar-gearshape").waitForExistence(timeout: 8))
        picture("sidebar-from-edge")
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
        XCTAssertTrue(element("sidebar-gearshape").waitForNonExistence(timeout: 8))
    }

    func testReadingDownMakesTheBarSmall() {
        open("page")
        sleep(12)
        app.swipeUp()
        XCTAssertTrue(element("small-address").waitForExistence(timeout: 8))
        picture("small-bar")
        element("small-address").tap()
        XCTAssertTrue(element("address").waitForExistence(timeout: 8))
    }

    func testPinchShowsAllTabs() {
        open("page")
        sleep(8)
        app.webViews.firstMatch.pinch(withScale: 0.4, velocity: -2)
        XCTAssertTrue(element("overview-checkmark").waitForExistence(timeout: 8))
    }

    func testTwoFingersChangeNothingWhenOneFingerScrolls() {
        open("page")
        sleep(6)
        app.swipeLeft()
        waitForLabel("address", "apple.com")
    }
}
