-- =====================================================================
--  DREAMHOME — migration 002: public signup creates BUYERS only
--  Run in Supabase Dashboard → SQL Editor (safe to re-run).
--
--  Any role sent in signup metadata is ignored. Seller (staff) accounts
--  are created by an admin through the "create-staff" Edge Function,
--  which promotes the new profile to 'seller' with the service role.
-- =====================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'phone'), ''),
    'buyer'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Optional: review sellers who self-registered under the old rules.
--   select p.id, u.email, p.full_name, p.created_at
--   from public.profiles p join auth.users u on u.id = p.id
--   where p.role = 'seller';
-- To demote one of them:
--   update public.profiles set role = 'buyer' where id = '<user id>';
