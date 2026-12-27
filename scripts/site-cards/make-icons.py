# Makes the website's icons from the app icon's pyramid (assets/Prism-current.icon), the same glass mark the app uses.
#   python3 scripts/site-cards/make-icons.py
# Writes into site/: favicon.ico (16/32/48), favicon-32.png, icon.svg (light/dark tab bars), apple-touch-icon.png (180,
# full bleed: iOS rounds it), icons/icon-192.png, icon-512.png (rounded tile) and icon-maskable-512.png (Android masks).
import base64, io, os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SRC = os.path.join(ROOT, 'assets', 'Prism-current.icon', 'Assets')
SITE = os.path.join(ROOT, 'site')
os.makedirs(os.path.join(SITE, 'icons'), exist_ok=True)

def pyramid(theme):
    im = Image.open(os.path.join(SRC, f'pyramid-{theme}.png')).convert('RGBA')
    return im.crop(im.getbbox())

def fit(mark, size, fill, y_shift=0.0):
    # The pyramid, as wide as `fill` of a transparent square, a little low so it looks centred (its weight is at the base).
    w = round(size * fill); h = round(mark.height * w / mark.width)
    m = mark.resize((w, h), Image.LANCZOS)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.alpha_composite(m, ((size - w) // 2, round((size - h) / 2 + size * y_shift)))
    return out

def small(mark, size):
    # Tab-bar sizes: tight crop, drawn at 4x and brought down in steps, then a light sharpen so the edges stay crisp.
    big = fit(mark, size * 8, .98, .01)
    out = big.resize((size * 2, size * 2), Image.LANCZOS).resize((size, size), Image.LANCZOS)
    return out.filter(ImageFilter.UnsharpMask(radius=.6, percent=60, threshold=1))

def tile(size, mark, scale, rounded):
    # The macOS app icon's light look: white to pale blue, the pyramid at 80 %, a soft neutral shadow under it.
    top, bottom = (255, 255, 255), (231, 236, 246)
    bg = Image.new('RGBA', (size, size))
    d = ImageDraw.Draw(bg)
    for y in range(size):
        t = y / (size - 1)
        d.line([(0, y), (size, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)) + (255,))
    m = fit(mark, size, scale, .015)
    shadow = Image.new('RGBA', m.size, (40, 50, 80, 0))
    shadow.putalpha(m.split()[3].point(lambda a: a * .28))
    shadow = shadow.filter(ImageFilter.GaussianBlur(size * .025))
    bg.alpha_composite(shadow, (0, round(size * .02)))
    bg.alpha_composite(m)
    if rounded:
        mask = Image.new('L', (size * 4, size * 4), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=size * 4 * .225, fill=255)
        bg.putalpha(mask.resize((size, size), Image.LANCZOS))
    return bg

light, dark = pyramid('light'), pyramid('dark')

# Tabs: the deep glass reads on light tab bars, the pale glass on dark ones. Browsers that can't switch get the deep one.
ico = [small(dark, s) for s in (16, 32, 48)]
ico[2].save(os.path.join(SITE, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico[:2])
ico[1].save(os.path.join(SITE, 'favicon-32.png'))

def b64(im):
    buf = io.BytesIO(); im.save(buf, 'PNG'); return base64.b64encode(buf.getvalue()).decode()
d64, l64 = b64(small(dark, 64)), b64(small(light, 64))
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 64 64">
<style>.l{{display:none}}@media (prefers-color-scheme:dark){{.d{{display:none}}.l{{display:inline}}}}</style>
<image class="d" width="64" height="64" xlink:href="data:image/png;base64,{d64}"/>
<image class="l" width="64" height="64" xlink:href="data:image/png;base64,{l64}"/>
</svg>
'''
open(os.path.join(SITE, 'icon.svg'), 'w').write(svg)

# Home screens.
tile(180, light, .8, False).convert('RGB').save(os.path.join(SITE, 'apple-touch-icon.png'))
for s in (192, 512):
    tile(s, light, .8, True).save(os.path.join(SITE, 'icons', f'icon-{s}.png'))
tile(512, light, .62, False).convert('RGB').save(os.path.join(SITE, 'icons', 'icon-maskable-512.png'))
print('ok')
