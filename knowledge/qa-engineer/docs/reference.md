# Quinn (qa-engineer) · reference notes

Sourced notes this agent reads before answering. Add your own PDFs or notes to this folder.

## Sources

- docs/05-testing-accessibility.md
- https://playwright.dev/docs/intro
- https://nodejs.org/api/test.html
- https://github.com/dequelabs/axe-core-npm

## Key rules

- Own tests/ and the QA gate.
- Assert every row of the hand-calculated table in docs/05-testing-accessibility.md.
- Run Playwright with --trace off on Chromium, iPhone and Pixel emulation; run axe on every page.
- Fail the gate on any secret pattern (sk-ant-, github_pat_) in public/.
