---
name: usaspending-query
description: "How to query USAspending.gov for a NAICS code and turn it into a GovCon potential rating. Use when touching the govcon function or rating."
---

# USAspending query

- Base `https://api.usaspending.gov`, no key. POST JSON.
- `POST /api/v2/search/spending_by_category/naics/` -> totals for the NAICS.
- `POST /api/v2/search/spending_by_category/awarding_agency/` -> top agencies.
- `POST /api/v2/search/spending_by_award_count/` -> `results.contracts` count.
- Filters: `time_period: [{start_date, end_date}]` (last full FY, Oct 1 - Sep 30, not before 2007-10-01), `naics_codes: {require: [code]}`, `award_type_codes: ["A","B","C","D"]`.
- SDVOSB slice: `set_aside_type_codes: ["SDVOSBC","SDVOSBS"]`. Small business: `["SBA","SBP","RSB"]`.
- Rating 0-100 (obligations 30, SDVOSB share 25, SB share 15, award count 15, agency spread 15); High >= 70, Med 40-69, Low < 40.
- Cache in Blobs `govcon-cache`, key `naics:<code>:fy<year>`, 7-day TTL.
- Tests use saved fixtures in `tests/fixtures/usaspending/`, never the live API.
