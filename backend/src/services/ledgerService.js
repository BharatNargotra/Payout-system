const { round2 } = require('../utils/money');

/**
 * Applies a signed ledger entry to a user's balance inside an existing Prisma
 * transaction (tx). This is the ONLY function in the codebase allowed to
 * write to User.balance — every balance change must leave an audit trail.
 *
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {{userId: string, type: string, amount: number, referenceType: string, referenceId: string, note?: string}} entry
 */
async function postLedgerEntry(tx, entry) {
  const amount = round2(entry.amount);

  const user = await tx.user.update({
    where: { id: entry.userId },
    data: { balance: { increment: amount } },
  });

  const transaction = await tx.transaction.create({
    data: {
      userId: entry.userId,
      type: entry.type,
      amount,
      referenceType: entry.referenceType,
      referenceId: entry.referenceId,
      note: entry.note || null,
    },
  });

  return { user, transaction };
}

module.exports = { postLedgerEntry };
