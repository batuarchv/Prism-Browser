# Security

Prism handles passwords, payment cards and browsing data, so security reports are very welcome.

## Reporting a problem

Please report security problems privately through [GitHub's private vulnerability reporting](https://github.com/batuarchv/Prism-Browser/security/advisories/new), not in a public issue. Include the Prism version, your macOS version and steps to reproduce. You'll get a reply as soon as possible, and a fix goes out in the next release.

## Supported versions

Only the [latest release](https://github.com/batuarchv/Prism-Browser/releases/latest) gets fixes. Prism updates itself, so make sure you are on it (Settings → Updates).

## Scope

Prism is built on Electron and Chromium. Bugs in Chromium itself are fixed upstream and reach Prism when it moves to a newer Electron. Reports about Prism's own code are in scope, especially:

- the password vault, AutoFill and passkeys (`src/passwords.cjs`, `src/wallet.cjs`, `src/autofill*.cjs`, `src/passkeys.cjs`)
- Private session isolation
- the updater and its release signature check (`src/updater.cjs`, `src/local-updater.cjs`, `src/github-update-source.cjs`)
- preload scripts and IPC between web pages, extensions and the browser
