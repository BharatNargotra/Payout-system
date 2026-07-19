const prisma = require('../utils/prisma');
const { postLedgerEntry } = require('./ledgerService');
const { round2 } = require('../utils/money');
const { calcFinalOnApproval, calcAdjustmentOnRejection } = require('../utils/payoutMath');
const { AppError } = require('../utils/errors');

/**
 * Business Rule 2 — Final Payout Calculation
 *
 * Approved sale:  finalPayout = earning - advancePaid   (advancePaid may be 0)
 * Rejected sale:  adjustment  = -advancePaid             (0 if no advance was ever paid)
 *
 * A sale can only be reconciled once (pending -> approved|rejected). Attempting
 * to reconcile an already-reconciled sale is rejected with 409 — reconciliation
 * is not repeatable/idempotent by design, since re-running it would double count
 * the final payout. (If the admin needs to correct a mistake, that is a distinct,
 * explicitly-audited "adjustment" flow, out of scope here.)
 */
async function reconcileSale(saleId, newStatus) {
  if (!['approved', 'rejected'].includes(newStatus)) {
    throw new AppError('status must be "approved" or "rejected"', 400, 'INVALID_STATUS');
  }

  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: saleId },
      include: { advancePayout: true },
    });

    if (!sale) throw new AppError('Sale not found', 404, 'SALE_NOT_FOUND');
    if (sale.status !== 'pending') {
      throw new AppError(
        `Sale is already reconciled (status=${sale.status})`,
        409,
        'ALREADY_RECONCILED'
      );
    }

    const advancePaid = sale.advancePayout ? sale.advancePayout.amount : 0;
    let amount; // signed ledger amount
    let type;
    let note;

    if (newStatus === 'approved') {
      amount = calcFinalOnApproval(sale.earning, advancePaid);
      type = 'FINAL_CREDIT';
      note = `Final payout: earning ${sale.earning} - advance ${advancePaid}`;
    } else {
      amount = calcAdjustmentOnRejection(advancePaid);
      type = 'REJECTION_DEBIT';
      note = advancePaid > 0
        ? `Rejection adjustment: clawback of advance ${advancePaid}`
        : 'Rejection adjustment: no advance was paid, no clawback needed';
    }

    const updatedSale = await tx.sale.update({
      where: { id: saleId },
      data: { status: newStatus, reconciledAt: new Date() },
    });

    let ledger = null;
    if (amount !== 0) {
      ledger = await postLedgerEntry(tx, {
        userId: sale.userId,
        type,
        amount,
        referenceType: 'Sale',
        referenceId: sale.id,
        note,
      });
    }

    return {
      sale: updatedSale,
      advancePaid,
      finalAdjustment: amount,
      newBalance: ledger ? ledger.user.balance : (await tx.user.findUnique({ where: { id: sale.userId } })).balance,
    };
  });
}

module.exports = { reconcileSale };
