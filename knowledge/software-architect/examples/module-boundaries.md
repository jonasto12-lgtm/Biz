# Example: module boundaries

- `public/js/scoring.js`, `public/js/sba.js`: pure, no DOM, no fetch. Importable from tests and functions.
- `public/js/app.js`: DOM only; calls the pure modules and `/api/*`.
- `netlify/functions/_lib/*`: auth, allow-list, rate limit, JSON helpers.
