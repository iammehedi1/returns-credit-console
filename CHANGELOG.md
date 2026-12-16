# Changelog

## 1.1.1 - 2026-12-17

- `eligible()` rejects malformed or nonexistent calendar dates (such as `2026-02-30`) instead of letting `Date.parse` roll them over.
- `view()` escapes quantity and remaining-unit values before inserting them into generated HTML, so forged or corrupted stored data cannot inject markup.
- `whole()` accepts only trimmed decimal digit strings and integer numbers; hexadecimal, binary, exponent, decimal-point and non-string values are rejected.
- `app.mjs` validates the shape of saved `localStorage` data before rendering; corrupt version-1 data falls back to the example seed with the existing message instead of crashing the page.
- `package.json` version synced to the latest released changelog entry (`1.1.1`).
- Tests: 22 total (added regressions for malformed dates, HTML escaping in `view`, strict `whole` parsing, corrupt storage fallback, and package/changelog version agreement).

## 1.1.1 - 2026-12-16

- Validation reports every invalid field through `validate` in `project.mjs`, and `apply` uses the same checks. Every invalid field gets `aria-invalid="true"` and an `aria-describedby` pointing at its own message; valid fields lose stale attributes. The error summary is placed inside the form or action container and receives focus.
- Tests: added per-field validation tests and an `app.test.mjs` DOM-stub test (17 tests at this release). Local `npm run coverage` and `npm run sample` pass; CI, browser and published URL checks are not run yet.

## 1.1.0 - 2026-12-16

- Inspection can now reject a return: no credit is due and the units become returnable again.
- 10% restocking fee on change-of-mind returns that go back to stock, rounded once per return; shown on the card, in the open-credit total, in messages and in the CSV (new Gross and Restocking fee columns).
- Return window is a named constant and `eligible()` takes a date, so the boundary is tested at day 30 and day 31.
- Errors appear next to the form that caused them with `aria-invalid`; "1 unit" grammar fixed.
- 44px touch targets, synthetic-data note, "Reset demo data" in the footer.
- Tests: 3 to 15, including a seeded 300-session property test and shared `ui.mjs` tests.
- `scripts/sample.mjs` writes `docs/sample-session.txt` and `docs/sample-returns.csv`; CI fails if they drift.
- CI: one workflow with cancel-in-progress; Pages deployed from Actions with only the app files. MIT LICENSE added.

## 1.0.0 - 2026-12-09

- First public version: 30-day window, authorization against sale lines, inspection, single credit, CSV export.
