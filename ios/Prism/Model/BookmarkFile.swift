import Foundation

/// The bookmarks file every browser can write and read (Safari, Chrome, Arc, Firefox: "Export Bookmarks" → HTML).
enum BookmarkFile {
    struct Entry: Equatable { let url: URL; let title, folder: String }

    /// Links with the name of the folder they sit in. A folder inside another keeps its own name, as Prism has one level.
    static func read(_ html: String) -> [Entry] {
        let token = #/(?i)<h3[^>]*>(?<folder>.*?)</h3>|<a\s[^>]*?href="(?<link>[^"]*)"[^>]*>(?<title>.*?)</a>|(?<open><dl)|(?<close></dl)/#.dotMatchesNewlines()
        var out: [Entry] = [], stack: [String] = [], next = ""
        for match in html.matches(of: token) {
            if let folder = match.output.folder { next = plain(folder) } else if match.output.open != nil { stack.append(next); next = "" } else if match.output.close != nil { _ = stack.popLast() } else if let link = match.output.link, let url = URL(string: plain(link)), ["http", "https"].contains(url.scheme?.lowercased() ?? "") {
                out.append(Entry(url: url, title: match.output.title.map(plain) ?? "", folder: stack.last { !$0.isEmpty } ?? ""))
            }
        }
        return out
    }

    static func write(_ marks: [Bookmark]) -> String {
        let line = { (m: Bookmark) in "<DT><A HREF=\"\(safe(m.url.absoluteString))\">\(safe(m.title))</A>\n" }
        var out = "<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV=\"Content-Type\" CONTENT=\"text/html; charset=UTF-8\">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n"
        out += marks.filter(\.folder.isEmpty).map(line).joined()
        for (folder, inside) in Dictionary(grouping: marks.filter { !$0.folder.isEmpty }, by: \.folder).sorted(by: { $0.key < $1.key }) {
            out += "<DT><H3>\(safe(folder))</H3>\n<DL><p>\n" + inside.map(line).joined() + "</DL><p>\n"
        }
        return out + "</DL><p>\n"
    }

    private static let marks = [("&lt;", "<"), ("&gt;", ">"), ("&quot;", "\""), ("&#39;", "'"), ("&amp;", "&")]
    private static func plain(_ s: Substring) -> String {
        marks.reduce(String(s).replacing(#/<[^>]*>/#, with: "")) { $0.replacingOccurrences(of: $1.0, with: $1.1) }.trimmingCharacters(in: .whitespacesAndNewlines)
    }
    private static func safe(_ s: String) -> String { marks.reversed().reduce(s) { $0.replacingOccurrences(of: $1.1, with: $1.0) } }
}
