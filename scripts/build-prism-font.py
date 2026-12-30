#!/usr/bin/env python3
"""Builds Prism Sans (src/fonts/PrismSans-Variable.woff2), the first-run display face, from Inter (SIL OFL 1.1).

Inter Display, with a slanted "prism cut" on top of its stems. Dots stay round, as in Inter. Two axes: weight (wght 100 to
900, Inter's own) and width (wdth 75 to 200), which Inter doesn't have. A wider letter is not a stretched one: its x
coordinates come from a lighter Inter, so that the stems are back at their own thickness once the letter is widened, and its
y coordinates from the weight itself, so horizontal strokes and heights never change. A dot only
moves along and stays a circle. At width 100 nothing is touched.
Inter is not kept in the repo: take InterVariable.ttf from Inter-4.1.zip at https://github.com/rsms/inter/releases/tag/v4.1
Needs: pip install fonttools brotli.  Usage: python3 -I scripts/build-prism-font.py path/to/InterVariable.ttf [out-dir]
"""
import sys
from copy import deepcopy
from io import BytesIO
from math import radians, tan
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont, newTable
from fontTools.ttLib.tables._f_v_a_r import Axis
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib import instancer
from fontTools.varLib.iup import iup_delta_optimize
from fontTools.varLib.models import VariationModel

VERSION = '1.100'
WEIGHTS = [100, 520, 650, 900]                                  # masters; 520 is the default
WIDTHS = [75, 100, 200]
DEFAULT = (520, 100)
ANGLE = 28          # degrees from horizontal; the cut rises left to right
RISE = 18           # the right corner overshoots like a round letter, so cut stems don't look short
UNICODES = [*range(0x20, 0x7F), *range(0xA0, 0x180), *range(0x218, 0x21C), *range(0x400, 0x460), 0x490, 0x491,
            0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2039, 0x203A, 0x20AC,
            0x20BA, 0x2212]
SKIP = {'uni0436', 'uni044A'}                                    # ж ъ: only one of several flat tops would be cut
EXTRA_TOPS = {'t': 1344, 'tbar': 1344, 'uni0491': 1344}        # tops that sit on neither x-height nor ascender


def stem_tops(glyph, heights, stem):
    """(left, right) point pairs of flat, stem-wide segments with a vertical edge on both sides."""
    xy, on, start = glyph.coordinates, glyph.flags, 0
    for end in glyph.endPtsOfContours:
        n = end - start + 1
        for i in range(n):
            before, a, b, after = (start + (i + k) % n for k in range(-1, 3))
            if (on[a] & on[b] & 1 and xy[a][1] == xy[b][1] and xy[a][1] in heights
                    and 0.9 * stem < abs(xy[b][0] - xy[a][0]) < 1.1 * stem
                    and xy[before][0] == xy[a][0] and xy[after][0] == xy[b][0]
                    and max(xy[before][1], xy[after][1]) < xy[a][1]):
                yield (a, b) if xy[a][0] < xy[b][0] else (b, a)
        start = end + 1


def find_cuts(font):
    """glyph -> [(left, right, join)] point numbers, read once from the default master so every master cuts the same points."""
    glyf, os2, cuts = font['glyf'], font['OS/2'], {}
    stem = glyf['l'].xMax - glyf['l'].xMin
    lower = {font.getBestCmap()[c] for c in UNICODES if chr(c).islower() and c in font.getBestCmap()}
    lower |= {part.glyphName for name in lower if glyf[name].isComposite() for part in glyf[name].components}
    for name in sorted(lower - SKIP):
        glyph = glyf[name]
        if glyph.isComposite():
            continue
        xy = glyph.coordinates
        for left, right in stem_tops(glyph, {os2.sxHeight, os2.sCapHeight, EXTRA_TOPS.get(name)}, stem):
            x0, y = xy[left]
            join = max((i for i, (px, py) in enumerate(xy) if i != left and abs(px - x0) < 2 and py < y),
                       key=lambda i: xy[i][1], default=None)
            cuts.setdefault(name, []).append((left, right, join))
    return cuts


def find_dots(font):
    """glyph -> [range of points] of the dots on i, j, ä, in . : ! and the like: small contours as wide as they are high."""
    glyf, dots = font['glyf'], {}
    for name in font.getGlyphOrder():
        glyph, start = glyf[name], 0
        for end in [] if glyph.isComposite() else getattr(glyph, 'endPtsOfContours', []):
            xs, ys = zip(*glyph.coordinates[start:end + 1])
            w, h = max(xs) - min(xs), max(ys) - min(ys)
            corner = any(p == q for p, q in ((xs.count(min(xs)), 2), (ys.count(min(ys)), 2)))
            if 0 < w < 420 and abs(w - h) < .06 * h and not (corner and end - start < 5):
                dots.setdefault(name, []).append((start, end + 1))
            start = end + 1
    return dots


def cut(xy, pairs):
    slope = tan(radians(ANGLE))
    for left, right, join in pairs:
        (x0, y), (x1, _) = xy[left], xy[right]
        drop, floor = (x1 - x0) * slope, xy[join][1] if join is not None else 0
        if 0 < y - floor < drop + 15:                           # g q: the bowl meets the stem right at the cut, so end
            xy[left], xy[right] = (x0, floor), (x1, y + RISE // 2)      # exactly on that join, not a tiny step above it
        else:
            xy[left], xy[right] = (x0, y + RISE - drop), (x1, y + RISE)


def rename(font):
    style, weight = 'Variable', 500
    names = font['name']
    copyright_line = names.getDebugName(0)
    names.names = []
    for key, value in {
        0: f'{copyright_line} (https://github.com/rsms/inter)',
        1: f'Prism Sans {style}', 2: 'Regular', 3: f'{VERSION};PrismSans-{style}', 4: f'Prism Sans {style}',
        5: f'Version {VERSION}', 6: f'PrismSans-{style}',
        10: 'Prism Sans is a modified version of Inter by The Inter Project Authors.',
        13: 'Prism Sans is a modified version of Inter. This Font Software is licensed under the SIL Open Font License, '
            'Version 1.1. This license is available with a FAQ at: https://openfontlicense.org',
        14: 'https://openfontlicense.org', 16: 'Prism Sans', 17: style,
    }.items():
        names.setName(value, key, 3, 1, 0x409)
    font['OS/2'].usWeightClass = weight
    font['OS/2'].achVendID = 'PRSM'
    font['OS/2'].fsSelection = font['OS/2'].fsSelection & ~0x21 | 0x40
    font['head'].macStyle = 0
    font['head'].fontRevision = float(VERSION)


class Inter:
    """Inter's outlines at any weight, also a little past its ends."""
    def __init__(self, source):
        self.source, self.fonts, self.points = source, {}, {}

    def font(self, wght):
        if wght not in self.fonts:
            font = instancer.instantiateVariableFont(TTFont(self.source, recalcTimestamp=False), {'wght': wght, 'opsz': 32})
            options = Options(layout_features=['kern', 'ccmp', 'locl'], name_IDs=['*'], glyph_names=True,
                              drop_tables=['STAT'], notdef_outline=True)
            subsetter = Subsetter(options)
            subsetter.populate(unicodes=UNICODES)
            subsetter.subset(font)
            font.save(buffer := BytesIO())                      # rounds the instanced coordinates
            self.fonts[wght] = TTFont(buffer, recalcTimestamp=False)
        return self.fonts[wght]

    def at(self, wght):
        """name -> (points or component offsets, advance)"""
        if wght in self.points:
            return self.points[wght]
        if 100 <= wght <= 900:
            font = self.font(wght); glyf, out = font['glyf'], {}
            for name in font.getGlyphOrder():
                g = glyf[name]
                xy = [(c.x, c.y) for c in g.components] if g.isComposite() else list(getattr(g, 'coordinates', []))
                out[name] = (xy, font['hmtx'][name][0])
        else:                                                   # on along the same straight line Inter was on
            a, b = (self.at(100), self.at(250)) if wght < 100 else (self.at(900), self.at(750))
            f = (100 - wght) / 150 if wght < 100 else (wght - 900) / 150
            go = lambda p, q: p + (p - q) * f
            out = {n: ([(go(p[0], q[0]), go(p[1], q[1])) for p, q in zip(a[n][0], b[n][0])], go(a[n][1], b[n][1])) for n in a}
        self.points[wght] = out
        return out

    def stem(self, wght):
        xs = [x for x, _ in self.at(wght)['l'][0]]
        return max(xs) - min(xs)

    def weight_for(self, stem):
        low, high = -100, 1050
        for _ in range(14):
            mid = (low + high) / 2
            low, high = (mid, high) if self.stem(round(mid)) < stem else (low, mid)
        return round(low)


def master(inter, wght, wdth, cuts, dots):
    """name -> (points, advance) for one corner of the two axes."""
    here, k = inter.at(wght), wdth / 100
    glyf, out, shift = inter.font(DEFAULT[0])['glyf'], {}, {}
    # A wide letter keeps its stems (a touch heavier, or it looks thin); a narrow one gives up some, like any condensed face.
    want = inter.stem(wght) * (1 + .10 * (k - 1) if k > 1 else k ** .45) / k
    other = here if k == 1 else inter.at(inter.weight_for(want))

    wide = {}                                                   # x of every point, widened; a dot only moves, and stays round
    for name, (points, _) in here.items():
        xs = [k * x for x, _ in other[name][0]]
        for a, b in dots.get(name, []):
            own, there = [x for x, _ in points[a:b]], [x for x, _ in other[name][0][a:b]]
            step = k * (min(there) + max(there)) / 2 - (min(own) + max(own)) / 2
            xs[a:b] = [x + step for x in own]
        wide[name] = ([(x, 0) for x in xs], 0)

    def bounds(name, table):
        g = glyf[name]
        if not g.isComposite():
            xs = [x for x, _ in table[name][0]]
            return (min(xs), max(xs)) if xs else None
        parts = [(bounds(c.glyphName, table), o[0]) for c, o in zip(g.components, table[name][0])]
        return min(b[0] + o for b, o in parts), max(b[1] + o for b, o in parts)

    def place(name):
        """(shift, advance): room beside a letter grows less than the letter does."""
        if name in shift:
            return shift[name]
        g, adv = glyf[name], here[name][1]
        if k == 1 or not adv or not bounds(name, here):
            result = (0, adv * (1 if k == 1 else 1 + .45 * (k - 1)) if adv else 0)
        else:
            base = next((c.glyphName for c in g.components if here[c.glyphName][1] == adv), None) if g.isComposite() else None
            if base:
                result = place(base)
            else:
                (a0, b0), (a1, b1), air = bounds(name, here), bounds(name, wide), 1 + .45 * (k - 1)
                result = (a0 * air - a1, a0 * air + b1 - a1 + (adv - b0) * air)
        shift[name] = result
        return result

    for name, (points, _) in here.items():
        move, advance = place(name)
        if glyf[name].isComposite():
            xy = [(x + move - place(c.glyphName)[0], y) for c, (x, _), (_, y) in zip(glyf[name].components, wide[name][0], points)]
        else:
            xy = [(x + move, y) for (x, _), (_, y) in zip(wide[name][0], points)]
            cut(xy, cuts.get(name, []))
        out[name] = ([(round(x), round(y)) for x, y in xy], round(advance))
    return out


def build(source, out):
    inter = Inter(source)
    font = deepcopy(inter.font(DEFAULT[0]))
    cuts, dots, order = find_cuts(font), find_dots(font), font.getGlyphOrder()
    near = lambda v, stops: next((i for i in (-1, 0, 1) if stops[i + 1] == v), None)
    norm = lambda w, d: {'wght': (w - 520) / (420 if w < 520 else 380), 'wdth': near(d, WIDTHS)}
    places = [(w, d) for w in WEIGHTS for d in WIDTHS]
    model = VariationModel([{a: v for a, v in norm(*p).items() if v} for p in places], ['wght', 'wdth'])
    masters = [master(inter, *p, cuts, dots) for p in places]
    glyf, variations = font['glyf'], {}
    for name in order:
        glyph, default = glyf[name], masters[places.index(DEFAULT)][name]
        assert len({len(m[name][0]) for m in masters}) == 1, name
        if glyph.isComposite():
            for part, (x, y) in zip(glyph.components, default[0]):
                part.x, part.y = x, y
        elif default[0]:
            glyph.coordinates = GlyphCoordinates(default[0])
        rows = [GlyphCoordinates([*m[name][0], (0, 0), (m[name][1], 0), (0, 0), (0, 0)]) for m in masters]
        deltas, supports = model.getDeltasAndSupports(rows)
        ends = [] if glyph.isComposite() else list(getattr(glyph, 'endPtsOfContours', []))
        ends = ends if not glyph.isComposite() else list(range(len(default[0])))
        variations[name] = []
        for delta, support in zip(deltas[1:], supports[1:]):
            delta = [(round(x), round(y)) for x, y in delta]
            if any(d != (0, 0) for d in delta):
                variations[name].append(TupleVariation(support, iup_delta_optimize(delta, list(deltas[0]), ends, .5)))
    for name in order:
        glyf[name].recalcBounds(glyf)
        font['hmtx'][name] = (masters[places.index(DEFAULT)][name][1], getattr(glyf[name], 'xMin', 0) or 0)
    rename(font)
    names = font['name']
    fvar = font['fvar'] = newTable('fvar'); fvar.axes = []; fvar.instances = []
    for tag, low, middle, high, label in (('wght', 100, 520, 900, 'Weight'), ('wdth', 75, 100, 200, 'Width')):
        axis = Axis(); axis.axisTag, axis.minValue, axis.defaultValue, axis.maxValue = tag, low, middle, high
        axis.axisNameID = names.addMultilingualName({'en': label}, mac=False); fvar.axes.append(axis)
    gvar = font['gvar'] = newTable('gvar'); gvar.version, gvar.reserved, gvar.variations = 1, 0, variations
    font['post'].formatType = 3
    font.flavor = 'woff2'
    path = Path(out) / 'PrismSans-Variable.woff2'
    path.parent.mkdir(parents=True, exist_ok=True)
    font.save(path)
    print(f'{path}  {path.stat().st_size} bytes, {len(order)} glyphs, cut: {" ".join(sorted(cuts))}; dots: {" ".join(sorted(dots))}')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    build(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / 'src/fonts')
