---
name: team-handoffs
description: "How the agent team hands work between experts and reviewers. Use when planning or orchestrating multi-agent work."
---

# Team hand-offs

- The orchestrator (Kai) plans in waves: 1 design, 2 build (parallel), 3 peer review (parallel), 4 QA gate, 5 deploy.
- Each builder has a named reviewer (see CLAUDE.md table). A reviewer replies APPROVE or a numbered list of required changes.
- Hand-off note format: what was done, files touched, how to test, open questions.
- Nothing reaches `main` without QA (Quinn) passing and security (Vera) approving any function or header change.
- Agents read `knowledge/<agent>/` before answering.
