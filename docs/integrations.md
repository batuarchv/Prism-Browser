# Apple and app integrations (0.1 Beta)

What works on today's ad-hoc signed Prism, and what waits for a Developer ID certificate.

| Feature | Needs Developer ID? | State |
| --- | --- | --- |
| iCloud sync: bookmarks, folders, open tabs | No (iCloud Drive is plain files) | Done. Settings → Imports → iCloud, marked Experimental until Prism is signed, because an ad-hoc build may be asked for iCloud Drive access again after an update. Tabs from other Macs appear in Beam. |
| iPhone sync: bookmarks, folders, open tabs, history, Reading List, page notes, boards, Spectrum and, each only when switched on, passwords, cards and contacts, passkeys and site sign-ins | No (nothing goes through iCloud) | Settings → General → Imports → iPhone shows a code; Prism on the iPhone scans it once and then syncs by itself while both are on the same Wi-Fi. |
| iCloud sync: saved passwords | Yes (the key belongs in iCloud Keychain) | The sync engine seals passwords (AES-256-GCM, HMAC keys) and is tested. Turned on once a signed build can keep the key in iCloud Keychain. |
| CloudKit instead of iCloud Drive | Yes (iCloud entitlement + provisioning profile) | Not started; `icloud-sync.cjs` keeps the transport separate so it can be swapped. |
| Handoff to iPhone, iPad, other Macs | Yes (macOS ties activities to a Team ID) | Done, hidden until `codesign` reports a Developer ID. Pages from Safari on an iPhone already arrive when Prism is the default browser. |
| AppleScript | No | Done: `assets/Prism.sdef`, `src/native/prism-script.mm`, `src/apple-script.cjs`. The addon has to be built once on a Mac (`npm run build:native`). |
| Shortcuts | No | Through `prism://` links ("Open URLs") and "Run AppleScript". Native App Intents need an Xcode build step and are left for later. |
| `prism://` commands | No | Done: `open?url=`, `search?q=`, `space?name=`, `tab?id=`, `beam`. They only open things. |
| Bitwarden desktop app | Not as far as we know | Done: Settings → Passwords → Password apps links the Bitwarden extension in Prism to the desktop app. Check on a Mac. |
| 1Password desktop app | Yes (1Password checks the browser's signature) | Done, hidden until Prism is signed; then add Prism under 1Password → Settings → Browser. |
| Raycast | No | Extension in `integrations/raycast` (tabs, bookmarks, history, new tab, spaces). Not published. |

## Files

- `src/integrations.cjs` wires everything into `main.cjs`; `src/integrations-ui.js` and `src/integrations-locales.js` are the Settings cards.
- `src/icloud-sync.cjs`: each Mac writes only `Prism/Sync/<device id>.json` in iCloud Drive and reads the others; newest change per item wins, deletions are kept for 60 days.
- `src/phone-link.cjs`: the phone's private line to this Mac. One TCP port, open only while a phone is linked or a code is showing; every message is sealed with a key only the two share. The phone's list joins the sync folder like another Mac's (`Phone Sync` in Prism's data when iCloud sync is off). The other end is `ios/Prism/Continuity/MacLink.swift`.
- `src/direct-sync.cjs`: what goes only over that line and never into the sync folder: passwords, history, Reading List, notes, boards and Spectrum. Both apps run this file. `src/direct-stores.cjs` reads and writes them on the Mac, `ios/Prism/Continuity/MacDirect.swift` on the phone. The link's keys and the ledger of what changed are encrypted like the vault. Passwords start with Face ID on the phone and one Touch ID question on the Mac. Cards and contacts, passkeys and site sign-ins each ask the same way. Apple sign-ins, Private, and the tabs, history and Spectrum of locked spaces stay on the Mac.
- `src/signing-status.cjs`: reads `codesign -dv`. `PRISM_TEST_SIGNED=TEAMID` pretends to be signed.
- `src/handoff.cjs`, `src/password-apps.cjs`, `src/url-actions.cjs`, `src/apple-script.cjs`.

## To check on a Mac

1. `npm run build:native`, then `osascript -e 'tell application "Prism" to list tabs'` and `open 'prism://search?q=test'`.
2. Turn on iCloud sync on two Macs; add a bookmark on one and see it on the other.
   Then connect an iPhone in Settings → General → Imports: open a page on it and find it in Beam on the Mac within half a minute. Turn on Passwords there and answer the Mac's Touch ID question once; a login saved on one side appears on the other. If the macOS firewall is on, allow incoming connections for Prism.
3. With Bitwarden's "Allow browser integration" on and its extension in Prism: Settings → Passwords → Link, then unlock the extension with Touch ID.
4. On the first Developer ID build: Handoff icon on the iPhone, 1Password row appears.
