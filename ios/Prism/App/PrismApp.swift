import SwiftUI

@main
struct PrismApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @State private var store = BrowserStore.shared
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            BrowserView()
                .environment(store)
                .preferredColorScheme(store.settings.appearance.colorScheme)
                .tint(store.theme.accent)
                .onOpenURL { store.handleOpenURL($0) }
                .onReceive(NotificationCenter.default.publisher(for: UIApplication.didReceiveMemoryWarningNotification)) { _ in
                    store.handleMemoryWarning()
                }
        }
        .onChange(of: phase) { _, now in
            if now != .active { store.saveNow(leaving: true) }
            if now == .background { Persistence.flush() }
        }
    }
}

/// Hold Prism's icon on the Home Screen: a new tab, a private one, or all tabs.
final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let item = { (type: String, title: String, symbol: String) in
            UIApplicationShortcutItem(type: type, localizedTitle: title, localizedSubtitle: nil, icon: UIApplicationShortcutIcon(systemImageName: symbol))
        }
        PrismLogo.prepare()
        application.shortcutItems = [item("tab", T("New Tab"), "plus"), item("private", T("New Private Tab"), "eye.slash"), item("overview", T("All Tabs"), "square.on.square")]
        return true
    }

    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: session.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }
}

final class SceneDelegate: NSObject, UIWindowSceneDelegate {
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        if let item = options.shortcutItem { run(item) }
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor item: UIApplicationShortcutItem) async -> Bool {
        run(item)
        return true
    }

    private func run(_ item: UIApplicationShortcutItem) {
        // After the window is up, so there is something to open over.
        Task {
            try? await Task.sleep(for: .milliseconds(150))
            let store = BrowserStore.shared, ui = BrowserUI.shared
            switch item.type {
            case "private":
                if let space = store.spaces.first(where: \.isPrivate) { store.selectSpace(space.id) }
                ui.openBeam(newTab: true)
            case "overview": ui.openOverview()
            default: ui.openBeam(newTab: true)
            }
        }
    }
}
