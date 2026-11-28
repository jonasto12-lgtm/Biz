// Analyzer page: local math runs instantly (works offline); GovCon data arrives from /api/govcon.
import { analyzeDeal, parseListing } from "./scoring.js";
import { financing } from "./sba.js";
import { isValidNaics } from "./govcon-rating.js";
import { fmtMoney, fmtMoney2, fmtX, esc, safeUrl, local } from "./ui.js";
import { supabase, session } from "./auth.js";

const form = document.getElementById("deal-form");
const body = document.getElementById("result-body");
const empty = document.getElementById("result-empty");
const DRAFT = "dealDraft:v1";

const toNum = (v) => {
  const s = String(v ?? "").replace(/[$,%\s]/g, "");
  if (!s) return undefined;
  const m = s.match(/^(-?\d*\.?\d+)([kKmM])?$/);
  if (!m) return undefined;
  return Number(m[1]) * (/m/i.test(m[2] || "") ? 1e6 : /k/i.test(m[2] || "") ? 1e3 : 1);
};

function readForm() {
  const f = Object.fromEntries(new FormData(form).entries());
  const checks = ["florida", "assumableDebt", "realEstateHeavy", "passive", "sellerNoteStandby"];
  const d = { ...f };
  for (const k of checks) d[k] = form.elements[k].checked;
  for (const k of ["price", "revenue", "sde", "ebitda", "topCustomerPct", "operatorFitOverride", "termYears", "ownerSalary", "capexReserve", "workingCapital", "closingCosts", "robsFee", "sellerNote", "assumedDebt", "assumedDebtAnnualPayment"]) d[k] = toNum(f[k]);
  const rate = toNum(f.ratePct), eq = toNum(f.equityPctIn);
  d.rate = rate !== undefined ? rate / 100 : undefined;
  d.equityPct = eq !== undefined ? eq / 100 : undefined;
  d.naics = String(f.naics || "").trim();
  return d;
}

function writeForm(d) {
  for (const [k, v] of Object.entries(d)) {
    const el = form.elements[k];
    if (!el || v === undefined || v === null) continue;
    if (el.type === "checkbox") el.checked = Boolean(v);
    else el.value = typeof v === "number" ? v.toLocaleString("en-US") : v;
  }
}

// ---- GovCon (network) ----
let govcon = null, govconState = "idle", govconFor = "";
const gcCache = (naics) => local.get(`govcon:${naics}`);
async function loadGovcon(naics) {
  if (!isValidNaics(naics)) { govcon = null; govconState = naics ? "invalid" : "idle"; govconFor = naics; return render(); }
  if (naics === govconFor && govconState !== "error") return;
  govconFor = naics;
  govcon = gcCache(naics);
  govconState = "loading";
  render();
  try {
    const res = await fetch("/api/govcon", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ naics }) });
    const data = await res.json();
    if (naics !== govconFor) return;
    if (!res.ok) throw new Error(data.error || "unavailable");
    govcon = data;
    govconState = "ready";
    local.set(`govcon:${naics}`, data);
  } catch (e) {
    if (naics !== govconFor) return;
    govconState = govcon ? "stale" : "error";
  }
  render();
}

// ---- Rendering ----
const cls = (score) => (score >= 8 ? "good" : score >= 6 ? "warn" : "bad");
const bandCls = { green: "good", amber: "warn", red: "bad", unknown: "" };
const govCls = { High: "good", Med: "warn", Low: "bad" };

function fundIt(d, r) {
  const assumed = [];
  const wc = d.workingCapital ?? (assumed.push("working capital 5% of price"), Math.round(d.price * 0.05));
  const cc = d.closingCosts ?? (assumed.push("closing costs 3% of price"), Math.round(d.price * 0.03));
  const robs = d.robsFee ?? (assumed.push("ROBS setup about $5,000"), 5000);
  const f = financing({ ...d, workingCapital: wc, closingCosts: cc, robsFee: robs, sellerNote: d.sellerNote ?? Math.round((d.price + wc + cc + robs) * 0.05), sellerNoteStandby: d.sellerNote === undefined ? true : d.sellerNoteStandby });
  if (d.sellerNote === undefined) assumed.push("a seller note of 5% of the project on full standby");
  const rows = [
    ["ROBS equity into the C corp (your 401(k))", f.buyerEquity],
    [`Seller note${f.standby ? " on full standby" : ""}`, f.sellerNote],
    ...(f.assumedDebt ? [["Assumed EIDL or equipment debt", f.assumedDebt]] : []),
    ["SBA 7(a) loan", f.loan],
  ];
  return `
    <div class="alert" role="note">
      <h3>How to fund it</h3>
      <p>Total uses about <strong>${fmtMoney(f.uses)}</strong>: price ${fmtMoney(d.price)} + working capital ${fmtMoney(wc)} + closing ${fmtMoney(cc)} + ROBS ${fmtMoney(robs)}.</p>
      <table><caption class="sr-only">Sample sources</caption><tbody>
        ${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${fmtMoney(v)}</td></tr>`).join("")}
      </tbody></table>
      <p>Debt service about <strong>${fmtMoney(f.totalAds)}/yr</strong> at ${(f.rate * 100).toFixed(2)}% over ${f.years} years; DSCR <strong>${fmtX(f.dscr)}</strong> after a ${fmtMoney(f.ownerSalary)} salary.</p>
      <p>Close an equity gap without giving up your 51% direct control: a larger standby seller note, a HELOC or personal cash held directly, preferred or non-voting equity for a minority investor or search-fund co-investors, an earn-out, A/R factoring or PO financing for government receivables, and any SBA veteran fee relief currently offered.</p>
      <p class="muted">Assumptions: ${esc(assumed.join(", ") || "your inputs")}. Verify current SBA rules and rates with a lender.</p>
    </div>`;
}

function render() {
  const d = readForm();
  local.set(DRAFT, Object.fromEntries(new FormData(form).entries()));
  const r = analyzeDeal(d, govcon && govconFor === d.naics ? govcon : null);
  if (r.status !== "scored") { body.hidden = true; empty.hidden = false; return; }
  empty.hidden = true;
  body.hidden = false;
  const f = r.financing;
  const gcLine = !d.naics ? "Add a NAICS code to rate GovCon potential." :
    govconState === "invalid" ? "NAICS must be 2 to 6 digits." :
    govconState === "loading" && !govcon ? "Checking federal spending on USAspending.gov..." :
    govconState === "error" ? "Federal spending data is unavailable right now; scored with a neutral GovCon value." :
    govcon ? `${esc(govcon.reason)}${govcon.naicsName ? ` (${esc(govcon.naicsName)})` : ""}${govconState === "stale" || govcon.stale ? " Cached data." : ""}` : "";
  body.innerHTML = `
    <div class="score">
      <div class="badge ${cls(r.score)}" aria-hidden="true">${r.score.toFixed(1)}<small>of 10</small></div>
      <div>
        <p class="verdict">${esc(r.verdict)}</p>
        <p class="muted">Fit score ${r.score.toFixed(1)} out of 10${d.title ? ` for ${esc(d.title)}` : ""}.${safeUrl(d.url) ? ` <a href="${esc(safeUrl(d.url))}" rel="noopener noreferrer" target="_blank">Open listing</a>` : ""}</p>
      </div>
    </div>
    <ul class="chips" aria-label="Key numbers">
      <li class="chip ${r.multiple.multiple > 3.5 ? "bad" : "good"}">${fmtX(r.multiple.multiple)} ${esc(r.multiple.basis)}</li>
      <li class="chip ${bandCls[f.band]}">DSCR ${fmtX(f.dscr)} · ${esc(f.band)}</li>
      <li class="chip ${govcon ? govCls[govcon.band] : ""}">GovCon: ${govcon ? esc(govcon.band) : "not rated"}</li>
      <li class="chip">${r.robs.ok ? "ROBS fit: good" : "ROBS fit: check"}</li>
    </ul>
    ${r.flags.length ? `<h3>Red flags</h3><ul class="flags">${r.flags.map((x) => `<li><span aria-hidden="true">⚠</span><span>${esc(x.text)}</span></li>`).join("")}</ul>` : '<p class="chip good">No buy-box red flags.</p>'}
    <h3>Financing</h3>
    <table><caption class="sr-only">SBA 7(a) financing</caption><tbody>
      <tr><td>Total project (uses)</td><td class="num">${fmtMoney(f.uses)}</td></tr>
      <tr><td>Your equity (${((f.buyerEquity / f.uses) * 100).toFixed(1)}%)</td><td class="num">${fmtMoney(f.buyerEquity)}</td></tr>
      ${f.sellerNote ? `<tr><td>Seller note${f.standby ? " (full standby)" : ""}</td><td class="num">${fmtMoney(f.sellerNote)}</td></tr>` : ""}
      ${f.assumedDebt ? `<tr><td>Assumed debt</td><td class="num">${fmtMoney(f.assumedDebt)}</td></tr>` : ""}
      <tr><td>SBA 7(a) loan at ${(f.rate * 100).toFixed(2)}%, ${f.years} yrs</td><td class="num">${fmtMoney(f.loan)}</td></tr>
      <tr><td>Monthly payment</td><td class="num">${fmtMoney2(f.monthly)}</td></tr>
      <tr><td>Annual debt service</td><td class="num">${fmtMoney2(f.totalAds)}</td></tr>
      <tr><td>Cash for debt after your salary</td><td class="num">${fmtMoney(f.cashForDebt)}</td></tr>
    </tbody></table>
    ${f.notes.map((n) => `<p class="muted">${esc(n)}</p>`).join("")}
    <h3>GovCon potential</h3>
    <p>${gcLine}</p>
    ${d.archetype === "4" ? '<p class="muted">Commercial target: valued on commercial cash flow only, never on government upside. Play: SAM.gov + CAGE code, VetCert SDVOSB under your 51%+ direct ownership, GSA MAS, set-asides and simplified acquisitions.</p>' : ""}
    <h3>Operator fit</h3>
    <p>${r.parts.operator}/10, ${esc(r.operatorFit.basis)}. Archetype: ${esc(r.archetype)}.</p>
    <h3>ROBS and SDVOSB</h3>
    <p>${r.robs.ok ? "Works as a C corporation acquisition where you are an active W-2 employee." : `ROBS concerns: ${esc(r.robs.issues.join(", "))}.`}</p>
    ${r.sdvosb.show ? `<ul>${r.sdvosb.checks.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
    ${r.reallyGood ? fundIt(d, r) : ""}
    <div class="row mt"><button type="button" class="btn-primary" id="save">Save deal</button><span id="save-status" role="status" class="muted"></span></div>`;
  document.getElementById("save").onclick = () => save(d, r);
}

async function save(d, r) {
  const status = document.getElementById("save-status");
  const deal = { title: d.title || "Untitled deal", url: safeUrl(d.url) || null, inputs: d, result: { score: r.score, verdict: r.verdict, multiple: r.multiple.multiple, dscr: r.financing.dscr, flags: r.flags.map((f) => f.text), govcon: govcon ? { band: govcon.band, reason: govcon.reason } : null }, score: r.score };
  const s = await session();
  if (s) {
    const sb = await supabase();
    const { error } = await sb.from("deals").insert(deal);
    status.textContent = error ? `Could not save: ${error.message}` : "Saved to your account.";
  } else {
    const list = local.get("guestDeals", []);
    list.unshift({ ...deal, id: crypto.randomUUID(), created_at: new Date().toISOString() });
    local.set("guestDeals", list.slice(0, 50));
    status.textContent = "Saved on this device. Sign in on the Saved page to sync.";
  }
}

// ---- Wiring ----
let t;
form.addEventListener("input", (e) => {
  clearTimeout(t);
  t = setTimeout(() => { render(); if (e.target.name === "naics") loadGovcon(form.elements.naics.value.trim()); }, 150);
});
form.addEventListener("change", (e) => { if (e.target.name === "naics") loadGovcon(form.elements.naics.value.trim()); });
form.addEventListener("reset", () => setTimeout(() => { local.set(DRAFT, null); govcon = null; govconFor = ""; render(); }, 0));
document.getElementById("fill").addEventListener("click", () => {
  const p = parseListing(document.getElementById("paste").value);
  const found = Object.entries(p).filter(([, v]) => v !== undefined);
  writeForm(Object.fromEntries(found));
  document.getElementById("fill-status").textContent = found.length ? `Filled ${found.length} field${found.length > 1 ? "s" : ""}. Check them below.` : "No numbers found. Type them in below.";
  render();
  if (p.naics) loadGovcon(p.naics);
});

const draft = local.get(DRAFT);
if (draft) writeForm(draft);
render();
if (form.elements.naics.value) loadGovcon(form.elements.naics.value.trim());
