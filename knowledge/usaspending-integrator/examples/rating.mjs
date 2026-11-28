// Example: turn USAspending numbers into a GovCon potential rating (0-100 -> High/Med/Low).
// Run: node knowledge/usaspending-integrator/examples/rating.mjs
import assert from "node:assert/strict";

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const logScale = (v, lo, hi, max) => v <= 0 ? 0 : clamp(((Math.log10(v) - lo) / (hi - lo)) * max, 0, max);

export function govconRating({ total, sdvosb, smallBiz, awards, topAgencyShare }) {
  const pts =
    logScale(total, 7, 10, 30) +                       // $10M..$10B -> 0..30
    clamp((sdvosb / total) / 0.10, 0, 1) * 25 +        // 10%+ SDVOSB share -> 25
    clamp((smallBiz / total) / 0.25, 0, 1) * 15 +      // 25%+ SB share -> 15
    logScale(awards, 1, 4, 15) +                       // 10..10,000 awards -> 0..15
    (topAgencyShare < 0.4 ? 15 : topAgencyShare > 0.8 ? 3 : 15 - ((topAgencyShare - 0.4) / 0.4) * 12);
  const score = Math.round(total > 0 ? pts : 0);
  return { score, band: score >= 70 ? "High" : score >= 40 ? "Med" : "Low" };
}

// Fixture A: large, many awards, healthy SDVOSB share, spread across agencies
assert.equal(govconRating({ total: 4.1e9, sdvosb: 3.0e8, smallBiz: 1.2e9, awards: 12000, topAgencyShare: 0.35 }).band, "High");
// Fixture B: niche, tiny SDVOSB share, one agency dominates
assert.equal(govconRating({ total: 2.0e7, sdvosb: 0, smallBiz: 1.0e6, awards: 40, topAgencyShare: 0.9 }).band, "Low");
// No federal spend at all
assert.equal(govconRating({ total: 0, sdvosb: 0, smallBiz: 0, awards: 0, topAgencyShare: 1 }).score, 0);
console.log("rating examples: all pass");
