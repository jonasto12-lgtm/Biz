# 04 · Agent Console: design, security and long jobs

## What it does

A page in the deployed app (`/agents.html`) that:

1. **Lists every agent** in `.claude/agents/*.md` with its name, model and personality (parsed from the YAML front matter and a `personality:` line).
2. **Chats with any agent.** The browser sends the message to a Netlify Function, which calls the Claude Messages API with that agent's file as the system prompt plus its knowledge notes. The reply streams back.
3. **Lets an agent propose a code change.** The agent returns a structured proposal (path, new content, summary). The console shows a diff.
4. **Commits only after the user clicks Approve.** The approve function writes the file to GitHub through the Contents API. The push to `main` triggers a Netlify redeploy.

## Claude API

- `POST https://api.anthropic.com/v1/messages` with headers `x-api-key`, `anthropic-version: 2023-06-01`, `content-type: application/json`.
- Body: `model`, `max_tokens`, `system`, `messages`, optional `stream: true` and `tools`.
- Current model IDs (models overview page): `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. Each agent's `model:` (opus, sonnet, haiku) maps to one of these in a small table in the function.
- **Proposals use tool use:** the function offers one tool, `propose_change({ path, content, summary })`. Only a tool call counts as a proposal, so free text can never trigger a commit.
- **Streaming:** `agent-chat` returns a `ReadableStream` body so the reply appears word by word and stays inside the 60-second streaming limit.

## GitHub commit on Approve

From the GitHub REST docs:

- `PUT /repos/{owner}/{repo}/contents/{path}` with `message` (required), `content` (required, Base64), and `sha` (**required when updating** an existing file; fetch it first with `GET` on the same path). Optional `branch` (we use `main`).
- Status codes 200 (updated), 201 (created), 409 (sha conflict), 422 (validation).
- Token: a **fine-grained personal access token**, "Only select repositories" → this one repo, permission **Contents: Read and write**. Nothing else. Expiry 90 days (GitHub allows 1 to 366 days).

## Security rules, ranked

1. **No secrets in the browser.** `ANTHROPIC_API_KEY` and `GITHUB_TOKEN` exist only as Netlify environment variables marked "Contains secret values", read with `process.env` inside functions. The browser only ever sees the Supabase URL and publishable key.
2. **Only a super admin can use the console.** Every agent function verifies the Supabase access token (`Authorization: Bearer`), loads the caller's `profiles.role`, and rejects anything but `super_admin` with 403. RLS stops users from changing their own role. (The guide's original password gate is replaced by this stronger login check; a shared password can leak and cannot be tied to a person.)
3. **Two-step commit.** `agent-propose` stores the proposal in Netlify Blobs under a random id with a content hash. `agent-approve` only accepts that id, re-checks the hash, and commits exactly what the user saw. The browser cannot send arbitrary content to commit.
4. **Path allow-list.** Agents may change only: `public/**` (except `public/_headers`), `docs/**`, `knowledge/**`, `.claude/agents/**`, `.claude/skills/**`, `tests/**`. Always denied: `netlify/functions/**`, `netlify.toml`, `public/_headers`, `supabase/**`, `.github/**`, `package.json`, any path with `..`, absolute paths, or dotfiles outside `.claude/`. The check runs on the server, on normalized paths, at both propose and approve.
5. **Fine-grained token for one repo**, Contents read/write only, no Workflows permission (so agents cannot change CI), 90-day expiry with a calendar reminder to rotate.
6. **Rate limits.** Per user: 30 chat messages per hour and `AGENT_DAILY_LIMIT` (default 100) per day; 10 proposals per day. Counters live in Netlify Blobs. Also cap `max_tokens` per call and set a **monthly spend limit** on a separate Anthropic workspace.
7. **Size limits.** Reject chat input over 8,000 characters and proposals over 200 KB per file.
8. **Security headers** in `public/_headers`: `Content-Security-Policy` (scripts from self and the Supabase CDN only; `connect-src` self and the Supabase host), `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-Content-Type-Options: nosniff`. Note that `_headers` rules do not apply to function responses, so functions set their own headers.
9. **Audit trail.** Each commit message names the agent and the approver: `agent(<name>): <summary> — approved by <email>`.
10. **Prompt-injection hygiene.** Listing text and USAspending data are data, not instructions; agents are told so in their system prompts, and nothing an agent writes reaches GitHub without a human Approve.

## Long agent jobs within Netlify's time limits

| Job | Approach |
|---|---|
| Normal chat reply | Streaming function (60 s, 20 MB). Keep `max_tokens` moderate. |
| A proposal that needs several model turns (read files, then write) | **Background function** (`agent-job-background`, up to 15 minutes). The browser gets `202` and a job id, then polls `/api/agent-job-status?id=` every 3 seconds. The job writes progress and the final proposal to Netlify Blobs. |
| Anything longer | Split into steps the user triggers one by one; never chain background functions silently. |

Background functions retry on failure after 1 and 2 minutes, so the job must be **idempotent**: it checks Blobs for an existing result with that job id before calling the model again.

## Sources

- https://platform.claude.com/docs/en/api/messages
- https://platform.claude.com/docs/en/models/overview
- https://docs.github.com/en/rest/repos/contents
- https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- https://docs.netlify.com/build/functions/background-functions
- https://docs.netlify.com/build/functions/api
- https://docs.netlify.com/build/environment-variables/overview/
- https://owasp.org/www-project-top-10-for-large-language-model-applications/
