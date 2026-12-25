# Prism for Raycast

Search Prism's open tabs, bookmarks and history, open a page or search in a new tab, and switch spaces.

It uses only what Prism offers to every app: its AppleScript dictionary for live tabs and spaces, `prism://` links for
actions, and Prism's library file (read-only) for bookmarks and history. The first time, macOS asks whether Raycast may
control Prism.

Not published to the Raycast Store yet. To try it: `npm install && npm run dev` in this folder.

Needs Prism 0.1 Beta or later (AppleScript and `prism://open`, `prism://search`, `prism://space`).
