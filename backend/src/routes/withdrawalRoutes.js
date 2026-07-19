const express = require('express');
const ctrl = require('../controllers/withdrawalController');
const router = express.Router();

router.post('/', ctrl.requestWithdrawal);
router.post('/:id/status', ctrl.updateStatus);
router.get('/user/:userId', ctrl.listForUser);

module.exports = router;
