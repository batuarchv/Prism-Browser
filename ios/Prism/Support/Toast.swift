import SwiftUI
import Observation

/// A short note over the bar ("Added to Favorites"). One at a time; it goes by itself.
@MainActor
@Observable
final class Toast {
    static let shared = Toast()
    var text: String?
    var symbol: String = "checkmark"
    @ObservationIgnored private var hide: Task<Void, Never>?

    static func show(_ text: String, symbol: String = "checkmark") {
        let t = shared
        withAnimation(.spring(duration: 0.35)) {
            t.text = text
            t.symbol = symbol
        }
        t.hide?.cancel()
        t.hide = Task {
            try? await Task.sleep(for: .seconds(1.8))
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.25)) { t.text = nil }
        }
    }
}

struct ToastView: View {
    @State private var toast = Toast.shared
    var body: some View {
        if let text = toast.text {
            Label(text, systemImage: toast.symbol)
                .font(.subheadline.weight(.medium))
                .padding(.horizontal, 16)
                .padding(.vertical, 10)
                .prismGlass(in: Capsule())
                .transition(.move(edge: .bottom).combined(with: .opacity))
        }
    }
}

extension View {
    /// Sheets lie over the browser's own notes, so each shows them itself.
    func showsToasts() -> some View { overlay(alignment: .bottom) { ToastView().padding(.bottom, 64) } }
}
