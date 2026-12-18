-- =====================================================================
--  DREAMHOME — migration 011: viewing requests ("Ko'rishga yozilish")
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires schema.sql (is_admin()).
--
--  * Rows are inserted only by the "send-lead" Edge Function (service
--    role: it validates, rate-limits and notifies Telegram). Browsers
--    can only read.
--  * Buyer reads their own, a seller reads requests for their own
--    listings, an admin reads all.
-- =====================================================================

create table if not exists public.viewing_requests (
  id          uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  buyer_id    uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  phone       text not null,
  date        date not null,
  time_slot   text not null check (time_slot in ('10:00', '12:00', '14:00', '16:00', '18:00')),
  comment     text,
  status      text not null default 'new' check (status in ('new', 'confirmed', 'cancelled')),
  created_at  timestamptz not null default now()
);

create index if not exists viewing_requests_buyer_idx    on public.viewing_requests (buyer_id, created_at desc);
create index if not exists viewing_requests_property_idx on public.viewing_requests (property_id, date);

alter table public.viewing_requests enable row level security;

revoke all on public.viewing_requests from anon, authenticated;
grant select on public.viewing_requests to authenticated;

drop policy if exists "viewings: buyer reads own"    on public.viewing_requests;
drop policy if exists "viewings: seller reads own"   on public.viewing_requests;
drop policy if exists "viewings: admin reads all"    on public.viewing_requests;

create policy "viewings: buyer reads own"
  on public.viewing_requests for select to authenticated
  using (buyer_id = auth.uid());

create policy "viewings: seller reads own"
  on public.viewing_requests for select to authenticated
  using (exists (
    select 1 from public.properties p
    where p.id = viewing_requests.property_id and p.seller_id = auth.uid()
  ));

create policy "viewings: admin reads all"
  on public.viewing_requests for select to authenticated
  using (public.is_admin());
