# Prism privacy

_Last updated: December 25, 2026, for Prism 0.1 Beta._

Prism has no account, no analytics and no telemetry. Nobody, including the people who make Prism, gets a copy of what you browse. This page lists everything Prism keeps on your Mac and every connection Prism makes by itself, apart from the sites you open.

## What stays on your Mac

- **History, bookmarks, tabs, spaces and settings** are kept in Prism's folder in `~/Library/Application Support/Prism`.
- **Passwords, passkeys, payment cards and AI keys** are encrypted with your macOS Keychain. Card security codes are never stored. Prism's passkeys are kept only on this Mac and are not synced.
- **Spectrum** keeps today's timeline. For finished days it keeps only minutes per hour and per kind of site, never sites, pages or titles.
- **Daily time** for a site, the pages Prism watches for you and what they last said are kept in the same folder. Pictures of your tabs live only in memory, and Private has none.
- **Reading List** keeps the pages you save to read later, with their title and a one-line summary. Private never adds to it.
- **Privacy Report** keeps site names and tracker names for 30 days. You can reset it at any time.
- **Your iPhone**, if you connect one, gets bookmarks, open tabs, history, Reading List, notes, boards and Spectrum straight from this Mac over your own Wi-Fi, encrypted, with no server in between. Saved passwords go only after you turn them on there and approve it here with Touch ID. Payment cards, sign-ins, Private, and the tabs and history of locked spaces are never sent.
- **Private** uses a separate session in memory. Its cookies, history and site data are gone when you end it, except for the sites you choose to keep signed in to.
- **Crash reports** (from 0.1 Beta on) stay on your Mac. After a crash Prism asks whether you want to send one. Nothing is sent unless you say yes, and you see the report first.

## Connections Prism makes by itself

| What | Where it goes | When | How to turn it off |
|---|---|---|---|
| Update check and download | GitHub (`github.com/batuarchv/Prism-Browser/releases`) | Shortly after launch, then every 6 hours | Settings → Updates → Automatic updates |
| Chromium version check | Google (`versionhistory.googleapis.com`), npm (`registry.npmjs.org`), Electron (`releases.electronjs.org`) | At launch | Settings → Updates |
| Search suggestions | The search engine you chose, if it offers suggestions (Google: `suggestqueries.google.com`), with no cookies | While you type in Beam or on the start page. Never in Private, and not for an address on the start page | Settings → Search suggestions |
| Exchange rates for Beam conversions | `open.er-api.com`, or `api.frankfurter.dev` if it fails. Only the list of rates is requested, never what you typed | About twice a day | Not used offline. The rates are cached |
| Encrypted DNS | Cloudflare (`cloudflare-dns.com`) or Google (`dns.google`) | Only when "Bypass censorship" or "Private protections everywhere" is on | Turn those off |
| Site icons | The site itself (`/favicon.ico`, `/apple-touch-icon.png`) | When a site is added to Favorites or pinned | — |
| Save as MP3 / video tools | GitHub (yt-dlp, ffmpeg); npm registry (Deno, for YouTube, unless Deno or Node is already installed) | Only the first time you use it, then every few days to keep yt-dlp current | Don't use the feature |
| Password Checkup leak check | Have I Been Pwned (`api.pwnedpasswords.com`). Only the first 5 characters of each password's SHA-1 hash, never the password, the full hash or the website | Only when you press Check for leaks in Settings → Passwords | Don't press it. Weak and reused passwords are found on your Mac without it |
| Change password | The site itself (`/.well-known/change-password`) | Only when you press Change password in Password Checkup | — |
| Your own filter lists | The addresses you add, with no cookies | When you add one, then once a day | Settings → Privacy → Shield → remove or switch off the list |
| Pages you asked Prism to watch | The page itself, signed in as you are | About once an hour, every 3 hours on battery saving. Never from Private | Settings → Tabs → Watched pages |
| Extensions | Chrome Web Store | Only when you install or update an extension | — |

Prism Shield's own filter lists ship inside the app and are never downloaded at runtime. Lists you add yourself are fetched from their address.

## AI

- **Apple Intelligence** runs on your Mac. It is the default.
- **OpenAI or Anthropic** are used only if you add your own API key in Settings → AI & assistants. Then only the text needed for the request you made (for example a page summary, a translation or a download name) is sent, and never anything from Private, banking or payment sites. Their own privacy policies apply to what they receive.

## Importing from other browsers

Imports read the other browser's files on your Mac only when you ask, and copy them into Prism's own encrypted storage. Nothing leaves your Mac.

## Questions

Open an issue on [GitHub](https://github.com/batuarchv/Prism-Browser/issues). To report a security problem privately, see [the security policy](https://github.com/batuarchv/Prism-Browser/security/policy).
