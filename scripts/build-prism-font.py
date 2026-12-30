#!/usr/bin/env python3
"""Draws Prism Sans (src/fonts/PrismSans-Variable.woff2), Prism's own display face, from nothing but the rules below.

One heavy weight, square counters inside round shoulders, round dots, a slanted "prism cut" on the stems, and a width axis
(wdth 100 to 200), so a word can open like light through glass. Every letter is a few polygons whose corners may be
rounded; both ends of the axis run the same code with other numbers, so all points match and the font can move between.
Needs: pip install fonttools brotli.  Usage: python3 -I scripts/build-prism-font.py [out-dir]
"""
import sys
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib.tables import _g_l_y_f as glyf
from fontTools.ttLib.tables.TupleVariation import TupleVariation

UPM, XH, CAP, ASC, DESC = 1000, 540, 710, 750, -190
# S stem, c counter, T bar, B bar where three are stacked, bl/bs side bearings (straight, round)
MASTERS = [dict(S=134, c=126, T=112, B=98, bl=46, bs=32), dict(S=190, c=330, T=112, B=98, bl=58, bs=40)]
CUT, K = 62, .70        # how far a cut stem drops on its left; roundness of a shoulder (.55 is a circle)


class Draw:
    """One glyph at one end of the axis. poly(): points (x, y) or (x, y, rx, ry), rounded when radii are given."""
    def __init__(self, m):
        self.__dict__.update(m); self.contours = []; self.width = 0

    def poly(self, pts, hole=False, k=K):
        pts = [(*p, 0, 0)[:4] for p in pts]
        area = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(pts, pts[1:]+pts[:1]))
        if (area > 0) != hole: pts = pts[::-1]                      # outer shapes clockwise, holes the other way
        out, n = [], len(pts)
        for i, (x, y, rx, ry) in enumerate(pts):
            if not rx: out.append((x, y, 1)); continue
            def toward(q):
                dx, dy = q[0]-x, q[1]-y; r = rx if abs(dx) > abs(dy) else ry; d = (dx*dx+dy*dy)**.5
                return x+dx/d*r, y+dy/d*r
            a, b = toward(pts[i-1]), toward(pts[(i+1) % n])
            c1, c2 = [(p[0]+(x-p[0])*k, p[1]+(y-p[1])*k) for p in (a, b)]
            mid = tuple((a[j]+3*c1[j]+3*c2[j]+b[j])/8 for j in (0, 1))
            q1 = (a[0]+(c1[0]-a[0])*1.12, a[1]+(c1[1]-a[1])*1.12); q2 = (b[0]+(c2[0]-b[0])*1.12, b[1]+(c2[1]-b[1])*1.12)
            # the middle's tangent runs between the two controls, so the shoulder stays smooth
            t = tuple((q1[j]+q2[j])/2 for j in (0, 1)); mid = tuple((mid[j]+t[j])/2 for j in (0, 1)); s = tuple(mid[j]-t[j] for j in (0, 1))
            q1, q2 = (q1[0]+s[0]*(abs(q1[0]-a[0]) > .01), q1[1]+s[1]*(abs(q1[1]-a[1]) > .01)), (q2[0]+s[0]*(abs(q2[0]-b[0]) > .01), q2[1]+s[1]*(abs(q2[1]-b[1]) > .01))
            mid = tuple((q1[j]+q2[j])/2 for j in (0, 1))
            out += [(*a, 1), (*q1, 0), (*mid, 1), (*q2, 0), (*b, 1)]
        self.contours.append(out)

    def rect(self, x0, y0, x1, y1, hole=False): self.poly([(x0, y0), (x0, y1), (x1, y1), (x1, y0)], hole)
    def dot(self, x, y, r=None):
        r = r or self.S*.56; t, q = r*.41421, r*.70711              # a true circle: eight arcs, clockwise
        self.contours.append([(x+a*r, y+b*r, on) for a, b, on in ((0, 1, 1), (t/r, 1, 0), (q/r, q/r, 1), (1, t/r, 0), (1, 0, 1), (1, -t/r, 0), (q/r, -q/r, 1), (t/r, -1, 0), (0, -1, 1), (-t/r, -1, 0), (-q/r, -q/r, 1), (-1, -t/r, 0), (-1, 0, 1), (-1, t/r, 0), (-q/r, q/r, 1), (-t/r, 1, 0))])
    def shift(self, dx, dy=0): self.contours = [[(x+dx, y+dy, on) for x, y, on in c] for c in self.contours]
    def flip(self, w): self.contours = [[(w-x, y, on) for x, y, on in c][::-1] for c in self.contours]
    def turn(self, w, h): self.contours = [[(w-x, h-y, on) for x, y, on in c] for c in self.contours]
    @property
    def W(self): return 2*self.S+self.c
    def r(self, h=XH, w=None): return ((w or self.W)*.5, min(h*.42, 250))


GLYPHS, CHARS = {}, {}
def glyph(name, chars='', left='l', right='l'):
    def add(fn): GLYPHS[name] = (fn, left, right); [CHARS.__setitem__(ord(c), name) for c in chars]; return fn
    return add

# -- Parts shared by small letters, capitals and figures. h is the height, c an own counter where the letter needs one.
def ring(g, h, w=None):
    w = w or g.W; r = g.r(h, w); g.poly([(0, 0, *r), (0, h, *r), (w, h, *r), (w, 0, *r)]); g.rect(g.S, g.T, w-g.S, h-g.T, True); return w
def cee(g, h, w=None):
    w = w or g.W; S, T, r, e = g.S, g.T, g.r(h, w), h*.12
    g.poly([(0, 0, *r), (0, h, *r), (w, h, *r), (w, h-T-e), (w-S, h-T-e), (w-S, h-T), (S, h-T), (S, T), (w-S, T), (w-S, T+e), (w, T+e), (w, 0, *r)]); return w
def ess(g, h):
    w, S, B = g.W, g.S, g.B*(1 if h <= XH else 1.12); r = (w*.5, h*.29); lo, hi = h/2-B/2, h/2+B/2; e = h*.075
    g.poly([(0, 0, *r), (0, B+e), (S, B+e), (S, B), (w-S, B), (w-S, lo), (0, lo, w*.46, h*.27), (0, h, *r), (w, h, *r), (w, h-B-e), (w-S, h-B-e), (w-S, h-B), (S, h-B), (S, hi), (w, hi, w*.46, h*.27), (w, 0, *r)]); return w
def three(g, h):
    w, S, B = g.W, g.S, g.B*(1 if h <= XH else 1.12); r = (w*.5, h*.25); m = h/2; e = h*.075; n = S*.24
    g.poly([(0, 0, *r), (0, B+e), (S, B+e), (S, B), (w-S, B), (w-S, m-B/2), (S*1.05, m-B/2), (S*1.05, m+B/2), (w-S, m+B/2), (w-S, h-B), (S, h-B), (S, h-B-e), (0, h-B-e), (0, h, *r), (w, h, *r), (w, m, w*.2, h*.13), (w, m, w*.2, h*.13), (w, 0, *r)][:15]+[(w, m+n, n*2, h*.16), (w-n, m), (w, m-n, n*2, h*.16), (w, 0, *r)]); return w
def bee(g, h):
    w, S, B = g.W, g.S, g.B*(1 if h <= XH else 1.12); m = h/2; n = S*.24
    g.poly([(0, 0), (0, h), (w, h, w*.42, h*.24), (w, m+n, n*2, h*.16), (w-n, m), (w, m-n, n*2, h*.16), (w, 0, w*.42, h*.24)]); g.rect(S, B, w-S, m-B/2, True); g.rect(S, m+B/2, w-S, h-B, True); return w
def arch(g, h, cut=True, w=None, r=None):
    w = w or g.W; S, T = g.S, g.T; r = r or (w*.5, 225)
    g.poly([(0, 0), (0, h-CUT if cut else h), (S, h), (w, h, *r), (w, 0), (w-S, 0), (w-S, h-T), (S, h-T), (S, 0)]); return w
def cup(g, h, w=None):
    w = w or g.W; S, T, r = g.S, g.T, g.r(h, w); g.poly([(0, 0, *r), (0, h), (S, h), (S, T), (w-S, T), (w-S, h), (w, h), (w, 0, *r)]); return w
def bars(g, h, w, ys, x0=0):
    for y in ys: g.rect(x0, y, w, y+g.T)
def stems(g, h, xs, y=0):
    for x in xs: g.rect(x, y, x+g.S, h)
def slant(g, x0, y0, x1, y1, d): g.poly([(x0, y0), (x1, y1), (x1+d, y1), (x0+d, y0)])
def vee(g, h, w, x=0):
    d, e = g.S*1.12, g.S*.6; g.poly([(x, h), (x+d, h), (x+w/2, h*.27), (x+w-d, h), (x+w, h), (x+w/2+e, 0), (x+w/2-e, 0)]); return w
def bowl(g, h, w=None, y=0, B=None, r=None):
    """A bowl on a stem's right: square on the left, round on the right."""
    w = w or g.W; B = B or g.T; r = r or (w*.5, min((h-y)*.46, 235)); g.poly([(0, y), (0, h), (w, h, *r), (w, y, *r)]); g.rect(g.S, y+B, w-g.S, h-B, True); return w

# -- Small letters
@glyph('o', 'oо', 'r', 'r')
def _(g): return ring(g, XH)
@glyph('c', 'cс', 'r', 'r')
def _(g): return cee(g, XH)
@glyph('e', 'eе', 'r', 'r')
def _(g, h=XH):
    w, S, B, r = g.W, g.S, g.B, g.r(h); lo = h*.4; e = h*.07
    g.poly([(0, 0, *r), (0, h, *r), (w, h, *r), (w, lo), (S, lo), (S, B), (w-S, B), (w-S, B+e), (w, B+e), (w, 0, w*.5, B+e-1)]); g.rect(S, lo+B*.92, w-S, h-B, True); return w
@glyph('s', 'sѕ', 'r', 'r')
def _(g): return ess(g, XH)
@glyph('a', 'aа', 'r')
def _(g):
    w, S, T, B = g.W, g.S, g.T, g.B; b = 318
    g.poly([(0, XH-T-42), (0, XH, w*.42, 150), (w, XH, w*.5, 215), (w, 0), (w-S, 0), (w-S, XH-B), (S, XH-B), (S, XH-T-42)])
    g.poly([(0, 0, w*.4, 155), (0, b, w*.4, 155), (w-S/2, b), (w-S/2, 0)]); g.rect(S, B, w-S, b-B, True); return w
@glyph('n', 'n')
def _(g): return arch(g, XH)
@glyph('h', 'hһ')
def _(g):
    g.poly([(0, 0), (0, ASC-CUT), (g.S, ASC), (g.S, 0)]); return arch(g, XH, False)
@glyph('m', 'm')
def _(g):
    S, T, c = g.S, g.T, g.c*.86; w = 3*S+2*c
    g.poly([(0, 0), (0, XH-CUT), (S, XH), (w, XH, S+c*.55, 215), (w, 0), (w-S, 0), (w-S, XH-T), (2*S+c, XH-T), (2*S+c, 0), (S+c, 0), (S+c, XH-T), (S, XH-T), (S, 0)]); return w
@glyph('r', 'r', 'l', 'o')
def _(g):
    S, T = g.S, g.T; w = S*1.5+g.c*.72; g.poly([(0, 0), (0, XH-CUT), (S, XH), (w, XH), (w, XH-T-26), (S, XH-T-26), (S, 0)]); return w
@glyph('u', 'u')
def _(g):
    w, S, T, r = g.W, g.S, g.T, g.r(); g.poly([(0, 0, *r), (0, XH-CUT), (S, XH), (S, T), (w-S, T), (w-S, XH-CUT), (w, XH), (w, 0)]); return w
@glyph('p', 'pр', 'l', 'r')
def _(g):
    w, S, T = g.W, g.S, g.T; r = (w*.5, 235)
    g.poly([(0, DESC), (0, XH-CUT), (S, XH), (w, XH, *r), (w, 0, *r), (S, 0), (S, DESC)]); g.rect(S, T, w-S, XH-T, True); return w
@glyph('q', 'qԛ', 'r')
def _(g):
    w, S, T = g.W, g.S, g.T; r = (w*.5, 235); g.poly([(w, DESC), (w, XH), (0, XH, *r), (0, 0, *r), (w-S, 0), (w-S, DESC)]); g.rect(S, T, w-S, XH-T, True); return w
@glyph('b', 'b', 'l', 'r')
def _(g):
    w, S, T = g.W, g.S, g.T; r = (w*.5, 235); g.poly([(0, 0), (0, ASC-CUT), (S, ASC), (S, XH), (w, XH, *r), (w, 0, *r)]); g.rect(S, T, w-S, XH-T, True); return w
@glyph('d', 'dԁ', 'r')
def _(g):
    w, S, T = g.W, g.S, g.T; r = (w*.5, 235); g.poly([(w, 0), (w, ASC), (w-S, ASC-CUT), (w-S, XH), (0, XH, *r), (0, 0, *r)]); g.rect(S, T, w-S, XH-T, True); return w
@glyph('g', 'g', 'r')
def _(g):
    w, S, T = g.W, g.S, g.T; r = (w*.5, 215); lo = 34
    g.poly([(w, DESC, w*.5, 150), (w, XH), (0, XH, *r), (0, lo, *r), (w-S, lo), (w-S, DESC+g.B), (S*.35, DESC+g.B), (S*.35, DESC)]); g.rect(S, lo+g.B, w-S, XH-g.B-6, True); return w
@glyph('i.less', 'ı')
def _(g): g.poly([(0, 0), (0, XH-CUT), (g.S, XH), (g.S, 0)]); return g.S
@glyph('i', 'iі')
def _(g): GLYPHS['i.less'][0](g); g.dot(g.S/2, XH+58+g.S*.56*.98); return g.S
@glyph('j.less', 'ȷ', 'o')
def _(g):
    o = g.S*.5; g.poly([(0, DESC), (0, DESC+g.B), (o, DESC+g.B), (o, XH-CUT), (o+g.S, XH), (o+g.S, DESC, g.S*1.1, 170)]); return o+g.S
@glyph('j', 'jј', 'o')
def _(g): w = GLYPHS['j.less'][0](g); g.dot(w-g.S/2, XH+58+g.S*.56*.98); return w
@glyph('l', 'l')
def _(g): g.poly([(0, 0), (0, ASC-CUT), (g.S, ASC), (g.S, 0)]); return g.S
def arms(g, h, x, w):
    """The two arms of a k, from a stem whose right edge is x, as one shape."""
    d = g.S*1.22; e = x+(w-x-d)*.42+d*.62; g.poly([(x-g.S*.3, h*.31), (x-g.S*.3, h*.60), (x, h*.60), (w-d, h), (w, h), (e, h*.51), (w, 0), (w-d, 0), (x+(w-x-d)*.30, h*.37), (x, h*.31)])
def kay(g, h, top, cut):
    S = g.S; w = S*2.1+g.c*.92; g.poly([(0, 0), (0, top-cut), (S, top), (S, 0)]); arms(g, h, S, w); return w
@glyph('k', 'k', 'l', 'o')
def _(g): return kay(g, XH, ASC, CUT)
@glyph('f', 'f', 'o', 'o')
def _(g):
    o = g.S*.42; w = o+g.S+g.c*.62+g.S*.22; T = g.T; g.poly([(o, 0), (o, ASC, w-o-10, 205), (w, ASC), (w, ASC-T), (o+g.S, ASC-T), (o+g.S, 0)]); g.rect(0, XH-T, w, XH); return w
@glyph('t', 't', 'o', 'o')
def _(g):
    o = g.S*.42; w = o+g.S+g.c*.62+g.S*.22; T = g.T; g.poly([(o, 0, w-o-10, 205), (o, XH+130-CUT), (o+g.S, XH+130), (o+g.S, T), (w, T), (w, 0)]); g.rect(0, XH-T, w, XH); return w
@glyph('v', 'vѵ', 'o', 'o')
def _(g): return vee(g, XH, g.W*1.06)
@glyph('w', 'wԝ', 'o', 'o')
def _(g): v = g.W*.98; vee(g, XH, v); vee(g, XH, v, v-g.S*1.02); return 2*v-g.S*1.02
def ex(g, h):
    w, d = g.W*1.08, g.S*1.24; slant(g, 0, 0, w-d, h, d); slant(g, w-d, 0, 0, h, d); return w
@glyph('x', 'xх', 'o', 'o')
def _(g): return ex(g, XH)
@glyph('y', 'yу', 'o', 'o')
def _(g):
    w = vee(g, XH, g.W*1.06); d, e = g.S*1.12, g.S*.6; k = (w-(w/2+e))/XH; x = w/2+e+DESC*k; g.poly([(w/2-e, 0), (w/2+e+60*k, 60), (x, DESC), (x-g.S*1.15, DESC)]); return w
def zed(g, h):
    w, T, d = g.W*.98, g.T, g.S*1.36; g.poly([(0, h), (w, h), (w, h-T), (d, T), (w, T), (w, 0), (0, 0), (0, T), (w-d, h-T), (0, h-T)]); return w
@glyph('z', 'z', 'o', 'o')
def _(g): return zed(g, XH)
@glyph('ae', 'æ', 'r', 'r')
def _(g):
    w = GLYPHS['a'][0](g); n = len(g.contours); GLYPHS['e'][0](g); g.contours[n:] = [[(x+w-g.S, y, o) for x, y, o in c] for c in g.contours[n:]]; return 2*w-g.S
@glyph('oe', 'œ', 'r', 'r')
def _(g):
    w = ring(g, XH); n = len(g.contours); GLYPHS['e'][0](g); g.contours[n:] = [[(x+w-g.S, y, o) for x, y, o in c] for c in g.contours[n:]]; return 2*w-g.S
@glyph('germandbls', 'ß', 'l', 'r')
def _(g):
    w, S, T = g.W, g.S, g.T; g.poly([(0, 0), (0, ASC, w*.5, 220), (w*.96, ASC, w*.46, 180), (w*.96, 420, w*.2, 90), (w, 330, w*.3, 100), (w, 0, w*.5, 190), (S+g.c*.3, 0), (S+g.c*.3, T), (w-S, T), (w-S, 330), (S+g.c*.3, 330), (S+g.c*.3, 330+g.B), (w-S*1.1, 330+g.B), (w-S*1.1, ASC-T), (S, ASC-T), (S, 0)]); return w

# -- Shapes that Latin capitals and Cyrillic (both sizes) share, by height
def H_(g, h): w = g.W; stems(g, h, (0, w-g.S)); g.rect(0, h/2-g.T/2, w, h/2+g.T/2); return w
def T_(g, h): w = g.W*1.02; g.rect(0, h-g.T, w, h); g.rect(w/2-g.S/2, 0, w/2+g.S/2, h); return w
def G_(g, h): w = g.S+g.c*1.05; g.rect(0, 0, g.S, h); g.rect(0, h-g.T, w, h); return w
def P_(g, h): return arch(g, h, False, r=(1, 1))
def A_(g, h):
    w = g.W; arch(g, h, False); g.contours.clear(); S, T, r = g.S, g.T, (w*.5, h*.42); g.poly([(0, 0), (0, h, *r), (w, h, *r), (w, 0), (w-S, 0), (w-S, h*.2), (S, h*.2), (S, 0)]); g.rect(S, h*.2+T, w-S, h-T, True); return w
def L_(g, h):
    w, S, T = g.W*1.08, g.S, g.T; x = S*.42; g.poly([(0, 0), (0, T), (x*.55, T), (x, h), (w, h), (w, 0), (w-S, 0), (w-S, h-T), (x+S*.86, h-T), (x+S*.6, 0, S*.6, 90)]); return w
def D_(g, h):
    w, S, T, f = g.W*1.1, g.S, g.T, 105; x = S*.3; g.poly([(0, -f), (0, T), (x, T), (x, h, w*.5, h*.4), (w-x, h), (w-x, T), (w, T), (w, -f), (w-S*.72, -f), (w-S*.72, 0), (S*.72, 0), (S*.72, -f)]); g.rect(x+S*.94, T, w-x-S*.94, h-T, True); return w
def I_(g, h): w = g.W*1.04; stems(g, h, (0, w-g.S)); slant(g, g.S*.3, 0, w-g.S*1.3, h, g.S); return w
def M_(g, h):
    c = g.c*1.7; w = 2*g.S+c; stems(g, h, (0, w-g.S)); d = g.S; g.poly([(0, h), (d, h), (w/2, h*.42), (w-d, h), (w, h), (w/2+g.S*.42, h*.12), (w/2-g.S*.42, h*.12)]); return w
def E_(g, h):
    w = g.S+g.c*1.12+g.S*.2; g.rect(0, 0, g.S, h); B = g.B*(1 if h <= XH else 1.12); [g.rect(0, y, x, y+B) for y, x in ((0, w), (h/2-B/2, w*.95), (h-B, w))]; return w
def F_(g, h):
    w = g.S+g.c*1.08+g.S*.2; g.rect(0, 0, g.S, h); g.rect(0, h-g.T, w, h); g.rect(0, h*.36, w*.94, h*.36+g.T); return w
def R_(g, h):
    w, S, T = g.W, g.S, g.T; m = h*.36; g.rect(0, 0, S, h); bowl(g, h, w, m, B=g.B); g.poly([(w-S, 0), (w-S, m-10, 1, 1), (w-S*1.5, m+g.B*.6), (w-S*.2, m+g.B*.6), (w, m-S*.2, S*.5, 60), (w, 0)]); return w
def Sh(g, h, tail=False):
    S, c = g.S, g.c*.86; w = 3*S+2*c; stems(g, h, (0, S+c, w-S)); g.rect(0, 0, w, g.T)
    if tail: g.rect(w-S, 0, w+S*.42, g.T); g.rect(w-S*.3, -112, w+S*.42, g.T); w += S*.42
    return w
def Ts(g, h):
    w = g.W; stems(g, h, (0, w-g.S)); g.rect(0, 0, w+g.S*.42, g.T); g.rect(w-g.S*.3, -112, w+g.S*.42, g.T); return w+g.S*.42
def Ch(g, h):
    w, S, T = g.W, g.S, g.T; g.poly([(0, h*.34, w*.5, h*.36), (0, h), (S, h), (S, h*.34+T), (w-S, h*.34+T), (w-S, h), (w, h), (w, 0), (w-S, 0), (w-S, h*.34)]); return w
def soft(g, h, x=0, w=None):
    w = w or g.W; S, B = g.S, g.B; t = h*.62; g.poly([(x, 0), (x, h), (x+S, h), (x+S, t), (x+w, t, w*.45, t*.46), (x+w, 0, w*.45, t*.46)]); g.rect(x+S, B, x+w-S, t-B, True); return w
def hard(g, h): o = g.S*.6; w = soft(g, h, o); g.rect(0, h-g.T, o+g.S, h); return w+o
def Y_(g, h): w = soft(g, h); x = w+g.c*.55; g.rect(x, 0, x+g.S, h); return x+g.S
def Yu(g, h):
    S = g.S; w = g.W; x = S+g.c*.5; g.rect(0, 0, S, h); g.rect(0, h/2-g.T/2, x+S, h/2+g.T/2); n = len(g.contours); ring(g, h, w); g.contours[n:] = [[(a+x, y, o) for a, y, o in c] for c in g.contours[n:]]; return x+w
def Ya(g, h): w = R_(g, h); g.flip(w); return w
def Ef(g, h, lo):
    S, c = g.S, g.c*.8; w = 3*S+2*c; r = (w*.4, h*.42); t = h if lo else h*.86; b = 0 if lo else h*.14
    g.poly([(0, b, *r), (0, t, *r), (w, t, *r), (w, b, *r)]); g.rect(S, b+g.T, S+c, t-g.T, True); g.rect(w-S-c, b+g.T, w-S, t-g.T, True); g.rect(w/2-S/2, DESC if lo else 0, w/2+S/2, ASC if lo else h); return w
def Ye(g, h): w = cee(g, h); g.rect(g.S*.5, h/2-g.B/2, w*.8, h/2+g.B/2); return w
def E2(g, h): w = Ye(g, h); g.flip(w); return w
def Zh(g, h):
    S = g.S; half = S*.85+g.c*.92; w = 2*half+S; m = w/2; g.rect(m-S/2, 0, m+S/2, h)
    for s in (0, 1):
        n = len(g.contours); arms(g, h, m+S/2, w)
        if s: g.contours[n:] = [[(w-x, y, o) for x, y, o in c][::-1] for c in g.contours[n:]]
    return w
def Be(g, h):
    w, S, T = g.W, g.S, g.T; g.rect(0, 0, S, h); g.rect(0, h-T, w*.94, h); soft(g, h-T, 0); return w
def six(g, h):
    w, S, B = g.W, g.S, g.B*1.08; r = (w*.5, h*.36); b = h*.6; e = h*.07
    g.poly([(0, 0, *r), (0, h, *r), (w, h, *r), (w, h-B-e), (w-S, h-B-e), (w-S, h-B), (S, h-B), (S, b), (w, b, w*.45, b*.45), (w, 0, w*.45, b*.45)]); g.rect(S, B, w-S, b-B, True); return w

SHARED = [('н', 'НH', H_, 'l', 'l'), ('т', 'ТT', T_, 'o', 'o'), ('г', 'Г', G_, 'l', 'o'), ('п', 'П', P_, 'l', 'l'), ('л', 'Л', L_, 'l', 'l'), ('д', 'Д', D_, 'o', 'o'),
          ('и', 'И', I_, 'l', 'l'), ('м', 'МM', M_, 'l', 'l'), ('в', 'ВB', bee, 'l', 'r'), ('з', 'З', three, 'r', 'r'), ('к', 'КK', lambda g, h: kay(g, h, h, 0), 'l', 'o'),
          ('ш', 'Ш', Sh, 'l', 'l'), ('щ', 'Щ', lambda g, h: Sh(g, h, True), 'l', 'o'), ('ц', 'Ц', Ts, 'l', 'o'), ('ч', 'Ч', Ch, 'r', 'l'), ('ь', 'Ь', soft, 'l', 'r'), ('ъ', 'Ъ', hard, 'o', 'r'),
          ('ы', 'Ы', Y_, 'l', 'l'), ('ю', 'Ю', Yu, 'l', 'r'), ('я', 'Я', Ya, 'r', 'l'), ('є', 'Є', Ye, 'r', 'r'), ('э', 'Э', E2, 'r', 'r'), ('ж', 'Ж', Zh, 'o', 'o')]
def by(fn, h, big):
    def draw(g):
        if big: g.S *= 1.06; g.c *= 1.18; g.T *= 1.06
        return fn(g, h)
    return draw
for lo, up, fn, a, b in SHARED: glyph('cy%04X' % ord(lo), lo, a, b)(by(fn, XH, False)); glyph('up%04X' % ord(lo), up, a, b)(by(fn, CAP, True))
glyph('cyFE', 'ф', 'r', 'r')(lambda g: Ef(g, XH, True)); glyph('upFE', 'Ф', 'r', 'r')(by(lambda g, h: Ef(g, h, False), CAP, True))
glyph('cyBE', 'б', 'r', 'r')(lambda g: six(g, ASC)); glyph('upBE', 'Б', 'l', 'r')(by(Be, CAP, True))
def ghe(g, h): w = G_(g, h); g.rect(w-g.S*.8, h-g.T, w, h+100); return w
glyph('cyGHE', 'ґ', 'l', 'o')(lambda g: ghe(g, XH)); glyph('upGHE', 'Ґ', 'l', 'o')(by(ghe, CAP, True))

# -- Capitals
def cap(name, chars, fn, a='l', b='l'): glyph(name, chars, a, b)(by(fn, CAP, True))
cap('A', 'AА', A_); cap('C', 'CС', cee, 'r', 'r'); cap('O', 'OО', ring, 'r', 'r'); cap('E', 'EЕ', E_, 'l', 'o'); cap('F', 'F', F_, 'l', 'o'); cap('S', 'SЅ', ess, 'r', 'r'); cap('U', 'U', cup)
cap('D', 'D', lambda g, h: bowl(g, h, r=(g.W*.5, h*.42)), 'l', 'r'); cap('P', 'PР', lambda g, h: (g.rect(0, 0, g.S, h), bowl(g, h, y=h*.32))[1], 'l', 'r'); cap('R', 'R', R_)
def gee(g, h):
    w, S, T, r = g.W, g.S, g.T, g.r(h); g.poly([(0, 0, *r), (0, h, *r), (w, h, *r), (w, h-T-h*.1), (w-S, h-T-h*.1), (w-S, h-T), (S, h-T), (S, T), (w-S, T), (w-S, h*.36), (w*.52, h*.36), (w*.52, h*.36+g.B), (w, h*.36+g.B), (w, 0, w*.5, h*.36)]); return w
cap('G', 'G', gee, 'r'); cap('I', 'IІ', lambda g, h: (g.rect(0, 0, g.S, h), g.S)[1]); cap('L', 'L', lambda g, h: (g.rect(0, 0, g.S, h), g.rect(0, 0, g.S*1.2+g.c, g.T), g.S*1.2+g.c)[2], 'l', 'o')
def jay(g, h):
    w, S, T, r = g.W*.9, g.S, g.T, (g.W*.45, h*.36); g.poly([(0, 0, *r), (0, T+h*.13), (S, T+h*.13), (S, T), (w-S, T), (w-S, h), (w, h), (w, 0, *r)]); return w
cap('J', 'JЈ', jay, 'r'); cap('N', 'N', lambda g, h: (I_(g, h), g.flip(g.W*1.04), g.W*1.04)[2]); cap('V', 'V', lambda g, h: vee(g, h, g.W*1.1), 'o', 'o')
cap('W', 'W', lambda g, h: (vee(g, h, g.W), vee(g, h, g.W, g.W-g.S*1.02), 2*g.W-g.S*1.02)[2], 'o', 'o'); cap('X', 'XХ', ex, 'o', 'o'); cap('Z', 'Z', zed, 'o', 'o')
def wye(g, h):
    w, d = g.W*1.1, g.S*1.18; g.poly([(0, h), (d, h), (w/2, h*.56), (w-d, h), (w, h), (w/2+g.S/2, h*.32), (w/2+g.S/2, 0), (w/2-g.S/2, 0), (w/2-g.S/2, h*.32)]); return w
cap('Y', 'YҮ', wye, 'o', 'o'); cap('Q', 'Q', lambda g, h: (ring(g, h), g.poly([(g.W*.5, h*.26), (g.W*.5+g.S, h*.26), (g.W*1.04, -60), (g.W*1.04-g.S*1.1, -60)]), g.W)[2], 'r', 'r')
def uk(g, h):
    w, d = g.W*1.08, g.S*1.14; k = .62; slant(g, w*.2, 0, w-d, h, d); g.poly([(0, h), (d, h), (w*.62, h*.3), (w*.62-d*.9, h*.3)]); return w
cap('upU', 'У', uk, 'o', 'o')

# -- Figures and signs
def fig(name, ch, fn): glyph(name, ch, 'r', 'r')(by(fn, CAP, False))
fig('zero', '0', ring); fig('three', '3', three); fig('six', '6', six); fig('nine', '9', lambda g, h: (six(g, h), g.turn(g.W, h), g.W)[2])
fig('eight', '8', lambda g, h: (bee(g, h), g.contours.clear(), eight(g, h))[2])
def eight(g, h):
    w, S, B = g.W, g.S, g.B*1.08; m = h*.52; n = S*.24; g.poly([(0, 0, w*.5, h*.22), (0, m-n, n*2, h*.14), (n, m), (0, m+n, n*2, h*.14), (0, h, w*.5, h*.22), (w, h, w*.5, h*.22), (w, m+n, n*2, h*.14), (w-n, m), (w, m-n, n*2, h*.14), (w, 0, w*.5, h*.22)]); g.rect(S, B, w-S, m-B/2, True); g.rect(S, m+B/2, w-S, h-B, True); return w
fig('one', '1', lambda g, h: (g.poly([(g.S*.62, 0), (g.S*.62, h-g.T-20), (0, h-g.T-20), (0, h-g.T+50), (g.S*.8, h), (g.S*1.62, h), (g.S*1.62, 0)]), g.S*1.62)[1])
def two(g, h):
    w, S, B, r = g.W, g.S, g.T, (g.W*.5, h*.27); m = h*.44; g.poly([(0, 0), (0, m-B*.2, w*.3, 90), (w-S, m+B*.42), (w-S, h-B), (S, h-B), (S, h-B-h*.09), (0, h-B-h*.09), (0, h, *r), (w, h, *r), (w, m-B*.3, w*.4, 110), (S*1.02, m-B*.95), (S*1.02, B), (w, B), (w, 0)]); return w
fig('two', '2', two)
def five(g, h):
    w, S, B = g.W, g.S, g.B*1.08; b = h*.62; e = h*.07; g.poly([(0, 0, w*.5, h*.27), (0, B+e), (S, B+e), (S, B), (w-S, B), (w-S, b-B), (0, b-B), (0, h), (w*.95, h), (w*.95, h-B), (S, h-B), (S, b), (w, b, w*.45, b*.45), (w, 0, w*.5, h*.3)]); return w
fig('five', '5', five)
fig('four', '4', lambda g, h: (g.rect(g.W-g.S*1.15, 0, g.W-g.S*.15, h), g.poly([(0, h*.2), (0, h*.2+g.T), (g.W*.36, h), (g.W*.36+g.S*1.05, h), (g.S*.95, h*.2+g.T), (g.W*1.06, h*.2+g.T), (g.W*1.06, h*.2)]), g.W*1.06)[2])
fig('seven', '7', lambda g, h: (g.poly([(0, h), (g.W, h), (g.W, h-g.T), (g.S*1.5, 0), (g.S*.3, 0), (g.W-g.S*1.15, h-g.T), (0, h-g.T)]), g.W)[1])
D = lambda g: g.S*1.12
glyph('period', '.')(lambda g: (g.dot(D(g)/2, D(g)/2), D(g))[1]); glyph('ellipsis', '…')(lambda g: ([g.dot(D(g)/2+i*D(g)*1.42, D(g)/2) for i in range(3)], D(g)*3.84)[1]); glyph('periodcentered', '·')(lambda g: (g.dot(D(g)/2, 270), D(g))[1]); glyph('colon', ':')(lambda g: (g.dot(D(g)/2, D(g)/2), g.dot(D(g)/2, XH-D(g)/2), D(g))[2])
def comma(g, y=0, x=0): d = D(g); g.dot(x+d/2, y+d/2); g.poly([(x+d*.5, y+d*.3), (x+d, y+d*.5), (x+d*.62, y-105), (x+d*.16, y-105)]); return d
glyph('comma', ',')(comma); glyph('semicolon', ';')(lambda g: (g.dot(D(g)/2, XH-D(g)/2), comma(g))[1]); glyph('quoteright', '’\'‘')(lambda g: comma(g, ASC-D(g))); glyph('quotedbl', '"“”')(lambda g: (comma(g, ASC-D(g)), comma(g, ASC-D(g), D(g)*1.25), D(g)*2.25)[2])
glyph('hyphen', '-‐‑')(lambda g: (g.rect(0, 215, g.S*.7+g.c*.8, 215+g.T), g.S*.7+g.c*.8)[1]); glyph('endash', '–')(lambda g: (g.rect(0, 215, g.W, 215+g.T), g.W)[1]); glyph('emdash', '—')(lambda g: (g.rect(0, 215, g.W*1.7, 215+g.T), g.W*1.7)[1]); glyph('underscore', '_', 'o', 'o')(lambda g: (g.rect(0, -110, g.W, -110+g.T*.7), g.W)[1])
glyph('exclam', '!')(lambda g: (g.dot(D(g)/2, D(g)/2), g.rect(D(g)/2-g.S/2, 215, D(g)/2+g.S/2, ASC), D(g))[2]); glyph('slash', '/', 'o', 'o')(lambda g: (slant(g, 0, -60, g.S*1.4, ASC, g.S), g.S*2.4)[1])
def ques(g):
    w, S, T = g.W, g.S, g.T; x = w/2-S*.35; g.dot(x+S/2, D(g)/2); g.poly([(x, 200), (x, 380), (w-S, 380), (w-S, ASC-T), (S, ASC-T), (S, ASC-T-70), (0, ASC-T-70), (0, ASC, w*.5, 190), (w, ASC, w*.5, 200), (w, 380-g.B, w*.4, 160), (x+S, 380-g.B), (x+S, 200)]); return w
glyph('question', '?', 'r', 'r')(ques)
def paren(g): w = g.S*1.45; g.poly([(0, -120, w*.95, 250), (0, ASC+20, w*.95, 250), (w, ASC+20), (w, ASC+20-g.B*.8), (g.S, ASC+20-g.B*.8), (g.S, -120+g.B*.8), (w, -120+g.B*.8), (w, -120)]); return w
glyph('parenleft', '([{', 'r', 'o')(paren); glyph('parenright', ')]}', 'o', 'r')(lambda g: (paren(g), g.flip(g.S*1.45), g.S*1.45)[2])
glyph('plus', '+')(lambda g: (g.rect(0, 215, g.W, 215+g.T), g.rect(g.W/2-g.S*.45, 60, g.W/2+g.S*.45, 482), g.W)[2])

# -- Accents: name -> (drawing centred on 0 above height y)
def two_dots(g, y): d = g.S*.86+16; [g.dot(s*d*.62, y+62+g.S*.46, g.S*.46) for s in (-1, 1)]
def tick(g, y, s): d = g.S*.95; g.poly([(-d*.5-s*20-d*.15, y+50), (-d*.5+s*70, y+178), (d*.5+s*70+d*.1, y+178), (d*.5-s*20-d*.25, y+50)])
def roof(g, y, s): e = g.S*1.15; a, b = (50, 178) if s > 0 else (178, 50); g.poly([(-e, y+a), (-g.S*.42, y+b), (g.S*.42, y+b), (e, y+a), (e*.42, y+a), (0, y+a+(b-a)*.42), (-e*.42, y+a)])
def breve(g, y): e = g.S*1.02; b = 74; g.poly([(-e, y+48, e*.9, 95), (-e, y+178), (-e+g.S*.58, y+178), (-e+g.S*.58, y+48+b), (e-g.S*.58, y+48+b), (e-g.S*.58, y+178), (e, y+178), (e, y+48, e*.9, 95)])
def tilde(g, y): e = g.S*1.1; g.poly([(-e, y+60), (-e, y+150, e*.5, 60), (0, y+150), (e*.4, y+128), (e*.55, y+178), (e, y+178), (e, y+72, e*.5, 60), (0, y+76), (-e*.4, y+100), (-e*.55, y+60)])
def halo(g, y): r = g.S*.72; g.dot(0, y+36+r, r); g.rect(-r*.42, y+36+r*.62, r*.42, y+36+r*1.38, True)
def tail(g, y): g.poly([(-g.S*.3, 30), (g.S*.3, 30), (g.S*.3, -52), (g.S*.62, -72, 30, 40), (g.S*.62, -190, g.S*.4, 80), (-g.S*.62, -190), (-g.S*.62, -190+66), (g.S*.02, -190+66), (g.S*.02, -100), (-g.S*.3, -100)])
def ring_dot(g, y): g.dot(0, y+58+g.S*.55)
ACC = {'´': lambda g, y: tick(g, y, 1), '`': lambda g, y: tick(g, y, -1), '^': lambda g, y: roof(g, y, 1), 'ˇ': lambda g, y: roof(g, y, -1), '¨': two_dots, '~': tilde, '˘': breve, '˚': halo, '¸': tail, '˙': ring_dot}
MARKED = {'´': 'áa ée íı óo úu ýy ćc ńn śs źz ÁA ÉE ÍI ÓO ÚU ÝY ŚS ĆC ŃN ŹZ', '`': 'àa èe ìı òo ùu ÀA ÈE ÌI ÒO ÙU', '^': 'âa êe îı ôo ûu ÂA ÊE ÎI ÔO ÛU', 'ˇ': 'čc šs žz ěe řr ňn ČC ŠS ŽZ ĚE ŘR ŇN', '¨': 'äa ëe ïı öo üu ÿy ëе ёе їı ÄA ËE ÏI ÖO ÜU ЁЕ ЇI',
          '~': 'ãa ñn õo ÃA ÑN ÕO', '˘': 'ăa ğg ĂA ĞG йи ЙИ ўу', '˚': 'åa ůu ÅA ŮU', '¸': 'çc şs ţt ÇC ŞS', '˙': 'żz ėe İI ŻZ ĖE'}
for mark, pairs in MARKED.items():
    for new, base in pairs.split():
        base_name = CHARS[ord(base)]
        def draw(g, b=base_name, m=mark, up=base.isupper()):
            w = GLYPHS[b][0](g); g.S = min(g.S, 170); n = len(g.contours); ACC[m](g, CAP if up else XH); g.contours[n:] = [[(x+w/2, y, o) for x, y, o in c] for c in g.contours[n:]]; return w
        glyph('u%04X' % ord(new), new, *GLYPHS[base_name][1:])(draw)


def build(out):
    order = ['.notdef', 'space', *GLYPHS]; masters = []
    for m in MASTERS:
        drawn = {'.notdef': ([], 500), 'space': ([], round(215+m['c']*.42))}
        for name, (fn, a, b) in GLYPHS.items():
            g = Draw(m); w = fn(g); side = dict(l=m['bl'], r=m['bs'], o=14); g.shift(side[a]); drawn[name] = ([[(round(x), round(y), o) for x, y, o in c] for c in g.contours], round(w+side[a]+side[b]))
        masters.append(drawn)
    fb = FontBuilder(UPM, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap({0x20: 'space', 0xA0: 'space', **CHARS})
    shapes, variations = {}, {}
    for name in order:
        (near, w0), (far, w1) = masters[0][name], masters[1][name]; pen = TTGlyphPen(None)
        assert [len(c) for c in near] == [len(c) for c in far], name
        flat = [p for c in near for p in c]; far = [p for c in far for p in c]
        assert [p[2] for p in flat] == [p[2] for p in far], name
        shape = glyf.Glyph(); shape.numberOfContours = len(near)
        if near:
            ends, n = [], -1
            for c in near: n += len(c); ends.append(n)
            shape.endPtsOfContours = ends; shape.coordinates = glyf.GlyphCoordinates([p[:2] for p in flat]); shape.flags = bytearray([p[2] | (0x40 if i == 0 else 0) for i, p in enumerate(flat)]); shape.program = glyf.ttProgram.Program(); shape.program.fromBytecode(b'')
        else: shape = pen.glyph()
        shapes[name] = shape; variations[name] = [TupleVariation({'wdth': (0, 1, 1)}, [(b[0]-a[0], b[1]-a[1]) for a, b in zip(flat, far)]+[(0, 0), (w1-w0, 0), (0, 0), (0, 0)])]
    fb.setupGlyf(shapes); fb.setupHorizontalMetrics({n: (masters[0][n][1], getattr(shapes[n], 'xMin', 0) or 0) for n in order})
    fb.setupHorizontalHeader(ascent=960, descent=-240); names = dict(familyName='Prism Sans', styleName='Regular', uniqueFontIdentifier='PrismSans-2.000', fullName='Prism Sans', psName='PrismSans-Regular', version='Version 2.000', copyright='Copyright 2026 The Prism Browser Authors')
    fb.setupNameTable(names); fb.setupOS2(sTypoAscender=960, sTypoDescender=-240, usWinAscent=1000, usWinDescent=260, sxHeight=XH, sCapHeight=CAP, usWeightClass=700, fsType=0)
    fb.setupFvar([('wdth', 100, 100, 200, 'Width')], [dict(location=dict(wdth=100), stylename='Regular'), dict(location=dict(wdth=200), stylename='Wide')]); fb.setupGvar(variations); fb.setupPost()
    fb.font['head'].created = fb.font['head'].modified = 3849984000; out.mkdir(parents=True, exist_ok=True); fb.font.flavor = 'woff2'; file = out/'PrismSans-Variable.woff2'; fb.save(file); print(file, file.stat().st_size, 'bytes,', len(order), 'glyphs')


if __name__ == '__main__': build(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent/'src/fonts')
