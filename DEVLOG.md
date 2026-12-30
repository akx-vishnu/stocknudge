# StockNudge dev log

## Idea scoring (1 to 10, lead appeal and reach count double)

| Idea | Pain | Buyer clarity | Demo in 30 s | Lead appeal x2 | Reach x2 | Total /60 |
| --- | --- | --- | --- | --- | --- | --- |
| StockNudge, reorder planner for small shops (chosen) | 8 | 8 | 8 | 8 | 8 | 48 |
| TableHold, restaurant no-show shield | 8 | 8 | 8 | 7 | 7 | 45 |
| ChairFill, salon gap filler | 7 | 8 | 8 | 7 | 7 | 44 |
| ClaimPilot, small clinic insurance claim checker | 8 | 7 | 6 | 7 | 6 | 40 |
| RentRadar, late rent chaser | 7 | 7 | 6 | 7 | 6 | 39 |
| SiteLog, contractor daily report generator | 6 | 7 | 7 | 6 | 6 | 38 |
| PriceNudge, marketplace seller repricing helper | 6 | 6 | 7 | 6 | 7 | 38 |

Chosen because the buyer (a shop owner) is easy to reach, the pain shows up in rupees (empty shelves and cash stuck in dead stock), and the demo works in 10 seconds: open the sample grocery and see what to order today. It also adds charts, CSV import and PDF-style output, which the recent projects lacked. No web research pass was run. Runners-up stay in the queue.

## Buyer and problem

The owner of a small grocery or retail shop (one to three stores) loses sales to stockouts on fast sellers and ties up cash in slow stock, because reordering is done by memory and a spreadsheet.

## What was built

Demand forecast per product (EWMA level times a weekday factor over 56 days), safety stock from a service level and supplier reliability, reorder point and order-up-to target, ABC classes, six shelf statuses (out of stock, will run out first, reorder now, healthy, overstocked, not selling), pack size and MOQ rounding, supplier minimums with top-up suggestions, draft purchase orders (copy message, CSV, print to PDF), a "why this number" panel per product with a demand chart, CSV import with line-level errors, morning brief text, ROI estimate, landing page with pricing. Serverless API (analyze, forecast, order, health) with an in-browser fallback running the same domain code.

## Key decision

No LLM and no black box. Every order quantity comes from a five line formula that the product panel spells out in plain words (demand, lead time, safety stock, reorder point, order up to). A shop owner will only trust a number they can check with a pencil.

## Limits worth knowing

- Margin at risk only counts the gap between the lead time and cover, so it is small on the demo (about 1.7k rupees). It is a floor, not a headline number.
- The "Undo my changes" button reuses the settings action to clear overrides instead of having its own action.

## Lesson

Editing a quantity re-sorts the order table, so a UI test that grabs "the first input" after the edit reads a different row. Tests now find fields by their label, which is also how a screen reader user finds them.

## Numbers

91 tests in 4 files (domain, store, API handlers and client fallback, UI flows including the broken CSV path). Lint, typecheck and build clean. Bundle about 273 kB JS.

## Screenshots

`docs/landing-top.png`, `docs/today.png`, `docs/product.png`, `docs/orders.png`, `docs/products.png`, `docs/import-error.png`, `docs/settings.png`, `docs/dark.png`.
