const { asyncHandler, AppError } = require('../utils/errors');
const { reconcileSale } = require('../services/reconciliationService');
const { runAdvancePayoutJob } = require('../services/advancePayoutService');

const reconcile = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!status) throw new AppError('status is required', 400, 'VALIDATION_ERROR');
  const result = await reconcileSale(req.params.saleId, status);
  res.json(result);
});

const reconcileBulk = asyncHandler(async (req, res) => {
  const { items } = req.body; // [{ saleId, status }]
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('items must be a non-empty array of { saleId, status }', 400, 'VALIDATION_ERROR');
  }

  const results = [];
  for (const item of items) {
    try {
      const result = await reconcileSale(item.saleId, item.status);
      results.push({ saleId: item.saleId, ok: true, result });
    } catch (err) {
      results.push({ saleId: item.saleId, ok: false, error: err.message, code: err.code });
    }
  }
  res.json({ results });
});

const triggerAdvancePayoutJob = asyncHandler(async (req, res) => {
  const result = await runAdvancePayoutJob();
  res.json(result);
});

module.exports = { reconcile, reconcileBulk, triggerAdvancePayoutJob };
