-- The sign-up trigger function should not be callable through the API (Supabase security advisor 0028/0029).
revoke execute on function public.handle_new_user() from public, anon, authenticated;
