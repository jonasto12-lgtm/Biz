// SBA 7(a) loan math, sources and uses, DSCR. Pure functions: no DOM, no network.
// Source of truth: docs/01-deal-scoring.md section 5. Not legal or financial advice.

export const DEFAULTS = Object.freeze({
  primeRate: 0.07, // WSJ Prime, late Nov 2026 (verify with your lender)
  spread: 0.0275, // buyer pre-qual: Prime + 2.75%
  termYears: 10,
  equityPct: 0.10, // SBA minimum injection for a complete change of ownership
  sellerStandbyMaxPct: 0.05, // a full-standby seller note can cover up to half the injection
  ownerSalary: 90_000,
  sbaMaxLoan: 5_000_000,
  preQualLoan: 1_035_000,
  sellerNoteRate: 0.06,
  sellerNoteYears: 5,
});

const num = (v, d = 0) => (Number.isFinite(Number(v)) && v !== "" && v !== null ? Number(v) : d);

/** Monthly payment for a fully amortizing loan. */
export function monthlyPayment(loan, annualRate, years = 10) {
  const L = num(loan), n = Math.round(num(years, 10) * 12), r = num(annualRate) / 12;
  if (L <= 0 || n <= 0) return 0;
  return r === 0 ? L / n : (L * r) / (1 - (1 + r) ** -n);
}

/** Annual debt service. */
export const annualDebtService = (loan, annualRate, years = 10) => monthlyPayment(loan, annualRate, years) * 12;

export function dscrBand(dscr) {
  if (dscr === null || !Number.isFinite(dscr)) return "unknown";
  if (dscr >= 1.5) return "green";
  if (dscr >= 1.25) return "amber";
  return "red";
}

/**
 * Full financing picture for one deal.
 * @param {object} i inputs (all dollars, rates as decimals)
 */
export function financing(i = {}) {
  const price = num(i.price);
  const rate = i.rate != null && i.rate !== "" ? num(i.rate) : DEFAULTS.primeRate + DEFAULTS.spread;
  const years = num(i.termYears, DEFAULTS.termYears);
  const equityPct = i.equityPct != null && i.equityPct !== "" ? num(i.equityPct) : DEFAULTS.equityPct;

  const workingCapital = num(i.workingCapital);
  const closingCosts = num(i.closingCosts);
  const robsFee = num(i.robsFee);
  const uses = price + workingCapital + closingCosts + robsFee;

  const sellerNote = Math.max(0, num(i.sellerNote));
  const standby = Boolean(i.sellerNoteStandby);
  const assumedDebt = Math.max(0, num(i.assumedDebt));
  const assumedDebtAnnual = Math.max(0, num(i.assumedDebtAnnualPayment));

  const minInjection = equityPct * uses;
  const sellerCredit = standby ? Math.min(sellerNote, DEFAULTS.sellerStandbyMaxPct * uses) : 0;
  const buyerEquity = Math.max(minInjection - sellerCredit, num(i.buyerEquity));
  const loan = Math.max(0, uses - buyerEquity - sellerNote - assumedDebt);

  const monthly = monthlyPayment(loan, rate, years);
  const sbaAds = monthly * 12;
  const sellerAds = standby || sellerNote === 0 ? 0 : annualDebtService(sellerNote, DEFAULTS.sellerNoteRate, DEFAULTS.sellerNoteYears);
  const totalAds = sbaAds + sellerAds + assumedDebtAnnual;

  const sde = i.sde != null && i.sde !== "" ? num(i.sde) : null;
  const ebitda = i.ebitda != null && i.ebitda !== "" ? num(i.ebitda) : null;
  const ownerSalary = i.ownerSalary != null && i.ownerSalary !== "" ? num(i.ownerSalary) : DEFAULTS.ownerSalary;
  const capex = num(i.capexReserve);
  // SDE is before an owner salary; EBITDA is after a manager salary.
  const cashForDebt = sde !== null ? sde - ownerSalary - capex : ebitda !== null ? ebitda - capex : null;
  const dscr = cashForDebt !== null && totalAds > 0 ? cashForDebt / totalAds : null;

  const notes = [];
  if (loan > DEFAULTS.sbaMaxLoan) notes.push("Loan is above the SBA 7(a) maximum of $5,000,000.");
  if (loan > DEFAULTS.preQualLoan) notes.push("Loan is above your $1,035,000 pre-qualification.");
  if (sellerNote > 0 && !standby) notes.push("Seller note is not on full standby, so it does not count toward the equity injection and adds to debt service.");
  if (standby && sellerNote > sellerCredit) notes.push("Only 5% of the project can come from a standby seller note toward the injection.");

  return {
    uses, price, workingCapital, closingCosts, robsFee,
    rate, years, minInjection, sellerCredit, buyerEquity, sellerNote, standby, assumedDebt,
    loan, monthly, sbaAds, sellerAds, assumedDebtAnnual, totalAds,
    ownerSalary, cashForDebt, dscr, band: dscrBand(dscr), notes,
  };
}

export const round2 = (x) => Math.round(x * 100) / 100;
