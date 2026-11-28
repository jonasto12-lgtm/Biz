// Example: SBA 7(a) payment and DSCR, checked against hand calculations.
// Run: node knowledge/sba-financing-analyst/examples/loan-payment.mjs
import assert from "node:assert/strict";

export function monthlyPayment(loan, annualRate, years = 10) {
  const n = years * 12, r = annualRate / 12;
  return r === 0 ? loan / n : (loan * r) / (1 - (1 + r) ** -n);
}
const round2 = (x) => Math.round(x * 100) / 100;

// WSJ Prime 7.00% + 2.75% = 9.75%, 10 years
assert.equal(round2(monthlyPayment(900_000, 0.0975)), 11769.32);
assert.equal(round2(monthlyPayment(900_000, 0.0975) * 12), 141231.86);
assert.equal(round2(monthlyPayment(1_035_000, 0.0975)), 13534.72);
assert.equal(round2(monthlyPayment(972_000, 0.0975)), 12710.87);
assert.equal(round2(monthlyPayment(120_000, 0)), 1000);

// DSCR: price 1,000,000, SDE 300,000, owner salary 90,000, 10% equity
const ads = monthlyPayment(900_000, 0.0975) * 12;
assert.equal(round2((300_000 - 90_000) / ads), 1.49);
console.log("loan-payment examples: all pass");
