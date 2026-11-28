import test from "node:test";
import assert from "node:assert/strict";
import { analyzeDeal, impliedMultiple, valuationScore, dscrScore, operatorFit, parseListing, WEIGHTS } from "../../public/js/scoring.js";

const ids = (r) => r.flags.map((f) => f.id);

test("weights sum to 1", () => assert.equal(Math.round(Object.values(WEIGHTS).reduce((a, b) => a + b) * 1000), 1000));
test("#4 multiple 3.33x with no 3.5x flag", () => {
  const r = analyzeDeal({ price: 1_000_000, sde: 300_000, ownerSalary: 90_000 });
  assert.equal(r.multiple.multiple.toFixed(2), "3.33");
  assert.ok(!ids(r).includes("over-multiple"));
  assert.equal(r.status, "scored");
  assert.equal(r.disclaimer, "Not legal or financial advice.");
});
test("#5 4.00x is flagged", () => {
  const r = analyzeDeal({ price: 1_200_000, sde: 300_000 });
  assert.equal(r.multiple.multiple, 4);
  assert.ok(ids(r).includes("over-multiple"));
});
test("#6 over $2M caps the score at 5", () => {
  const r = analyzeDeal({ price: 2_100_000, sde: 900_000, archetype: "3", industry: "avionics calibration", onsite: "remote", florida: true, assumableDebt: true, topCustomerPct: 5 }, { band: "High" });
  assert.ok(ids(r).includes("over-price-cap"));
  assert.ok(r.score <= 5);
  assert.equal(r.reallyGood, false);
});
test("#7 SDE under 150k caps the score at 4", () => {
  const r = analyzeDeal({ price: 300_000, sde: 120_000, archetype: "3", industry: "avionics" });
  assert.ok(ids(r).includes("sde-too-small"));
  assert.ok(r.score <= 4);
});
test("#9 missing earnings is incomplete with no score", () => {
  const r = analyzeDeal({ price: 500_000 });
  assert.equal(r.status, "incomplete");
  assert.equal(r.score, null);
  assert.equal(r.multiple.multiple, null);
});
test("strong avionics deal triggers really-good alert", () => {
  const r = analyzeDeal({ price: 1_000_000, sde: 400_000, archetype: "3", industry: "avionics test and calibration lab", onsite: "hybrid", florida: true, topCustomerPct: 12, assumableDebt: true }, { band: "High" });
  assert.ok(r.score >= 8, `score ${r.score}`);
  assert.equal(r.reallyGood, true);
});
test("both SDE and EBITDA uses the higher multiple", () => {
  const m = impliedMultiple(1_000_000, 400_000, 250_000);
  assert.equal(m.basis, "EBITDA");
  assert.equal(m.multiple, 4);
});
test("valuation and DSCR curves", () => {
  assert.equal(valuationScore(2), 10);
  assert.equal(valuationScore(3.5), 6);
  assert.equal(valuationScore(5), 0);
  assert.equal(dscrScore(1.25), 5);
  assert.equal(dscrScore(1.5), 8);
  assert.equal(dscrScore(2.5), 10);
});
test("operator fit from industry text", () => {
  assert.equal(operatorFit("Avionics repair station").score, 9);
  assert.equal(operatorFit("Commercial courier").score, 6);
  assert.equal(operatorFit("Nail salon").score, 3);
  assert.equal(operatorFit("anything", 7).score, 7);
});
test("SDVOSB cap-table check shows for GovCon archetypes", () => {
  const r = analyzeDeal({ price: 900_000, sde: 300_000, archetype: "4" });
  assert.equal(r.sdvosb.show, true);
  assert.match(r.sdvosb.checks[0], /51%/);
});
test("ROBS issues lower compatibility", () => {
  const r = analyzeDeal({ price: 900_000, sde: 300_000, realEstateHeavy: true });
  assert.equal(r.robs.ok, false);
});
test("parse BizBuySell-style text", () => {
  const p = parseListing("Asking Price: $1,250,000\nCash Flow (SDE): $412,000\nGross Revenue: $2.1M\nEBITDA: $350,000\nLocation: Tampa, FL\nNAICS: 811210");
  assert.equal(p.price, 1_250_000);
  assert.equal(p.sde, 412_000);
  assert.equal(p.revenue, 2_100_000);
  assert.equal(p.ebitda, 350_000);
  assert.equal(p.naics, "811210");
  assert.equal(p.florida, true);
});
