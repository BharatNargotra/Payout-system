const prisma = require('../utils/prisma');
const { postLedgerEntry } = require('./ledgerService');
const { round2 } = require('../utils/money');
const { AppError } = require('../utils/errors');
const config = require('../utils/config');

const TERMINAL_FAILURE_STATUSES = ['failed', 'cancelled', 'rejected'];

/**
 * Business Rule 3 — Withdrawal Restrictions
 * A user can make only one payout withdrawal every 24 hours.
 *
 * Design decision: the cooldown is measured against the user's most recent
 * SUCCESSFUL withdrawal, not merely the most recent *attempt*. This is what
 * makes the "Failed Payout Recovery" requirement (Q2) coherent: if a
 * withdrawal fails/is cancelled/is rejected, the user must be able to
 * immediately retry — a strict "one attempt per day" reading would make
 * recovery from a failed payout impossible for up to 24h, which contradicts
 * the explicit requirement. This trade-off is documented in docs/backend-guide.md.
 */
async function createWithdrawal(userId, amount) {
  if (amount <= 0) throw new AppError('Withdrawal amount must be positive', 400, 'INVALID_AMOUNT');

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    if (round2(amount) > round2(user.balance)) {
      throw new AppError(
        `Insufficient balance: available ${round2(user.balance)}, requested ${round2(amount)}`,
        400,
        'INSUFFICIENT_BALANCE'
      );
    }

    const lastSuccessful = await tx.withdrawal.findFirst({
      where: { userId, status: 'success' },
      orderBy: { settledAt: 'desc' },
    });

    if (lastSuccessful && lastSuccessful.settledAt) {
      const hoursSince = (Date.now() - new Date(lastSuccessful.settledAt).getTime()) / 36e5;
      if (hoursSince < config.WITHDRAWAL_COOLDOWN_HOURS) {
        const nextEligible = new Date(
          new Date(lastSuccessful.settledAt).getTime() + config.WITHDRAWAL_COOLDOWN_HOURS * 36e5
        );
        throw new AppError(
          `Only one withdrawal allowed every ${config.WITHDRAWAL_COOLDOWN_HOURS}h. Next eligible at ${nextEligible.toISOString()}`,
          429,
          'WITHDRAWAL_COOLDOWN'
        );
      }
    }

    const withdrawal = await tx.withdrawal.create({
      data: { userId, amount: round2(amount), status: 'pending' },
    });

    // Hold the funds immediately so they can't be double-spent by a second
    // withdrawal request while this one is in flight.
    await postLedgerEntry(tx, {
      userId,
      type: 'WITHDRAWAL_HOLD',
      amount: -round2(amount),
      referenceType: 'Withdrawal',
      referenceId: withdrawal.id,
      note: 'Funds held pending withdrawal processing',
    });

    return withdrawal;
  });
}

/**
 * Simulates a payment-gateway callback updating a withdrawal's terminal status.
 *
 * Business Rule (Q2) — Failed Payout Recovery:
 * If a withdrawal is cancelled/rejected/failed, credit the held amount back
 * to the user's withdrawable balance so they can immediately withdraw again.
 */
async function updateWithdrawalStatus(withdrawalId, status) {
  const VALID = ['processing', 'success', 'failed', 'cancelled', 'rejected'];
  if (!VALID.includes(status)) {
    throw new AppError(`status must be one of ${VALID.join(', ')}`, 400, 'INVALID_STATUS');
  }

  return prisma.$transaction(async (tx) => {
    const withdrawal = await tx.withdrawal.findUnique({ where: { id: withdrawalId } });
    if (!withdrawal) throw new AppError('Withdrawal not found', 404, 'WITHDRAWAL_NOT_FOUND');

    if (['success', 'failed', 'cancelled', 'rejected'].includes(withdrawal.status)) {
      throw new AppError(
        `Withdrawal already in terminal state (${withdrawal.status})`,
        409,
        'ALREADY_FINALIZED'
      );
    }

    const data = { status };
    if (status === 'success') data.settledAt = new Date();

    const updated = await tx.withdrawal.update({ where: { id: withdrawalId }, data });

    if (TERMINAL_FAILURE_STATUSES.includes(status)) {
      // Credit the held amount back — user can retry immediately.
      await postLedgerEntry(tx, {
        userId: withdrawal.userId,
        type: 'WITHDRAWAL_RELEASE',
        amount: withdrawal.amount,
        referenceType: 'Withdrawal',
        referenceId: withdrawal.id,
        note: `Withdrawal ${status}: held amount released back to withdrawable balance`,
      });
    } else if (status === 'success') {
      // No balance change (already deducted at hold time); zero-amount
      // marker entry keeps the audit trail complete.
      await postLedgerEntry(tx, {
        userId: withdrawal.userId,
        type: 'WITHDRAWAL_SETTLED',
        amount: 0,
        referenceType: 'Withdrawal',
        referenceId: withdrawal.id,
        note: 'Withdrawal settled successfully',
      });
    }

    return updated;
  });
}

module.exports = { createWithdrawal, updateWithdrawalStatus };
