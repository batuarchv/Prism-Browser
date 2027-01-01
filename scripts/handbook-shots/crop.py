#!/usr/bin/env python3
"""Turn the handbook captures into the photos the book shows.

    python3 scripts/handbook-shots/crop.py <captures folder> [assets/handbook]

The captures folder holds <shot>.png and shots.json from the capture run (see README.md). Each photo is a 3:2 cut
around the shot's focus rectangle, saved as assets/handbook/<shot>.webp. A cut is never smaller than 750 points wide
(1500 pixels on a Retina Mac) and never leaves the window. `--use beam=beam-alt` takes another capture for a shot.
"""
import json, sys
from pathlib import Path
from PIL import Image

RATIO = 3 / 2          # the photo corner in the book
MIN_W = 750            # points: smaller cuts would be blown up on a large window
MARGIN = 28            # points of air around the focus rectangle
MAX_PX = 1800          # the widest a photo is stored
QUALITY = 84


def box(focus, window):
    """The 3:2 rectangle (in points) that holds the focus rectangle with a margin and stays inside the window."""
    W, H = window
    x, y, w, h = focus
    w, h = w + 2 * MARGIN, h + 2 * MARGIN
    cw = max(w, h * RATIO, MIN_W)
    cw = min(cw, W, H * RATIO)
    ch = cw / RATIO
    cx, cy = x + focus[2] / 2, y + focus[3] / 2
    left = min(max(cx - cw / 2, 0), W - cw)
    top = min(max(cy - ch / 2, 0), H - ch)
    return left, top, cw, ch


def main(argv):
    use = {}
    args = []
    it = iter(argv)
    for a in it:
        if a == '--use':
            k, v = next(it).split('=', 1)
            use[k] = v
        else:
            args.append(a)
    if not args:
        print(__doc__)
        return 2
    src = Path(args[0])
    out = Path(args[1]) if len(args) > 1 else Path(__file__).resolve().parents[2] / 'assets' / 'handbook'
    meta = json.loads((src / 'shots.json').read_text())
    window, shots = meta.get('window', [1280, 800]), meta.get('shots', {})
    out.mkdir(parents=True, exist_ok=True)
    made = 0
    for shot in sorted({s for s in shots if not s.endswith('-alt')} | set(use)):
        name = use.get(shot, shot)
        info = shots.get(name)
        if not info:
            print(f'{shot}: no capture ({name})')
            continue
        png = src / info.get('file', name + '.png')
        if not png.exists():
            print(f'{shot}: no capture ({png.name})')
            continue
        im = Image.open(png).convert('RGB')
        k = im.width / window[0]  # pixels per point, from the picture itself
        left, top, cw, ch = box(info.get('focus') or [0, 0, *window], window)
        cut = im.crop((round(left * k), round(top * k), round((left + cw) * k), round((top + ch) * k)))
        if cut.width > MAX_PX:
            cut = cut.resize((MAX_PX, round(MAX_PX / RATIO)), Image.LANCZOS)
        cut.save(out / f'{shot}.webp', 'WEBP', quality=QUALITY, method=6)
        made += 1
        print(f'{shot}: {cut.width}x{cut.height} from {png.name}')
    print(f'{made} photos in {out}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
