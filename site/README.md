# Prism project site

The Prism GitHub Pages landing page is in this directory. It is plain HTML, CSS, and JavaScript; no build tool or package installation is needed.

- `config.js` holds the links to the repository, releases and install notes.
- `js/prism-live.js` is a copy of the app's live glass pyramid (`src/prism-live.js`). Drag it to turn it, click it to switch the light. Browsers without WebGL2 show the still renders, `assets/prism-glass-light.png` and `prism-glass-dark.png`.
- `assets/shots/` are real Prism windows, taken on a Mac with macOS `screencapture` on the app's isolated test profile: `w-*` for the window slide, `f-<feature>-*` for the features, `start-*` for the start page and `site-*` for this site inside Prism. They are 2560×1600 captures of a 1280×800 window, scaled to 1760×1100 JPEG. The sites are real (apple.com, arc.net, tuzakradio.com, crashoutent.com, batuarchv.github.io), shown clean: the text around the main picture is hidden, and tuzakradio.com shows a chosen song from its own playlist.
- The film: set `film`, `filmLoop` and `filmPoster` in `config.js`. The film slide and "Watch the film" stay hidden while `film` is null.
- The features section is a sticky stage: one screen of scroll per feature, and the dots on the right follow the scroll.
- Liquid glass surfaces (`.glass`) use a frosted backdrop everywhere; in Chromium, `app.js` adds an SVG lens to elements marked `data-lens`, so the backdrop bends at the rim with a faint colour split.

- Icons and share cards: `favicon.ico`, `icon.svg` (switches with light/dark tab bars), `apple-touch-icon.png`, `icons/` and `manifest.webmanifest` come from the app icon's pyramid (`assets/Prism-current.icon`) via `scripts/site-cards/make-icons.py`. The share cards `assets/og-*.png` (1200×630) are drawn by `scripts/site-cards/make-cards.cjs` from `card.html`. Card and page addresses use the full `https://prism.crashoutent.com/` domain.

The workflow at `.github/workflows/pages.yml` deploys this directory to GitHub Pages after pushes to `main` that change the site or workflow.
