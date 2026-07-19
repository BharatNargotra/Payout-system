const express = require('express');
const ctrl = require('../controllers/userController');
const router = express.Router();

router.post('/', ctrl.createUser);
router.get('/', ctrl.listUsers);
router.get('/:id', ctrl.getUser);
router.get('/:id/balance', ctrl.getBalance);
router.get('/:id/transactions', ctrl.getTransactions);

module.exports = router;
