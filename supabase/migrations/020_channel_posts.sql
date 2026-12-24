-- =====================================================================
--  DREAMHOME — migration 020: approved listings go to the Telegram channel
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires 004.
--
--  * channel_posts: one row per listing that was sent (or tried). A listing
--    without a row was never sent: everything approved before this migration
--    stays that way until an admin presses the button.
--      sending  the function is talking to Telegram right now
--      sent     it is in the channel; it is never sent again
--      failed   Telegram refused it (error = the reason code)
--      unsure   Telegram did not answer in time, so the post may be there
--  * A separate table, not a column of properties: a seller can edit their
--    own properties row, but has no access to this table at all.
--  * Admins read it. Only the "post-to-channel" Edge Function (service
--    role) writes it.
-- =====================================================================

create table if not exists public.channel_posts (
  property_id uuid primary key references public.properties (id) on delete cascade,
  status      text not null check (status in ('sending', 'sent', 'failed', 'unsure')),
  error       text,
  message_id  bigint,
  updated_at  timestamptz not null default now()
);

alter table public.channel_posts enable row level security;
revoke all on public.channel_posts from public, anon, authenticated;
grant select on public.channel_posts to authenticated;
grant select, insert, update, delete on public.channel_posts to service_role;

drop policy if exists "channel_posts: admin read" on public.channel_posts;
create policy "channel_posts: admin read" on public.channel_posts
  for select to authenticated
  using (public.is_admin());

-- Takes the right to send one listing. Returns
--   claimed  the caller may send it now
--   sent     already in the channel
--   busy     another request is sending it
--   unsure   an earlier try got no answer: only p_force sends it again
-- One statement decides, so two clicks at once cannot both get 'claimed'.
-- 'sending' older than 3 minutes means the function died half way (it gives
-- up on Telegram much sooner), which is the same as 'unsure'.
create or replace function public.claim_channel_post(p_property uuid, p_force boolean default false)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stale constant interval := interval '3 minutes';
  v_row public.channel_posts;
begin
  insert into public.channel_posts as c (property_id, status)
  values (p_property, 'sending')
  on conflict (property_id) do update
    set status = 'sending', error = null, updated_at = now()
    where c.status = 'failed'
       or (p_force and (c.status = 'unsure' or (c.status = 'sending' and c.updated_at < now() - v_stale)));
  if found then
    return 'claimed';
  end if;

  select * into v_row from public.channel_posts where property_id = p_property;
  if v_row.status = 'sending' then
    return case when v_row.updated_at < now() - v_stale then 'unsure' else 'busy' end;
  end if;
  return v_row.status;
end;
$$;

revoke all on function public.claim_channel_post(uuid, boolean) from public, anon, authenticated;
grant execute on function public.claim_channel_post(uuid, boolean) to service_role;

notify pgrst, 'reload schema';

-- Quick check (one row, rls = true):
-- select relname, relrowsecurity as rls from pg_class where relname = 'channel_posts';
