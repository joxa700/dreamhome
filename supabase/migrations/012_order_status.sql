-- =====================================================================
--  DREAMHOME — migration 012: order status and "Mening buyurtmalarim"
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires 005, 006 and 008.
--
--  * leads.user_id: who placed the order (written by "send-lead" from the
--    caller's JWT, never taken from the browser). Orders saved before this
--    migration have no owner: only the admin sees them.
--  * leads.order_status: accepted → assembling → on_the_way → delivered,
--    or cancelled. Only furniture orders have one; the other leads keep
--    their own "status" (new / contacted / closed).
--  * RLS: a user reads their own orders; only an admin changes the status.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. COLUMNS
-- ---------------------------------------------------------------------
alter table public.leads add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.leads add column if not exists order_status text;

-- Orders that already exist: a closed one was delivered, the rest are accepted.
update public.leads
set order_status = case when status = 'closed' then 'delivered' else 'accepted' end
where type = 'furniture_order' and order_status is null;

alter table public.leads drop constraint if exists leads_order_status_check;
alter table public.leads
  add constraint leads_order_status_check
  check (
    case
      when type = 'furniture_order'
        then coalesce(order_status in ('accepted', 'assembling', 'on_the_way', 'delivered', 'cancelled'), false)
      else order_status is null
    end
  );

create index if not exists leads_user_idx on public.leads (user_id, created_at desc) where user_id is not null;

-- ---------------------------------------------------------------------
-- 2. A NEW ORDER STARTS AS "accepted"
--    (also when an older send-lead, unaware of the column, inserts it)
-- ---------------------------------------------------------------------
create or replace function public.set_order_status()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.type = 'furniture_order' then
    new.order_status := coalesce(new.order_status, 'accepted');
  else
    new.order_status := null;
  end if;
  return new;
end;
$$;

drop trigger if exists set_order_status on public.leads;
create trigger set_order_status
  before insert on public.leads
  for each row execute function public.set_order_status();

-- ---------------------------------------------------------------------
-- 3. WHAT MAY CHANGE
--    Same rule as 005 / 006 / 008 (the contents never change), plus: the
--    owner is fixed and order_status moves only for an admin.
-- ---------------------------------------------------------------------
create or replace function public.protect_lead_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();

  if auth.uid() is null then
    return new;
  end if;

  new.id             := old.id;
  new.property_id    := old.property_id;
  new.property_title := old.property_title;
  new.type           := old.type;
  new.name           := old.name;
  new.phone          := old.phone;
  new.message        := old.message;
  new.items          := old.items;
  new.total_uzs      := old.total_uzs;
  new.address        := old.address;
  -- Deleting an account clears user_id through the foreign key.
  if new.user_id is not null then
    new.user_id := old.user_id;
  end if;
  new.created_at     := old.created_at;

  if new.order_status is distinct from old.order_status and not public.is_admin() then
    raise exception 'only an admin may change the order status' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- user_id has no UPDATE grant, so the browser cannot touch it at all.
grant update (order_status) on public.leads to authenticated;

-- ---------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY
--    The admin already reads and updates every lead (005). A buyer gets
--    SELECT on their own orders and no UPDATE policy.
-- ---------------------------------------------------------------------
drop policy if exists "leads: buyer reads own orders" on public.leads;
create policy "leads: buyer reads own orders" on public.leads
  for select to authenticated
  using (type = 'furniture_order' and user_id = auth.uid());

-- The API sees the new columns at once.
notify pgrst, 'reload schema';

-- Quick check:
--   select id, name, user_id, order_status from public.leads where type = 'furniture_order' order by created_at desc;
-- =====================================================================
