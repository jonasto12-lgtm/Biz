# 05 · Testing and accessibility

## Test layers

| Layer | Tool | What it covers |
|---|---|---|
| Unit | Node's built-in `node --test` (no dependencies) | `scoring.js`, `sba.js`, `govcon.js` banding, path allow-list, front-matter parser |
| Function | `node --test` with `fetch` mocked | `govcon`, `deals`, agent functions: auth, role check, rate limits, allow-list, cache hit/miss |
| End to end | Playwright (Chromium, plus iPhone 13 and Pixel 7 emulation) | Analyzer flow, saved deals, console sign-in gate, offline mode, install manifest |
| Accessibility | `@axe-core/playwright` on every page | WCAG 2.2 AA violations fail the build |

## Hand-calculated examples the math must match

All amounts in dollars, rate 9.75% (Prime 7.00% + 2.75%), 120 months. Tests assert to the cent.

| # | Case | Expected |
|---|---|---|
| 1 | Loan $900,000 | monthly **11,769.32**, ADS **141,231.86** |
| 2 | Loan $1,035,000 (buyer's pre-qual) | monthly **13,534.72**, ADS **162,416.64** |
| 3 | Loan $500,000 | monthly **6,538.51**, ADS **78,462.15** |
| 4 | Price 1,000,000, SDE 300,000, salary 90,000, 10% equity | loan 900,000, DSCR **1.49** (amber), multiple **3.33x**, no 3.5x flag |
| 5 | Price 1,200,000, SDE 300,000 | multiple **4.00x** → "above 3.5x" flag |
| 6 | Price 2,100,000 | "over $2M cap" flag, score capped at 5 |
| 7 | SDE 120,000 | "likely too small" flag, score capped at 4 |
| 8 | Rate 0% edge case | payment = loan / 120 (no divide-by-zero) |
| 9 | Earnings missing | multiple "undisclosed", status "incomplete", no score |
| 10 | Seller note 60,000 on full standby on 1,000,000 uses | counts 50,000 (5%) toward injection, adds 0 to ADS |

Formula: `payment = L * r / (1 - (1 + r)^-n)`, `r = 0.0975 / 12`, `n = 120`.

GovCon banding tests use fixed USAspending fixtures (saved JSON responses) so tests never hit the network: a high fixture (large totals, 8% SDVOSB) must band High, a niche one Low.

## Security tests

- Agent functions return 401 with no token, 403 for role `user`, 200 for `super_admin`.
- Allow-list: `public/index.html` allowed; `netlify/functions/x.mjs`, `../etc`, `/abs`, `.github/workflows/a.yml`, `public/_headers` denied.
- Approve rejects an unknown or tampered proposal id.
- No response body or HTML file contains `sk-ant-` or `github_pat_`.

## Accessibility rules (WCAG 2.2 AA)

- Every input has a visible `<label>`; money inputs use `inputmode="decimal"` and show the formatted value.
- Score and flags are not color-only: each has text ("Red flag: above 3.5x") and an icon with `aria-hidden` plus text.
- Results region uses `aria-live="polite"` so screen readers hear the new score.
- Contrast at least 4.5:1 for text, 3:1 for large text and UI parts, in light and dark mode.
- Touch targets at least 24×24 CSS px (we use 44×44, Apple HIG).
- Full keyboard path: Tab order follows the form, visible focus ring, Escape closes dialogs.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`.
- The "not legal or financial advice" notice is real text on every result, not an image.

## Running

```
node --test tests/unit
npx playwright test --trace off
```

## Sources

- https://nodejs.org/api/test.html
- https://playwright.dev/docs/intro
- https://playwright.dev/docs/emulation
- https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright
- https://www.w3.org/TR/WCAG22/
- https://developer.apple.com/design/human-interface-guidelines/accessibility
