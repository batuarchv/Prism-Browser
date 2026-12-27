import SwiftUI
import WebKit

/// Shows the tab's web view. One container; the web view inside is swapped when the tab changes, so pages keep
/// their state while you look at another tab.
struct WebContainer: UIViewRepresentable {
    let session: TabSession
    var bottomInset: CGFloat

    func makeUIView(context: Context) -> UIView {
        let v = UIView()
        v.backgroundColor = .clear
        return v
    }

    func updateUIView(_ container: UIView, context: Context) {
        let wv = session.wake()
        if wv.superview !== container {
            container.subviews.forEach { $0.removeFromSuperview() }
            wv.frame = container.bounds
            wv.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            container.addSubview(wv)
        }
        if wv.scrollView.contentInset.bottom != bottomInset {
            wv.scrollView.contentInset.bottom = bottomInset
            wv.scrollView.verticalScrollIndicatorInsets.bottom = bottomInset
        }
    }
}

/// A site's icon, or its first letter on a soft tile while there is none.
struct FaviconView: View {
    @Environment(BrowserStore.self) private var store
    let url: URL?
    var size: CGFloat = 20

    var body: some View {
        let letter = String(url?.displayHost.first.map { String($0).uppercased() } ?? "•")
        Group {
            if let icon = store.favicon(for: url) {
                AsyncImage(url: icon) { phase in
                    if let image = phase.image {
                        image.resizable().interpolation(.high).scaledToFit()
                    } else {
                        letterTile(letter)
                    }
                }
            } else {
                letterTile(letter)
            }
        }
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle(cornerRadius: size * 0.24, style: .continuous))
    }

    private func letterTile(_ letter: String) -> some View {
        ZStack {
            RoundedRectangle(cornerRadius: size * 0.24, style: .continuous).fill(store.theme.accent.opacity(0.16))
            Text(letter).font(.system(size: size * 0.5, weight: .semibold, design: .rounded)).foregroundStyle(store.theme.accent)
        }
    }
}
