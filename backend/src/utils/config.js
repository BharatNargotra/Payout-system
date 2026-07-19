require('dotenv').config();

module.exports = {
  PORT: parseInt(process.env.PORT || '4000', 10),
  ADVANCE_PAYOUT_PERCENT: parseFloat(process.env.ADVANCE_PAYOUT_PERCENT || '10'),
  WITHDRAWAL_COOLDOWN_HOURS: parseFloat(process.env.WITHDRAWAL_COOLDOWN_HOURS || '24'),
  ADVANCE_PAYOUT_CRON: process.env.ADVANCE_PAYOUT_CRON || '0 * * * *',
  ENABLE_CRON: process.env.ENABLE_CRON === 'true',
  FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
};
