const prisma = require('../utils/prisma');
const { postLedgerEntry } = require('./ledgerService');
const { round2 } = require('../utils/money');
const { calcAdvance } = require('../utils/payoutMath');
const config = require('../utils/config');

/**
 * Business Rule 1 — Advance Payout
 * Every `pending` sale is eligible for an advance payout of
 * ADVANCE_PAYOUT_PERCENT% of its earning. A sale must never receive more
 * than one advance payout, even if this job runs concurrently/multiple times.
 *
 * Idempotency & concurrency safety:
 *   - `AdvancePayout.saleId` has a DB-level UNIQUE constraint.
 *   - Each sale is processed in its own DB transaction: we try to INSERT the
 *     AdvancePayout row first; if it violates the unique constraint (P2002)
 *     another worker/run already paid it, so we skip silently.
 *   - This makes the job safe to run on a schedule, on-demand, and even from
 *     multiple server instances at once, without a distributed lock.
 */
async function runAdvancePayoutJob() {
  const eligibleSales = await prisma.sale.findMany({
    where: { status: 'pending', advancePayout: null },
  });

  const results = { processed: 0, skipped: 0, totalAdvanced: 0, details: [] };

  for (const sale of eligibleSales) {
    const advanceAmount = calcAdvance(sale.earning, config.ADVANCE_PAYOUT_PERCENT);

    try {
      await prisma.$transaction(async (tx) => {
        // This insert is the concurrency guard: unique(saleId) makes a
        // duplicate advance impossible even if two workers race here.
        await tx.advancePayout.create({
          data: { saleId: sale.id, userId: sale.userId, amount: advanceAmount },
        });

        await postLedgerEntry(tx, {
          userId: sale.userId,
          type: 'ADVANCE_CREDIT',
          amount: advanceAmount,
          referenceType: 'Sale',
          referenceId: sale.id,
          note: `Advance payout (${config.ADVANCE_PAYOUT_PERCENT}% of earning ${sale.earning})`,
        });
      });

      results.processed += 1;
      results.totalAdvanced = round2(results.totalAdvanced + advanceAmount);
      results.details.push({ saleId: sale.id, userId: sale.userId, advanceAmount, status: 'paid' });
    } catch (err) {
      if (err.code === 'P2002') {
        // Another concurrent run already paid this sale's advance. Safe no-op.
        results.skipped += 1;
        results.details.push({ saleId: sale.id, userId: sale.userId, status: 'already_paid' });
      } else {
        throw err;
      }
    }
  }

  return results;
}

module.exports = { runAdvancePayoutJob };
