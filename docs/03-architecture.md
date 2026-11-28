# 03 · Architecture: static Netlify site plus Netlify Functions

## Overview

```
Phone / browser (installed PWA)
 ├─ public/                     static site, no build step needed
 │   ├─ index.html              Analyzer (enter or paste a listing)
 │   ├─ deals.html              Saved deals (signed in)
 │   ├─ agents.html             Agent Console (super_admin only)
 │   ├─ how-it-works.html, resources.html
 │   ├─ js/scoring.js           pure functions: multiple, fit score, flags
 │   ├─ js/sba.js               pure functions: payment, ADS, DSCR, sources and uses
 │   ├─ js/govcon.js            calls /api/govcon, bands the rating
 │   ├─ js/auth.js              Supabase client (URL + publishable key only)
 │   ├─ sw.js, manifest.webmanifest, _headers
 │
 └─ fetch /api/* ──▶ Netlify Functions (netlify/functions/, Node, modern syntax)
        ├─ govcon.mjs           POST: NAICS → USAspending (3–5 calls) → cached summary
        ├─ config.mjs, me.mjs   public Supabase settings; caller's role
        ├─ agents-list.mjs      GET: parse .claude/agents/*.md front matter
        ├─ agent-chat.mjs       POST: streamed Claude Messages API reply
        ├─ agent-propose.mjs    POST: agent returns a diff for allow-listed paths
        ├─ agent-approve.mjs    POST: commit approved diff via GitHub Contents API
        └─ agent-job-background.mjs   long agent jobs (up to 15 min)
              │
              ├─▶ api.usaspending.gov (no key)
              ├─▶ api.anthropic.com (ANTHROPIC_API_KEY, server only)
              ├─▶ api.github.com (GITHUB_TOKEN, fine-grained, this repo only)
              ├─▶ Netlify Blobs (govcon cache, job status, rate-limit counters)
              └─▶ Supabase (auth + profiles + deals tables, RLS)
```

## Why this shape

- The **scoring and loan math run in the browser** as pure ES modules. They work offline, are instant, and are easy to unit test against hand calculations. The same modules are imported by functions if a server check is ever needed.
- **USAspending is called from a function, not the browser.** CORS is not documented for the API, and a function lets us cache, combine several POSTs into one response, and protect the API from bursts.
- Secrets live only in Netlify environment variables, read with `process.env` inside functions. Variables declared in `netlify.toml` are **not** available to functions, so secrets are set in the Netlify UI with "Contains secret values".

## Netlify facts that shape the design

From the Netlify docs (configuration "Default values" table and functions API):

| Limit | Value |
|---|---|
| Synchronous function execution | 60 seconds |
| Background function execution | 15 minutes (client gets `202` at once; retries after 1 and 2 minutes on failure) |
| Streaming response | 60 seconds, up to 20 MB |
| Buffered request/response payload | 6 MB |
| Background request payload | 256 KB |
| Default functions directory | `netlify/functions` |

Function syntax:

```js
export default async (req, context) => new Response(JSON.stringify(data), {
  headers: { "content-type": "application/json" }
});
export const config = { path: "/api/govcon", method: "POST" };
```

Background functions set `background: true` in `config` (or the `-background` file suffix) and cannot stream.

## Caching USAspending results

- Store: Netlify Blobs, `getStore("govcon-cache")`. In functions, `siteID` and token are automatic.
- Key: `naics:<code>:fy<year>`. Value: `{ totals, sdvosbShare, sbShare, awardCount, topAgencies, rating, reason, fetchedAt }` via `setJSON`.
- TTL: 7 days (federal data updates daily but the rating barely moves). On a cache hit older than 7 days, refetch; if USAspending fails, return the stale value with `stale: true`.
- Blobs are eventually consistent (propagation within 60 seconds) and last write wins; that is fine for a cache.
- Browser side: the service worker keeps the last response per NAICS for offline use.

## Saving a user's analyzed deals

Two options were compared:

| Option | Pros | Cons |
|---|---|---|
| Supabase `deals` table with RLS (`user_id = auth.uid()`) | Real per-user privacy, works across devices, same login as the Agent Console | Needs the Supabase project (already required for login) |
| Netlify Blobs keyed by user id | No extra schema | We would have to enforce ownership ourselves in every function |

**Decision: Supabase `deals` table** with row-level security, read and written straight from the browser with supabase-js (RLS is the guard, so no extra function is needed). Columns: `id`, `user_id`, `title`, `url`, `inputs jsonb`, `result jsonb`, `score`, `created_at`. Guests can analyze without saving; results stay in `localStorage` on that device only.

## Data flow for one analysis

1. User enters price, revenue, SDE/EBITDA, NAICS and options.
2. `scoring.js` and `sba.js` compute the multiple, flags, ADS, DSCR and a provisional score instantly.
3. `govcon.js` POSTs `{ naics }` to `/api/govcon`; the function returns the cached or fresh rating.
4. The score updates with the GovCon factor; the result card shows the "not legal or financial advice" notice.
5. If signed in, "Save deal" inserts into the Supabase `deals` table with the user's session; RLS only allows rows where `user_id = auth.uid()`. Guests save to this device only.

## Environment variables

| Name | Secret? | Used by |
|---|---|---|
| `SUPABASE_URL` | no | browser + functions |
| `SUPABASE_PUBLISHABLE_KEY` | no (`sb_publishable_...`) | browser + functions |
| `ANTHROPIC_API_KEY` | **yes** | agent functions only |
| `GITHUB_TOKEN` | **yes** (fine-grained) | agent-approve only |
| `GITHUB_REPO` | no | `jonasto12-lgtm/biz` |
| `AGENT_DAILY_LIMIT` | no | rate limiting |

## Sources

- https://docs.netlify.com/build/functions/overview/
- https://docs.netlify.com/build/functions/configuration
- https://docs.netlify.com/build/functions/background-functions
- https://docs.netlify.com/build/functions/api
- https://docs.netlify.com/build/functions/environment-variables
- https://docs.netlify.com/build/environment-variables/overview/
- https://docs.netlify.com/build/data-and-storage/netlify-blobs/
- https://docs.netlify.com/manage/routing/headers/
- https://api.usaspending.gov/docs/endpoints
