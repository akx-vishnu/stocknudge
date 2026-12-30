# StockNudge

[![CI](https://github.com/akx-vishnu/stocknudge/actions/workflows/ci.yml/badge.svg)](https://github.com/akx-vishnu/stocknudge/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Built by [Akshaj V Nair](https://akshajvnair.vercel.app) · [GitHub: akx-vishnu](https://github.com/akx-vishnu) · [Hire me](https://akshajvnair.vercel.app)

**Know what to reorder before the shelf is empty.** Upload a sales CSV and StockNudge tells a small shop what to order today, how much, from which supplier, and which products are quietly tying up cash. It drafts one purchase order per supplier and explains every number.

**Live demo: https://stocknudge-akshaj.vercel.app** (no sign-up, synthetic data)

![StockNudge landing page](docs/landing-top.png)

## The problem and the buyer

The buyer is the owner of a small grocery or retail shop (one to three stores). Fast sellers run out on a Friday because the supplier needs two days, while saffron and ice cream sit on the shelf for five months. Reordering lives in memory and a spreadsheet, so money leaks in both directions.

StockNudge answers four questions every morning:

1. What will run out before the next delivery can arrive?
2. How much should I order, rounded to pack size and supplier minimums?
3. What is overstocked or not selling, and how much cash is stuck there?
4. Why is the number what it is, so I can trust it?

## What is in it

| Screen | What it does |
| --- | --- |
| Landing | Pitch, how it works, features, illustrative pricing, link into the demo |
| Today | Orders needed, margin at risk, cash in slow stock, shelf health bar, morning brief, ROI estimate |
| Orders | One draft PO per supplier, editable quantities, supplier minimum warnings with top-up, copy message, CSV, print to PDF, mark sent and received |
| Products | Search, status filters, sorting, sparkline per product, detail panel with forecast chart and the five step reasoning |
| Your data | Paste or upload sales and stock CSV, line-level errors, sample files, a deliberately broken file to try |
| Settings | Service level, review days, supplier table (lead time, reliability, planning lead, minimum), method notes |

![Today](docs/today.png)
![Draft orders](docs/orders.png)
![Why this number](docs/product.png)

## Architecture

```mermaid
flowchart LR
  UI[React UI<br/>hash routes + useReducer] -->|POST sales + stock| API[Vercel functions<br/>api/analyze, forecast, order, health]
  UI -.->|API unreachable| Local[Same domain code<br/>runs in the browser]
  API --> Domain
  Local --> Domain
  Domain[Pure domain package<br/>csv, forecast, plan, po, roi, brief]
  UI --> Store[(localStorage<br/>theme)]
```

The domain code in `src/domain` is pure TypeScript with no framework imports. The serverless handlers in `api/` and the UI both call it. The UI asks the API first (4 second timeout), falls back to the browser, and says which one answered.

## Decisions

- **No LLM, on purpose.** Demand is an exponentially weighted level (alpha 0.12 over 56 days) times a weekday factor. Safety stock is z x sigma x sqrt(effective lead time + review days), with z from an inverse normal. Reorder point is lead time demand plus safety stock. It is free, deterministic and testable.
- **Supplier reliability stretches lead time.** A supplier that is on time 90% of the time gets a longer effective lead time, so the plan is cautious where it should be.
- **Orders respect the real world.** Quantities round up to pack size, suppliers have minimum order values, and the app suggests top-ups that are due soon anyway.
- **Every number explains itself.** The product panel lists the five steps in plain language with the actual figures.
- **Bad CSV is reported, not guessed.** Errors name the line and the problem, and nothing is loaded until the file is usable.

## Real vs mocked

| Real | Mocked |
| --- | --- |
| Forecast, safety stock, reorder points, ABC classes, pack and minimum rounding, ROI estimate, CSV parsing and validation | The shop, products, sales history and suppliers are synthetic (seeded RNG) |
| Serverless API with input validation and 400 errors | Nothing is ever sent to a supplier: copy, CSV and print only |
| Draft POs as text, CSV and print to PDF | Pricing tiers are illustrative, there is no billing |
| Sent and received order flow in the browser | No ERP, POS or WhatsApp integration |

## Run it

```bash
npm ci
npm run dev        # http://localhost:5173
npm test           # 91 tests (domain, store, API handlers, UI flows)
npm run lint       # oxlint
npm run build      # typecheck + production build
```

Stack: React 19, TypeScript (strict), Vite, Vitest with Testing Library, oxlint, GitHub Actions, Vercel serverless functions. No paid keys, no secrets.

## Want something like this built?

I build focused operations tools for small teams. [Get in touch](https://akshajvnair.vercel.app).

Built by [Akshaj V Nair](https://akshajvnair.vercel.app) · [GitHub: akx-vishnu](https://github.com/akx-vishnu) · [Hire me](https://akshajvnair.vercel.app)

Launch slides are kept in `marketing/` (not committed).
