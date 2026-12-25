<div align="center">
  <img src="assets/prism-current-mark.png" alt="" width="88">

  <h1>Prism</h1>

  **A liquid-glass Chromium browser for macOS, while keeping memory usage down.**

  <a href="https://github.com/batuarchv/Prism-Browser/releases/latest"><b>⬇︎ Download for Mac</b></a>
  &nbsp;·&nbsp; <a href="https://github.com/batuarchv/Prism-Browser/releases/latest"><b>Download for Windows</b></a>
  &nbsp;·&nbsp; <a href="https://batuarchv.github.io/Prism-Browser/">Website</a>
  &nbsp;·&nbsp; <a href="CHANGELOG.md">What's new</a>

  <sub>macOS on Apple Silicon · Windows 10 and 11 (x64) · free and open source (GPL-3.0)</sub>

  <a href="https://github.com/batuarchv/Prism-Browser/actions/workflows/test.yml"><img src="https://github.com/batuarchv/Prism-Browser/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="https://github.com/batuarchv/Prism-Browser/releases/latest"><img src="https://img.shields.io/github/v/release/batuarchv/Prism-Browser?label=release" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-blue" alt="GPL-3.0"></a>
</div>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/shots/sidebar-dark.jpg">
    <img src="docs/shots/sidebar-light.jpg" alt="Prism with its sidebar of tabs, favorites and an article open" width="880">
  </picture>
</p>

Prism is a personal browser project built on Electron and Chromium. Tabs live in a sidebar, the window is glass, and tabs you are not using go to sleep so they stop using memory. It's built in the open and changes often — expect rough edges.

## Features

**Find your way**
- **Beam** — ⌘T for everything: the tabs you were just in, pages you visit most (ranked by what you actually pick), actions, quick sums and conversions (currencies, units, heights like 5'10", time zones). Ask it a question and it answers from your open tabs and history, showing the pages it used.
- **Lens** — Shift-click a link to peek at it over the page, with its own address bar. Keep it open as a small glass window (⌥⌘N).
- **Spectrum** — a band at the foot of the sidebar that shows your day: time so far against your usual day, minutes per hour, short notes and your last seven days. It stays on your device and keeps no sites for past days.
- **Reader** (⌥⌘R) with a sepia theme, and **web apps in the Dock**.

**Tabs that stay out of the way**
- **Sidebar tabs** — pinned bookmarks and folders, favorites, tab groups, inline rename, a right-click menu everywhere, one-click *Organize tabs by site*, and undo for anything you close (⌘Z).
- **Sleeping tabs** — idle tabs sleep after a few minutes and wake when you click them; *Never sleep this tab* (⌥⌘A) keeps the ones you need awake.
- **Split view**, **Spaces** (Personal, Work, Private and up to 40 of your own) and **bookmark icons**, including the sites' original classic logos.

**Passwords and AutoFill**
- **Passwords** — an encrypted vault protected by the macOS Keychain. Saved accounts appear under sign-in fields by themselves, a Liquid Glass panel offers to save new logins, and Prism never submits a form for you.
- **Passkeys** — sites offer passkeys in Prism, approved with Touch ID and kept on your Mac, and you can sign in with the passkeys on your iPhone or Android phone by scanning a QR code. Google sign-in works too.
- **AutoFill** for payment cards and contact details, from a right-click menu or the field itself. Security codes are never stored.
- **One-click import** of bookmarks, passwords and history from Chrome, Arc, Safari, Brave and Edge, plus a guided import from Apple Passwords. A short first run offers it, and moving from Arc brings every Arc profile over at once.

**The web, working**
- **Prism Shield** — built-in ad and tracker blocking with uBlock Origin and EasyList filters, including YouTube, and a Privacy Report of what it stopped over the last 7 or 30 days.
- **Chrome extensions** from the Chrome Web Store, with popups, side panels and extension windows. Claude in Chrome works, including its side panel and browser control.
- **Protected media** — Spotify, Netflix, Apple Music and Disney+ play, through castLabs' Electron build with Widevine.
- **Camera, microphone and screen sharing** for Google Meet, Zoom, Teams and Discord, with per-site controls under the lock icon.
- **Private that remembers only what you choose** — turn on *Stay signed in* for a site like Discord and only that site keeps its sign-in, in its own store.
- **Save song as MP3** from YouTube or SoundCloud (⇧⌘M), using yt-dlp and ffmpeg. Only download what you have the right to.
- **Bypass censorship** in Private — routes Private tabs through the open-source [Zapret](https://github.com/bol-van/zapret) `tpws` helper (if installed) and looks sites up over encrypted DNS. It is not a VPN.

**Made for the Mac, and Windows too**
- **Liquid Glass** — native macOS 26 glass with a Clear↔Tinted slider, light and dark, six colour themes and a design studio for your own. Trackpad swipes, pinch to zoom and Look Up work as in Safari.
- **AI that asks first** — page summaries, selected-text translation, download names and Beam answers with Apple Intelligence on your Mac, or your own Claude or OpenAI key. Nothing is sent without your key, and never from Private.
- **Six languages** — English, Türkçe, Español, Português, Français, Українська.
- **Automatic updates** from this repository's releases, checked against Prism's release signature.
- **Windows build** with solid surfaces instead of glass (see below).

## Screenshots

| | |
|:-:|:-:|
| <img src="docs/shots/spectrum.jpg" alt="Spectrum at a glance in the sidebar" width="420"><br><sub>Spectrum</sub> | <img src="docs/shots/lens.jpg" alt="Lens: a linked page floating over the current one" width="420"><br><sub>Lens</sub> |
| <img src="docs/shots/beam.jpg" alt="Beam over the page with recent tabs" width="420"><br><sub>Beam</sub> | <img src="docs/shots/reader.jpg" alt="Reader in sepia" width="420"><br><sub>Reader</sub> |
| <img src="docs/shots/shield.jpg" alt="Prism Shield settings" width="420"><br><sub>Prism Shield</sub> | <img src="docs/shots/imports.jpg" alt="Settings, Imports" width="420"><br><sub>Imports</sub> |
| <img src="docs/shots/liquid-glass.jpg" alt="The Liquid Glass slider in Settings" width="420"><br><sub>Liquid Glass</sub> | <img src="docs/shots/sidebar-dark.jpg" alt="Prism in dark appearance" width="420"><br><sub>Dark</sub> |

## Install

1. Download **Prism-x.y.z.dmg** from the [latest release](https://github.com/batuarchv/Prism-Browser/releases/latest).
2. Open it and drag **Prism** into **Applications**.
3. The first time, **right-click (or Control-click) Prism in Applications → Open**, then **Open** again.
   Prism is not notarized by Apple yet, so macOS can't verify the developer and blocks a normal double-click the first time.

Prism needs an Apple Silicon Mac. Updates after that are automatic (Settings → Updates).

### Windows

1. Download **Prism-x.y.z-Windows-x64-Setup.exe** from the [releases](https://github.com/batuarchv/Prism-Browser/releases).
2. Run it. Prism isn't code-signed yet, so Windows SmartScreen may say it protected your PC: choose **More info → Run anyway**.
3. To make Prism your default browser, open **Settings → Default apps → Prism** in Windows (Prism's own setup button takes you there).

The Windows build uses solid surfaces instead of Liquid Glass and leaves out the Mac-only parts: Touch ID (Prism asks you to confirm instead), Apple Intelligence, web apps in the Dock, the censorship bypass helper and importing from Safari or the Mac Keychain. It doesn't update itself yet; download the newer installer from the releases page.

## Build from source

You need macOS on Apple Silicon, [Node.js](https://nodejs.org) 22 or newer and the Xcode Command Line Tools.

```sh
git clone https://github.com/batuarchv/Prism-Browser.git
cd Prism-Browser
npm install                    # also downloads castLabs' Electron with Widevine
npm run prepare:extensions     # turns off debug logging in the extensions preload
npm start
```

```sh
npm test                       # unit tests (node --test)
npm run smoke                  # end-to-end checks in a throwaway profile
npm run package                # build Prism.app into dist/
```

Other scripts: `npm run build:native` rebuilds the AppKit glass bridge, `npm run build:ai` the Apple Intelligence helper (needs the macOS 26 SDK), and `npm run lint:ui` checks the interface against `ui-policy.json`. The Windows installer is built by [GitHub Actions](.github/workflows/windows.yml) with `scripts/package-windows.cjs`.

### Project layout

| Path | What's there |
|---|---|
| `src/main.cjs` | The Electron main process: windows, tabs, sessions, menus and IPC |
| `src/*.cjs` | Main-process features: passwords, AutoFill, blocker, imports, updater, extensions, Spectrum… |
| `src/renderer.js`, `src/index.html`, `src/style.css` | The browser window's interface |
| `src/*-preload.cjs` | Preload scripts for web pages, extensions and panels |
| `src/native/` | The AppKit glass bridge, the Apple Intelligence helper, the Bluetooth helper for phone passkeys and the Zapret helper |
| `src/locales.js` | Translations for all six languages |
| `test/` | `*.test.cjs` unit tests and `*-flow.cjs` end-to-end flows (`PRISM_TEST_FLOW=name-flow.cjs npm run smoke`) |
| `scripts/` | Packaging, signing, release and asset scripts |
| `site/` | The [project website](https://batuarchv.github.io/Prism-Browser/), deployed by GitHub Pages |
| `vendor-source/` | Source archives for modified third-party components |

## Privacy

- Your profile, history, passwords and settings stay on your computer. There is no Prism account or analytics.
- Passwords and payment cards are encrypted with your macOS Keychain; security codes are never stored.
- Private uses a separate in-memory session; its cookies and site data are gone when you end it.
- Update checks only download this repository's public release files.
- Optional cloud AI features send text to Anthropic or OpenAI only after you add your own key, and never from Private. Apple Intelligence runs on your Mac.

Every connection Prism makes by itself is listed in [PRIVACY.md](PRIVACY.md).

## Contributing

Bug reports and small, focused pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Please report security problems privately, as described in [SECURITY.md](SECURITY.md).

## License

Prism is free software under the [GNU GPL v3](LICENSE). It is built on [Electron](https://www.electronjs.org) ([license](ELECTRON-LICENSE)) and Chromium; third-party components are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md), with sources in `vendor-source/`. Prism is not affiliated with Google, Arc, Apple, Anthropic or OpenAI.

<sub>Made by [@batuarchv](https://github.com/batuarchv).</sub>
