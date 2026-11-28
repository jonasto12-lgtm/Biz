# Example: verify the caller in a Netlify Function

1. Read `Authorization: Bearer <access_token>`.
2. `GET ${SUPABASE_URL}/auth/v1/user` with headers `apikey: SUPABASE_PUBLISHABLE_KEY` and `Authorization: Bearer <token>`. 200 returns the user; 401 means reject.
3. `GET ${SUPABASE_URL}/rest/v1/profiles?id=eq.<user.id>&select=role` with the same user token (RLS lets users read only their own row).
4. Require `role === "super_admin"` for agent endpoints; any signed-in user for `/api/deals`.
