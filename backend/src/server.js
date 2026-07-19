const cron = require('node-cron');
const app = require('./app');
const config = require('./utils/config');
const { runAdvancePayoutJob } = require('./services/advancePayoutService');

const server = app.listen(config.PORT, () => {
  console.log(`Payout system API listening on http://localhost:${config.PORT}`);
});

if (config.ENABLE_CRON) {
  console.log(`Advance payout cron enabled: "${config.ADVANCE_PAYOUT_CRON}"`);
  cron.schedule(config.ADVANCE_PAYOUT_CRON, async () => {
    try {
      const result = await runAdvancePayoutJob();
      console.log('[cron] advance payout job ran:', result);
    } catch (err) {
      console.error('[cron] advance payout job failed:', err);
    }
  });
}

module.exports = server;
