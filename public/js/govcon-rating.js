// GovCon potential rating from USAspending numbers. Pure; shared by the browser and netlify/functions/govcon.mjs.
// Method: docs/01-deal-scoring.md section 8.

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const logScale = (v, lo, hi, max) => (v > 0 ? clamp(((Math.log10(v) - lo) / (hi - lo)) * max, 0, max) : 0);

/**
 * @param {{total:number, sdvosb:number, smallBiz:number, awards:number, topAgencyShare:number}} d
 * @returns {{score:number, band:"High"|"Med"|"Low", parts:object}}
 */
export function govconRating(d) {
  const total = Math.max(0, Number(d.total) || 0);
  if (total === 0) return { score: 0, band: "Low", parts: { obligations: 0, sdvosb: 0, smallBiz: 0, awards: 0, spread: 0 } };
  const share = (x) => clamp((Number(x) || 0) / total, 0, 1);
  const top = clamp(Number(d.topAgencyShare ?? 1), 0, 1);
  const parts = {
    obligations: logScale(total, 7, 10, 30), // $10M -> 0, $10B+ -> 30
    sdvosb: clamp(share(d.sdvosb) / 0.1, 0, 1) * 25, // 10%+ SDVOSB share -> 25
    smallBiz: clamp(share(d.smallBiz) / 0.25, 0, 1) * 15, // 25%+ small-business share -> 15
    awards: logScale(Number(d.awards) || 0, 1, 4, 15), // 10 -> 0, 10,000+ -> 15
    spread: top < 0.4 ? 15 : top > 0.8 ? 3 : 15 - ((top - 0.4) / 0.4) * 12,
  };
  const score = Math.round(Object.values(parts).reduce((a, b) => a + b, 0));
  return { score, band: score >= 70 ? "High" : score >= 40 ? "Med" : "Low", parts };
}

const money = (x) =>
  x >= 1e9 ? `$${(x / 1e9).toFixed(1)}B` : x >= 1e6 ? `$${(x / 1e6).toFixed(1)}M` : `$${Math.round(x).toLocaleString("en-US")}`;

/** One-line reason naming the biggest drivers. */
export function govconReason(d, rating, fy) {
  if (!d.total) return `${rating.band}: no federal contract obligations found for this NAICS in FY${fy}.`;
  const pct = (x) => `${((x / d.total) * 100).toFixed(1)}%`;
  const agencies = (d.topAgencies || []).slice(0, 2).map((a) => a.name).filter(Boolean).join(" and ");
  return `${rating.band}: ${money(d.total)} in FY${fy} contracts, ${pct(d.sdvosb)} SDVOSB set-aside, ${(d.awards || 0).toLocaleString("en-US")} awards${agencies ? `; ${agencies} lead` : ""}.`;
}

/** Last full federal fiscal year (Oct 1 - Sep 30) as of a date. */
export function lastFullFiscalYear(now = new Date()) {
  const y = now.getUTCFullYear(), m = now.getUTCMonth() + 1;
  const fy = m >= 10 ? y : y - 1; // FY ends Sep 30 of its own year
  return { fy, start: `${fy - 1}-10-01`, end: `${fy}-09-30` };
}

export const isValidNaics = (code) => /^\d{2,6}$/.test(String(code || "").trim());
