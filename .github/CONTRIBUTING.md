# Contributing to Prism

Thanks for taking an interest in Prism. It's a personal browser project that changes often; focused issues, careful bug reports and small pull requests are welcome.

## Reporting a bug

Open an [issue](https://github.com/batuarchv/Prism-Browser/issues/new/choose) with the Prism version (Prism → About Prism), your macOS version, what you did and what happened. Leave out passwords, signed-in screenshots and personal browsing data.

Security problems go privately to the maintainer; see [SECURITY.md](SECURITY.md).

## Development setup

Use macOS on Apple Silicon, Node.js 22 or newer and the Xcode Command Line Tools.

```sh
npm install
npm run prepare:extensions
npm start
```

- `npm test` runs the unit tests. Run them before opening a pull request.
- `npm run smoke` runs the end-to-end checks in a throwaway profile. `PRISM_TEST_FLOW=<name>-flow.cjs npm run smoke` runs one flow from `test/`.
- `npm run build:native` rebuilds the AppKit glass bridge; `npm run build:ai` rebuilds the optional Apple Intelligence helper when the macOS 26 SDK is available.
- `npm run lint:ui` checks interface changes against `ui-policy.json`.

Smoke tests and flows never touch your real Prism profile; don't point them at it.

Prism for iPhone lives in `ios/` and builds with Xcode (`ios/project.yml` is an XcodeGen project). The website is plain HTML, CSS and JavaScript in `site/`; open `site/index.html` through any local web server.

## Pull requests

- Explain the problem and the user-visible change, with a screenshot for interface changes.
- Keep changes focused. Add or update a test in `test/` when you change behaviour.
- New interface text goes through `src/locales.js` in all six languages (English is fine as a placeholder in the others).
- Update the README when features or limitations change. Pictures of Prism on the README and the website are real screenshots only, never mock-ups. Release notes in `CHANGELOG.md` are written when a version is released.
- Don't include browser profiles, credentials, local logs, personal browsing data, or screenshots with signed-in content.
- Never commit API keys, signing keys, certificates or tokens.

## Scope

Changes should preserve Private session isolation, explicit consent before filling credentials, and Chromium's web security settings. Extension compatibility is best effort. The Windows build keeps solid surfaces and leaves out Mac-only features; check `src/platform.js` before adding a Mac-only call.

By contributing you agree that your contribution is licensed under the [GNU GPL v3](LICENSE).
