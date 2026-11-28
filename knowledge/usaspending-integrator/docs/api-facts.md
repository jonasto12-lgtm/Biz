# USAspending API facts (sourced)

- "Endpoints do not currently require any authorization." (https://api.usaspending.gov/docs/endpoints). V2 is current; V1 deprecated.
- Status codes: 200 success, 400 malformed, 500 server error.
- `POST /api/v2/search/spending_by_category/naics/` body: `filters` (required), `limit`, `page`, `spending_level` (`transactions` default, `awards`, `subawards`). Response: `category`, `results[] {id, name, code, amount, total_outlays, year_retired}`, `page_metadata {page, next, previous, hasNext, hasPrevious}`, `messages[]`. (api_contracts/contracts/v2/search/spending_by_category/naics.md)
- `POST /api/v2/search/spending_by_award_count/` returns `results {grants, loans, contracts, direct_payments, other, idvs}`.
- Filters (api_contracts/search_filters.md): `time_period[] {start_date, end_date}` earliest 2007-10-01; `naics_codes {require[], exclude[]}` prefix match; `award_type_codes` contracts = A, B, C, D; `set_aside_type_codes[]`.
- Set-aside codes (usaspending_api/data/gsdm_maps.py `type_set_aside_map`): NONE, SBA (SB total), SBP (SB partial), 8A, 8AN, HZC, HZS, SDVOSBC (SDVOSB set-aside), SDVOSBS (SDVOSB sole source), VSA, VSS, WOSB, EDWOSB, RSB (reserved for SB), ESB, VSB.
- `GET /api/v2/references/naics/` returns `{results: [{naics, naics_description, year_retired, count}]}` (24 top-level sectors).
- CORS and rate limits are not documented, so call from a function and cache.
