# Website and README pictures

The pictures of Prism on the website (`site/assets/shots`) and on the README (`docs/readme`) are real screenshots,
never drawings. This kit takes them: it opens a test copy of Prism on a temporary profile, visits a few well-known
sites, walks through one scene per picture in light and in dark, and closes. Run it before a release, so the pictures
never fall behind the app.

| File | What it is |
| --- | --- |
| `scenes.cjs` | The stage (the window in a 16:9 room, over a photograph of glass) and the scenes. |
| `pages.cjs` | The sites, and the CSS that hides what lies over them (cookie banners, sign-up dialogs). |
| `walls/` | Four photographs of glass, rendered for Prism, for Liquid Glass to bend. |
| `cut.py` | Cuts the captures into the website's and the README's pictures. |
| `test/site-shots-flow.cjs` | The `PRISM_TEST_FLOW` entry. |

It borrows its input helpers from `scripts/handbook-shots/capture.cjs`. Neither folder is packaged.

## Run it

On the Mac, from the source folder (about 7 minutes; Prism closes by itself, keep your hands off meanwhile):

    PRISM_TEST_FLOW=site-shots-flow.cjs PRISM_SITE_SHOTS_OUT="$PWD/reports/site-shots" \
      node_modules/electron/dist/Electron.app/Contents/MacOS/Electron . --smoke-test

    python3 scripts/site-shots/cut.py reports/site-shots

On Linux, for drafts (no Liquid Glass; `cut.py` refuses them unless given `--drafts`):

    PRISM_TEST_FLOW=site-shots-flow.cjs PRISM_SITE_SHOTS_OUT=/tmp/site-shots \
      xvfb-run -a -s "-screen 0 3840x2100x24" node_modules/electron/dist/electron --no-sandbox \
      --force-device-scale-factor=2 --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader \
      --ignore-gpu-blocklist . --smoke-test

| Variable | Meaning |
| --- | --- |
| `PRISM_SITE_SHOTS_OUT` | Folder for the captures and `shots.json`. Default: `<temp>/prism-site-shots`. |
| `PRISM_SITE_SHOTS_SCENES` | Only these scenes, separated by commas. Default: all. |
| `PRISM_SITE_SHOTS_THEMES` | `light`, `dark` or both. Default: both. |
| `PRISM_SITE_SHOTS_SITE` | A copy of `site/`, for the picture of the website. Default: `site/` beside `src/`. |
| `PRISM_SITE_SHOTS_PNG=1` | Keep the captures as PNG on the Mac (they are turned into JPEG to be lighter to carry). |

Each picture prints `[site-shots] <scene>-<light|dark> ok 9.3s` or `FAILED <why>`. The exit code is 0 when all
worked, 1 when one failed, 2 when it could not start. The whole run stops itself after 25 minutes at the latest.

## What the pictures show

- A temporary profile (`--smoke-test`), English, signed in nowhere. Nobody's own tabs, accounts or history can be in it.
- Real pages of well-known sites, loaded as any visitor gets them: apple.com, youtube.com, leica-camera.com,
  wikipedia.org, cosmos.so and teenage.engineering. No made-up sites and no drawn windows.
- Two things are written in by the kit, because a new profile has none: the week Spectrum shows, and the names of the
  two spaces. The Privacy Report is real: it counts what Shield stopped on the sites of the run.
- The website itself (`prismsite`) is answered from the folder, on its real address, so the picture shows the site as
  it is about to be.

| Scene | The picture |
| --- | --- |
| `window`, `top` | A page in the window; the same with the address bar above the page |
| `beam` | Beam turning dollars into euros as it is typed |
| `spaces` | The spaces menu |
| `site` | The popover under the lock |
| `spectrum` | Spectrum open above its band |
| `color`, `fonts`, `images` | Pick Color, Inspect Fonts and Save Image at work on a page |
| `split`, `lens` | Three pages side by side; a link read in Lens |
| `shield` | The Privacy Report |
| `start` | The start page |
| `prismsite` | The project's website, open in Prism |

`cut.py` holds the list of which capture becomes which picture. A capture that is not on its list is only kept in
the output folder.

## A second look on the Mac

- Look at every picture once before it is published: sites change, and a new pop-up may need a line in `pages.cjs`.
- The real pointer is parked at the top of the screen for each picture, and both windows float above other apps.
- `spectrum` is fullest from a run after about ten in the morning.
- The screen needs room for a 16:9 area below the menu bar; the window takes nine tenths of its height.
