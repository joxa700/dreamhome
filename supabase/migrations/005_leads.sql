-- =====================================================================
--  DREAMHOME — migration 005: leads (zayavkalar) → Telegram
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires schema.sql and 004.
--
--  * leads get a type, a workflow status and a snapshot of the listing
--    title (the listing may be renamed or deleted later).
--  * Nobody inserts from the browser any more: the public "send-lead"
--    Edge Function validates, rate-limits and inserts with the service
--    role, then notifies Telegram.
--  * Admin reads / updates every lead; a seller reads / updates the leads
--    of their own listings. Only "status" can be changed.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. NEW COLUMNS
-- ---------------------------------------------------------------------
alter table public.leads add column if not exists type           text not null default 'property_inquiry';
alter table public.leads add column if not exists status         text not null default 'new';
alter table public.leads add column if not exists property_title text;
alter table public.leads add column if not exists updated_at     timestamptz not null default now();

alter table public.leads drop constraint if exists leads_type_check;
alter table public.leads
  add constraint leads_type_check
  check (type in ('property_inquiry', 'contact', 'sell_request'));

alter table public.leads drop constraint if exists leads_status_check;
alter table public.leads
  add constraint leads_status_check
  check (status in ('new', 'contacted', 'closed'));

-- Old rows written before this migration: remember the listing title;
-- rows that never had a listing become general contact requests.
update public.leads l
set property_title = p.title
from public.properties p
where l.property_id = p.id and l.property_title is null;

update public.leads
set type = 'contact'
where type = 'property_inquiry' and property_id is null and property_title is null;

-- A question about a listing always names the listing (at insert time;
-- the title snapshot survives when the listing is deleted later).
alter table public.leads drop constraint if exists leads_inquiry_has_property;
alter table public.leads
  add constraint leads_inquiry_has_property
  check (type <> 'property_inquiry' or property_id is not null or property_title is not null);

create index if not exists leads_status_idx on public.leads (status, created_at desc);
create index if not exists leads_phone_idx  on public.leads (phone, created_at desc);   -- spam window

-- ---------------------------------------------------------------------
-- 2. updated_at + only "status" may change for non-service callers
-- ---------------------------------------------------------------------
create or replace function public.protect_lead_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();

  -- Service role / SQL editor: no limits.
  if auth.uid() is null then
    return new;
  end if;

  -- Sellers and admins only move the lead through its workflow.
  new.id             := old.id;
  new.property_id    := old.property_id;
  new.property_title := old.property_title;
  new.type           := old.type;
  new.name           := old.name;
  new.phone          := old.phone;
  new.message        := old.message;
  new.created_at     := old.created_at;
  return new;
end;
$$;

drop trigger if exists protect_lead_fields on public.leads;
create trigger protect_lead_fields
  before update on public.leads
  for each row execute function public.protect_lead_fields();

-- ---------------------------------------------------------------------
-- 3. GRANTS — no direct inserts from the browser
-- ---------------------------------------------------------------------
revoke insert on public.leads from anon, authenticated;
revoke update on public.leads from anon, authenticated;
grant select, delete      on public.leads to authenticated;
grant update (status)     on public.leads to authenticated;

-- ---------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.leads enable row level security;

drop policy if exists "leads: anyone insert"        on public.leads;
drop policy if exists "leads: seller or admin read" on public.leads;
drop policy if exists "leads: seller or admin update" on public.leads;
drop policy if exists "leads: admin delete"         on public.leads;

-- (no insert policy: only the service role, which bypasses RLS, inserts)

create policy "leads: seller or admin read" on public.leads
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.seller_id = auth.uid()
    )
  );

create policy "leads: seller or admin update" on public.leads
  for update to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.seller_id = auth.uid()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.seller_id = auth.uid()
    )
  );

create policy "leads: admin delete" on public.leads
  for delete to authenticated
  using (public.is_admin());
