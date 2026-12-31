import SwiftUI

/// Lens: a link read over the page without leaving it. Hold a link → Open in Lens. "Open as Tab" keeps it.
struct LensView: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let url: URL
    @State private var session: TabSession?

    var body: some View {
        NavigationStack {
            ZStack {
                store.theme.canvas.ignoresSafeArea()
                if let session {
                    WebContainer(session: session, bottomInset: 0)
                        .ignoresSafeArea(edges: .bottom)
                }
            }
            .navigationTitle(session?.url?.displayHost ?? url.displayHost)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button { dismiss() } label: { Image(systemName: "xmark") }.accessibilityLabel(T("Close"))
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(T("Open as Tab")) {
                        store.open(session?.url ?? url, newTab: true)
                        dismiss()
                    }
                    .fontWeight(.semibold)
                }
                ToolbarItem(placement: .bottomBar) {
                    if let session, session.isLoading {
                        ProgressView(value: session.progress).frame(width: 120)
                    }
                }
            }
        }
        .presentationDetents([.fraction(0.82), .large])
        .presentationDragIndicator(.visible)
        .presentationCornerRadius(28)
        .onAppear { if session == nil { session = store.glanceSession(url: url) } }
    }
}
