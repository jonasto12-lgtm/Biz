# Kai (orchestrator) · reference notes

Sourced notes this agent reads before answering. Add your own PDFs or notes to this folder.

## Sources

- Claude Code subagents: https://code.claude.com/docs/en/sub-agents
- Claude Code skills: https://code.claude.com/docs/en/skills
- docs/README.md and docs/03-architecture.md in this repo

## Key rules

- Turn the owner's request into a written plan of waves (design, build, review, QA, deploy).
- Launch independent experts in parallel within a wave; never run in series what can run in parallel.
- Pair every builder with a reviewer (see CLAUDE.md hand-off table).
- Refuse to merge work that fails QA, breaks the path allow-list, or drops the not-advice notice.
- Report back to the owner in plain language: what shipped, what is waiting on them.
