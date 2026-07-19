const { round2 } = require('./money');

/** Business Rule 1: advance = percent% of earning */
function calcAdvance(earning, percent) {
  return round2((earning * percent) / 100);
}

/** Business Rule 2, Case 1 (Approved): remaining = earning - advancePaid */
function calcFinalOnApproval(earning, advancePaid) {
  return round2(earning - advancePaid);
}

/** Business Rule 2, Case 2 (Rejected): adjustment = -advancePaid (0 if none was paid) */
function calcAdjustmentOnRejection(advancePaid) {
  return round2(-advancePaid);
}

module.exports = { calcAdvance, calcFinalOnApproval, calcAdjustmentOnRejection };
