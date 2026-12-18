-- =====================================================================
-- DREAMHOME — 010: Google sign-in and email-code sign-up
--
-- Every new auth user (email + password, or Google) gets a profile:
--   full_name   email sign-up sends `full_name`; Google sends `full_name`
--               and `name`
--   avatar_url  Google sends `avatar_url` and `picture`
--   role        ALWAYS 'buyer' — any role in the metadata is ignored.
--
-- Note: production still ran an older version of this trigger that took
-- `role` from the sign-up metadata (so `seller` could be self-assigned).
-- Migration 002 is folded in here; this version replaces it.
--
-- Safe to run again.
-- =====================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  avatar text := nullif(trim(coalesce(meta ->> 'avatar_url', meta ->> 'picture')), '');
begin
  -- Only an https picture (Google's lh3.googleusercontent.com) becomes the avatar.
  if avatar is not null and avatar !~ '^https://' then
    avatar := null;
  end if;

  insert into public.profiles (id, full_name, phone, avatar_url, role)
  values (
    new.id,
    left(nullif(trim(coalesce(meta ->> 'full_name', meta ->> 'name')), ''), 120),
    nullif(trim(meta ->> 'phone'), ''),
    avatar,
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

-- Nobody can call the trigger function through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
