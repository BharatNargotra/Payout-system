const prisma = require('../utils/prisma');
const { asyncHandler, AppError } = require('../utils/errors');

const createSale = asyncHandler(async (req, res) => {
  const { userId, brand, earning } = req.body;
  if (!userId || !brand || earning == null) {
    throw new AppError('userId, brand, earning are required', 400, 'VALIDATION_ERROR');
  }
  if (earning <= 0) throw new AppError('earning must be positive', 400, 'VALIDATION_ERROR');

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  const sale = await prisma.sale.create({
    data: { userId, brand, earning, status: 'pending' },
  });
  res.status(201).json(sale);
});

const listSales = asyncHandler(async (req, res) => {
  const { userId, status } = req.query;
  const where = {};
  if (userId) where.userId = userId;
  if (status) where.status = status;

  const sales = await prisma.sale.findMany({
    where,
    include: { advancePayout: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(sales);
});

const getSale = asyncHandler(async (req, res) => {
  const sale = await prisma.sale.findUnique({
    where: { id: req.params.id },
    include: { advancePayout: true },
  });
  if (!sale) throw new AppError('Sale not found', 404, 'SALE_NOT_FOUND');
  res.json(sale);
});

module.exports = { createSale, listSales, getSale };
