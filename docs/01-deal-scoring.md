# 01 · Use case and deal scoring

> Research for the Business Deal Analyzer. Everything here is decision support for one buyer profile. **It is not legal or financial advice**, and the app must say so on every result screen.

## 1. The use case

A buyer pastes or types a business-for-sale listing and gets an instant buy-side verdict.

**Inputs (from a listing):** title, link, asking price, revenue, SDE and/or EBITDA, location, industry, NAICS code, whether real estate is included, inventory, assumable debt (EIDL or equipment), seller financing offered, and whether the owner must be on site.

**Buyer profile (defaults, editable in settings):**

| Setting | Default | Where it comes from |
|---|---|---|
| Price cap | $2,000,000 (hard cap) | Buyer's buy box |
| Multiple flag | above 3.5x SDE or EBITDA | Buyer's buy box |
| SDE floor | about $150,000 | Buyer's buy box; also near the 2025 BizBuySell median cash flow of $158,950 |
| Loan | SBA 7(a), 10-year term, fully amortizing | Buyer's Guidant pre-qualification |
| Rate | WSJ Prime + 2.75% floating | Pre-qualification; must stay at or under the SBA cap of Prime + 3.0% for loans over $350,000 |
| Equity injection | 10% of project | SBA SOP 50 10 8 (via Live Oak Bank summary) |
| Equity source | 401(k) ROBS into a C corporation | IRS ROBS guidance |
| Federal angle | SDVOSB (VetCert) eligible buyer | 13 CFR Part 128 |

**Outputs:** fit score 1 to 10, implied multiple, red flags (over $2M, over 3.5x, SDE under floor), annual debt service, DSCR, a sample sources-and-uses stack, ROBS and SDVOSB checks, and a GovCon potential rating (High, Med, Low) built from live USAspending data for the listing's NAICS code.

## 2. SDE vs EBITDA

- **SDE (Seller's Discretionary Earnings)** = pre-tax net income + one owner's salary and benefits + interest + depreciation and amortization + one-time and discretionary expenses. It is the cash flow available to **one owner-operator** before paying that owner. BizBuySell uses SDE for its earnings multiples ("Sellers Discretionary Earnings (SDE) as reported ... divided by reported sales price").
- **EBITDA** = earnings before interest, taxes, depreciation and amortization, **after** a market-rate salary for the manager. Used for larger firms with a management layer.
- **Rule for the app:** use SDE when given. If only EBITDA is given, use it for the multiple but treat it as already net of a manager salary (so do not subtract the owner salary again in DSCR). If both are given, show both multiples and score on the more conservative one (the higher multiple).
- `implied_multiple = asking_price / earnings`. If earnings are missing or zero, show "undisclosed" and do not score valuation.

## 3. What multiples are normal under $2M

BizBuySell 2025 Year in Review (posted 30 Jan 2026): median sale price $350,000, median cash flow $158,950, median revenue $703,000, **average cash-flow multiple 2.61x**, average revenue multiple 0.69x, 94% sale-to-ask, 170 median days to close.

BizBuySell industry multiples (sales Q3 2021 to Q2 2026, SDE-based), selected sectors relevant to the buyer:

| Sector | Revenue multiple | Earnings (SDE) multiple | Median sale price |
|---|---|---|---|
| Service Businesses | 0.83 | 2.61 | $350,000 |
| Online and Technology | 1.09 | 3.28 | $850,000 |
| Wholesale and Distributors | 0.55 | 2.93 | $604,000 |
| Manufacturing | 0.73 | 3.04 | $726,914 |
| Transportation and Storage | 0.64 | 1.95 | $150,000 |
| Building and Construction | 0.59 | 2.65 | $750,500 |
| Health Care and Fitness | 0.75 | 2.72 | $441,162 |
| All sectors (average) | 0.67 | 2.58 | $340,000 |

BizBuySell itself warns these "should not be relied upon to value a specific business". So the app uses them only as a **context band**, and the buyer's 3.5x is the hard flag.

**Valuation sub-score (0 to 10):** 10 at or below 2.5x, falling linearly to 6 at 3.5x, and to 0 at 5.0x or above. Above 3.5x always raises a red flag.

## 4. The SDE floor

Debt service plus a living salary must fit inside SDE. With the default loan terms (section 5), each $100,000 of loan costs about **$15,690 a year** at 9.75%. A $150,000 SDE business priced at 3x ($450,000, loan $405,000) carries about $63,600 of debt service, leaving roughly $86,000 for the owner's salary, capex and taxes before any cushion. Below about $150,000 SDE that cushion vanishes, which is why the app flags it as "likely too small to support debt plus your salary".

## 5. SBA 7(a) loan and DSCR math

**Program facts (sources in section 10):**
- Max 7(a) loan: $5,000,000. Change of ownership is an allowed use.
- Max rate spreads over the base rate (Prime): $50,000 and less, +6.5%; $50,001 to $250,000, +6.0%; $250,001 to $350,000, +4.5%; **$350,001 and higher, +3.0%** (SBA Procedural Notice 5000-875051, effective 1 Mar 2026). The buyer's pre-qual at Prime + 2.75% is inside the cap.
- WSJ Prime was **7.00%** as of late November 2026 (Bankrate, updated 2026-11-24; Leader Bank history shows 7.00% effective 28 Oct 2026). Default rate in the app: **9.75%**, editable, with a "verify with your lender" note.
- Equity injection: at least **10%** for a complete change of ownership. A seller note can cover up to half of that (5% of the project) only if it is on **full standby, no payments, for the life of the loan** (SOP 50 10 8 via Live Oak Bank).
- A seller who keeps any equity must give a personal guarantee for at least two years (Live Oak summary of SOP 50 10 8).
- Term: the buyer's pre-qual is 10 years. Business acquisitions without real estate are typically 10 years. The app uses 120 months and lets the user change it.

**Formulas (implemented in one pure module, tested to the cent):**

```
r        = annual_rate / 12
n        = term_years * 12
payment  = L * r / (1 - (1 + r)^-n)          # monthly, fully amortizing
ADS      = payment * 12                      # annual debt service
uses     = price + working_capital + closing_costs + robs_setup_fee
equity   = max(0.10 * uses, user_equity)
seller_standby = min(seller_note, 0.05 * uses)   # counts toward injection only if on full standby
loan     = uses - equity - seller_note - assumed_debt
DSCR     = (SDE - owner_salary - capex_reserve) / (ADS + other_debt_service)
           # if only EBITDA is given: DSCR = (EBITDA - capex_reserve) / (ADS + other)
```

A standby seller note makes no payments, so it adds nothing to debt service. A non-standby note adds its payment to `other_debt_service`.

**DSCR thresholds:** SBA lenders commonly look for at least **1.25x** after a reasonable owner salary. App bands: green at 1.50x or more, amber 1.25x to 1.49x, red under 1.25x.

**Hand-checked example (used in tests):**
- Price $1,000,000; SDE $300,000; owner salary $90,000; no capex reserve, no working capital or fees (to keep the arithmetic clean).
- Equity 10% = $100,000; loan $900,000 at 9.75% over 120 months.
- Monthly payment **$11,769.32**; ADS **$141,231.86**.
- DSCR = (300,000 − 90,000) / 141,231.86 = **1.49x** (amber).
- Implied multiple 3.33x (under the 3.5x flag).
- The buyer's full pre-qual loan of $1,035,000 at 9.75% gives **$13,534.72 a month, $162,416.64 a year**.

## 6. ROBS checks

From the IRS ROBS compliance project page (last reviewed 17 Nov 2026):
- The buyer forms a **C corporation**, which sponsors a new qualified retirement plan. The rollover funds in that plan **buy the C corporation's stock**.
- IRS findings to warn about: prohibited transactions can disqualify the plan; **stock valuation** of the purchase; promoter fees; missing Form 1099-R on the rollover; the annual **Form 5500 is still required** for a ROBS plan; and amending the plan to stop other employees from joining "may violate the Code qualification requirements".
- **ROBS fit for a listing:** good when the deal can be an asset or stock purchase by a new C corporation where the buyer is a W-2 employee actively working in the business. Flag listings that are real-estate heavy, passive (absentee or semi-absentee investments), or need a pass-through entity.

## 7. SDVOSB (VetCert) checks, and a conflict with ROBS

From 13 CFR Part 128:
- **128.202:** service-disabled veterans must "unconditionally and directly own at least 51 percent". Ownership must be direct, "not through another business entity or trust (including an ESOP)". For a corporation, 51% of all outstanding stock and of each class of voting stock, and 51% of profit distributions.
- **128.203:** the veteran controls long-term decisions and day-to-day operations, holds the **highest officer position**, and "generally must devote full time to the business concern during its normal hours of operations".

**Conflict the app must surface:** in a standard ROBS, the retirement **plan** owns the C corporation's stock. Stock held by a plan is arguably not "directly" owned by the veteran under 128.202. If the plan holds more than 49% of the voting stock, VetCert eligibility is at risk. The app shows a "ROBS cap table check" on every GovCon or archetype-4 result: confirm the buyer holds **at least 51% of each class of voting stock directly** (for example a smaller ROBS slice plus personal cash or an SBA loan to the buyer), and confirm with a ROBS provider and a VetCert-experienced attorney. Also flag that the full-time rule means leaving his current W-2 job before applying.

## 8. GovCon potential from USAspending

**Endpoints** (no key needed; "Endpoints do not currently require any authorization"):

| Purpose | Call |
|---|---|
| Total contract obligations for a NAICS | `POST /api/v2/search/spending_by_category/naics/` |
| Top buying agencies for a NAICS | `POST /api/v2/search/spending_by_category/awarding_agency/` |
| Number of contract awards | `POST /api/v2/search/spending_by_award_count/` |
| SDVOSB slice | same calls with `set_aside_type_codes: ["SDVOSBC","SDVOSBS"]` |
| Small-business slice | same calls with `set_aside_type_codes: ["SBA","SBP","RSB"]` |
| NAICS lookup | `GET /api/v2/references/naics/` |

**Filter object** (from the official API contract, `search_filters.md`):

```json
{
  "filters": {
    "time_period": [{ "start_date": "2025-10-01", "end_date": "2026-09-30" }],
    "naics_codes": { "require": ["541512"] },
    "award_type_codes": ["A", "B", "C", "D"],
    "set_aside_type_codes": ["SDVOSBC", "SDVOSBS"]
  },
  "limit": 5,
  "page": 1
}
```

- `award_type_codes` A, B, C, D = all contract types.
- `naics_codes.require` matches by prefix ("33" covers all manufacturing).
- Earliest searchable date is 2007-10-01. Use the last full federal fiscal year (1 Oct to 30 Sep).
- Set-aside codes (from `gsdm_maps.py`, `type_set_aside_map`): `SDVOSBC` SDVOSB Set-Aside, `SDVOSBS` SDVOSB Sole Source, `SBA` Small Business Set-Aside Total, `SBP` Partial, `RSB` Reserved for Small Business, `VSA`/`VSS` Veteran set-aside and sole source, `8A`/`8AN` 8(a), `HZC`/`HZS` HUBZone.
- Response: `results[]` of `{ code, name, amount }` plus `page_metadata`. Award count returns `{ contracts, idvs, ... }`.

**Rating method (0 to 100, then banded):**

| Signal | Weight | Scoring |
|---|---|---|
| Total contract obligations in the NAICS (last FY) | 30 | log scale: $100M → 10, $1B → 20, $10B+ → 30 |
| SDVOSB set-aside share of obligations | 25 | 0% → 0, 5% → 15, 10%+ → 25 (government-wide SDVOSB goal is at least 5%, per VetCert) |
| Small-business set-aside share | 15 | 0% → 0, 25%+ → 15 |
| Number of contract awards | 15 | log scale: 100 → 5, 1,000 → 10, 10,000+ → 15 (many awards = many small entry points) |
| Agency spread (top agency share) | 15 | top agency under 40% → 15; over 80% → 3 |

Bands: **High** 70+, **Med** 40 to 69, **Low** under 40. The one-line reason names the biggest driver, for example "High: $4.1B in FY26 contracts, 7% SDVOSB set-aside, VA and DoD lead."

For commercial (archetype 4) businesses, GovCon potential is shown **separately** and never raises the price the app calls fair. Value is on commercial cash flow only.

## 9. The fit score (1 to 10)

Weighted average of sub-scores, each 0 to 10:

| Factor | Weight |
|---|---|
| Archetype fit (1 distressed govcon, 2 assumable debt, 3 mission-critical supply chain/defense/regulated, 4 GovCon-ready commercial) | 15% |
| Operator fit with buyer background (avionics/electronics test and calibration, federal IT/PM, supply chain/logistics, FDA/med-device, field service) | 15% |
| Valuation (section 3) | 15% |
| DSCR (1.0x → 0, 1.25x → 5, 1.5x → 8, 2.0x+ → 10) | 15% |
| GovCon potential / SDVOSB leverage | 10% |
| Hybrid or remote feasibility (South Florida bonus +1, distant full-time on-site −2) | 10% |
| Concentration risk (customer or agency over 30% of revenue lowers it) | 10% |
| ROBS compatibility | 5% |
| Debt-assumption potential (EIDL or equipment debt) | 5% |

**Hard rules:** price over $2M caps the score at 5 and labels it "near-miss: price". SDE under $150,000 caps it at 4. Any missing core number (price or earnings) means "incomplete" with no score.

**"Really good" alert:** score 8 or more, price under $2M, and multiple at or below 3.5x. Shows a "How to fund it" block.

## 10. Sources

- USAspending API docs: https://api.usaspending.gov/docs/endpoints and https://api.usaspending.gov/docs/intro-tutorial
- USAspending API contracts (official repo): https://github.com/fedspendingtransparency/usaspending-api, files `api_contracts/search_filters.md`, `contracts/v2/search/spending_by_category/naics.md`, `spending_by_award_count.md`, `usaspending_api/data/gsdm_maps.py`
- SBA 7(a) loans: https://www.sba.gov/funding-programs/loans/7a-loans
- SBA size standards: https://www.sba.gov/federal-contracting/contracting-guide/size-standards and table https://www.sba.gov/document/support-table-size-standards (13 CFR 121.201)
- SBA Procedural Notice 5000-875051 (rate caps, effective 1 Mar 2026): https://www.naggl.org/wp-content/uploads/2026/05/5000-875051.pdf
- SOP 50 10 8 summary (equity injection, standby seller notes): https://www.liveoak.bank/blog/navigating-the-sbas-new-sop-50-10-8
- VetCert: https://veterans.certify.sba.gov/
- 13 CFR 128.200, 128.202, 128.203: https://www.law.cornell.edu/cfr/text/13/128.202 and https://www.law.cornell.edu/cfr/text/13/128.203
- IRS ROBS: https://www.irs.gov/retirement-plans/rollovers-as-business-start-ups-compliance-project
- BizBuySell 2025 Year in Review: https://www.bizbuysell.com/blog/2025-year-in-review/
- BizBuySell industry multiples: https://www.bizbuysell.com/learning-center/industry-valuation-multiples/
- WSJ Prime: https://www.bankrate.com/rates/interest-rates/wall-street-prime-rate/ and https://www.leaderbank.com/current-prime-rate
