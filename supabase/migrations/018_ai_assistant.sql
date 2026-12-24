-- =====================================================================
--  DREAMHOME — migration 018: AI assistant, daily limit per user
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires schema.sql.
--
--  * ai_usage: how many questions a user has asked today (Tashkent day).
--    Only the counter is stored: no question and no answer is kept.
--  * Only the "assistant" Edge Function (service role) reads and writes
--    it. The limit itself is in the function (secret AI_DAILY_LIMIT, 20).
-- =====================================================================

create table if not exists public.ai_usage (
  user_id  uuid not null references auth.users (id) on delete cascade,
  day      date not null,
  requests integer not null default 0 check (requests >= 0),
  primary key (user_id, day)
);

-- No policy on purpose: with RLS on, the browser can neither read nor reset the counter.
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from public, anon, authenticated;
grant select, insert, update, delete on public.ai_usage to service_role;

-- Counts one question. Returns how many are left today, or -1 when the
-- limit is already used up. One statement, so parallel requests cannot
-- slip past the limit.
create or replace function public.ai_take_request(p_user uuid, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day  date := (now() at time zone 'Asia/Tashkent')::date;
  v_used integer;
begin
  if p_limit < 1 then
    return -1;
  end if;

  insert into public.ai_usage as u (user_id, day, requests)
  values (p_user, v_day, 1)
  on conflict (user_id, day) do update
    set requests = u.requests + 1
    where u.requests < p_limit
  returning u.requests into v_used;

  if v_used is null then
    return -1;
  end if;

  -- The first question of a day clears this user's old rows.
  if v_used = 1 then
    delete from public.ai_usage where user_id = p_user and day < v_day - 7;
  end if;

  return p_limit - v_used;
end;
$$;

-- Gives the question back when the AI service itself did not answer.
create or replace function public.ai_return_request(p_user uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.ai_usage
  set requests = requests - 1
  where user_id = p_user
    and day = (now() at time zone 'Asia/Tashkent')::date
    and requests > 0;
$$;

revoke all on function public.ai_take_request(uuid, integer) from public, anon, authenticated;
revoke all on function public.ai_return_request(uuid) from public, anon, authenticated;
grant execute on function public.ai_take_request(uuid, integer) to service_role;
grant execute on function public.ai_return_request(uuid) to service_role;

notify pgrst, 'reload schema';

-- Quick check (should return one row, rls = true):
-- select relname, relrowsecurity as rls from pg_class where relname = 'ai_usage';
