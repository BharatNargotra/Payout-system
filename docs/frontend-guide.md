# Frontend Guide

React + Vite dashboard for the Payout Ledger API. No UI framework — plain
CSS with a small set of design tokens (see `src/styles/tokens.css`).

## Requirements

- Node.js 18+
- The backend running (see `docs/backend-guide.md`) — the frontend has
  nothing to render without it

## Setup

```bash
cd frontend
npm install
cp .env.example .env     # VITE_API_URL, defaults to http://localhost:4000
npm run dev               # http://localhost:5173
```

```bash
npm run build             # production build → dist/
npm run preview            # serve the production build locally
```

## Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `VITE_API_URL` | `http://localhost:4000` | Base URL of the backend API |

## Project structure

```
frontend/
├── src/
│   ├── api/client.js         Thin fetch wrapper, one function per endpoint
│   ├── components/
│   │   ├── LedgerStrip.jsx       Balance + business-rule summary strip
│   │   ├── SalesPanel.jsx        Create sales, run the advance payout job
│   │   ├── ReconcilePanel.jsx    Approve/reject pending sales
│   │   ├── WithdrawPanel.jsx     Request withdrawals, simulate gateway callbacks
│   │   └── TransactionsPanel.jsx Full ledger/audit trail for a user
│   ├── styles/
│   │   ├── tokens.css        Color, type, spacing tokens
│   │   └── app.css           Layout, components, tables
│   ├── App.jsx                Tab navigation + user switching
│   └── main.jsx                Entry point
└── index.html
```

## How the UI maps to the business rules

- **Sales tab** — recording a sale always creates it as `pending`. The
  "Run advance payout job now" button calls
  `POST /api/admin/jobs/advance-payout`; it's safe to click repeatedly
  (already-advanced sales are skipped server-side, shown in the response
  as `skipped`).
- **Reconcile tab** — only shows sales still `pending`. Approving/rejecting
  immediately shows the computed adjustment and new balance returned by the
  API, so the ₹27 / -₹5 style calculations from the assignment are visible
  in real time.
- **Withdraw tab** — requesting a withdrawal calls
  `POST /api/withdrawals`; if the API rejects it (insufficient balance, or
  inside the 24h cooldown), the message is shown as-is. Because there's no
  real payment gateway, each pending withdrawal has "Success / Fail /
  Cancel" buttons that call `POST /api/withdrawals/:id/status` — standing
  in for a gateway webhook. Failing or cancelling immediately shows the
  amount become withdrawable again.
- **Ledger tab** — a read-only view of every `Transaction` row for the
  selected user: the full audit trail behind the balance shown in the
  strip at the top.

## Design notes

The visual direction is a "ledger" aesthetic rather than a generic
dashboard template: a dark charcoal-navy surface, `IBM Plex Mono` for all
monetary figures (tabular numerals so amounts align in columns), and
`Space Grotesk` for headings. Status is always communicated with both color
and text (pending/approved/rejected/etc. pills), not color alone.

There's no client-side routing library — four tabs backed by local
component state is enough for this scope and keeps the bundle small
(~50KB gzipped).

## Common issues

| Symptom | Fix |
|---|---|
| "Failed to fetch" / network error banner | Backend isn't running, or `VITE_API_URL` doesn't match where it's listening |
| CORS error in console | Backend's `FRONTEND_ORIGIN` env var doesn't match this app's URL (default `http://localhost:5173`) |
| Balances look stale after an action | Each panel calls `onChanged()` after a mutating action to refresh the top strip; a hard refresh always re-syncs everything from the API |
