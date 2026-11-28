// Deal fit scoring for an SDVOSB-eligible, ROBS + SBA 7(a) buyer. Pure functions: no DOM, no network.
// Source of truth: docs/01-deal-scoring.md sections 2-4, 6, 7 and 9. Not legal or financial advice.
import { financing } from "./sba.js";

export const BUY_BOX = Object.freeze({ priceCap: 2_000_000, maxMultiple: 3.5, sdeFloor: 150_000 });

const has = (v) => v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v));
const n = (v) => Number(v);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export const ARCHETYPES = {
  "1": "Maturing or distressed government contractor",
  "2": "Assumable low-rate SBA EIDL or equipment debt",
  "3": "Mission-critical supply chain, defense or regulated operation",
  "4": "GovCon-ready commercial business",
  "": "No clear archetype",
};

// Keywords tied to the buyer's background (Navy avionics, F-35 radar test, Booz Allen IT/supply chain PM, FDA CDRH).
const HIGH_FIT = ["avionic", "calibrat", "electronic", "test lab", "test and measurement", "radar", "aerospace", "defense", "dla", "mil-spec", "government it", "federal", "govcon", "logistic", "3pl", "supply chain", "distribution", "distributor", "medical device", "fda", "regulatory", "field service", "mro", "low-voltage", "low voltage", "security integration", "scif", "program management"];
const MED_FIT = ["it ", "managed service", "msp", "cyber", "software", "courier", "freight", "trucking", "delivery", "facilities", "janitorial", "hvac", "electrical", "training", "staffing", "consult", "repair", "industrial", "medical supply", "warehouse"];

/** Operator fit 1-10 from industry text, unless the user overrides it. */
export function operatorFit(text = "", override) {
  if (has(override)) return { score: clamp(n(override), 1, 10), basis: "your rating" };
  const t = ` ${String(text).toLowerCase()} `;
  const hi = HIGH_FIT.find((k) => t.includes(k));
  if (hi) return { score: 9, basis: `matches your background ("${hi.trim()}")` };
  const med = MED_FIT.find((k) => t.includes(k));
  if (med) return { score: 6, basis: `adjacent to your background ("${med.trim()}")` };
  return { score: 3, basis: "outside your core background" };
}

export function impliedMultiple(price, sde, ebitda) {
  if (!has(price) || n(price) <= 0) return { multiple: null, basis: null };
  const ms = has(sde) && n(sde) > 0 ? n(price) / n(sde) : null;
  const me = has(ebitda) && n(ebitda) > 0 ? n(price) / n(ebitda) : null;
  if (ms === null && me === null) return { multiple: null, basis: null };
  // Score on the more conservative (higher) multiple when both exist.
  if (ms !== null && me !== null) return ms >= me ? { multiple: ms, basis: "SDE", sdeMultiple: ms, ebitdaMultiple: me } : { multiple: me, basis: "EBITDA", sdeMultiple: ms, ebitdaMultiple: me };
  return ms !== null ? { multiple: ms, basis: "SDE", sdeMultiple: ms } : { multiple: me, basis: "EBITDA", ebitdaMultiple: me };
}

/** Valuation sub-score: 10 at <=2.5x, 6 at 3.5x, 0 at >=5x. */
export function valuationScore(m) {
  if (m === null) return null;
  if (m <= 2.5) return 10;
  if (m <= 3.5) return 10 - (m - 2.5) * 4;
  if (m >= 5) return 0;
  return 6 - ((m - 3.5) / 1.5) * 6;
}

/** DSCR sub-score: 1.0x -> 0, 1.25x -> 5, 1.5x -> 8, 2.0x+ -> 10. */
export function dscrScore(d) {
  if (d === null || !Number.isFinite(d)) return null;
  if (d <= 1) return 0;
  if (d <= 1.25) return ((d - 1) / 0.25) * 5;
  if (d <= 1.5) return 5 + ((d - 1.25) / 0.25) * 3;
  if (d <= 2) return 8 + ((d - 1.5) / 0.5) * 2;
  return 10;
}

const ARCH_SCORE = { "1": 9, "2": 8, "3": 10, "4": 7, "": 3 };
const REMOTE_SCORE = { remote: 10, hybrid: 8, "onsite-local": 6, "onsite-distant": 2, "": 5 };
const GOVCON_SCORE = { High: 9, Med: 6, Low: 3 };

function concentrationScore(pct) {
  if (!has(pct)) return 6;
  const p = n(pct);
  if (p < 15) return 10;
  if (p <= 30) return 7;
  if (p <= 50) return 4;
  return 1;
}

export const WEIGHTS = Object.freeze({
  archetype: 0.15, operator: 0.15, valuation: 0.15, dscr: 0.15,
  govcon: 0.1, remote: 0.1, concentration: 0.1, robs: 0.05, debt: 0.05,
});

/**
 * Analyze one listing.
 * @param {object} d listing + options (see public/index.html form names)
 * @param {{band?:string}} [govcon] GovCon rating if known
 */
export function analyzeDeal(d = {}, govcon = null) {
  const price = has(d.price) ? n(d.price) : null;
  const sde = has(d.sde) ? n(d.sde) : null;
  const ebitda = has(d.ebitda) ? n(d.ebitda) : null;
  const mult = impliedMultiple(price, sde, ebitda);
  const fin = price !== null ? financing({ ...d, price, sde, ebitda }) : null;
  const op = operatorFit(`${d.title || ""} ${d.industry || ""}`, d.operatorFitOverride);

  const flags = [];
  if (price !== null && price > BUY_BOX.priceCap) flags.push({ id: "over-price-cap", text: "Over your $2M price cap. Shown as a near-miss." });
  if (mult.multiple !== null && mult.multiple > BUY_BOX.maxMultiple) flags.push({ id: "over-multiple", text: `Asking ${mult.multiple.toFixed(2)}x ${mult.basis}, above your 3.5x limit.` });
  if (sde !== null && sde < BUY_BOX.sdeFloor) flags.push({ id: "sde-too-small", text: "SDE under about $150k: likely too small to support debt plus your salary." });
  if (fin && fin.band === "red") flags.push({ id: "dscr-red", text: "Cash flow covers debt less than 1.25x. Lenders usually want more." });
  if (d.onsite === "onsite-distant") flags.push({ id: "onsite-distant", text: "Needs a full-time owner on site in a distant location." });
  if (has(d.topCustomerPct) && n(d.topCustomerPct) > 30) flags.push({ id: "concentration", text: `Top customer or agency is ${n(d.topCustomerPct)}% of revenue.` });

  const robsIssues = [];
  if (d.realEstateHeavy) robsIssues.push("real-estate heavy");
  if (d.passive) robsIssues.push("passive or absentee");
  const robsOk = robsIssues.length === 0;

  const isGovconish = d.archetype === "1" || d.archetype === "4" || (govcon && govcon.band === "High");
  const sdvosbChecks = [
    "Confirm you hold at least 51% of each class of voting stock directly (13 CFR 128.202). In a standard ROBS the plan owns the stock, which may not count as direct.",
    "You must be the highest officer and work full time in the business (13 CFR 128.203).",
  ];

  const complete = price !== null && mult.multiple !== null;
  let score = null, parts = null;
  if (complete) {
    parts = {
      archetype: ARCH_SCORE[d.archetype ?? ""] ?? 3,
      operator: op.score,
      valuation: valuationScore(mult.multiple),
      dscr: dscrScore(fin?.dscr ?? null) ?? 5,
      govcon: govcon?.band ? GOVCON_SCORE[govcon.band] : 5,
      remote: Math.min(10, (REMOTE_SCORE[d.onsite ?? ""] ?? 5) + (d.florida ? 1 : 0)),
      concentration: concentrationScore(d.topCustomerPct),
      robs: robsOk ? 9 : 3,
      debt: d.assumableDebt ? 9 : 5,
    };
    score = Object.entries(WEIGHTS).reduce((s, [k, w]) => s + w * parts[k], 0);
    if (price > BUY_BOX.priceCap) score = Math.min(score, 5);
    if (sde !== null && sde < BUY_BOX.sdeFloor) score = Math.min(score, 4);
    score = Math.round(clamp(score, 1, 10) * 10) / 10;
  }

  const reallyGood = complete && score >= 8 && price < BUY_BOX.priceCap && mult.multiple <= BUY_BOX.maxMultiple;
  return {
    status: complete ? "scored" : "incomplete",
    score, parts, weights: WEIGHTS,
    multiple: mult,
    flags,
    financing: fin,
    operatorFit: op,
    archetype: ARCHETYPES[d.archetype ?? ""] ?? ARCHETYPES[""],
    robs: { ok: robsOk, issues: robsIssues },
    sdvosb: { show: Boolean(isGovconish), checks: sdvosbChecks },
    reallyGood,
    verdict: !complete ? "Incomplete: price and SDE or EBITDA are needed." : reallyGood ? "Really good: pursue." : flags.some((f) => f.id === "over-price-cap" || f.id === "over-multiple") ? "Near-miss." : score >= 6.5 ? "Worth a look." : "Pass.",
    disclaimer: "Not legal or financial advice.",
  };
}

/** Pull numbers out of pasted listing text (BizBuySell-style labels). Missing values stay undefined. */
export function parseListing(text = "") {
  const t = String(text).replace(/ /g, " ");
  const money = (labels) => {
    for (const l of labels) {
      const m = t.match(new RegExp(`${l}\\s*[:\\-]?\\s*\\$?\\s*([\\d,.]+)\\s*([kKmM])?`, "i"));
      if (m) {
        let v = parseFloat(m[1].replace(/,/g, ""));
        if (!Number.isFinite(v)) continue;
        if (/m/i.test(m[2] || "")) v *= 1e6;
        else if (/k/i.test(m[2] || "")) v *= 1e3;
        return Math.round(v);
      }
    }
    return undefined;
  };
  const naics = t.match(/NAICS\s*(?:code)?\s*[:#]?\s*(\d{2,6})/i);
  const loc = t.match(/Location\s*[:\-]\s*([^\n]+)/i);
  return {
    price: money(["asking price", "price", "list price"]),
    revenue: money(["gross revenue", "revenue", "sales"]),
    sde: money(["cash flow \\(sde\\)", "cash flow", "sde", "seller'?s discretionary earnings"]),
    ebitda: money(["ebitda"]),
    naics: naics ? naics[1] : undefined,
    location: loc ? loc[1].trim() : undefined,
    florida: /\b(florida|, ?fl\b)/i.test(t) || undefined,
  };
}
