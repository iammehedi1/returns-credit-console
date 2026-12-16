# Release notes

## v1.1.1 - 2026-12-17

- Hardened date validation, saved-demo storage validation, HTML escaping in `view`, numeric input parsing, and synced `package.json` with the changelog.
- Tests: `npm test` and `npm run coverage` (22 tests); `npm run sample` leaves `docs/sample-*` unchanged.
- CI, browser and published URL checks have not been run for these uncommitted changes.

## v1.1.0 - 2026-12-16

- Tested commit: `78240e8`. The commit that adds this file only changes docs and the Pages artifact name; CI runs on it as well.
- CI run: https://github.com/iammehedi1/returns-credit-console/actions/runs/49774859724 (test: success, pages: success)
- Pages: https://iammehedi1.github.io/returns-credit-console/ (deployed from GitHub Actions; previously the legacy branch build)

### Checks run locally (macOS, Node 23)

- `npm run coverage`: 15 tests pass; line coverage project.mjs 100.00%, ui.mjs 97.50%.
- `npm run sample`: regenerates the files under `docs/sample-*`.
- Playwright Chromium against `npm start` (127.0.0.1:11701) at 1440x900 and 390x844: no console errors, no horizontal scroll, no interactive target under 44px, no text under WCAG AA contrast (computed per element), visible focus on every tab stop, and a scripted flow: select a line (focus moves to quantity), over-quantity error shown inline, authorize a change-of-mind return, inspect, open credit $74.25, credit, reload persists, CSV download named RMA-002.csv, reset.
- `impeccable detect` on the local page: clean.

### Checks run in CI (ubuntu-latest, Node 22)

- `npm run coverage`
- `npm run sample && git diff --exit-code docs/`
- Pages artifact contains only the app files (tests, scripts and docs are not published; `project.test.mjs` returns 404).

### Published URL verification

- `curl` 200 for the page, CSS, modules and fonts.
- The same Playwright checks and scripted flow against the published URL: all passed.
- `impeccable detect https://iammehedi1.github.io/returns-credit-console/`: clean.

### Not covered

- Browsers other than Chromium; no screen reader run (names and roles checked through the DOM only).
