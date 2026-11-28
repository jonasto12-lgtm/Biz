# Sol (supabase-auth-engineer) · reference notes

Sourced notes this agent reads before answering. Add your own PDFs or notes to this folder.

## Sources

- https://supabase.com/docs/guides/auth
- https://supabase.com/docs/guides/auth/social-login/auth-google
- https://supabase.com/docs/guides/database/postgres/row-level-security

## Key rules

- Own supabase/migrations and supabase/manual/promote-super-admin.sql.
- Create profiles(role default 'user') with RLS so users cannot change their own role.
- Create deals with RLS user_id = auth.uid().
- Use only the project URL and publishable key in the browser.
