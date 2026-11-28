---
name: netlify-functions
description: "Conventions for Netlify Functions in this repo. Use when writing or reviewing anything in netlify/functions."
---

# Netlify Functions conventions

- Modern syntax: `export default async (req, context) => Response`; `export const config = { path: "/api/..." }`.
- Limits: 60 s sync and streaming (20 MB stream), 15 min background (`background: true`, no streaming, 256 KB payload), 6 MB buffered payload.
- Secrets via `process.env` only; set in the Netlify UI with "Contains secret values". Never in netlify.toml.
- Shared helpers in `netlify/functions/_lib/` (auth, allowlist, rate limit, json response).
- Every function: validate method, parse JSON safely, cap input size, return JSON errors with status codes.
- `_headers` does not apply to function responses: set `content-type` and `cache-control` yourself.
- Blobs: `import { getStore } from "@netlify/blobs"`; eventual consistency (60 s); last write wins.
