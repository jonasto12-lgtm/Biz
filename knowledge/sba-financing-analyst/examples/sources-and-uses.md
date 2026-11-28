# Example: sources and uses for a $1,000,000 deal

Assumptions: price $1,000,000; working capital $50,000; closing costs $25,000; ROBS setup about $5,000 (verify with the provider). Rate 9.75%, 10 years. Not legal or financial advice.

| Uses | $ |
|---|---|
| Purchase price | 1,000,000 |
| Working capital | 50,000 |
| Closing costs | 25,000 |
| ROBS setup | 5,000 |
| **Total uses** | **1,080,000** |

| Sources | $ | Notes |
|---|---|---|
| ROBS equity (C corp stock) | 54,000 | 5% of uses |
| Seller note, full standby | 54,000 | 5% of uses; counts toward the 10% injection only because it is on full standby for the life of the loan |
| SBA 7(a) loan | 972,000 | 90% |
| **Total sources** | **1,080,000** | |

Debt service: $972,000 at 9.75% over 120 months = **$12,710.87 a month, $152,530.41 a year** (checked in `loan-payment.mjs`). The standby note adds nothing while the SBA loan is outstanding.

SDVOSB caution: if ROBS equity is the only equity, the retirement plan owns the C corp stock. See `knowledge/sdvosb-compliance-advisor/examples/cap-table-cases.md`.
