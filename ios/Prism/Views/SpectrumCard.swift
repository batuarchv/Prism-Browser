import SwiftUI

/// The day card, the Mac's Spectrum panel sized for a hand: total against the usual day, focus, the hours, what the time
/// went to, notes, chapters that bring their tabs back, and the last seven days.
struct SpectrumCard: View {
    @Environment(BrowserStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var all = false
    @State private var day: SpectrumDay?
    @State private var chosen: Double?
    @State private var hour: Int?
    @State private var grown = false
    private let refresh = Timer.publish(every: 20, on: .main, in: .common).autoconnect()

    private var space: String { all ? "" : store.activeSpaceID?.uuidString ?? "" }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                head
                if let day {
                    total(day)
                    focusBox(day)
                    hours(day)
                    if !day.glance.kinds.isEmpty { mix(day.glance.kinds) }
                    notes(day)
                    if !day.chapters.isEmpty { chapters(day) }
                    if !day.usual.isEmpty { usual(day.usual) }
                    if day.week.contains(where: { !$0.today && $0.active > 0 }) { week(day.week) }
                }
            }
            .padding(20)
            .foregroundStyle(store.theme.text)
        }
        .scrollIndicators(.hidden)
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .presentationCornerRadius(32)
        .presentationBackground(store.theme.canvas)
        .onAppear {
            load()
            withAnimation(.spring(duration: 0.6, bounce: 0.2).delay(0.08)) { grown = true }
        }
        .onChange(of: all) { chosen = nil; hour = nil; load() }
        .onReceive(refresh) { _ in load() }
    }

    private func load() {
        let open = store.spaces.filter { !$0.isPrivate }.flatMap(\.tabs).compactMap { $0.url?.displayHost }
        day = store.spectrum.day(space: space, openHosts: open)
    }

    // MARK: Top

    private var head: some View {
        HStack(spacing: 8) {
            Circle().fill(AngularGradient(colors: SpectrumLight.whole + [SpectrumLight.hue(22)], center: .center, angle: .degrees(200))).frame(width: 16, height: 16)
            Text(all ? T("Today · all spaces") : "\(T("Today")) · \(store.activeSpace?.name ?? "")")
                .font(.subheadline.weight(.semibold)).foregroundStyle(store.theme.secondary).lineLimit(1)
            Spacer(minLength: 8)
            Picker("", selection: $all) {
                Text(T("This space")).tag(false)
                Text(T("All usage")).tag(true)
            }
            .pickerStyle(.segmented)
            .fixedSize()
        }
    }

    private func total(_ day: SpectrumDay) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .center, spacing: 10) { time(day); pace(day) }
                VStack(alignment: .leading, spacing: 6) { time(day); pace(day) }
            }
            if let top = day.chapters.max(by: { $0.active < $1.active }) {
                let activity = Spectrum.name(top.kind).lowercased(with: .current)
                Text(day.chapters.count > 1 ? TF("Mostly {activity}, across {count} chapters", ["activity": activity, "count": "\(day.chapters.count)"])
                     : TF("Mostly {activity}", ["activity": activity]))
                    .font(.subheadline).foregroundStyle(store.theme.secondary)
            }
        }
    }

    private func time(_ day: SpectrumDay) -> some View {
        Text(day.active < 60000 ? TF("{m} min", ["m": "0"]) : Spectrum.duration(day.active))
            .font(.system(.largeTitle, weight: .bold).monospacedDigit()).tracking(-0.8).lineLimit(1)
            .contentTransition(.numericText())
    }

    @ViewBuilder
    private func pace(_ day: SpectrumDay) -> some View {
        if let typical = day.glance.typical, typical.soFar >= 600_000 {
            let diff = day.active - typical.soFar, even = abs(diff) < max(600_000, typical.soFar * 0.15)
            Text(even ? T("about usual") : "\(diff > 0 ? "+" : "−")\(Spectrum.duration(abs(diff))) \(T("vs usual"))")
                .font(.footnote.weight(.semibold).monospacedDigit())
                .padding(.horizontal, 10).padding(.vertical, 4)
                .background(even ? AnyShapeStyle(.primary.opacity(0.07)) : AnyShapeStyle(SpectrumLight.hue(diff > 0 ? 152 : 52).opacity(0.2)), in: Capsule())
        }
    }

    // MARK: Focus

    private func focusBox(_ day: SpectrumDay) -> some View {
        TimelineView(.periodic(from: .now, by: 15)) { _ in
            let focus = store.spectrum.focus
            VStack(alignment: .leading, spacing: 12) {
                HStack(spacing: 10) {
                    ZStack {
                        Circle().stroke(.primary.opacity(0.15), lineWidth: 3)
                        Circle().trim(from: 0, to: focus?.progress ?? 0).stroke(store.theme.accent, style: StrokeStyle(lineWidth: 3, lineCap: .round)).rotationEffect(.degrees(-90))
                        Circle().fill(focus == nil ? AnyShapeStyle(.primary.opacity(0.35)) : AnyShapeStyle(store.theme.accent)).frame(width: 5, height: 5)
                    }
                    .frame(width: 24, height: 24)
                    VStack(alignment: .leading, spacing: 1) {
                        Text(focus.map { TF("Focus · {m} min left", ["m": "\($0.minutesLeft)"]) } ?? T("Focus")).font(.subheadline.weight(.semibold).monospacedDigit())
                        if let focus {
                            Text(TF("Since {time} · ends {end}", ["time": Spectrum.clock(focus.from), "end": Spectrum.clock(focus.until)]))
                                .font(.caption).foregroundStyle(store.theme.secondary)
                        }
                    }
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                    Spacer(minLength: 4)
                    if focus == nil {
                        ForEach([25, 50, 90], id: \.self) { m in
                            chip("\(m)") { store.startFocus(m); load() }
                                .accessibilityLabel(TF("Start focus · {n} min", ["n": "\(m)"]))
                        }
                    } else {
                        chip(T("+10 min")) { store.spectrum.extendFocus(); load() }
                        chip(T("End")) { store.spectrum.stopFocus(); load() }
                    }
                }
                let making = day.glance.making, browsing = max(0, day.glance.browsing)
                if making >= 60000 || focus != nil {
                    Bars(values: [making, browsing], colors: [store.theme.accent, Color.primary.opacity(0.16)], height: 7)
                    HStack(spacing: 18) {
                        legend(store.theme.accent, T("Making"), making)
                        legend(Color.primary.opacity(0.2), T("Browsing"), browsing)
                    }
                }
            }
            .padding(12)
            .background(.primary.opacity(0.045), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
    }

    private func chip(_ label: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(label).font(.footnote.weight(.semibold).monospacedDigit()).padding(.horizontal, 12).frame(minWidth: 40, minHeight: 34)
                .background(.primary.opacity(0.08), in: Capsule())
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
    }

    private func legend(_ color: Color, _ name: String, _ ms: Double) -> some View {
        HStack(spacing: 6) {
            Circle().fill(color).frame(width: 9, height: 9)
            Text(name).font(.footnote).lineLimit(1)
            Text(ms >= 60000 ? Spectrum.duration(ms) : "0").font(.footnote.monospacedDigit()).foregroundStyle(store.theme.secondary).lineLimit(1)
        }
    }

    // MARK: Hours

    /// 24 bars, each in the colours of what the hour went to, the usual hour as an outline. Slide a finger over them to read one.
    private func hours(_ day: SpectrumDay) -> some View {
        let kinds = hourKinds(day), now = Calendar.current.component(.hour, from: Date())
        return VStack(alignment: .leading, spacing: 8) {
            HStack {
                if let hour {
                    let minutes = day.glance.hours.indices.contains(hour) ? day.glance.hours[hour] : 0
                    Text("\(Spectrum.hour(hour)) · \(minutes >= 1 ? Spectrum.duration(minutes * 60000) : T("Away"))").font(.caption.weight(.semibold).monospacedDigit())
                    if let kind = kinds[hour].first?.kind { Text(Spectrum.name(kind)).font(.caption).foregroundStyle(store.theme.secondary) }
                } else {
                    Text(T("Minutes per hour today")).font(.caption).foregroundStyle(store.theme.secondary)
                }
                Spacer()
            }
            GeometryReader { geo in
                HStack(alignment: .bottom, spacing: 3) {
                    ForEach(0..<24, id: \.self) { h in
                        bar(minutes: day.glance.hours.indices.contains(h) ? day.glance.hours[h] : 0, usual: day.glance.typical?.hours[safe: h] ?? 0,
                            kinds: kinds[h], now: h == now, height: geo.size.height)
                            .opacity(hour == nil || hour == h ? 1 : 0.45)
                    }
                }
                .contentShape(Rectangle())
                .gesture(
                    DragGesture(minimumDistance: 0)
                        .onChanged { v in
                            let h = min(23, max(0, Int(v.location.x / geo.size.width * 24)))
                            if h != hour { hour = h; Haptics.tick() }
                        }
                        .onEnded { _ in withAnimation(.easeOut(duration: 0.3).delay(0.8)) { hour = nil } }
                )
            }
            .frame(height: 74)
            HStack(spacing: 0) {
                ForEach([0, 6, 12, 18], id: \.self) { h in
                    Text(Spectrum.hour(h)).font(.caption2.monospacedDigit()).foregroundStyle(store.theme.secondary).frame(maxWidth: .infinity, alignment: .leading)
                }
            }
        }
        .padding(12)
        .background(.primary.opacity(0.04), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(T("Minutes per hour today"))
        .accessibilityValue(Spectrum.duration(day.active))
    }

    @ViewBuilder
    private func bar(minutes: Double, usual: Double, kinds: [SpectrumDay.Kind], now: Bool, height: CGFloat) -> some View {
        let sum = max(1, kinds.reduce(0) { $0 + $1.ms }), full = max(4, height * min(1, minutes / 60))
        ZStack(alignment: .bottom) {
            if usual >= 1 {
                RoundedRectangle(cornerRadius: 4, style: .continuous).strokeBorder(.primary.opacity(now ? 0.28 : 0.14))
                    .frame(height: max(4, height * min(1, usual / 60)))
            }
            if minutes < 1 {
                if usual < 1 { Circle().fill(.primary.opacity(0.18)).frame(width: 3.5, height: 3.5) }
            } else {
                VStack(spacing: 0) {
                    ForEach(kinds.reversed()) { k in Rectangle().fill(SpectrumLight.kind(k.kind)).frame(height: full * k.ms / sum) }
                }
                .clipShape(RoundedRectangle(cornerRadius: 4, style: .continuous))
                .shadow(color: now ? SpectrumLight.hue(254).opacity(0.6) : .clear, radius: 6)
                .scaleEffect(y: grown ? 1 : 0.02, anchor: .bottom)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
    }

    /// What each hour went to, most first, from the day's stretches.
    private func hourKinds(_ day: SpectrumDay) -> [[SpectrumDay.Kind]] {
        var out = Array(repeating: [String: Double](), count: 24)
        let calendar = Calendar.current
        for s in day.segments {
            var from = Date(timeIntervalSince1970: s.from / 1000)
            let to = Date(timeIntervalSince1970: s.to / 1000)
            while from < to {
                let next = min(to, calendar.dateInterval(of: .hour, for: from)?.end ?? to)
                out[calendar.component(.hour, from: from)][s.kind, default: 0] += next.timeIntervalSince(from) * 1000
                from = next
            }
        }
        return out.map { $0.map { SpectrumDay.Kind(kind: $0.key, ms: $0.value) }.sorted { $0.ms > $1.ms } }
    }

    // MARK: Kinds and notes

    private func mix(_ kinds: [SpectrumDay.Kind]) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Bars(values: kinds.map(\.ms), colors: kinds.map { SpectrumLight.kind($0.kind) }, height: 9)
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 16, alignment: .leading), GridItem(.flexible(), alignment: .leading)], alignment: .leading, spacing: 8) {
                ForEach(kinds.prefix(4)) { legend(SpectrumLight.kind($0.kind), Spectrum.name($0.kind), $0.ms) }
            }
        }
    }

    @ViewBuilder
    private func notes(_ day: SpectrumDay) -> some View {
        // The pace is already said next to the total.
        let shown = day.notes.filter { $0.type != "pace" }
        if !shown.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                ForEach(Array(shown.enumerated()), id: \.offset) { _, note in
                    let words = words(for: note)
                    HStack(spacing: 12) {
                        Image(systemName: words.symbol).font(.system(size: 15, weight: .semibold)).foregroundStyle(words.color).frame(width: 24)
                        VStack(alignment: .leading, spacing: 1) {
                            Text(words.title).font(.subheadline.weight(.semibold))
                            if !words.detail.isEmpty { Text(words.detail).font(.caption).foregroundStyle(store.theme.secondary) }
                        }
                    }
                }
            }
        }
    }

    private func words(for n: SpectrumDay.Note) -> (symbol: String, color: Color, title: String, detail: String) {
        let activity = Spectrum.name(n.kind ?? "web").lowercased(with: .current), time = Spectrum.duration(n.time ?? 0)
        switch n.type {
        case "focus":
            return ("scope", SpectrumLight.kind(n.kind ?? "web"), TF("{time} focused on {activity}", ["time": time, "activity": activity]),
                    (n.record == true ? T("Longest in a while") + " · " : "") + (n.host ?? "") + " · " + Spectrum.range(n.from ?? 0, n.to ?? 0))
        case "kind":
            return ("arrow.up.right", SpectrumLight.kind(n.kind ?? "web"), TF("More {activity} than usual", ["activity": activity]),
                    (n.usual ?? 0) >= 60000 ? TF("{time} so far, usually {usual}", ["time": time, "usual": Spectrum.duration(n.usual ?? 0)]) : TF("{time} so far", ["time": time]))
        case "switching":
            return ("arrow.left.arrow.right", SpectrumLight.hue(52), TF("{count} site switches in the last hour", ["count": "\(n.count ?? 0)"]), T("A scattered hour"))
        default:
            return ("diamond.fill", SpectrumLight.hue(304), TF("Busiest hour: {hour}", ["hour": Spectrum.hour(n.hour ?? 0)]),
                    TF("{time} that hour", ["time": Spectrum.duration((n.minutes ?? 0) * 60000)]))
        }
    }

    // MARK: Chapters

    private func chapters(_ day: SpectrumDay) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            label(day.chapters.count > 4 ? T("Latest chapters") : T("Chapters"))
            ForEach(day.chapters.reversed().prefix(4)) { c in
                VStack(alignment: .leading, spacing: 0) {
                    Button {
                        Haptics.tick()
                        withAnimation(.snappy(duration: 0.28)) { chosen = chosen == c.from ? nil : c.from }
                    } label: {
                        HStack(spacing: 12) {
                            Circle().fill(SpectrumLight.kind(c.kind)).frame(width: 9, height: 9)
                            VStack(alignment: .leading, spacing: 1) {
                                Text(c.title.isEmpty ? Spectrum.name(c.kind) : c.title).font(.subheadline.weight(.semibold))
                                Text(Spectrum.range(c.from, c.to) + " · " + c.sites.prefix(3).map(\.host).joined(separator: ", "))
                                    .font(.caption).foregroundStyle(store.theme.secondary)
                            }
                            .lineLimit(1)
                            Spacer(minLength: 8)
                            Text(Spectrum.duration(c.active)).font(.caption.weight(.medium).monospacedDigit()).foregroundStyle(store.theme.secondary)
                        }
                        .padding(.horizontal, 10)
                        .frame(minHeight: 50)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    if chosen == c.from { tabs(of: c, until: day.now) }
                }
                .background(.primary.opacity(chosen == c.from ? 0.05 : 0), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            }
            .padding(.horizontal, -10)
        }
    }

    @ViewBuilder
    private func tabs(of chapter: SpectrumDay.Chapter, until now: Double) -> some View {
        if let moment = store.spectrum.tabs(at: min(chapter.to, now), space: space), !moment.tabs.isEmpty {
            HStack(spacing: 6) {
                ForEach(Array(moment.tabs.prefix(6).enumerated()), id: \.offset) { _, tab in FaviconView(url: URL(string: tab.url), size: 20) }
                Spacer(minLength: 8)
                Button {
                    Haptics.tap()
                    store.bringBack(moment.tabs)
                    dismiss()
                } label: {
                    Text(moment.tabs.count == 1 ? T("Bring it back") : TF("Bring back {count} tabs", ["count": "\(moment.tabs.count)"]))
                        .font(.footnote.weight(.semibold)).padding(.horizontal, 14).frame(minHeight: 34).background(.primary.opacity(0.08), in: Capsule())
                }
                .buttonStyle(.plain)
            }
            .padding(.leading, 31)
            .padding(.trailing, 10)
            .padding(.bottom, 10)
        }
    }

    private func usual(_ sites: [SpectrumDay.Usual]) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            label(T("Usually around now"))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(sites) { site in
                        Button {
                            if let url = URL(string: site.url) { store.open(url, newTab: true) }
                            BrowserUI.shared.sidebar = 0
                            dismiss()
                        } label: {
                            HStack(spacing: 7) { FaviconView(url: URL(string: site.url), size: 18); Text(site.host).font(.footnote.weight(.medium)) }
                                .padding(.leading, 8).padding(.trailing, 14).frame(minHeight: 36).background(.primary.opacity(0.06), in: Capsule())
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    // MARK: The week

    private func week(_ days: [SpectrumDay.WeekDay]) -> some View {
        let past = days.filter { !$0.today && $0.active > 0 }, most = max(60, days.map(\.active).max() ?? 60)
        let average = past.reduce(0) { $0 + $1.active } / Double(max(1, past.count))
        return VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline) {
                label(T("Last 7 days"))
                Spacer()
                Text(TF("Average {time}", ["time": Spectrum.duration(average * 60000)])).font(.caption.monospacedDigit()).foregroundStyle(store.theme.secondary)
            }
            ZStack(alignment: .bottom) {
                Line().stroke(.primary.opacity(0.2), style: StrokeStyle(lineWidth: 1, dash: [3, 3])).frame(height: 1).offset(y: -64 * average / most)
                HStack(alignment: .bottom, spacing: 10) {
                    ForEach(days) { d in
                        RoundedRectangle(cornerRadius: 7, style: .continuous)
                            .fill(d.today ? AnyShapeStyle(LinearGradient(colors: SpectrumLight.whole, startPoint: .bottom, endPoint: .top)) : AnyShapeStyle(.primary.opacity(0.15)))
                            .overlay(alignment: .bottom) {
                                if d.making > 0 { Rectangle().fill(d.today ? Color.white.opacity(0.5) : store.theme.accent.opacity(0.7)).frame(height: 64 * d.making / most) }
                            }
                            .clipShape(RoundedRectangle(cornerRadius: 7, style: .continuous))
                            .frame(maxWidth: 30).frame(height: max(4, 64 * d.active / most))
                            .scaleEffect(y: grown ? 1 : 0.02, anchor: .bottom)
                            .frame(maxWidth: .infinity)
                    }
                }
            }
            .frame(height: 64, alignment: .bottom)
            HStack(spacing: 10) {
                ForEach(days) { d in
                    Text(Calendar.current.veryShortStandaloneWeekdaySymbols[d.weekday]).font(.caption2.weight(d.today ? .bold : .regular))
                        .foregroundStyle(d.today ? store.theme.text : store.theme.secondary).frame(maxWidth: .infinity)
                }
            }
        }
        .accessibilityElement(children: .combine)
    }

    private func label(_ text: String) -> some View { Text(text).font(.footnote.weight(.semibold)).foregroundStyle(store.theme.secondary) }
}

/// One bar split into parts by share.
struct Bars: View {
    let values: [Double]
    let colors: [Color]
    let height: CGFloat

    var body: some View {
        GeometryReader { geo in
            let shown = values.indices.filter { values[$0] > 0 }, total = max(1, values.reduce(0, +)), room = geo.size.width - CGFloat(max(0, shown.count - 1)) * 2
            HStack(spacing: 2) {
                ForEach(shown, id: \.self) { i in Rectangle().fill(colors[i]).frame(width: max(4, room * values[i] / total)) }
            }
        }
        .frame(height: height)
        .clipShape(Capsule())
    }
}

private struct Line: Shape {
    func path(in rect: CGRect) -> Path { Path { $0.move(to: CGPoint(x: 0, y: rect.midY)); $0.addLine(to: CGPoint(x: rect.maxX, y: rect.midY)) } }
}

extension Array {
    subscript(safe index: Int) -> Element? { indices.contains(index) ? self[index] : nil }
}
