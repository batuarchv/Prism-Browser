# Prism project site

The Prism GitHub Pages landing page is in this directory. It is plain HTML, CSS, and JavaScript; no build tool or package installation is needed.

- `config.js` holds the links to the repository, releases and install notes.
- `js/glass-logo.js` and `js/glass-model.js` are copies of the app's live WebGL glass logo (`src/` in the app source). Drag it to turn it, click it to switch the light. Browsers without WebGL2 show `assets/prism-glass-dark.png`.
- `assets/shots/` are real Prism windows. The feature shots (`f-<feature>-light.jpg` and `f-<feature>-dark.jpg`) were taken on a Mac with macOS `screencapture`, so the sidebar's vibrancy and the popovers are the real ones, on the app's isolated test profile with real sites (the checkout page and the Arc home folder are made up). They are 2560×1600 captures of a 1280×800 window, scaled to 1760×1100 JPEG.
- The features section is a sticky stage: one screen of scroll per feature, and the dots on the right follow the scroll.
- Liquid glass surfaces (`.glass`) use a frosted backdrop everywhere; in Chromium, `app.js` adds an SVG lens to elements marked `data-lens`, so the backdrop bends at the rim with a faint colour split.

The workflow at `.github/workflows/pages.yml` deploys this directory to GitHub Pages after pushes to `main` that change the site or workflow.
