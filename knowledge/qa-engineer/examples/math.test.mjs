// Example: node --test style test for the loan math.
// Run: node --test knowledge/qa-engineer/examples/math.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
const pmt = (L, a, n = 120) => { const r = a / 12; return r ? (L * r) / (1 - (1 + r) ** -n) : L / n; };
const c = (x) => Math.round(x * 100) / 100;

test("900k at 9.75% over 10 years", () => assert.equal(c(pmt(900_000, 0.0975)), 11769.32));
test("500k at 9.75% over 10 years", () => assert.equal(c(pmt(500_000, 0.0975) * 12), 78462.15));
test("0% edge case", () => assert.equal(pmt(120_000, 0), 1000));
