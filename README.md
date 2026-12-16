# returns-credit-console

Relay Returns: a browser-only returns desk that authorizes returns against original sale lines, records the inspection result, and issues store credit at the original unit price. All data is synthetic.

[![CI](https://github.com/iammehedi1/returns-credit-console/actions/workflows/ci.yml/badge.svg)](https://github.com/iammehedi1/returns-credit-console/actions/workflows/ci.yml) [![Release](https://img.shields.io/github/v/release/iammehedi1/returns-credit-console)](https://github.com/iammehedi1/returns-credit-console/releases) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**Live demo:** https://iammehedi1.github.io/returns-credit-console/

![Return authorizations: one awaiting inspection, one inspected change-of-mind return with an $8.25 restocking fee, $127.25 open credit](docs/screenshot.webp)

## Why it exists

Return credit goes wrong in a few repeatable ways: crediting more units than were sold, crediting today's price instead of the price paid, crediting the same return twice, or paying out before anyone has looked at the item. This demo puts the return lifecycle (authorize, inspect, credit) behind one tested module so each of those mistakes is blocked by a rule, not by staff memory.

## Quick start

```sh
git clone https://github.com/iammehedi1/returns-credit-console.git
cd returns-credit-console
npm test          # 22 tests, no dependencies to install
npm start         # serves on http://127.0.0.1:11701
```

Node 22+ for the tests, Python 3 for the static server. The demo date is fixed at 2026-10-15 so the 30-day window gives the same answer every day.

## Example output

`npm run sample` replays a fixed session through `project.mjs` and writes [`docs/sample-session.txt`](docs/sample-session.txt) and [`docs/sample-returns.csv`](docs/sample-returns.csv). CI regenerates both and fails on any difference.

```text
error authorize {"line":"O-399 / 1","qty":1,...}   This order is outside the 30-day return window.
error authorize {"line":"O-410 / 1","qty":4,...}   Quantity exceeds the remaining returnable units.
ok    authorize {"line":"O-410 / 1","qty":2,...}   RMA-002 authorized for 2 units.
error credit    {"id":"RMA-002"}                   Only an inspected, uncredited return can receive credit.
ok    inspect   {"id":"RMA-003","outcome":"Restock"}  RMA-003 inspected. Credit of $74.25 can now be recorded.
ok    inspect   {"id":"RMA-004","outcome":"Reject"}   RMA-004 rejected at inspection. No credit is due and 2 units are returnable again.

Return   Product         Qty  Reason          Outcome   Status        Gross     Fee      Net
RMA-002  Linen apron       2  Wrong size      Restock   Credited     $53.00   $0.00   $53.00
RMA-003  Canvas tote       3  Changed mind    Restock   Credited     $82.50   $8.25   $74.25
RMA-004  Tea towel pair    2  Arrived damaged Reject    Rejected     $36.00   $0.00    $0.00
```

(Trimmed; the full transcript is in `docs/sample-session.txt`.)

## How it works

```mermaid
stateDiagram-v2
  [*] --> Authorized: authorize (eligible line, qty <= remaining, reason)
  Authorized --> Inspected: inspect Restock / Write off
  Authorized --> Rejected: inspect Reject (units released)
  Inspected --> Credited: credit (once)
  Credited --> [*]
  Rejected --> [*]
```

- `project.mjs` owns the rules and is imported unchanged by the page (`app.mjs`), the tests and `scripts/sample.mjs`.
- **Price paid, not price now.** An authorization copies the unit price from the sale line, so a later price change cannot alter the credit.
- **Integer cents.** The restocking fee is `Math.round(gross x 10%)`, computed once per return (not per unit) so the customer never loses a cent to repeated rounding.
- **Validate, then mutate.** Each action checks every rule before touching state; the page applies it to a `structuredClone` and commits only on success.

## Business rules

| Rule | Behaviour | Test |
|---|---|---|
| Return window | Day 0 to day 30 after the sale inclusive; future-dated sales are not eligible | `the 30-day window includes day 30...` |
| Quantity | Units authorized across all live returns never exceed units sold | `expired lines and cumulative quantity...`, property test |
| Inspection first | Credit is refused until the return is inspected | `inspection guards single credit...` |
| Single credit | A credited return cannot be credited or inspected again | same |
| Restocking fee | 10% on change-of-mind returns that go back to stock; none on damaged, wrong-size or written-off returns | `change-of-mind returns to stock pay a 10% fee...` |
| Rejection | Rejected returns pay nothing and release their units | `a rejected return pays nothing...` |
| Property | 300 seeded random sessions: remaining units stay within 0..sold, credits match successful credit actions, failed actions leave state unchanged | `property: 300 random sessions...` |

## Tests and compatibility

| Check | Where | Version |
|---|---|---|
| `npm run coverage` (node:test, 22 tests incl. shared `ui.mjs` parser/CSV tests, error-display and stored-data tests, and a package/changelog version check) | local and CI | Node 22 (CI), Node 24 (local) |
| `npm run sample` + `git diff --exit-code docs/` | CI | Node 22 |
| Browser: 1440x900 and 390x844, tab order, focus ring, 44px targets, contrast, return flow | local and published Pages URL | Playwright Chromium |
| `impeccable detect` design lint | local and published Pages URL | |

## Compared with real tools

Shopify, WooCommerce and dedicated returns platforms (Loop, ReturnGO, AfterShip Returns) handle labels, refunds to the original payment method, exchanges and carrier tracking. This demo covers none of that. It shows the core ledger rules a returns policy needs in one file you can read and test.

## Limits

- One clerk, one browser, `localStorage` only. No customers, payments or inventory system are touched; "credit" is a recorded status.
- Fixed demo date; a real system would use the store's local date and timezone for the window.
- Open credit for a return awaiting inspection is shown at gross, because the fee is only known after inspection.

## Related demos

- [wholesale-order-desk](https://github.com/iammehedi1/wholesale-order-desk): case-pack ordering with volume tiers and stock reservation.
- [quote-to-invoice-desk](https://github.com/iammehedi1/quote-to-invoice-desk): quotes that convert to invoices with exact tax and payment math.
- [payout-reconciliation-desk](https://github.com/iammehedi1/payout-reconciliation-desk): matching processor payouts to the orders and refunds behind them.

## License

MIT. Fonts are under the SIL Open Font License; see `fonts/`.
