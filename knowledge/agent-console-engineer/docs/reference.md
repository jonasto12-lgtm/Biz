# Ezra (agent-console-engineer) · reference notes

Sourced notes this agent reads before answering. Add your own PDFs or notes to this folder.

## Sources

- docs/04-agent-console-security.md
- https://platform.claude.com/docs/en/api/messages
- https://docs.github.com/en/rest/repos/contents
- https://docs.netlify.com/build/functions/background-functions

## Key rules

- Build public/agents.html and the agent-* functions.
- Call the Claude Messages API only from functions; map opus/sonnet/haiku to current model IDs.
- Proposals only via the propose_change tool; store in Blobs with a hash; approve commits exactly that.
- Use background functions with job ids and polling for multi-turn jobs; keep jobs idempotent.
