import SwiftUI

@main
struct PrismApp: App {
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
            if now != .active { store.saveNow() }
        }
    }
}
