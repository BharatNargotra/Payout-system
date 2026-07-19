# Architecture & Low-Level Design

## 1. Overview

The system tracks affiliate sales through a lifecycle:

```
pending ──(advance payout job)──> pending, advance paid
   │
   └──(admin reconciliation)──> approved | rejected
```

Every event that changes what a user is owed — an advance, a final payout, a
rejection clawback, a withdrawal hold/release/settlement — is written as an
**append-only ledger entry** (`Transaction` table). `User.balance` is a
cached, always-derived number; the ledger is the source of truth and the
audit trail. This is the single most important design decision in the
system: money is never adjusted directly, only through a ledger post
(`ledgerService.postLedgerEntry`), so every rupee that moves is explainable
after the fact.

## 2. Database schema & relationships

```
User (1) ──< (many) Sale
User (1) ──< (many) Transaction
User (1) ──< (many) Withdrawal
Sale (1) ──── (0..1) AdvancePayout        [UNIQUE(saleId) — a sale gets at most one]
```

| Table | Purpose |
|---|---|
| `User` | Identity + cached `balance` |
| `Sale` | One affiliate sale; `status` moves pending → approved/rejected |
| `AdvancePayout` | One row per sale that has received its 10% advance. `UNIQUE(saleId)` is the DB-level guarantee against double-advancing a sale |
| `Transaction` | Append-only ledger. Every balance-affecting event, ever |
| `Withdrawal` | A withdrawal request and its lifecycle (pending → processing → success / failed / cancelled / rejected) |

Full field-level definitions are in [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma) — that file is the canonical schema; this doc summarizes it.

### Why a separate `AdvancePayout` table instead of a boolean flag on `Sale`?

A `Sale.advancePaid boolean` would tell you *that* an advance was paid but not
*how much* or *when* — both needed for the final-payout calculation and for
audit. A join table costs one extra query but gives us:
- a natural place for the `UNIQUE(saleId)` constraint (the actual mechanism
  that prevents double-advancing, not just application logic), and
- an audit-friendly shape (`amount`, `createdAt`) with no schema migration
  needed if advance-payout rules change later (e.g. tiered percentages).

### Why cache `User.balance` instead of always summing the ledger?

Summing `Transaction.amount` per read is correct but O(n) per balance check,
and balance is read on almost every action (withdrawal eligibility, sale
listing). The cache is written in the same DB transaction as every ledger
post (see `ledgerService.postLedgerEntry`), so it can never drift from the
ledger. If it ever needs to be re-verified, it's one query:
`SUM(Transaction.amount) WHERE userId = ?` should always equal `User.balance`.

## 3. Module / class design

The backend is layered so business rules live in one place, independent of
HTTP or the database client:

```
routes/         Express route definitions (thin, no logic)
controllers/    Parse request → call a service → shape the response
services/       All business rules. No req/res. Fully unit-testable.
  ├─ advancePayoutService   Business Rule 1 (advance payout job)
  ├─ reconciliationService  Business Rule 2 (final payout calculation)
  ├─ withdrawalService      Business Rule 3 + Q2 (withdrawals, recovery)
  └─ ledgerService          The only place allowed to write User.balance
utils/
  ├─ payoutMath.js  Pure functions: calcAdvance, calcFinalOnApproval,
  │                 calcAdjustmentOnRejection — no I/O, directly unit-tested
  ├─ money.js       round2() — all amounts rounded to avoid float drift
  ├─ errors.js      AppError + asyncHandler
  └─ config.js      Env-driven constants (advance %, cooldown hours, ...)
```

`payoutMath.js` intentionally has zero dependencies on Prisma or Express —
it's the part of the code the assignment's worked example is really testing,
so it's isolated and has its own test file
(`backend/tests/payoutMath.test.js`) that reproduces the example verbatim.

## 4. API reference

Base URL: `http://localhost:4000`

### Users
| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/api/users` | `{ name, email }` | Create a user |
| GET | `/api/users` | — | List users |
| GET | `/api/users/:id` | — | Get one user |
| GET | `/api/users/:id/balance` | — | Current withdrawable balance |
| GET | `/api/users/:id/transactions` | — | Full ledger for the user |

### Sales
| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/api/sales` | `{ userId, brand, earning }` | Create a `pending` sale |
| GET | `/api/sales?userId=&status=` | — | List sales, optionally filtered |
| GET | `/api/sales/:id` | — | Get one sale (includes advance payout if any) |

### Admin / reconciliation
| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/api/admin/jobs/advance-payout` | — | Runs the advance payout job now (10% of every unpaid pending sale) |
| POST | `/api/admin/reconcile/:saleId` | `{ status: "approved" \| "rejected" }` | Reconciles one sale, posts the final ledger entry |
| POST | `/api/admin/reconcile-bulk` | `{ items: [{ saleId, status }] }` | Reconciles many sales; each item succeeds/fails independently |

### Withdrawals
| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/api/withdrawals` | `{ userId, amount }` | Request a withdrawal (subject to balance + 24h cooldown) |
| POST | `/api/withdrawals/:id/status` | `{ status }` | Simulates a payment-gateway callback (`processing`, `success`, `failed`, `cancelled`, `rejected`) |
| GET | `/api/withdrawals/user/:userId` | — | Withdrawal history for a user |

All errors return `{ "error": { "message": "...", "code": "..." } }` with an
appropriate HTTP status (400 validation, 404 not found, 409 conflict, 429
rate-limited).

## 5. Edge cases & failure handling

| Case | Handling |
|---|---|
| Advance payout job runs twice (or concurrently from two instances) | `AdvancePayout.saleId` is `UNIQUE`; the second attempt hits a Prisma `P2002` error, which is caught and treated as a no-op ("already_paid"). No distributed lock needed. |
| Sale reconciled twice | `reconcileSale` checks `sale.status === 'pending'` inside the same DB transaction that updates it; a second attempt gets `409 ALREADY_RECONCILED`. Reconciliation is deliberately **not** idempotent/repeatable — re-running it would double-count the final payout. |
| Sale approved/rejected that never received an advance | `advancePaid` defaults to `0`; approved pays the full `earning`, rejected has a `0` adjustment (no clawback needed). |
| Withdrawal requested for more than the current balance | Rejected with `400 INSUFFICIENT_BALANCE` before any ledger entry is written. |
| Second withdrawal requested within 24h of the last **successful** one | Rejected with `429 WITHDRAWAL_COOLDOWN`, includes the next eligible timestamp. |
| Withdrawal fails / is cancelled / is rejected by the gateway | The held amount is credited back via a `WITHDRAWAL_RELEASE` ledger entry in the same transaction as the status update, so the user can withdraw again immediately — this satisfies "Failed Payout Recovery" without waiting out the 24h cooldown (see trade-off below). |
| Withdrawal status updated twice (e.g. two webhook deliveries) | `updateWithdrawalStatus` checks the withdrawal isn't already in a terminal state; a duplicate delivery gets `409 ALREADY_FINALIZED` rather than crediting/debiting twice. |
| Negative or zero `earning` / withdrawal `amount` | Rejected at the controller/service boundary with `400 VALIDATION_ERROR` / `400 INVALID_AMOUNT`. |
| Floating point drift on repeated percentage math | All money passes through `round2()` before being persisted or compared. |
| Bulk reconciliation where one item fails | Each item in `reconcile-bulk` runs in its own transaction; one failure (e.g. sale not found) doesn't roll back the others — the response reports per-item success/failure. |

## 6. Design decisions & trade-offs

**Withdrawal cooldown is measured from the last *successful* withdrawal, not
the last *attempt*.** The assignment states both "one withdrawal every 24
hours" and, separately, that a failed/cancelled/rejected payout must let the
user "initiate another withdrawal for that amount." Read literally as
"one attempt per day," those two rules conflict: a failed payout would lock
the user out of retrying for up to 24h, defeating the point of Q2's recovery
requirement. This implementation resolves the conflict by scoping the
cooldown to successful withdrawals only, so failed attempts are always
immediately retryable while the "one per day" limit still governs actual
payouts. This is called out explicitly here because it's a genuine ambiguity
in the spec, not an arbitrary implementation detail.

**Reconciliation is one-directional and non-repeatable.** Once a sale is
`approved` or `rejected`, it cannot be reconciled again through this API. A
real system would likely need an explicit, separately-audited "correction"
flow for admin mistakes (e.g. `POST /api/admin/sales/:id/correct`); that's
out of scope for this assignment but the ledger design (append-only,
never mutated) makes it straightforward to add later without touching
historical data.

**SQLite by default, Postgres-ready schema.** The schema only uses
relational features supported identically by SQLite and PostgreSQL
(no JSON columns, no Postgres-specific types), so the project runs
zero-config out of the box while remaining a one-line `datasource` change
away from Postgres for production. See `docs/backend-guide.md` for the
exact steps.

**Money as floats, not integer minor-units.** For a real payments system,
storing amounts as integer paise/cents is safer than floats. This assignment
uses floats with a `round2()` guard at every write for simplicity and
readability of the worked example (₹30, ₹3, ₹27, etc.); the migration path
to integer minor-units would touch `money.js`, the Prisma schema, and the
frontend formatting, but not the business-rule logic in `payoutMath.js`.

**Advance payout job is pull-based (triggered via API), cron is optional.**
The assignment describes this as a job that "runs multiple times" — the
implementation is safe under that assumption (see edge cases above)
regardless of whether it's triggered by a cron schedule, an ops button, or a
queue consumer. `node-cron` is wired in and can be turned on via
`ENABLE_CRON=true` in `.env`, but manual triggering (via the API or the
frontend's "Run advance payout job now" button) is the default so the
grader can drive the demo interactively.
