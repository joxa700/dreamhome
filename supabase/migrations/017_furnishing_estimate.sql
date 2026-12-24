-- =====================================================================
--  DREAMHOME — migration 017: furnishing estimate ("Jihozlash smetasi")
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires 005 and 006.
--  Then: redeploy send-lead and enter the rate in Admin → Umumiy ko'rinish.
--
--  * exchange_rate: the one USD → so'm rate of the site, with its date.
--    A single row that only an admin writes. No rate is inserted here on
--    purpose: until an admin enters one, the listing page shows the home
--    and the furniture separately, without a total.
--  * leads: new type 'furnishing_estimate'. items / total_uzs have the
--    same shape as in an order; "estimate" keeps what the total was made
--    of (home price, discount, rate and its date) on the day it was sent.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. EXCHANGE RATE
-- ---------------------------------------------------------------------
create table if not exists public.exchange_rate (
  id         boolean primary key default true check (id),   -- one row at most
  usd_uzs    numeric(12, 2) not null check (usd_uzs between 1000 and 1000000),
  rate_date  date not null,
  updated_at timestamptz not null default now()
);

create or replace function public.check_exchange_rate()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.rate_date > (now() at time zone 'Asia/Tashkent')::date then
    raise exception 'the rate date is in the future' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists check_exchange_rate on public.exchange_rate;
create trigger check_exchange_rate
  before insert or update on public.exchange_rate
  for each row execute function public.check_exchange_rate();

alter table public.exchange_rate enable row level security;

revoke all on public.exchange_rate from anon, authenticated;
grant select, insert, update on public.exchange_rate to authenticated;

drop policy if exists "exchange_rate: read" on public.exchange_rate;
create policy "exchange_rate: read" on public.exchange_rate
  for select to authenticated using (true);

drop policy if exists "exchange_rate: admin insert" on public.exchange_rate;
create policy "exchange_rate: admin insert" on public.exchange_rate
  for insert to authenticated with check (public.is_admin());

drop policy if exists "exchange_rate: admin update" on public.exchange_rate;
create policy "exchange_rate: admin update" on public.exchange_rate
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 2. LEADS: a sent estimate
--    estimate: { "package": "economy" | "comfort" | "premium" | null,
--      "edited": bool, "listing_type": "sale" | "rent", "home_usd": 125000,
--      "list_total_uzs": n, "discount_uzs": n, "usd_uzs": n | null,
--      "rate_date": "2026-12-24" | null, "total_uzs": n | null, "total_usd": n | null }
--    (total_* = home + furniture; always null for a rental)
--    RLS is unchanged: the admin and the seller of the listing read it,
--    like any other lead of that listing (005). The browser cannot write
--    the new column: UPDATE is granted column by column (005 / 012).
-- ---------------------------------------------------------------------
alter table public.leads add column if not exists estimate jsonb;

alter table public.leads drop constraint if exists leads_type_check;
alter table public.leads
  add constraint leads_type_check
  check (type in ('property_inquiry', 'contact', 'sell_request', 'furniture_order', 'furnishing_estimate'));

alter table public.leads drop constraint if exists leads_estimate_complete;
alter table public.leads
  add constraint leads_estimate_complete
  check (
    case
      when type = 'furnishing_estimate'
        then coalesce(
          (property_id is not null or property_title is not null)
          and jsonb_typeof(estimate) = 'object'
          and jsonb_typeof(items) = 'array'
          and jsonb_array_length(case when jsonb_typeof(items) = 'array' then items else '[]'::jsonb end) between 1 and 50
          and total_uzs > 0,
          false)
      else estimate is null
    end
  );

notify pgrst, 'reload schema';

-- Quick check:
--   select usd_uzs, rate_date from public.exchange_rate;   -- empty until an admin enters it
--   select name, property_title, total_uzs, estimate from public.leads where type = 'furnishing_estimate';
-- =====================================================================
