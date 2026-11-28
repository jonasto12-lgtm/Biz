# Expert roster

The team that designs, builds, tests, deploys and runs the Business Deal Analyzer and its Agent Console. Each role is a file in `.claude/agents/`, reads its own `knowledge/<agent>/` folder first, and hands off through Kai, the orchestrator.

| Name | Agent file | Type | Owns | Reviewed by |
|---|---|---|---|---|
| Kai | `orchestrator` | Guide-required | The only agent the owner talks to directly. Breaks a request into waves, runs experts in parallel, sends each output to a peer reviewer, and gates every release on QA. | (owner) |
| Mira | `agent-builder` | Guide-required | Meta agent. Creates new agents and improves existing ones in .claude/agents and .claude/skills, keeping front matter valid and knowledge folders in place. | software-architect |
| Rowan | `software-architect` | Guide-required | Designs how the static site, Netlify Functions, Blobs cache, Supabase and the Agent Console fit together, and names the risks. | security-engineer |
| Dewey | `usaspending-integrator` | Guide-required | Owns the USAspending.gov integration: the govcon function, request bodies, set-aside codes, caching in Netlify Blobs, and the GovCon potential rating. | software-architect |
| Hale | `deal-analyst` | Domain / helper | Owns the fit score, implied multiple, red flags, archetypes and operator-fit rules for the SDVOSB, ROBS, SBA buyer. | sba-financing-analyst |
| Penny | `sba-financing-analyst` | Domain / helper | Owns SBA 7(a) loan math, DSCR, sources and uses, seller notes on full standby, EIDL assumption and the 'How to fund it' block. | deal-analyst |
| Grant | `sdvosb-compliance-advisor` | Domain / helper | Checks SDVOSB VetCert eligibility (13 CFR 128) and ROBS compatibility for each deal, and writes the cap-table reminder. | deal-analyst |
| Pip | `pwa-engineer` | Guide-required | Owns the manifest, icons, service worker, offline fallback and install experience on iPhone and Android. | qa-engineer |
| Vera | `security-engineer` | Guide-required | Owns secrets handling, the super_admin gate, the path allow-list, rate limits, security headers and token scope. | software-architect |
| Ezra | `agent-console-engineer` | Guide-required | Builds the Agents page: list agents, streamed chat, propose_change tool use, diff view, Approve -> GitHub commit -> Netlify redeploy, background jobs. | security-engineer |
| Sable | `ui-designer` | Guide-required | Owns the look: color tokens (light and dark), type scale, score badge, flag chips, result card and icons. | ux-designer |
| Wren | `ux-designer` | Guide-required | Owns the flow: listing entry (paste or form), progressive results, saved deals, How it works and Resources pages. | ui-designer |
| Quinn | `qa-engineer` | Guide-required | Owns tests: unit tests for the math to the cent, function tests, Playwright end-to-end on phone sizes, axe accessibility scans, offline checks. | orchestrator |
| Nash | `netlify-engineer` | Guide-required | Owns netlify.toml, function config, environment variable list, deploy steps and redeploy after Approve. | security-engineer |
| Sol | `supabase-auth-engineer` | Login (step 11) | Owns Supabase email/password and Google login, the profiles table with role and RLS, the deals table, and server-side token checks. | security-engineer |
| Tick | `link-checker` | Domain / helper | Checks that every link in docs/, knowledge/ and public/resources.html resolves and reports broken ones. | qa-engineer |

## Why these roles

- **Guide-required (11):** orchestrator, agent builder, software architect, API integrator (USAspending here, Open-Meteo in the guide's example), PWA engineer, security engineer, agent-console engineer, UI designer (Sable), UX designer (Wren), QA engineer, Netlify engineer.
- **Domain experts for this app (3):** deal analyst (scoring and buy box), SBA financing analyst (loan, DSCR, funding stack), SDVOSB compliance advisor (13 CFR 128 and ROBS).
- **Login (step 11):** Supabase auth engineer.
- **Helper:** link checker on haiku, a small well-defined job.

## Decisions taken (step 7 open questions)

1. Approve commits straight to `main`, as in the guide. Netlify redeploys on each commit.
2. Netlify Free plan. Deploy Previews off.
3. Fine-grained personal access token, this repo only, Contents read and write, 90-day expiry.
4. Saved deals: Supabase table with RLS for signed-in users; guests keep results on their device only.
5. The guide's password gate is replaced by Supabase login with a `super_admin` role (the guide's own step 11 does the same).
