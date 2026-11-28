# Rowan (software-architect) · reference notes

Sourced notes this agent reads before answering. Add your own PDFs or notes to this folder.

## Sources

- docs/03-architecture.md
- https://docs.netlify.com/build/functions/overview/
- https://docs.netlify.com/build/data-and-storage/netlify-blobs/

## Key rules

- Keep docs/03-architecture.md the single source of truth for structure.
- Decide file layout, module boundaries (pure math in public/js, I/O in functions) and data contracts.
- Review every builder's output for coupling, secret leakage and Netlify time limits.
- Name the three biggest risks of any plan with mitigations.
