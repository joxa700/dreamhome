-- =====================================================================
--  DREAMHOME — migration 008: DREAMHOME Interior phase 3 (cart + checkout)
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires 005 and 006.
--
--  * furniture_products.variant_material: the GLB material a colour
--    variant recolours (null = the largest material of the model).
--  * leads.address: the delivery address of a furniture order.
--    Orders are still inserted only by the "send-lead" Edge Function
--    (service role), which re-reads every price from furniture_products.
-- =====================================================================

-- 1. Which material of the model the colour variants paint
alter table public.furniture_products add column if not exists variant_material text;

alter table public.furniture_products drop constraint if exists furniture_variant_material_check;
alter table public.furniture_products
  add constraint furniture_variant_material_check
  check (variant_material is null or length(variant_material) between 1 and 120);

-- 2. Delivery address of a furniture order
alter table public.leads add column if not exists address text;

alter table public.leads drop constraint if exists leads_address_check;
alter table public.leads
  add constraint leads_address_check
  check (address is null or length(address) <= 300);

alter table public.leads drop constraint if exists leads_order_has_address;
alter table public.leads
  add constraint leads_order_has_address
  check (type <> 'furniture_order' or coalesce(length(trim(address)) >= 5, false))
  not valid; -- orders saved before 008 had no address

-- Same rule as 005 / 006: staff only move a lead through its workflow;
-- the contents (now including the address) never change after insert.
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
  new.created_at     := old.created_at;
  return new;
end;
$$;

-- Quick check:
--   select column_name from information_schema.columns
--    where table_name in ('furniture_products', 'leads') and column_name in ('variant_material', 'address');
-- =====================================================================
