# Payout Ledger — User Payout Management System

A low-level design and working implementation of a payout system for affiliate
sales: advance payouts on pending sales, final payout calculation after
admin reconciliation, withdrawal rate-limiting, and failed-payout recovery.

This repo is organized as two independently runnable projects plus shared docs:

```
payout-system/
├── backend/     Express API + Prisma ORM (business logic, database, tests)
├── frontend/    React + Vite dashboard (talks to the backend over REST)
└── docs/        LLD, schema, API reference, design decisions
```

## Quick start

Two terminals — backend first, then frontend.

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env
npx prisma migrate dev --name init
npm run seed        # optional: creates a demo user with 3 pending ₹40 sales
npm run dev          # http://localhost:4000

# 2. Frontend
cd frontend
npm install
cp .env.example .env
npm run dev          # http://localhost:5173
```

Open http://localhost:5173, pick (or create) a user, and:
1. **Sales** — add pending sales, run the advance payout job.
2. **Reconcile** — approve/reject pending sales, see the calculated adjustment.
3. **Withdraw** — request a withdrawal, simulate a gateway success/failure.
4. **Ledger** — the full audit trail behind the balance.

> Full setup, environment variables, and troubleshooting live in
> [`docs/backend-guide.md`](docs/backend-guide.md) and
> [`docs/frontend-guide.md`](docs/frontend-guide.md).

## Where to find each deliverable

| Deliverable | Location |
|---|---|
| Low-Level Design | [`docs/architecture.md`](docs/architecture.md) |
| Database schema + relationships | [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma), diagram in [`docs/architecture.md`](docs/architecture.md) |
| Class / module design | [`docs/architecture.md#module--class-design`](docs/architecture.md) |
| APIs / endpoints | [`docs/architecture.md#api-reference`](docs/architecture.md) |
| Edge cases & failure handling | [`docs/architecture.md#edge-cases--failure-handling`](docs/architecture.md) |
| Working implementation | [`backend/src`](backend/src) (API), [`frontend/src`](frontend/src) (UI) |
| Design decisions & trade-offs | [`docs/architecture.md#design-decisions--trade-offs`](docs/architecture.md) |

## Reproducing the assignment's worked example

The seed script (`npm run seed` in `backend/`) creates one user with 3 pending
₹40 sales on `brand_1`, matching the assignment's example exactly:

1. Run the advance payout job → three ₹4 advances (10% of ₹40), total ₹12.
2. Reconcile one sale as **rejected**, two as **approved**.
3. Final payout comes out to **₹68** (`-4 + 36 + 36`), exactly as specified.

This scenario also has a standalone, dependency-free unit test:

```bash
cd backend
npm test
```

## Tech stack

| Layer | Choice |
|---|---|
| Backend language/framework | Node.js + Express |
| Database | SQLite by default (zero-config); schema is Postgres-ready, see backend guide |
| ORM | Prisma |
| Frontend | React + Vite, hand-written CSS (no UI framework) |
| Testing | Jest |
| Scheduling | node-cron (optional, disabled by default) |
