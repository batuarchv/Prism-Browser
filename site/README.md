# Prism project site

The Prism GitHub Pages landing page is in this directory. It is plain HTML, CSS, and JavaScript; no build tool or package installation is needed.

- `config.js` holds the links to the repository, releases and install notes.
- `js/prism-live.js` is a copy of the app's live glass pyramid (`src/prism-live.js`). Drag it to turn it, click it to switch the light. Browsers without WebGL2 show the still renders, `assets/prism-glass-light.png` and `prism-glass-dark.png`.
- `assets/shots/` are real Prism windows, taken on a Mac by `scripts/site-shots` (its README says how): `w-*` for the window slide, `f-<feature>-*` for the features, `start-*` for the start page and `site-*` for this site inside Prism. Each is a capture of the window over a photograph of glass, on the app's temporary test profile, cut to 1760×1100 JPEG by `scripts/site-shots/cut.py`. The sites are real and well known (apple.com, youtube.com, leica-camera.com, wikipedia.org, cosmos.so, teenage.engineering), shown as they are with only their pop-ups hidden. Never put a drawn or recreated Prism window here.
- The film: set `film`, `filmLoop` and `filmPoster` in `config.js`. The film slide and "Watch the film" stay hidden while `film` is null.
- The features section is a sticky stage: one screen of scroll per feature, and the dots on the right follow the scroll.
- Sizes: each slide gives its object the window's height minus `--reserve` (the room the header and the words need). Objects and type grow on windows wider than 1440 px; a low, wide window (a phone on its side) puts the object on the left and the words beside it; under 700 px everything stacks.
- `404.html`, `robots.txt` and `sitemap.xml` are served as they are. `404.html` uses root-relative addresses, because GitHub Pages shows it for any missing path.
- Liquid glass surfaces (`.glass`) use a frosted backdrop everywhere; in Chromium, `app.js` adds an SVG lens to elements marked `data-lens`, so the backdrop bends at the rim with a faint colour split.

- Icons and share cards: `favicon.ico`, `icon.svg` (switches with light/dark tab bars), `apple-touch-icon.png`, `icons/` and `manifest.webmanifest` come from the app icon's pyramid (`assets/Prism-current.icon`) via `scripts/site-cards/make-icons.py`. The share cards `assets/og-*.png` (1200×630) are drawn by `scripts/site-cards/make-cards.cjs` from `card.html`. Card and page addresses use the full `https://prism.crashoutent.com/` domain.

The workflow at `.github/workflows/pages.yml` deploys this directory to GitHub Pages after pushes to `main` that change the site or workflow.
