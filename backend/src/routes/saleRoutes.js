const express = require('express');
const ctrl = require('../controllers/saleController');
const router = express.Router();

router.post('/', ctrl.createSale);
router.get('/', ctrl.listSales);
router.get('/:id', ctrl.getSale);

module.exports = router;
