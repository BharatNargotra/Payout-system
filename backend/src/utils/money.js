// All amounts are stored/returned rounded to 2 decimal places (paise-safe enough
// for this assignment's scope; a real system would use integer minor-units).
function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

module.exports = { round2 };
