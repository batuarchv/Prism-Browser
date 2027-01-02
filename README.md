<div align="center">
  <img src="assets/prism-current-mark.png" alt="" width="84">

  <h1>Prism</h1>

  <p><b>A Liquid Glass browser for the Mac that stays light on memory.</b><br>
  Tabs in a sidebar, a command bar that answers, and a quiet band that shows your day.</p>

  <p>
    <a href="https://github.com/batuarchv/Prism-Browser/releases/latest"><b>Download for Mac</b></a>
    &nbsp;·&nbsp; <a href="https://prism.crashoutent.com/">Website</a>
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
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/start-dark.jpg">
    <img src="docs/readme/start-light.jpg" alt="Prism on a Mac: the glass sidebar with its spaces and tabs, beside the start page" width="880">
  </picture>
</p>

Prism is an open-source browser built on Chromium (through Electron) and made to feel at home on macOS. Sites work as they do in Chrome, Chrome extensions install from the Web Store, and the window around them is native glass. Tabs you aren't using go to sleep, and tabs from the same site share one process, so a long day of browsing doesn't eat your memory.

It started as one person's browser and is built in the open, one release at a time, so expect it to change often and tell us what breaks.

> **Prism 0.1 Beta, the first public beta, is on its way.** This page describes it. Until it is out, the download is the build before it, which has most of what you see here but not all.

## What makes it different

<table>
  <tr>
    <td width="50%" valign="top"><b>Beam</b> (⌘T)<br>One bar for everything: your tabs, the pages you really pick, actions, sums, and conversions as you type. Short words like <code>yt</code> and <code>wiki</code> go straight to the site. Ask it a question and it answers from your open tabs and history, on your Mac, and shows the pages it used.</td>
    <td width="50%" valign="top"><b>Spectrum</b><br>A thin band at the foot of the sidebar that shows your day in colour: time so far against your usual day, what you spent it on, and the last seven days. Start Focus (⌥⌘F) and it tells making from browsing. It stays on your Mac.</td>
  </tr>
  <tr>
    <td valign="top"><b>Lens and split view</b><br>Shift-click a link to read it over the page without leaving it. Drag a tab onto the edge of a page and they share the window, up to four at once.</td>
    <td valign="top"><b>Light on memory</b><br>Idle tabs sleep and wake on a click, and same-site tabs share a process. A tab's right-click menu shows what it uses, and <i>Never sleep this tab</i> (⌥⌘A) keeps the ones you need awake.</td>
  </tr>
</table>

## For everyday browsing

- **Sidebar tabs** with favorites, pinned folders and groups. *Organize tabs* sorts them by topic, *Tidy Tabs* puts away the ones you are done with, and ⌘Z brings back anything you close.
- **Spaces** for each part of your day, with their own tabs and, if you like, their own sign-ins. Swipe between them with two fingers, or lock one.
- **Passwords, passkeys and AutoFill** from an encrypted vault in your macOS Keychain. Logins, cards and addresses fill themselves, sign-up forms get a strong password, and Password Checkup finds the weak, reused and leaked ones. Passkeys work with Touch ID or with the phone in your pocket. Card security codes are never stored.
- **Move in with one click** from Chrome, Arc, Safari, Firefox, Brave or Edge: bookmarks, passwords and history.
- **Prism Shield** blocks ads and trackers with uBlock Origin and EasyList filters, YouTube included, and keeps a Privacy Report. Pop-ups open only when you click, and a page that starts playing by itself stays silent.
- **Reader, Translate and Reading List**: any article as a book you flip through, any page translated on your Mac (⌥⌘T), any page kept for later (⇧⌘D).
- **Netflix, Spotify, Apple Music and Disney+ play**, and Google Meet, Zoom, Teams and Discord get your camera, microphone and screen when you allow it.
- **Private that remembers only what you choose**: turn on *Stay signed in* for one site and everything else is still erased. *Bypass censorship* helps reach blocked sites with the open-source [Zapret](https://github.com/bol-van/zapret) helper and encrypted DNS. It is not a VPN.
- **Gmail at a glance**: point at a Gmail favorite to read your latest mail in place.

## For people who make things

- **Boards**: a free canvas in every space for images, links, colours, fonts and notes (⌥⌘B). Every picture keeps its source and a credit line ready to copy.
- **Design tools**: Pick Color (⌃⌘C), Inspect Fonts (⌃⌘T), palettes that export as `.ase`, Device Preview for phone, tablet and desktop, a mockup overlay with rulers, and Send Image To your design app.
- **Save the biggest version of any image** (⇧⌘I): click a picture and Prism finds its largest copy. ⌥⇧⌘I lays out every image on the page.
- **Save a video or a song** (⇧⌘M) when you have the right to keep it, such as your own upload or a freely licensed clip.
- **Find a song's tempo and key** while a tab plays it, worked out on your Mac.
- **Full-page screenshots** (⇧⌘S) and **page notes** (⇧⌘E) that stay with their page.
- **Make it yours**: twelve themes, any accent colour, and Liquid Glass you can tune from Clear to Tinted. Give any site its own look (dark mode, another typeface, a tint, your own CSS), keep web apps in the Dock, and dock sites beside your tabs as web panels.

## Works with the rest of your Mac

- **Apple Intelligence, on your Mac**, writes summaries and translations, names tab groups and downloads, and answers in Beam. Claude or OpenAI can do it instead with your own key. Nothing is sent without your key, and never from Private.
- **Chrome extensions** install from the Chrome Web Store, and most work as they do in Chrome.
- **Agents**: Claude Code, Codex and other apps that speak MCP can open, read and use your tabs. It is off until you turn it on, and each app asks first. See [docs/agents.md](docs/agents.md).
- **AppleScript, Shortcuts and `prism://` links** control Prism from other apps. See [docs/integrations.md](docs/integrations.md).
- **Prism for iPhone** is in the works. Its source is in [`ios/`](ios), and it syncs bookmarks, tabs, Reading List and more with your Mac over your own Wi-Fi, with no server in between.

Prism speaks English, Türkçe, Español, Português, Français and Українська. You choose the search engine and can change every keyboard shortcut. It updates itself from this repository's releases.

## A closer look

Real screenshots of Prism 0.1 Beta on macOS.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/readme/beam.jpg" alt="Beam over leica-camera.com, turning 549 US dollars into euros as it is typed">
      <br><sub><b>Beam</b> answers as you type</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/readme/spectrum.jpg" alt="Spectrum open above the sidebar on teenage.engineering: the hours of the day and what filled them">
      <br><sub><b>Spectrum</b> shows your day</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/readme/spaces.jpg" alt="The spaces menu over apple.com: Everyday and Studio, each with its own tabs">
      <br><sub><b>Spaces</b>, a room for each part of the day</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/readme/split-view.jpg" alt="Split view: apple.com, leica-camera.com and Wikipedia side by side in one window">
      <br><sub><b>Split view</b>, pages side by side</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/readme/lens.jpg" alt="Lens: a Wikipedia article about Hokusai, open over the page that linked to it">
      <br><sub><b>Lens</b> opens a link over the page</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/readme/shield.jpg" alt="The Privacy Report in Settings: the trackers Prism Shield stopped and the sites they were on">
      <br><sub><b>Privacy Report</b>, what Shield stopped</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/readme/pick-color.jpg" alt="Pick Color on apple.com: a loupe over the headphones with the colour under it">
      <br><sub><b>Pick Color</b> from any page (⌃⌘C)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/readme/inspect-fonts.jpg" alt="Inspect Fonts on teenage.engineering: the typeface, size and line height of the title">
      <br><sub><b>Inspect Fonts</b> with a hover (⌃⌘T)</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/readme/save-image.jpg" alt="Save Image on cosmos.so: a frame around the picture that a click will save">
      <br><sub><b>Save the biggest image</b> (⇧⌘I)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/readme/site-settings.jpg" alt="The site menu on YouTube: connection, camera, microphone, cookies and Erase elements">
      <br><sub><b>Site settings</b> under the lock</sub>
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
| `docs/` | Guides for [agents](docs/agents.md) and [integrations](docs/integrations.md), and the pictures on this page (`docs/readme/`) |
| `ios/` | Prism for iPhone (SwiftUI and WebKit), built with Xcode |
| `integrations/` | The Raycast extension |
| `site/` | The [project website](https://prism.crashoutent.com/), deployed by GitHub Pages |
| `vendor-source/` | Source archives for modified third-party components |

</details>

## Privacy

- Your profile, history, passwords and settings stay on your Mac. There is no Prism account and no analytics.
- Passwords and payment cards are encrypted with your macOS Keychain; security codes are never stored.
- Private uses a separate in-memory session; its cookies and site data are gone when you end it.
- Update checks only download this repository's public release files.
- Cloud AI features send text to Anthropic or OpenAI only after you add your own key, and never from Private. Apple Intelligence runs on your Mac.

Every connection Prism makes by itself is listed in [PRIVACY.md](PRIVACY.md).

## License

Prism is free software under the [GNU GPL v3](LICENSE). It is built on [Electron](https://www.electronjs.org) ([license](ELECTRON-LICENSE)) and Chromium; third-party components are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md), with sources in `vendor-source/`. Prism is not affiliated with Google, Arc, Apple, Anthropic or OpenAI.

<p align="center"><sub>Made by <a href="https://github.com/batuarchv">@batuarchv</a>, one release at a time.</sub></p>
