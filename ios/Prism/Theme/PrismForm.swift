import SwiftUI

/// Settings and the other lists on Prism's own ground: the theme's canvas behind and its surface in the rows, where the
/// system puts its greys. Written as a Form is.
struct PrismForm<Content: View>: View {
    private let content: Content

    init(@ViewBuilder content: () -> Content) { self.content = content() }

    var body: some View {
        let theme = BrowserStore.shared.theme
        Form {
            content
                .listRowBackground(theme.surface)
                .listRowSeparatorTint(theme.border)
        }
        .modifier(PrismGround(canvas: theme.canvas))
    }
}

/// The same for a List.
struct PrismList<Content: View>: View {
    private let content: Content

    init(@ViewBuilder content: () -> Content) { self.content = content() }

    var body: some View {
        let theme = BrowserStore.shared.theme
        List {
            content
                .listRowBackground(theme.surface)
                .listRowSeparatorTint(theme.border)
        }
        .modifier(PrismGround(canvas: theme.canvas))
    }
}

extension View {
    /// The theme's canvas behind something that scrolls, and behind the sheet it is in.
    func prismGround() -> some View {
        modifier(PrismGround(canvas: BrowserStore.shared.theme.canvas))
    }

    /// A sheet that is no list, on the same ground.
    func prismSheet() -> some View {
        presentationBackground(BrowserStore.shared.theme.canvas)
    }
}

private struct PrismGround: ViewModifier {
    let canvas: Color

    func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            ground(content)
        } else {
            // Before iOS 26 the bar on top turns to the system's grey once rows scroll under it.
            ground(content).toolbarBackground(canvas, for: .navigationBar)
        }
    }

    private func ground(_ content: Content) -> some View {
        content
            .scrollContentBackground(.hidden)
            .background(canvas.ignoresSafeArea())
            .presentationBackground(canvas)
    }
}
