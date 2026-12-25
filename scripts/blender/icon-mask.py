# Turns the square icon render into app icon files.
#   python3 icon-mask.py graded-icon.png outdir
# Writes outdir/icon-fullbleed-1024.png (square art for Icon Composer / the .icon layer) and
# outdir/icon-macos-1024.png (macOS grid: 824 px squircle centred on 1024, soft drop shadow, transparent corners),
# plus 512/256/128/64/32/16 sizes of the masked icon.
import sys, os, numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
art = Image.open(src).convert('RGB')
art.resize((1024, 1024), Image.LANCZOS).save(os.path.join(out, 'icon-fullbleed-1024.png'))

S, BOX, SS = 1024, 824, 4                      # canvas, icon body, supersampling for the mask edge
n = 5.0                                        # superellipse exponent close to Apple's continuous-corner squircle
g = (np.arange(BOX * SS) + .5) / (BOX * SS) * 2 - 1
mask = (np.abs(g)[None, :] ** n + np.abs(g)[:, None] ** n <= 1).astype(np.float32)
mask = Image.fromarray((mask * 255).astype(np.uint8)).resize((BOX, BOX), Image.LANCZOS)
body = art.resize((BOX, BOX), Image.LANCZOS).convert('RGBA'); body.putalpha(mask)
# a faint inner rim so the edge reads on dark docks
rim = Image.new('RGBA', (BOX, BOX), (255, 255, 255, 0))
edge = np.asarray(mask, np.float32) / 255
inner = np.asarray(mask.filter(ImageFilter.GaussianBlur(2)), np.float32) / 255
rim.putalpha(Image.fromarray((np.clip(edge - inner, 0, 1) * 2 * 60).astype(np.uint8)))
body = Image.alpha_composite(body, rim)
canvas = Image.new('RGBA', (S, S), (0, 0, 0, 0))
shadow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
sh = Image.new('RGBA', (BOX, BOX), (0, 0, 0, 0)); sh.putalpha(mask.point(lambda v: v * 0.35))
shadow.paste(sh, ((S - BOX) // 2, (S - BOX) // 2 + 12), sh)
shadow = shadow.filter(ImageFilter.GaussianBlur(14))
canvas = Image.alpha_composite(canvas, shadow)
canvas.alpha_composite(body, ((S - BOX) // 2, (S - BOX) // 2))
canvas.save(os.path.join(out, 'icon-macos-1024.png'))
for sz in (512, 256, 128, 64, 32, 16):
    canvas.resize((sz, sz), Image.LANCZOS).save(os.path.join(out, f'icon-macos-{sz}.png'))
print('icon files in', out)
