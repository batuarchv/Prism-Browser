# Grades a prism-hero.py render: reads the uncompressed multilayer EXR, rebalances light groups, AgX-like tone curve,
# bloom, subtle chromatic aberration, vignette and fine grain.  python3 hero-grade.py in.exr out.png [k=v ...]
#   gains: beam=1 spectrum=1 studio=1 glow=1  exposure=0 bloom=0.35 grain=0.025 ca=1.0
import sys, struct, numpy as np
from PIL import Image, ImageFilter

def read_exr(path):
    """Uncompressed scanline EXR, single- or multi-part (Blender multilayer). Returns {channel: HxW float32}."""
    d = open(path, 'rb').read(); multi = bool(d[5] & 0x10); p = 8; parts = []
    while True:
        hdr = {}
        while d[p] != 0:
            n = d.index(b'\0', p); name = d[p:n].decode(); p = n + 1
            n = d.index(b'\0', p); typ = d[p:n].decode(); p = n + 1
            size = struct.unpack_from('<i', d, p)[0]; p += 4; hdr[name] = (typ, d[p:p + size]); p += size
        p += 1; parts.append(hdr)
        if not multi or d[p] == 0: break
    if multi: p += 1
    info = []
    for hdr in parts:
        chans, q, raw = [], 0, hdr['channels'][1]
        while raw[q] != 0:
            n = raw.index(b'\0', q); nm = raw[q:n].decode(); q = n + 1
            chans.append((nm, struct.unpack_from('<i', raw, q)[0])); q += 16
        x0, y0, x1, y1 = struct.unpack('<4i', hdr['dataWindow'][1])
        assert hdr['compression'][1][0] == 0, 'expects uncompressed EXR'
        h = y1 - y0 + 1
        offs = struct.unpack_from('<%dQ' % h, d, p); p += 8 * h
        info.append((chans, x1 - x0 + 1, h, offs))
    bpp = {1: 2, 2: 4, 0: 4}; dt = {1: '<f2', 2: '<f4', 0: '<u4'}; out = {}
    for chans, w, h, offs in info:
        skip = 12 if multi else 8
        rows = np.stack([np.frombuffer(d, np.uint8, sum(bpp[t] * w for _, t in chans), o + skip) for o in offs])
        o = 0
        for nm, t in chans:
            if 'Noisy' in nm or nm.endswith('.A') or nm.endswith('ViewLayer.Combined.R') and False: o += bpp[t] * w; continue
            out[nm] = rows[:, o:o + bpp[t] * w].copy().view(dt[t]).astype(np.float32); o += bpp[t] * w
    return out, w, h

def rgb(ch, prefix):
    return np.stack([ch[f'{prefix}.{c}'] for c in 'RGB'], -1)

def _f(a): return Image.fromarray(np.ascontiguousarray(a, np.float32))

def _box(a, r, axis):
    r = max(1, int(r)); c = np.cumsum(np.pad(a, [(r + 1, r) if i == axis else (0, 0) for i in range(a.ndim)], mode='edge'), axis)
    return (np.take(c, range(2 * r + 1, c.shape[axis]), axis) - np.take(c, range(0, c.shape[axis] - 2 * r - 1), axis)) / (2 * r + 1)

def blur(a, r):   # ~gaussian (3 box passes) at quarter size
    h, w = a.shape[:2]; s = 4
    small = np.stack([np.asarray(_f(a[..., c]).resize((max(1, w // s), max(1, h // s)), Image.BILINEAR)) for c in range(3)], -1)
    rr = max(1, r / s / 1.73)
    for _ in range(3): small = _box(_box(small, rr, 0), rr, 1)
    return np.stack([np.asarray(_f(small[..., c]).resize((w, h), Image.BILINEAR)) for c in range(3)], -1)

def zoom(ch2d, f):   # scale one channel about the centre by f (chromatic aberration)
    h, w = ch2d.shape
    m = (1 / f, 0, w / 2 - w / 2 / f, 0, 1 / f, h / 2 - h / 2 / f)
    return np.asarray(_f(ch2d).transform((w, h), Image.AFFINE, m, Image.BICUBIC))

def tone(x):   # smooth filmic shoulder with slight desaturation of highlights
    x = np.maximum(x, 0); l = x @ np.array([.2126, .7152, .0722], np.float32)
    m = x / (1 + x); lm = l / (1 + l)
    k = np.clip(lm, 0, 1)[..., None] ** 2 * .35
    y = m * (1 - k) + lm[..., None] * k
    return np.where(y <= .0031308, 12.92 * y, 1.055 * np.power(np.clip(y, 0, 1), 1 / 2.4) - .055)

def main():
    src, dst = sys.argv[1], sys.argv[2]
    kv = dict(a.split('=') for a in sys.argv[3:]); g = lambda k, v: float(kv.get(k, v))
    ch, w, h = read_exr(src)
    names = sorted({n.rsplit('.', 1)[0] for n in ch})
    groups = {n.split('Combined_')[1]: n for n in names if 'Combined_' in n}
    if groups:
        img = sum(rgb(ch, n) * g(k, 1) for k, n in groups.items())
    else:
        print('light groups not found, using Combined; layers:', names)
        img = rgb(ch, next(n for n in names if n.endswith('Combined')))
    img *= 2 ** g('exposure', 0)
    bright = np.maximum(img - 0.8, 0)
    img = img + g('bloom', .35) * (blur(bright, w * .004) * .5 + blur(bright, w * .015) * .3 + blur(bright, w * .05) * .2)
    out = tone(img)
    ca = g('ca', 1.0) * 0.0009
    if ca > 0: out[..., 0] = zoom(out[..., 0], 1 + ca); out[..., 2] = zoom(out[..., 2], 1 - ca)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    r = np.hypot((xx - w / 2) / (w / 2), (yy - h / 2) / (h / 2)) / 1.41
    out *= (1 - .32 * r ** 2.2)[..., None]
    rng = np.random.default_rng(3)
    out += (rng.standard_normal((h, w, 1)).astype(np.float32) * g('grain', .025)) * (0.4 + 0.6 * (1 - out.mean(-1, keepdims=True)))
    Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save(dst)
    print('graded', dst, w, h, 'layers', names)

main()
