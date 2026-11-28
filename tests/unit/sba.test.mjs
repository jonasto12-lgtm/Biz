// Hand-calculated checks from docs/05-testing-accessibility.md. Rate 9.75%, 120 months.
import test from "node:test";
import assert from "node:assert/strict";
import { monthlyPayment, annualDebtService, financing, dscrBand, round2 } from "../../public/js/sba.js";

test("#1 loan 900,000", () => {
  assert.equal(round2(monthlyPayment(900_000, 0.0975, 10)), 11769.32);
  assert.equal(round2(annualDebtService(900_000, 0.0975, 10)), 141231.86);
});
test("#2 loan 1,035,000 (pre-qual)", () => {
  assert.equal(round2(monthlyPayment(1_035_000, 0.0975)), 13534.72);
  assert.equal(round2(annualDebtService(1_035_000, 0.0975)), 162416.64);
});
test("#3 loan 500,000", () => {
  assert.equal(round2(monthlyPayment(500_000, 0.0975)), 6538.51);
  assert.equal(round2(annualDebtService(500_000, 0.0975)), 78462.15);
});
test("#4 price 1M, SDE 300k, salary 90k, 10% equity", () => {
  const f = financing({ price: 1_000_000, sde: 300_000, ownerSalary: 90_000 });
  assert.equal(f.loan, 900_000);
  assert.equal(f.buyerEquity, 100_000);
  assert.ok(Math.abs(f.rate - 0.0975) < 1e-12);
  assert.equal(round2(f.dscr), 1.49);
  assert.equal(f.band, "amber");
});
test("#8 zero rate has no divide-by-zero", () => {
  assert.equal(monthlyPayment(120_000, 0, 10), 1000);
});
test("#10 standby seller note counts up to 5% and adds no debt service", () => {
  const f = financing({ price: 1_000_000, sde: 300_000, sellerNote: 60_000, sellerNoteStandby: true });
  assert.equal(f.sellerCredit, 50_000);
  assert.equal(f.buyerEquity, 50_000);
  assert.equal(f.loan, 890_000);
  assert.equal(f.sellerAds, 0);
  assert.ok(f.notes.some((x) => x.includes("Only 5%")));
});
test("non-standby seller note adds debt service and does not count", () => {
  const f = financing({ price: 1_000_000, sde: 300_000, sellerNote: 100_000, sellerNoteStandby: false });
  assert.equal(f.sellerCredit, 0);
  assert.equal(f.buyerEquity, 100_000);
  assert.ok(f.sellerAds > 0);
});
test("sources and uses example from knowledge (972k loan)", () => {
  const f = financing({ price: 1_000_000, workingCapital: 50_000, closingCosts: 25_000, robsFee: 5_000, sellerNote: 54_000, sellerNoteStandby: true, sde: 300_000 });
  assert.equal(f.uses, 1_080_000);
  assert.equal(f.loan, 972_000);
  assert.equal(round2(f.monthly), 12710.87);
});
test("EBITDA path does not subtract owner salary", () => {
  const f = financing({ price: 1_000_000, ebitda: 210_000 });
  assert.equal(round2(f.dscr), 1.49);
});
test("DSCR bands", () => {
  assert.equal(dscrBand(1.6), "green");
  assert.equal(dscrBand(1.3), "amber");
  assert.equal(dscrBand(1.1), "red");
  assert.equal(dscrBand(null), "unknown");
});
test("loan above pre-qual and SBA max produce notes", () => {
  assert.ok(financing({ price: 1_500_000, sde: 500_000 }).notes.some((n) => n.includes("pre-qualification")));
  assert.ok(financing({ price: 6_000_000, sde: 2_000_000 }).notes.some((n) => n.includes("$5,000,000")));
});
