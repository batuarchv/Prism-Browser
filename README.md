<div align="center">
  <img src="assets/prism-current-mark.png" alt="" width="84">

  <h1>Prism</h1>

  <p><b>A Liquid Glass browser for the Mac that stays light on memory.</b><br>
  Tabs in a sidebar, a command bar that answers, and a quiet band that shows your day.</p>

  <p>
    <a href="https://github.com/batuarchv/Prism-Browser/releases/latest"><b>Download for Mac</b></a>
    &nbsp;·&nbsp; <a href="https://batuarchv.github.io/Prism-Browser/">Website</a>
    &nbsp;·&nbsp; <a href="CHANGELOG.md">What's new</a>
    &nbsp;·&nbsp; <a href="#build-it-with-us">Build it with us</a>
  </p>

  <a href="https://github.com/batuarchv/Prism-Browser/releases/latest"><img src="https://img.shields.io/github/v/release/batuarchv/Prism-Browser?label=release&color=7c6cf2" alt="Latest release"></a>
  <a href="https://github.com/batuarchv/Prism-Browser/actions/workflows/test.yml"><img src="https://github.com/batuarchv/Prism-Browser/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-blue" alt="GPL-3.0"></a>
  <img src="https://img.shields.io/badge/macOS-Apple%20Silicon-black?logo=apple" alt="macOS on Apple Silicon">
</div>

<br>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.jpg">
    <img src="docs/readme/hero-light.jpg" alt="Prism on a Mac: tabs and favorites in a glass sidebar, an article open beside them" width="880">
  </picture>
</p>

Prism is an open-source browser built on Chromium (through Electron) and made to feel at home on macOS. Sites work as they do in Chrome, Chrome extensions install from the Web Store, and the window around them is native glass. Tabs you aren't using go to sleep, and tabs from the same site share one process, so a long day of browsing doesn't eat your memory.

It started as one person's browser and is built in the open, one release at a time. Expect it to change often.

## What makes it different

<table>
  <tr>
    <td width="50%" valign="top"><b>Beam</b> (⌘T)<br>One bar for everything: your recent tabs, the pages you really pick, actions, sums and conversions. Ask it a question and it answers from your open tabs and history, and shows the pages it used.</td>
    <td width="50%" valign="top"><b>Spectrum</b><br>A thin band at the foot of the sidebar that shows your day: time so far against your usual day, what you spent it on, and the last seven days. It stays on your Mac.</td>
  </tr>
  <tr>
    <td valign="top"><b>Lens</b><br>Shift-click a link to read it over the page without leaving it. Reader opens there too, laid out in pages like a book.</td>
    <td valign="top"><b>Light on memory</b><br>Idle tabs sleep and wake on a click, same-site tabs share a process, and the app is about half the download it used to be. <i>Never sleep this tab</i> (⌥⌘A) keeps the ones you need awake.</td>
  </tr>
</table>

## For everyday browsing

- **Sidebar tabs** with favorites, pinned folders, tab groups, Spaces (Personal, Work, Private and your own), split view, one-click *Organize tabs by site* and ⌘Z for anything you close.
- **Passwords that fill themselves** from an encrypted vault in your macOS Keychain, a glass panel that offers to save new logins, and **AutoFill** for cards and addresses. Security codes are never stored.
- **Passkeys** approved with Touch ID, plus sign-in with the passkeys on your iPhone or Android phone by scanning a QR code.
- **Bring everything over in one click** from Chrome, Arc, Safari, Brave or Edge: bookmarks, passwords and history. Moving from Arc brings every Arc profile at once.
- **Prism Shield** blocks ads and trackers with uBlock Origin and EasyList filters, YouTube included, and keeps a Privacy Report of what it stopped.
- **Netflix, Spotify, Apple Music and Disney+ play**, and Google Meet, Zoom, Teams and Discord get your camera, microphone and screen when you allow it.
- **Private that remembers only what you choose**: turn on *Stay signed in* for one site, like Discord, and everything else is still erased.

## For creative work

- **Liquid Glass** you can tune, from Clear to Tinted, in light and dark, with six colour themes and a design studio for your own.
- **Save a song as MP3** from YouTube or SoundCloud (⇧⌘M) with its title, artist and cover. Only download what you have the right to.
- **Reader as a book**, with Apple Books' themes and fonts, and an Apple Intelligence tidy-up and summary that never leave your Mac.
- **Web apps in the Dock**, bookmark icons (including the classic logos of sites you love), and trackpad swipes, pinch to zoom and Look Up as in Safari.
- **AI that asks first**: summaries, translation and Beam answers with Apple Intelligence on your Mac, or your own Claude or OpenAI key. Nothing is sent without your key, and never from Private.
- **Bypass censorship** in Private with the open-source [Zapret](https://github.com/bol-van/zapret) helper (if installed) and encrypted DNS. It is not a VPN.

Prism speaks English, Türkçe, Español, Português, Français and Українська, and updates itself from this repository's signed releases.

## A closer look

<table>
  <tr>
    <td width="50%" align="center">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/beam-dark.jpg"><img src="docs/readme/beam-light.jpg" alt="Beam answering a question from an open Wikipedia tab"></picture>
      <br><sub><b>Beam</b> answers from your tabs</sub>
    </td>
    <td width="50%" align="center">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/spectrum-dark.jpg"><img src="docs/readme/spectrum-light.jpg" alt="Spectrum's day view above the sidebar"></picture>
      <br><sub><b>Spectrum</b> shows your day</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/readme/lens-light.jpg" alt="Lens: a linked page floating over the current one">
      <br><sub><b>Lens</b> peeks at a link</sub>
    </td>
    <td align="center">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/reader-dark.jpg"><img src="docs/readme/reader-light.jpg" alt="Reader with an article laid out in pages"></picture>
      <br><sub><b>Reader</b> in pages</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/passkeys-dark.jpg"><img src="docs/readme/passkeys-light.jpg" alt="Signing in to GitHub with a passkey from a phone by scanning a QR code"></picture>
      <br><sub><b>Passkeys</b> from your phone</sub>
    </td>
    <td align="center">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/privacy-dark.jpg"><img src="docs/readme/privacy-light.jpg" alt="Prism Shield's Privacy Report in Settings"></picture>
      <br><sub><b>Prism Shield</b> and its Privacy Report</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/autofill-dark.jpg"><img src="docs/readme/autofill-light.jpg" alt="AutoFill offering a saved card on a checkout page"></picture>
      <br><sub><b>AutoFill</b> at checkout</sub>
    </td>
    <td align="center">
      <picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/arc-dark.jpg"><img src="docs/readme/arc-light.jpg" alt="The first run offering to bring everything over from Arc"></picture>
      <br><sub><b>Moving from Arc</b> in one click</sub>
    </td>
  </tr>
</table>

## Install

1. Download **Prism-x.y.z.dmg** from the [latest release](https://github.com/batuarchv/Prism-Browser/releases/latest).
2. Open it and drag **Prism** into **Applications**.
3. The first time, **right-click (or Control-click) Prism in Applications → Open**, then **Open** again. Prism isn't notarized by Apple yet, so macOS blocks a plain double-click the first time.

Prism needs a Mac with Apple Silicon. After that it updates itself (Settings → Updates).

## Build it with us

Prism is a demo of what a browser can feel like when it's made with care, by one person, in the open. The next step is making it fit the way *you* work, whether you're a designer, a student, a writer, a developer, a doctor or a musician.

- **Tell us what your work needs** in a [feature request](https://github.com/batuarchv/Prism-Browser/issues/new?template=feature_request.yml).
- **Report what breaks** with a [bug report](https://github.com/batuarchv/Prism-Browser/issues/new?template=bug_report.yml).
- **Send a pull request.** Small, focused changes are easiest to review; see the [contributing guide](.github/CONTRIBUTING.md).

Security problems go privately, as described in the [security policy](.github/SECURITY.md).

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

`npm run build:native` rebuilds the AppKit glass bridge, `npm run build:ai` the Apple Intelligence helper (needs the macOS 26 SDK), and `npm run lint:ui` checks the interface against `ui-policy.json`.

<details>
<summary><b>Where things are</b></summary>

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
| `assets/` | The logo, app icons and Prism Shield's filter lists |
| `docs/readme/` | The pictures on this page |
| `site/` | The [project website](https://batuarchv.github.io/Prism-Browser/), deployed by GitHub Pages |
| `vendor-source/` | Source archives for modified third-party components |

</details>

## Privacy

- Your profile, history, passwords and settings stay on your Mac. There is no Prism account and no analytics.
- Passwords and payment cards are encrypted with your macOS Keychain; security codes are never stored.
- Private uses a separate in-memory session; its cookies and site data are gone when you end it.
- Update checks only download this repository's public release files.
- Cloud AI features send text to Anthropic or OpenAI only after you add your own key, and never from Private. Apple Intelligence runs on your Mac.

## License

Prism is free software under the [GNU GPL v3](LICENSE). It is built on [Electron](https://www.electronjs.org) ([license](ELECTRON-LICENSE)) and Chromium; third-party components are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md), with sources in `vendor-source/`. Prism is not affiliated with Google, Arc, Apple, Anthropic or OpenAI.

<p align="center"><sub>Made by <a href="https://github.com/batuarchv">@batuarchv</a>, one release at a time.</sub></p>
