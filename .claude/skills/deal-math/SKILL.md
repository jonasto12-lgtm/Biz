---
name: deal-math
description: "Formulas and thresholds for scoring a small-business acquisition for an SDVOSB, ROBS, SBA 7(a) buyer. Use when computing multiples, loan payments, DSCR, sources and uses, or fit scores."
---

# Deal math

Single source of truth: `docs/01-deal-scoring.md`. Summary:

- `multiple = price / earnings` (SDE preferred; if only EBITDA, use it and do not subtract owner salary again).
- Flags: price > $2,000,000 (cap score at 5); multiple > 3.5x; SDE < $150,000 (cap score at 4).
- Loan: `r = rate/12`, `n = years*12`, `payment = L*r/(1-(1+r)^-n)`; if r = 0, `payment = L/n`. `ADS = 12*payment`.
- Default rate 9.75% (WSJ Prime 7.00% + 2.75%), 120 months, 10% equity injection.
- Seller note counts toward injection only on full standby and only up to 5% of uses; standby adds 0 to ADS.
- `DSCR = (SDE - owner_salary - capex) / (ADS + other_debt)`. Bands: >=1.50 green, 1.25-1.49 amber, <1.25 red.
- Check values: loan 900,000 -> 11,769.32/month, 141,231.86/year. Loan 1,035,000 -> 13,534.72/month.
- Round only for display (to cents); keep full precision in math.
- Always show: "Not legal or financial advice."
