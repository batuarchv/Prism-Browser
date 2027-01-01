Prism 0.4 includes electron-chrome-extensions 4.9.0 by Samuel Maddock, under GPL-3.0. Prism's corresponding source is supplied in Prism-Source.zip under GPL-3.0. The full license is in LICENSE. The generated browser-action preload retains the dependency's implementation. Rebuild it with npm run build:preload.

Chrome Web Store installation uses electron-chrome-web-store 0.13.0 (MIT). Runtime dependency license files are included in the app's node_modules. Exact sources/versions are identified by package-lock.json; source archive includes runtime dependency sources and licenses. Electron's license is in ELECTRON-LICENSE and the app bundle includes Chromium notices.

Prism patches the extension preload to disable three development IPC logging branches. Reproduce with scripts/prepare-extensions.cjs. Upstream source (version 4.9.0), including build scripts, is included in vendor-source/electron-browser-shell.tar.gz.
Prism 0.14 includes the unmodified @ghostery/adblocker 2.18.2 engine (Mozilla Public License 2.0). Its compiled code and license are included in node_modules/@ghostery/adblocker. Corresponding upstream source is supplied in the source package at vendor-source/ghostery-adblocker-2.18.2.tar.gz and available at https://github.com/ghostery/adblocker/tree/v2.18.2. Transitive dependency licenses are retained in node_modules.

EasyList and EasyPrivacy are by The EasyList authors (https://easylist.to/), distributed here under GPL-3.0-or-later. The full GPL text is in LICENSE. Original lists, their headers, source URLs, SHA-256 hashes and compiled representation are in assets/blocker. Compile with scripts/build-blocker.cjs. Licence: https://easylist.to/pages/licence.html. No list content is modified before compilation.

Since 0.33, Prism Shield also compiles uBlock Origin's filter lists and resources (scriptlets and redirect stand-ins) by Raymond Hill and contributors (https://github.com/uBlockOrigin/uAssets, GPL-3.0), Peter Lowe's ad server list (https://pgl.yoyo.org/adservers/) and EasyList Cookie, all taken from Ghostery's mirror (https://github.com/ghostery/adblocker, packages/adblocker/assets). The lists are in assets/blocker/lists with their SHA-256 hashes in assets/blocker/manifest.json; `node scripts/build-blocker.cjs --fetch` refreshes them.

Prism's engine is Electron (MIT) with Chromium (BSD-3-Clause and the licences listed in its notices). Since 0.34 each build carries the notices for its exact Electron and Chromium version in Prism.app/Contents/Resources: ELECTRON-LICENSE and LICENSES.chromium.html. These permissive licences are compatible with Prism's GPL-3.0; the engine keeps its own licences.

## Public Suffix List (tldts-experimental)

Sites are told apart with tldts-experimental 7.5.2 by Thomas Parisot and Rémi Berson (MIT), which carries the Public Suffix List (https://publicsuffix.org/, Mozilla Public License 2.0). On the Mac it is in node_modules; Prism for iPhone carries the same unmodified file at ios/Prism/Support/tldts-experimental.js (node_modules/tldts-experimental/dist/index.cjs.min.js). Source: https://github.com/remusao/tldts.

```
Copyright (c) 2017 Thomas Parisot, 2018 Rémi Berson

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
associated documentation files (the "Software"), to deal in the Software without restriction,
including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense,
and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
 WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Classic bookmark icons (src/classic-icons/)

Original logos of the named sites, downloaded from Wikimedia Commons and resized to 128 px. They are shown only as
icons for bookmarks of those same sites, at the person's choice. The logos are trademarks of their owners; Prism is not
affiliated with or endorsed by them.

| File | Source on Wikimedia Commons | License |
|---|---|---|
| bird.png | File:Logo of Twitter.svg | Apache License 2.0 |
| instagram-2016.png | File:Instagram logo 2016.svg | Public domain |
| youtube-2013.png | File:YouTube play button rounded square (2013-2017).svg | Public domain |
| facebook-f.png | File:Facebook F icon.svg | CC0 |
| google-2010.png | File:Google Icon (2010-2015).svg | Public domain |
| gmail-2013.png | File:Gmail Icon (2013-2020).svg | Public domain |
| snoo.png | File:Snoo.svg | Public domain |
| rainbow-apple.png | File:Apple Computer Logo rainbow.svg | Public domain |
| wikipedia-w.png | File:Wikipedia "W" Square Black.svg | Public domain |
| amazon.png | File:Amazon icon.svg | Public domain |
| github.png | File:Octicons-mark-github.svg (GitHub Octicons) | MIT License |
| discord-2015.png | File:Discord color D.svg | Public domain |
| twitch-glitch.png | File:Twitch Glitch Logo Purple.svg | Public domain |
| tumblr.png | File:Tumblr.svg | Public domain |
| yahoo-2009.png | File:Yahoo! icon (2009-2013).svg | Public domain |

## Prism Sans / Inter (src/fonts/)

Prism Sans, the typeface of the first-launch screen, is a modified version of Inter 4.1 with a
width axis of its own, Copyright (c) 2016 The Inter
Project Authors (https://github.com/rsms/inter), under the SIL Open Font License 1.1. Prism Sans is under the same
licence; the full text is in src/fonts/OFL.txt. Rebuild it from InterVariable.ttf with scripts/build-prism-font.py.

## Shantell Sans (src/fonts/)

The handwriting in the Prism Handbook and on its easter egg in Settings is Shantell Sans at weight 500,
Copyright 2022 The Shantell Sans Project Authors (https://github.com/arrowtype/shantell-sans), under the SIL Open
Font License 1.1. The three ShantellSans-500-*.woff2 files are subsets of it (Latin, Latin Extended, Cyrillic) and
are under the same licence; the full text is in src/fonts/ShantellSans-OFL.txt.

## Site icons in setup (src/setup-icons.js, src/setup-marks.cjs)

The marks come from Simple Icons (https://simpleicons.org, versions 16.42.0 and 9.21.0) and gilbarbara/logos
(https://github.com/gilbarbara/logos), both CC0 1.0. src/setup-marks.cjs is made from Simple Icons 16.42.0 by
scripts/build-setup-marks.cjs, which leaves out every mark that carries a licence of its own. The marks themselves
belong to their owners; Prism is not affiliated with or endorsed by them.

## Sites suggested in setup (src/setup-catalog*.cjs)

The sites a first launch suggests for a profession or hobby are a list Prism's authors put together. Nobody paid to
be on it, and Prism is not affiliated with or endorsed by any of the sites. scripts/check-setup-sites.cjs checks that
every address still answers.
