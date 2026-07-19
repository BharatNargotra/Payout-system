# Backend Guide

Node.js + Express API, Prisma ORM, SQLite by default.

## Requirements

- Node.js 18+
- npm

## Setup

```bash
cd backend
npm install
cp .env.example .env
npx prisma migrate dev --name init   # creates dev.db and applies the schema
npm run seed                          # optional: demo user + 3 pending ₹40 sales
npm run dev                           # starts on http://localhost:4000
```

`npm run dev` uses `nodemon` (auto-restarts on file changes). Use `npm start`
for a plain, non-watching run.

Confirm it's up:

```bash
curl http://localhost:4000/health
# {"status":"ok","time":"..."}
```

## Environment variables

All documented in `.env.example`. The ones worth knowing about:

| Variable | Default | Meaning |
|---|---|---|
| `DATABASE_URL` | `file:./dev.db` | Prisma datasource connection string |
| `PORT` | `4000` | API port |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |
| `ADVANCE_PAYOUT_PERCENT` | `10` | % of earning paid as an advance on pending sales |
| `WITHDRAWAL_COOLDOWN_HOURS` | `24` | Hours between successful withdrawals |
| `ADVANCE_PAYOUT_CRON` | `0 * * * *` | Cron schedule for the automated job |
| `ENABLE_CRON` | `false` | Turn on the scheduled job (off by default; trigger manually via the API/UI instead) |

## Switching from SQLite to PostgreSQL

The schema (`prisma/schema.prisma`) is written to work on both. To move to
Postgres for production:

1. Have a Postgres instance reachable (local, Docker, or hosted).
2. In `prisma/schema.prisma`, change:
   ```prisma
   datasource db {
     provider = "postgresql"   // was "sqlite"
     url      = env("DATABASE_URL")
   }
   ```
3. In `.env`, set:
   ```
   DATABASE_URL="postgresql://user:password@localhost:5432/payout_system?schema=public"
   ```
4. Re-run migrations against the new database:
   ```bash
   npx prisma migrate dev --name init
   ```

No application code changes are needed — everything goes through Prisma's
query builder, which is provider-agnostic for the features this schema uses.

> **Note on this repo's dev environment:** `npx prisma generate` /
> `migrate dev` download a small query-engine binary from Prisma's CDN on
> first run. If you're working behind a restrictive network/proxy that
> blocks `binaries.prisma.sh`, that step will fail with a 403 — it works
> normally on an unrestricted connection (a typical laptop, CI runner, or
> cloud VM). This is a network/environment detail, not an application bug.

## Project structure

```
backend/
├── prisma/
│   ├── schema.prisma   Database schema (see docs/architecture.md for the ER summary)
│   └── seed.js         Demo data matching the assignment's worked example
├── src/
│   ├── routes/         Express routers (thin)
│   ├── controllers/    Request parsing + response shaping
│   ├── services/       All business logic (framework-agnostic)
│   ├── middleware/      Error handler, 404 handler
│   ├── utils/           config, money rounding, errors, pure payout math
│   ├── app.js           Express app wiring (exported for tests)
│   └── server.js        Entry point: starts the HTTP server + optional cron
└── tests/
    └── payoutMath.test.js   Unit tests for the core business math
```

## Running tests

```bash
npm test
```

`tests/payoutMath.test.js` is dependency-free (no database needed) and
reproduces the assignment's worked example directly:
3 pending ₹40 sales → ₹12 total advance → after 1 rejection + 2 approvals →
₹68 final payout.

## Manually exercising the API (curl)

```bash
# Create a user
curl -X POST localhost:4000/api/users -H 'Content-Type: application/json' \
  -d '{"name":"John Doe","email":"john@example.com"}'
# → { "id": "<USER_ID>", ... }

# Create 3 pending sales of ₹40 on brand_1
for i in 1 2 3; do
curl -X POST localhost:4000/api/sales -H 'Content-Type: application/json' \
  -d '{"userId":"<USER_ID>","brand":"brand_1","earning":40}'
done

# Run the advance payout job
curl -X POST localhost:4000/api/admin/jobs/advance-payout

# List sales to get their ids, then reconcile one rejected, two approved
curl localhost:4000/api/sales?userId=<USER_ID>
curl -X POST localhost:4000/api/admin/reconcile/<SALE_ID_1> -d '{"status":"rejected"}' -H 'Content-Type: application/json'
curl -X POST localhost:4000/api/admin/reconcile/<SALE_ID_2> -d '{"status":"approved"}' -H 'Content-Type: application/json'
curl -X POST localhost:4000/api/admin/reconcile/<SALE_ID_3> -d '{"status":"approved"}' -H 'Content-Type: application/json'

# Check the final balance -> should be 68
curl localhost:4000/api/users/<USER_ID>/balance
```

## Common issues

| Symptom | Fix |
|---|---|
| `Error: P1001 Can't reach database` | Run `npx prisma migrate dev` first to create `dev.db`, or check `DATABASE_URL` if using Postgres |
| CORS errors in the browser console | Make sure `FRONTEND_ORIGIN` in `.env` matches the URL the frontend is actually served from |
| `403` fetching Prisma engine binaries | Network/proxy is blocking `binaries.prisma.sh` — see note above; try on an unrestricted connection |
