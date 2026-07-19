const express = require('express');
const cors = require('cors');
const config = require('./utils/config');
const { errorHandler, notFound } = require('./middleware/errorHandler');

const userRoutes = require('./routes/userRoutes');
const saleRoutes = require('./routes/saleRoutes');
const adminRoutes = require('./routes/adminRoutes');
const withdrawalRoutes = require('./routes/withdrawalRoutes');

const app = express();

app.use(cors({ origin: config.FRONTEND_ORIGIN }));
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.use('/api/users', userRoutes);
app.use('/api/sales', saleRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/withdrawals', withdrawalRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
