-- Business Deal Analyzer: profiles with roles, and saved deals.
-- Run once in the Supabase SQL Editor (or `supabase db push`).

-- 1. Profiles: one row per user, role defaults to 'user'.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'user' check (role in ('user', 'super_admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
-- No insert/update/delete policies: users can never change their own role.
-- Only the SQL Editor (postgres role) can promote someone. See supabase/manual/promote-super-admin.sql.

-- 2. Create a profile automatically for every new sign-up (email or Google).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill anyone who signed up before this migration.
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;

-- 3. Saved deals: each user sees only their own.
create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 200),
  url text check (url is null or char_length(url) <= 1000),
  inputs jsonb not null,
  result jsonb not null,
  score numeric(3,1),
  created_at timestamptz not null default now()
);
create index if not exists deals_user_created_idx on public.deals (user_id, created_at desc);
alter table public.deals enable row level security;

drop policy if exists "deals: read own" on public.deals;
create policy "deals: read own" on public.deals
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "deals: insert own" on public.deals;
create policy "deals: insert own" on public.deals
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "deals: delete own" on public.deals;
create policy "deals: delete own" on public.deals
  for delete to authenticated using ((select auth.uid()) = user_id);
