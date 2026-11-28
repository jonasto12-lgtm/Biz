# Example: environment variables and who may see them

| Variable | Secret | Browser may see | Why |
|---|---|---|---|
| SUPABASE_URL | no | yes | public project URL |
| SUPABASE_PUBLISHABLE_KEY | no | yes | `sb_publishable_...`, safe with RLS |
| ANTHROPIC_API_KEY | yes | **never** | spends money; separate low-limit workspace |
| GITHUB_TOKEN | yes | **never** | can write the repo; fine-grained, Contents only, 90 days |
