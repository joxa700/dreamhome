-- =====================================================================
--  DREAMHOME — migration 015: furniture bundles ("Komplekt")
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires 006 (furniture_products).
--  Then: seed 016 (3 demo bundles) and redeploy send-lead.
--
--  * A bundle is 2–6 products sold together with a discount in percent.
--    No price is stored: it always follows the prices of the products.
--  * The discount of an order is worked out by send-lead from
--    discount_percent below. The browser sends only the bundle's id and
--    how many, so it cannot name its own discount.
--  * Logged-in users read active bundles; only an admin writes.
-- =====================================================================

create table if not exists public.furniture_bundles (
  id               uuid primary key default gen_random_uuid(),
  name_uz          text not null check (char_length(btrim(name_uz)) between 2 and 80),
  name_ru          text not null check (char_length(btrim(name_ru)) between 2 and 80),
  name_en          text not null check (char_length(btrim(name_en)) between 2 and 80),
  description_uz   text check (char_length(description_uz) <= 300),
  description_ru   text check (char_length(description_ru) <= 300),
  description_en   text check (char_length(description_en) <= 300),
  discount_percent smallint not null check (discount_percent between 1 and 70),
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.furniture_bundle_items (
  bundle_id  uuid not null references public.furniture_bundles (id) on delete cascade,
  product_id uuid not null references public.furniture_products (id) on delete cascade,
  qty        smallint not null default 1 check (qty between 1 and 10),
  sort_order smallint not null default 0,
  primary key (bundle_id, product_id)
);
create index if not exists furniture_bundle_items_product_idx on public.furniture_bundle_items (product_id);

-- ---------------------------------------------------------------------
-- 1. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.furniture_bundles      enable row level security;
alter table public.furniture_bundle_items enable row level security;

revoke all on public.furniture_bundles, public.furniture_bundle_items from anon, authenticated;
grant select, insert, update, delete on public.furniture_bundles, public.furniture_bundle_items to authenticated;

drop policy if exists "furniture_bundles: read active" on public.furniture_bundles;
create policy "furniture_bundles: read active" on public.furniture_bundles
  for select to authenticated using (is_active or public.is_admin());

drop policy if exists "furniture_bundles: admin writes" on public.furniture_bundles;
create policy "furniture_bundles: admin writes" on public.furniture_bundles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Items are readable when their bundle is (the policy above applies inside).
drop policy if exists "furniture_bundle_items: read" on public.furniture_bundle_items;
create policy "furniture_bundle_items: read" on public.furniture_bundle_items
  for select to authenticated
  using (exists (select 1 from public.furniture_bundles b where b.id = bundle_id));

drop policy if exists "furniture_bundle_items: admin writes" on public.furniture_bundle_items;
create policy "furniture_bundle_items: admin writes" on public.furniture_bundle_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 2. SAVING: the bundle and its products in one transaction, so a lost
--    connection never leaves half a bundle. Runs with the caller's own
--    rights: for anyone but an admin the policies above refuse it.
--    p_bundle: { name_uz, …, discount_percent, is_active }
--    p_items:  [{ product_id, qty }] in display order
-- ---------------------------------------------------------------------
create or replace function public.save_furniture_bundle(p_id uuid, p_bundle jsonb, p_items jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'only an admin may save bundles' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 2 and 6 then
    raise exception 'a bundle has 2 to 6 products' using errcode = '23514';
  end if;

  if p_id is null then
    insert into furniture_bundles (name_uz, name_ru, name_en, description_uz, description_ru, description_en, discount_percent, is_active)
    values (p_bundle ->> 'name_uz', p_bundle ->> 'name_ru', p_bundle ->> 'name_en',
            nullif(btrim(p_bundle ->> 'description_uz'), ''), nullif(btrim(p_bundle ->> 'description_ru'), ''),
            nullif(btrim(p_bundle ->> 'description_en'), ''),
            (p_bundle ->> 'discount_percent')::smallint, coalesce((p_bundle ->> 'is_active')::boolean, true))
    returning id into v_id;
  else
    update furniture_bundles set
      name_uz = p_bundle ->> 'name_uz', name_ru = p_bundle ->> 'name_ru', name_en = p_bundle ->> 'name_en',
      description_uz = nullif(btrim(p_bundle ->> 'description_uz'), ''),
      description_ru = nullif(btrim(p_bundle ->> 'description_ru'), ''),
      description_en = nullif(btrim(p_bundle ->> 'description_en'), ''),
      discount_percent = (p_bundle ->> 'discount_percent')::smallint,
      is_active = coalesce((p_bundle ->> 'is_active')::boolean, true),
      updated_at = now()
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'bundle not found' using errcode = 'P0002';
    end if;
    delete from furniture_bundle_items where bundle_id = v_id;
  end if;

  insert into furniture_bundle_items (bundle_id, product_id, qty, sort_order)
  select v_id, (i.value ->> 'product_id')::uuid, coalesce((i.value ->> 'qty')::smallint, 1), i.ordinality
  from jsonb_array_elements(p_items) with ordinality as i;
  return v_id;
end;
$$;

revoke all on function public.save_furniture_bundle(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_furniture_bundle(uuid, jsonb, jsonb) to authenticated;

notify pgrst, 'reload schema';

-- Quick check:
--   select name_uz, discount_percent, is_active from public.furniture_bundles;
-- =====================================================================
