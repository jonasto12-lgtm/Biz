import test from "node:test";
import assert from "node:assert/strict";
import { govconRating, govconReason, lastFullFiscalYear, isValidNaics } from "../../public/js/govcon-rating.js";

test("high fixture bands High", () => {
  const r = govconRating({ total: 4.1e9, sdvosb: 3.0e8, smallBiz: 1.2e9, awards: 12000, topAgencyShare: 0.35 });
  assert.equal(r.band, "High");
});
test("niche fixture bands Low", () => {
  assert.equal(govconRating({ total: 2e7, sdvosb: 0, smallBiz: 1e6, awards: 40, topAgencyShare: 0.9 }).band, "Low");
});
test("mid fixture bands Med", () => {
  const r = govconRating({ total: 3e8, sdvosb: 6e6, smallBiz: 6e7, awards: 800, topAgencyShare: 0.6 });
  assert.equal(r.band, "Med", JSON.stringify(r));
});
test("zero spend is 0 Low", () => assert.deepEqual([govconRating({ total: 0 }).score, govconRating({ total: 0 }).band], [0, "Low"]));
test("reason line", () => {
  const d = { total: 4.1e9, sdvosb: 2.87e8, awards: 12000, topAgencies: [{ name: "Department of Defense" }, { name: "Department of Veterans Affairs" }] };
  assert.equal(govconReason(d, { band: "High" }, 2026), "High: $4.1B in FY2026 contracts, 7.0% SDVOSB set-aside, 12,000 awards; Department of Defense and Department of Veterans Affairs lead.");
});
test("fiscal year", () => {
  assert.deepEqual(lastFullFiscalYear(new Date("2026-11-28T00:00:00Z")), { fy: 2026, start: "2025-10-01", end: "2026-09-30" });
  assert.deepEqual(lastFullFiscalYear(new Date("2026-05-01T00:00:00Z")), { fy: 2025, start: "2024-10-01", end: "2025-09-30" });
});
test("NAICS validation", () => {
  assert.ok(isValidNaics("541512"));
  assert.ok(isValidNaics("33"));
  assert.ok(!isValidNaics("5"));
  assert.ok(!isValidNaics("54151a"));
});
