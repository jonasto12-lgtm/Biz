# Business Deal Analyzer

An installable phone app (PWA) on Netlify that gives a buy-side verdict on a business-for-sale listing for an SDVOSB-eligible veteran buyer funding equity with a 401(k) ROBS and an SBA 7(a) loan.

Paste or type a listing and get: a 1-10 fit score, the implied multiple, flags for over $2M and over 3.5x SDE/EBITDA, SDE-floor warning, SBA payment and DSCR, a funding stack for really good deals, ROBS and SDVOSB checks, and **GovCon potential** from live USAspending.gov data. An **Agent Console** lets the super admin chat with the 16 agents that built the app and approve code changes that commit to `main` and redeploy.

> **Not legal or financial advice.** The app shows this on every result.

Built with a team of Claude Code agents following "Build Any App With Your Own AI Agent Team". Research: [`docs/`](docs/README.md). Team: [`docs/expert-roster.md`](docs/expert-roster.md), [`docs/agent-brains.md`](docs/agent-brains.md), [`CLAUDE.md`](CLAUDE.md), `.claude/agents`, `.claude/skills`, `knowledge/`.

## Layout

| Path | What |
|---|---|
| `public/` | Static PWA: pages, `js/scoring.js`, `js/sba.js`, `js/govcon-rating.js` (pure math), `sw.js`, `manifest.webmanifest`, `_headers` |
| `netlify/functions/` | `govcon` (USAspending, cached in Blobs), `config`, `me`, `agents-list`, `agent-chat` (streamed), `agent-approve`, `agent-job-background`, `agent-job-status` |
| `supabase/migrations/` | `profiles` (role, RLS) and `deals` (RLS) tables |
| `supabase/manual/promote-super-admin.sql` | Make your own account super admin |
| `scripts/` | Build: bundle agents for the console; secret scan |
| `tests/` | Unit (math to the cent), function (auth, allow-list, approve), e2e (Playwright + axe, phone sizes, offline) |

## Environment variables (Netlify)

| Name | Secret? | Notes |
|---|---|---|
| `SUPABASE_URL` | no | `https://<project>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | no | starts with `sb_publishable_` |
| `ANTHROPIC_API_KEY` | **yes** | from a separate, low-spend-limit workspace at console.anthropic.com |
| `GITHUB_TOKEN` | **yes** | fine-grained token, only this repo, **Contents: Read and write**, 90-day expiry |
| `GITHUB_REPO` | no | optional, default `jonasto12-lgtm/biz` |
| `AGENT_DAILY_LIMIT` | no | optional, default 100 chat messages per day |

Tick "Contains secret values" for the two secrets. Never paste keys into chat, prompts or code.

## Deploy

1. **Supabase:** create a project. In SQL Editor run `supabase/migrations/20261128000000_profiles.sql`. Under Authentication > URL Configuration set Site URL to your Netlify address and add redirect URLs `https://<your-site>.netlify.app/**` and `http://localhost:8888/**`.
2. **Google sign-in (optional):** in Google Cloud create an OAuth web client with origins `https://<your-site>.netlify.app` and `http://localhost:8888`, redirect URI = the Supabase Google provider callback URL. Paste the client ID and secret into Supabase > Authentication > Providers > Google, enable it, and add your Gmail as a test user.
3. **Netlify:** Add new site > Import from Git > GitHub > this repo. Build command `npm run build`, publish `public` (already in `netlify.toml`). Add the environment variables above and deploy. Turn off Deploy Previews.
4. Open the site, sign in once on the Agents page, then run `supabase/manual/promote-super-admin.sql` (step 1 shows your account, step 2 promotes it). Reload Agents.
5. **Install on your phone:** iPhone: Safari > Share > Add to Home Screen. Android: Chrome > Install.

## Develop and test

```
npm install
npm test                 # unit + function tests
npm run test:e2e         # Playwright (Chromium; desktop, iPhone 13, Pixel 7), axe scans, offline
node tests/e2e/server.mjs  # local server on :8888 with fixture GovCon data
```

## Security

- Secrets only in Netlify env vars, read inside functions; the browser gets only the Supabase URL and publishable key.
- Every agent endpoint checks the Supabase token and `profiles.role = super_admin` on the server. RLS stops users from changing their role.
- Agents propose changes only through a `propose_change` tool. Proposals are stored with a hash; Approve commits exactly what you reviewed. Server-side allow-list: `public/` (not `_headers`), `docs/`, `knowledge/`, `.claude/agents/`, `.claude/skills/`, `tests/`.
- Rate limits: 30 chats per hour, 100 per day, 10 proposals per day per user.
- CSP and security headers in `public/_headers`; the build fails if anything in `public/` looks like a key.
