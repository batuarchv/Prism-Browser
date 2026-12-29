#!/usr/bin/env python3
"""Builds Prism Sans (src/fonts/PrismSans-*.woff2), the first-run display face, from Inter (SIL OFL 1.1).

Inter Display is instanced at two weights, then stems get a slanted "prism cut" on top. In Semibold (the wordmark)
i/j also get a triangular dot; Medium keeps round dots, because at text size the triangle reads as a circumflex.
Inter is not kept in the repo: take InterVariable.ttf from Inter-4.1.zip at https://github.com/rsms/inter/releases/tag/v4.1
Needs: pip install fonttools brotli.  Usage: python3 -I scripts/build-prism-font.py path/to/InterVariable.ttf [out-dir]
"""
import sys
from io import BytesIO
from math import radians, tan
from pathlib import Path

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

VERSION = '1.000'
WEIGHTS = {'Medium': (520, 500), 'Semibold': (650, 600)}  # style: (Inter wght, OS/2 usWeightClass)
ANGLE = 28          # degrees from horizontal; the cut rises left to right
RISE = 18           # the right corner overshoots like a round letter, so cut stems don't look short
TITTLE = 1.16       # triangle base / Inter's dot diameter
ASPECT = 0.94       # triangle height / base (the logo's 0.86 reads as a circumflex at text size)
SOFT = 0.085        # corner softening / base
UNICODES = [*range(0x20, 0x7F), *range(0xA0, 0x180), *range(0x218, 0x21C), *range(0x400, 0x460), 0x490, 0x491,
            0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2039, 0x203A, 0x20AC,
            0x20BA, 0x2212]
SKIP = {'uni0436', 'uni044A'}                                   # ж ъ: only one of several flat tops would be cut
EXTRA_TOPS = {'t': 1344, 'tbar': 1344, 'uni0491': 1344}        # tops that sit on neither x-height nor ascender
PRISM_TITTLES = {'Semibold'}                                    # weights whose i/j dot is a triangle
PRISM_DIERESIS = 'ïїÏЇ'                                         # these match i; ä ö ü ё keep Inter's round dots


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


def cut_stems(font):
    glyf, os2, slope = font['glyf'], font['OS/2'], tan(radians(ANGLE))
    stem = glyf['l'].xMax - glyf['l'].xMin
    lower = {font.getBestCmap()[c] for c in UNICODES if chr(c).islower() and c in font.getBestCmap()}
    lower |= {part.glyphName for name in lower if glyf[name].isComposite() for part in glyf[name].components}
    done = set()
    for name in sorted(lower - SKIP):
        glyph = glyf[name]
        if glyph.isComposite():
            continue
        xy = glyph.coordinates
        for left, right in list(stem_tops(glyph, {os2.sxHeight, os2.sCapHeight, EXTRA_TOPS.get(name)}, stem)):
            (x0, y), (x1, _) = xy[left], xy[right]
            drop = round((x1 - x0) * slope)
            join = max((py for i, (px, py) in enumerate(xy) if i != left and abs(px - x0) < 2 and py < y), default=0)
            if 0 < y - join < drop + 15:                        # g q: the bowl meets the stem right at the cut, so end
                xy[left], xy[right] = (x0, join), (x1, y + RISE // 2)   # exactly on that join, not a tiny step above it
            else:
                xy[left], xy[right] = (x0, y + RISE - drop), (x1, y + RISE)
            done.add(name)
    return done


def triangle(pen, cx, cy, dot):
    """Upright prism silhouette, clockwise, corners softened by one quadratic each."""
    w = dot * TITTLE
    h = w * ASPECT
    corners = [(cx - w / 2, cy - h / 2), (cx, cy + h / 2), (cx + w / 2, cy - h / 2)]
    toward = lambda p, q: tuple(a + (b - a) * SOFT * w / ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2) ** .5 for a, b in zip(p, q))
    for i, p in enumerate(corners):
        a, b = toward(p, corners[i - 1]), toward(p, corners[(i + 1) % 3])
        pen.lineTo(a) if i else pen.moveTo(a)
        pen.qCurveTo(p, b)
    pen.closePath()


def prism_dots(font, name):
    glyf = font['glyf']
    glyph, start, pen = glyf[name], 0, TTGlyphPen(None)
    for end in glyph.endPtsOfContours:
        xs, ys = zip(*glyph.coordinates[start:end + 1])
        triangle(pen, (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, max(ys) - min(ys))
        start = end + 1
    new = pen.glyph()
    new.coordinates.toInt()
    return new


def set_tittles(font):
    glyf = font['glyf']
    glyf['uni0307'] = prism_dots(font, 'uni0307')               # i j і ј İ and the other single-dotted letters
    glyf['uni0308.prism'] = prism_dots(font, 'uni0308')         # ï ї Ï Ї match i; ä ö ü ё keep Inter's round dots
    font['hmtx']['uni0308.prism'] = font['hmtx']['uni0308']
    for char in PRISM_DIERESIS:
        for part in glyf[font.getBestCmap()[ord(char)]].components:
            if part.glyphName == 'uni0308':
                part.glyphName = 'uni0308.prism'


def rename(font, style, weight):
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


def build(source, style, out):
    wght, weight = WEIGHTS[style]
    font = instancer.instantiateVariableFont(TTFont(source, recalcTimestamp=False), {'wght': wght, 'opsz': 32})
    options = Options(layout_features=['kern', 'ccmp', 'locl', 'mark', 'mkmk'], name_IDs=['*'], glyph_names=True,
                      drop_tables=['STAT'], notdef_outline=True)
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=UNICODES)
    subsetter.subset(font)
    font.save(buffer := BytesIO())                              # rounds the instanced coordinates
    font = TTFont(buffer, recalcTimestamp=False)
    cuts = cut_stems(font)
    if style in PRISM_TITTLES:
        set_tittles(font)
    for name in font.getGlyphOrder():
        font['glyf'][name].recalcBounds(font['glyf'])
        font['hmtx'][name] = (font['hmtx'][name][0], getattr(font['glyf'][name], 'xMin', 0))
    rename(font, style, weight)
    font['post'].formatType = 3
    font.flavor = 'woff2'
    path = Path(out) / f'PrismSans-{style}.woff2'
    path.parent.mkdir(parents=True, exist_ok=True)
    font.save(path)
    print(f'{path}  {path.stat().st_size} bytes, {len(font.getGlyphOrder())} glyphs, cut: {" ".join(sorted(cuts))}')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for style in WEIGHTS:
        build(sys.argv[1], style, sys.argv[2] if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / 'src/fonts')
