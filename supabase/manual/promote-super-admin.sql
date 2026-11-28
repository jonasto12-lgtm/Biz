-- Promote your own account to super_admin so you can use the Agents page.
-- Run in the Supabase SQL Editor AFTER you have signed in to the live app once.

-- Step 1: find your account.
select id, email, role, created_at from public.profiles order by created_at;

-- Step 2: promote it. Replace the email with yours, then run this line.
update public.profiles set role = 'super_admin' where email = 'you@example.com';

-- Check:
select email, role from public.profiles where role = 'super_admin';
