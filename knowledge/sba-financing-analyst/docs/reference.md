# Penny (sba-financing-analyst) · reference notes

Sourced notes this agent reads before answering. Add your own PDFs or notes to this folder.

## Sources

- https://www.sba.gov/funding-programs/loans/7a-loans
- SBA Procedural Notice 5000-875051: https://www.naggl.org/wp-content/uploads/2026/05/5000-875051.pdf
- https://www.liveoak.bank/blog/navigating-the-sbas-new-sop-50-10-8
- https://www.bankrate.com/rates/interest-rates/wall-street-prime-rate/

## Key rules

- Own public/js/sba.js and its tests; match the hand-calculated table in docs/05-testing-accessibility.md to the cent.
- Default rate WSJ Prime 7.00% + 2.75% = 9.75%, 120 months, 10% equity injection; all editable.
- Count a seller note toward the injection only on full standby and only up to 5% of the project.
- DSCR bands: 1.50x+ green, 1.25-1.49x amber, under 1.25x red.
- Every user-facing result must carry the notice: "Not legal or financial advice."
