const prisma = require('../utils/prisma');
const { asyncHandler, AppError } = require('../utils/errors');
const { createWithdrawal, updateWithdrawalStatus } = require('../services/withdrawalService');

const requestWithdrawal = asyncHandler(async (req, res) => {
  const { userId, amount } = req.body;
  if (!userId || amount == null) throw new AppError('userId and amount are required', 400, 'VALIDATION_ERROR');
  const withdrawal = await createWithdrawal(userId, amount);
  res.status(201).json(withdrawal);
});

const updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!status) throw new AppError('status is required', 400, 'VALIDATION_ERROR');
  const withdrawal = await updateWithdrawalStatus(req.params.id, status);
  res.json(withdrawal);
});

const listForUser = asyncHandler(async (req, res) => {
  const withdrawals = await prisma.withdrawal.findMany({
    where: { userId: req.params.userId },
    orderBy: { createdAt: 'desc' },
  });
  res.json(withdrawals);
});

module.exports = { requestWithdrawal, updateStatus, listForUser };
