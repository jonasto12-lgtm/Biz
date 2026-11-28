// POST /api/govcon {naics} -> GovCon potential from USAspending.gov (no key), cached 7 days in Netlify Blobs.
import { json, error, readJson, requireMethod } from "./_lib/http.mjs";
import { store } from "./_lib/store.mjs";
import { govconRating, govconReason, lastFullFiscalYear, isValidNaics } from "../../public/js/govcon-rating.js";

const API = "https://api.usaspending.gov/api/v2";
const CONTRACTS = ["A", "B", "C", "D"];
const SDVOSB = ["SDVOSBC", "SDVOSBS"];
const SMALL_BIZ = ["SBA", "SBP", "RSB"];
const TTL_MS = 7 * 24 * 3600 * 1000;

async function post(fetchImpl, path, body) {
  const res = await fetchImpl(`${API}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`USAspending ${path} returned ${res.status}`);
  return res.json();
}

const sum = (results = []) => results.reduce((a, r) => a + (Number(r.amount) || 0), 0);

export async function fetchGovcon(naics, fetchImpl = fetch, now = new Date()) {
  const { fy, start, end } = lastFullFiscalYear(now);
  const filters = (extra = {}) => ({ time_period: [{ start_date: start, end_date: end }], naics_codes: { require: [naics] }, award_type_codes: CONTRACTS, ...extra });
  const [all, sdv, sb, count, agencies] = await Promise.all([
    post(fetchImpl, "/search/spending_by_category/naics/", { filters: filters(), category: "naics", limit: 100, page: 1 }),
    post(fetchImpl, "/search/spending_by_category/naics/", { filters: filters({ set_aside_type_codes: SDVOSB }), category: "naics", limit: 100, page: 1 }),
    post(fetchImpl, "/search/spending_by_category/naics/", { filters: filters({ set_aside_type_codes: SMALL_BIZ }), category: "naics", limit: 100, page: 1 }),
    post(fetchImpl, "/search/spending_by_award_count/", { filters: filters() }),
    post(fetchImpl, "/search/spending_by_category/awarding_agency/", { filters: filters(), category: "awarding_agency", limit: 5, page: 1 }),
  ]);
  const total = sum(all.results);
  const topAgencies = (agencies.results || []).slice(0, 5).map((a) => ({ name: a.name, amount: Number(a.amount) || 0 }));
  const d = {
    naics, fy, total,
    naicsName: all.results?.find((r) => r.code === naics)?.name || all.results?.[0]?.name || null,
    sdvosb: sum(sdv.results),
    smallBiz: sum(sb.results),
    awards: (Number(count.results?.contracts) || 0) + (Number(count.results?.idvs) || 0),
    topAgencies,
    topAgencyShare: total > 0 && topAgencies[0] ? topAgencies[0].amount / total : 1,
  };
  const rating = govconRating(d);
  return { ...d, score: rating.score, band: rating.band, parts: rating.parts, reason: govconReason(d, rating, fy), source: "USAspending.gov", fetchedAt: now.toISOString() };
}

export async function handle(req, fetchImpl = fetch) {
  const bad = requireMethod(req, "POST");
  if (bad) return bad;
  const [body, err] = await readJson(req, 2_000);
  if (err) return err;
  const naics = String(body?.naics || "").trim();
  if (!isValidNaics(naics)) return error(400, "Enter a NAICS code of 2 to 6 digits.");

  const { fy } = lastFullFiscalYear();
  const key = `naics:${naics}:fy${fy}`;
  const cache = store("govcon-cache");
  const cached = await cache.get(key, { type: "json" }).catch(() => null);
  if (cached && Date.now() - Date.parse(cached.fetchedAt) < TTL_MS) return json({ ...cached, cached: true });
  try {
    const fresh = await fetchGovcon(naics, fetchImpl);
    await cache.setJSON(key, fresh).catch(() => {});
    return json({ ...fresh, cached: false });
  } catch (e) {
    if (cached) return json({ ...cached, cached: true, stale: true });
    return error(502, "Federal spending data is unavailable right now. The score uses a neutral GovCon value.");
  }
}

export default (req) => handle(req);
export const config = { path: "/api/govcon" };
