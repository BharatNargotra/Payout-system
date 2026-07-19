const {
  calcAdvance,
  calcFinalOnApproval,
  calcAdjustmentOnRejection,
} = require('../src/utils/payoutMath');

describe('Business Rule 1: Advance Payout', () => {
  test('10% of earnings', () => {
    expect(calcAdvance(30, 10)).toBe(3);
    expect(calcAdvance(50, 10)).toBe(5);
    expect(calcAdvance(40, 10)).toBe(4);
  });
});

describe('Business Rule 2: Final Payout Calculation', () => {
  test('Case 1 — Approved: earning 30, advance 3 -> 27', () => {
    expect(calcFinalOnApproval(30, 3)).toBe(27);
  });

  test('Case 2 — Rejected: advance 5 -> adjustment -5', () => {
    expect(calcAdjustmentOnRejection(5)).toBe(-5);
  });

  test('Rejected sale that never received an advance -> adjustment 0', () => {
    expect(calcAdjustmentOnRejection(0)).toBe(0);
  });
});

describe('Assignment worked example: 3x pending sales of ₹40 (brand_1)', () => {
  test('advance payout totals ₹12', () => {
    const advances = [40, 40, 40].map((e) => calcAdvance(e, 10));
    expect(advances).toEqual([4, 4, 4]);
    expect(advances.reduce((a, b) => a + b, 0)).toBe(12);
  });

  test('final payout after reconciliation (1 rejected, 2 approved) = ₹68', () => {
    const rejected = calcAdjustmentOnRejection(4); // -4
    const approved1 = calcFinalOnApproval(40, 4); // 36
    const approved2 = calcFinalOnApproval(40, 4); // 36
    const total = rejected + approved1 + approved2;
    expect(rejected).toBe(-4);
    expect(approved1).toBe(36);
    expect(approved2).toBe(36);
    expect(total).toBe(68);
  });
});
