# Business Deal Analyzer · Research docs

Context for the team of expert agents that will design, build, test and deploy the app.

**The app:** an installable PWA on Netlify. Paste or enter a business-for-sale listing and get a buy-side verdict for an SDVOSB-eligible veteran buyer using a 401(k) ROBS and an SBA 7(a) loan: a 1-10 fit score, the implied multiple, flags for over 3.5x and over $2M, SBA payment and DSCR, and a GovCon potential rating from live USAspending.gov data. Plus an Agent Console where the owner chats with the agents and approves code changes.

> Not legal or financial advice. The app shows this notice on every result.

| # | Topic | File |
|---|---|---|
| 1 | Use case and deal scoring: SDE vs EBITDA, multiples, SDE floor, SBA 7(a) and DSCR math, seller notes, ROBS, SDVOSB, GovCon rating from USAspending | [01-deal-scoring.md](01-deal-scoring.md) |
| 2 | PWA installability on iPhone and Android, offline, when to use Capacitor | [02-pwa-installability.md](02-pwa-installability.md) |
| 3 | Architecture: static Netlify site, Functions, Blobs cache, saved deals | [03-architecture.md](03-architecture.md) |
| 4 | Agent Console: chat, propose, approve, security, long jobs | [04-agent-console-security.md](04-agent-console-security.md) |
| 5 | Testing and accessibility, with hand-calculated math checks | [05-testing-accessibility.md](05-testing-accessibility.md) |

## Key facts at a glance

- USAspending API: no key; `POST /api/v2/search/spending_by_category/naics/` and friends; SDVOSB set-aside codes `SDVOSBC`, `SDVOSBS`.
- SBA 7(a): max $5M; rate cap Prime + 3.0% for loans over $350,000; 10% equity injection for a change of ownership; a seller note can cover half of it only on full standby for the life of the loan.
- WSJ Prime 7.00% (late Nov 2026) → buyer's rate 9.75%. A $1,035,000 loan over 10 years ≈ $162,417 a year.
- SDVOSB: 51% **direct** and unconditional ownership; the veteran is the highest officer and works full time. A standard ROBS puts the stock in the plan, which may conflict with "direct". Check the cap table.
- Netlify: 60 s sync and streaming functions, 15 min background functions, Blobs for cache and job state.

## Open questions for the owner (decided in step 7)

1. Should Approve commit straight to `main` (guide default) or open a pull request?
2. Stay on Netlify's free plan?
3. Use a fine-grained GitHub token (recommended) rather than a GitHub App?
4. Should saved deals be per user (Supabase) or device-only for guests? Docs recommend Supabase for signed-in users plus device-only for guests.
