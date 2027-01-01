# Handbook captures

One screenshot per rule of the in-app handbook (`src/handbook-content.js`, each rule's `shot`). The kit opens a test
copy of Prism on a temporary profile, builds a small made-up day in it (two spaces, favorites, a pinned folder, tabs
on invented sites), walks through one scene per rule and saves `<shot>.png` plus `shots.json`. Run it again before a
release, so the pictures never fall behind the app.

| File | What it is |
| --- | --- |
| `scripts/handbook-shots/sites.cjs` | The made-up sites (`harbor.example`, `morning.example`, `tapes.example`, `kettle.example`, `swatch.example`, `grove.example`, `post.example`, `lantern.example`). Every word and drawing is original. |
| `scripts/handbook-shots/capture.cjs` | The stage and the helpers: backdrop window, screenshot, focus rectangles, input, the local answers for the sites. |
| `scripts/handbook-shots/scenes.cjs` | The scenes, one per shot id, and the shared day (`world()`). |
| `test/handbook-shots-flow.cjs` | The `PRISM_TEST_FLOW` entry. |
| `scripts/handbook-shots/crop.py` | Cuts the captures into the photos the book shows (`assets/handbook/<shot>.webp`). |

Neither folder is packaged: `scripts/package.cjs` copies only `src`, `assets` and three text files.

## Run it

On the Mac, from the source folder (about 5 minutes for everything; Prism closes by itself):

    PRISM_TEST_FLOW=handbook-shots-flow.cjs PRISM_HANDBOOK_OUT="$PWD/handbook-shots-out" \
      node_modules/electron/dist/Electron.app/Contents/MacOS/Electron . --smoke-test

On Linux, for drafts (no Liquid Glass; 4 minutes 10 seconds with software rendering):

    PRISM_TEST_FLOW=handbook-shots-flow.cjs PRISM_HANDBOOK_OUT=/tmp/handbook-shots \
      xvfb-run -a -s "-screen 0 1600x1000x24" node_modules/electron/dist/electron --no-sandbox --use-gl=angle \
      --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist . --smoke-test

One scene again (about 20 seconds): add `PRISM_HANDBOOK_SCENES=spaces`, or several separated by commas. `shots.json`
keeps the entries of the scenes that did not run. Each scene prints `[handbook] <scene> ok 3.7s` or
`[handbook] <scene> FAILED <why>`; the exit code is 0 when all worked, 1 when one failed, 2 when it could not start.

| Variable | Meaning |
| --- | --- |
| `PRISM_HANDBOOK_OUT` | Folder for the pictures and `shots.json`. Default: `<temp>/prism-handbook-shots`. |
| `PRISM_HANDBOOK_SCENES` | Only these scenes. Default: all 36, in the book's order. |
| `PRISM_HANDBOOK_REAL_AI=1` | `tidy` and `ai` ask the Mac's own model instead of the stand-in answers written for the demo pages. |
| `PRISM_HANDBOOK_REAL_BYPASS=1` | `private` lets Private start its bypass helper, as it does for a person. Off by default, so a capture run starts nothing extra. |

While working on a scene, keep Prism open with `test/ui-review-flow.cjs` and run scenes from its `cmd.js`:

    for(const k of Object.keys(require.cache))if(k.includes('handbook-shots'))delete require.cache[k];
    const S=require('../scripts/handbook-shots/scenes.cjs')({ctx,win,action,electron,out:'/tmp/handbook-shots'});
    return await S.run(['spaces']);

## What comes out

`<shot>.png` is the Prism window and nothing else: 1280 × 800 points, which is 2560 × 1600 pixels on a Retina Mac.
On the Mac it is `screencapture -x -R` of the window's bounds, over a full-screen backdrop window of our own, so Beam,
popovers and Lens (separate windows) are in the picture and no desktop or Terminal shows through the glass.

`shots.json`:

    {"window":[1280,800], "scale":2, "platform":"darwin", "version":"…", "made":"…",
     "scenes":{"beam":"ok 4.8s", …},
     "shots":{"beam":{"file":"beam.png","focus":[260,34,760,470]}, …}}

**Focus rectangle.** `focus` is `[x, y, width, height]` in points, measured from the top-left corner of the window
(so also of the picture). Multiply by `scale` for pixels. It is the part the rule is about, with some of the window
around it: at least about 560 × 420 points, never outside the window. The book can show that crop as its "photo".
A shot may also carry `note` (something to know about this picture, such as "the answer is a stand-in") and, for an
extra picture, `alt` (what it shows) and `of` (the shot it can stand in for).

## Into the book

The book shows only pictures taken on a Mac, so the photos in `assets/handbook/` are made from a Mac run:

    python3 scripts/handbook-shots/crop.py <folder with the PNGs and shots.json>

Each photo is a 3:2 cut around the focus rectangle, at least 1500 pixels wide, saved as WebP (needs Pillow). To use
an extra picture in place of the main one: `--use save-media=save-media-alt`. The PNGs themselves are not kept in the
repository. A rule whose photo is missing still gets its page; the page closes up around the gap.

Writing the photos again also drops whatever a PNG carried along (a sync folder can add a block of its own to each
file). The kit writes `~` for the home folder in `shots.json` and in its log lines, so neither names the Mac's account.

## What the pictures may show

- A temporary profile (`--smoke-test`), English, light appearance, the default theme. Nobody's own tabs, accounts or
  history can be in it.
- Only the made-up sites. Every `https:` request made anywhere in the test copy (tabs, Private, Prism's own windows)
  is answered locally: a demo site, or a 404. Beam's connection warm-up is switched off as well. Nothing is loaded
  from the internet, which is also why Beam's currency answer says "offline rates": it uses the rates Prism ships.
- Files a scene saves (the downloads list) go to `<temp>/prism-handbook-<pid>/Downloads`, which is removed at the end,
  never to the real Downloads folder.
- The two saved accounts, the tracker names in the Privacy Report and the Beam answer are invented too.

## The scenes

"Linux" says whether the draft shows the real thing. "Extra" is a second picture the scene also takes; where the main
one cannot be trusted it is the fallback.

| # | Shot | The picture | Linux | Extra |
| --- | --- | --- | --- | --- |
| 1 | `beam` | Beam over a page with "120 usd in try" typed and its result | yes | |
| 2 | `tabs` | The sidebar: favorites, the pinned folder, tabs, a tab group | yes | |
| 3 | `tidy` | The sidebar right after Organize tabs, with named groups and the Undo card | yes (stand-in topics) | |
| 4 | `spaces` | The spaces menu | yes | |
| 5 | `lens` | A link open in Lens over the page | yes | |
| 6 | `split` | Three pages side by side | yes | |
| 7 | `sleep` | Settings → System with memory per tab (the Advanced fold is opened where the numbers are inside it), four tabs asleep behind it | yes | `sleep-alt`: the sidebar with the sleeping tabs |
| 8 | `spectrum` | The Spectrum panel with a made-up week. Today ends a little before now, so a run in the small hours shows a short day: the fullest picture comes from a run after about 10 in the morning | yes | |
| 9 | `focus` | Focus running: 50 minutes left, in the Spectrum panel | yes | |
| 10 | `themes` | Settings → Look, the themes | yes | |
| 11 | `glass` | Settings → Look at Window material and the Liquid Glass slider | **Mac only** (those rows do not exist elsewhere; the draft shows the rows below the themes) | |
| 12 | `layout` | The address bar on top of the page | yes | |
| 13 | `keys-own` | Settings → General → Keyboard | yes (Ctrl instead of ⌘) | |
| 14 | `defaults` | Settings → General: language, default browser, search engine | yes | |
| 15 | `site-look` | A site in dark, rounded type and a tint, with the Look rows of the popover under the lock | yes | |
| 16 | `save-image` | The Save Image frame on a picture, with its size | yes | |
| 17 | `save-media` | The "Download this video?" sheet | **Mac only** (a sheet of the system) | `save-media-alt`: the command in Beam |
| 18 | `capture` | A page note being written | yes | |
| 19 | `reader` | The Reader book in Lens | yes | `reader-alt`: the article with the Reader button |
| 20 | `downloads` | The downloads list with four files | yes | |
| 21 | `bookmarks` | Settings → General, on the page that lists the bookmarks (its tab is Bookmarks, or Favorites once the Settings rename lands) | yes | |
| 22 | `boards` | A board with five pictures, a palette, a colour and a note | yes | |
| 23 | `color-fonts` | The Pick Color loupe on a picture | yes | `color-fonts-alt`: Inspect Fonts on a headline |
| 24 | `preview` | Device Preview: phone, tablet and desktop | yes | |
| 25 | `tempo` | The tempo and key card after listening to a tab | yes | `tempo-alt`: the command in Beam |
| 26 | `shield` | The Privacy Report | yes | |
| 27 | `private` | A Private page and the popover under its lock | yes | `private-alt`: the same without the popover |
| 28 | `passwords` | The account picker on a sign-in form | yes | |
| 29 | `site` | The site popover: camera, microphone, zoom, cookies | yes | |
| 30 | `clear` | Clear browsing data with its time range | yes | |
| 31 | `ai` | Beam with an answer and its source chip | yes (stand-in answer) | |
| 32 | `extensions` | Settings → Extensions, with Agents | yes | |
| 33 | `apps` | A web panel beside the page | yes | |
| 34 | `move-in` | Settings → General → Imports | yes | |
| 35 | `watch` | The ⌃Tab switcher with page pictures | yes | |
| 36 | `play` | A video floating in picture in picture over another page | **Mac only** (the floating window stays blank under Xvfb) | `play-alt`: the player row in the sidebar |

## A second look on the Mac

Nothing here needs Touch ID (a test copy never asks), a trackpad, or a native menu held open. These are the pictures to
look at before they go into the book:

- `glass`: the scene scrolls to "Window material". Check that the Liquid Glass slider is in the picture.
- `save-media`: the sheet is held open for the picture and then closed from the flow. Its place in the window differs
  between macOS versions; the focus rectangle is the middle of the window. If the sheet is missing, use
  `save-media-alt`.
- `play`: the floating window is moved to the bottom right corner of the Prism window. If it is blank, use `play-alt`.
  Picture in picture can bring another app's windows to the front; the scene puts the stage back before the picture,
  but look at this one for anything that is not Prism.
- `tidy`, `ai`: stand-in answers by default. With `PRISM_HANDBOOK_REAL_AI=1` they need Apple Intelligence on that
  Mac, and the wording is then the model's; `ai` fails after 45 seconds without an answer.
- `passwords`: the vault is encrypted with the Keychain, which can ask once for the test copy. If the picker does not
  show, the scene fails and says so.
- `move-in`: on a Mac this page lists the browsers it finds there. Check that no profile name shows.
- `defaults`: the search engine menu is a menu of the system and is left closed. "Default browser" says to move Prism
  to Applications, because a test copy is not installed.
- `private`: the bypass helper is left off (see the variable above), so the popover shows Private without it.
- `tempo`: the scene plays a synthetic song in its tab and Prism listens for twelve seconds, so the Mac is audible
  for about twenty seconds. If the tab could not be heard, the shot carries a `note` saying so; use `tempo-alt` then.
- Everything with glass (`beam`, `lens`, `spaces`, popovers): the drafts cannot show it; look at the real thing once.
- The screen needs room for 1280 × 800 points below the menu bar; the flow prints a WARNING if it does not.

Two guards keep a run from standing still: a question Prism asks with a sheet of the system that no scene expects is
closed after five seconds, as if Cancel had been pressed (the log says `Prism asks: …`), and a scene that has not
finished after two minutes is given up as FAILED. The whole run stops itself after 15 minutes at the latest.

## Reader

The Reader book is tidied by Apple Intelligence on a Mac that has it. "Tidying…" comes a moment after the first page,
so the scene gives it four seconds to start and then waits until it has gone (up to a minute), and the picture is the
book at rest. If the line is still there after that, `shots.json` says so in the shot's note. It also checks that the
book has text and fails otherwise, so an empty book never becomes a picture.

## Adding a scene

A scene is `scenes['<shot id>']=async()=>{…}` in `scenes.cjs`. `calm()` has already run, so nothing is open and the
Personal space shows Harbor & Pine. Show the feature, call `snap('<shot id>', focus)`, and put back what you changed
in a `finally`. Helpers for the focus: `ofPanel()` (the open popover or Settings), `ofWindow(w)`, `inView(tab, box)`,
`union(…)` and `frame(rect, pad, [minWidth, minHeight])`.
