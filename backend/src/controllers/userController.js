const prisma = require('../utils/prisma');
const { asyncHandler, AppError } = require('../utils/errors');

const createUser = asyncHandler(async (req, res) => {
  const { name, email } = req.body;
  if (!name || !email) throw new AppError('name and email are required', 400, 'VALIDATION_ERROR');
  const user = await prisma.user.create({ data: { name, email } });
  res.status(201).json(user);
});

const listUsers = asyncHandler(async (req, res) => {
  const users = await prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(users);
});

const getUser = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  res.json(user);
});

const getBalance = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  res.json({ userId: user.id, balance: user.balance });
});

const getTransactions = asyncHandler(async (req, res) => {
  const transactions = await prisma.transaction.findMany({
    where: { userId: req.params.id },
    orderBy: { createdAt: 'desc' },
  });
  res.json(transactions);
});

module.exports = { createUser, listUsers, getUser, getBalance, getTransactions };
