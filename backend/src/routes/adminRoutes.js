const express = require('express');
const ctrl = require('../controllers/adminController');
const router = express.Router();

router.post('/reconcile/:saleId', ctrl.reconcile);
router.post('/reconcile-bulk', ctrl.reconcileBulk);
router.post('/jobs/advance-payout', ctrl.triggerAdvancePayoutJob);

module.exports = router;
