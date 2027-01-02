#!/usr/bin/env python3
"""Cuts the captures of scripts/site-shots into the pictures the website and the README show.

    python3 scripts/site-shots/cut.py <folder with the captures and shots.json> [--only beam-light,start-dark]

A capture is the 16:9 room the window stands in. The website's pictures (site/assets/shots, 1760 x 1100) are the
16:10 middle of it; the README's (docs/readme, 1600 x 900, the first one 1760 x 990) are the whole room.
Only captures made on a Mac are published: anything else is a draft and is refused unless --drafts is given.
Needs Pillow.
"""
import json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# capture -> website picture
SITE = {
    'window-light': 'w-light', 'window-dark': 'w-dark', 'top-light': 'w-top',
    'beam-light': 'f-beam-light', 'beam-dark': 'f-beam-dark',
    'spaces-light': 'f-spaces-light', 'spaces-dark': 'f-spaces-dark',
    'shield-light': 'f-shield-light', 'shield-dark': 'f-shield-dark',
    'spectrum-light': 'f-spectrum-light', 'spectrum-dark': 'f-spectrum-dark',
    'color-dark': 'f-color-dark', 'fonts-light': 'f-fonts-light', 'images-dark': 'f-images-dark',
    'start-light': 'start-light', 'start-dark': 'start-dark',
    'prismsite-light': 'site-light', 'prismsite-dark': 'site-dark',
}
# capture -> README picture (and its width; the height follows 16:9)
README = {
    'start-light': ('start-light', 1760), 'start-dark': ('start-dark', 1760),
    'beam-light': ('beam', 1600), 'spectrum-dark': ('spectrum', 1600), 'spaces-light': ('spaces', 1600),
    # shield.jpg keeps its name: ios/Tests/link-mac.cjs uses it as its sample picture.
    'site-light': ('site-settings', 1600), 'shield-light': ('shield', 1600),
    'color-dark': ('pick-color', 1600), 'fonts-light': ('inspect-fonts', 1600), 'images-dark': ('save-image', 1600),
    'split-light': ('split-view', 1600), 'lens-light': ('lens', 1600),
}


def save(im, path, size):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.resize(size, Image.LANCZOS).save(path, quality=86, optimize=True, progressive=True)
    return os.path.getsize(path) // 1024


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not args:
        sys.exit(__doc__)
    folder = args[0]
    only = next((a.split('=', 1)[1].split(',') for a in sys.argv[1:] if a.startswith('--only=')), None)
    if '--only' in sys.argv:
        only = sys.argv[sys.argv.index('--only') + 1].split(',')
    info = json.load(open(os.path.join(folder, 'shots.json')))
    if info.get('platform') != 'darwin' and '--drafts' not in sys.argv:
        sys.exit('These captures were not made on a Mac (platform: %s). They are drafts; nothing was written.' % info.get('platform'))
    out = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--out=')), ROOT)
    for name, shot in sorted(info['shots'].items()):
        if only and name not in only:
            continue
        file = os.path.join(folder, shot['file'])
        if not os.path.exists(file):
            print('missing', shot['file'])
            continue
        im = Image.open(file).convert('RGB')
        w, h = im.size
        if abs(w / h - 16 / 9) > .01:
            print('skipped', name, 'is not 16:9:', im.size)
            continue
        if name in SITE:
            cw = round(h * 1.6)
            left = (w - cw) // 2
            kb = save(im.crop((left, 0, left + cw, h)), os.path.join(out, 'site', 'assets', 'shots', SITE[name] + '.jpg'), (1760, 1100))
            print('site/assets/shots/%s.jpg  %d KB' % (SITE[name], kb))
        if name in README:
            target, width = README[name]
            kb = save(im, os.path.join(out, 'docs', 'readme', target + '.jpg'), (width, round(width * 9 / 16)))
            print('docs/readme/%s.jpg  %d KB' % (target, kb))


if __name__ == '__main__':
    main()
