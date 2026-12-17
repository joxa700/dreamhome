-- =====================================================================
--  DREAMHOME — migration 006: DREAMHOME Interior (furniture showroom)
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires schema.sql, 004 and 005.
--
--  * furniture_products: the catalogue of the 3D showroom. Five zones,
--    four slots each; one active product per (zone, slot).
--  * Everyone reads active products; only an admin writes.
--  * leads: new type 'furniture_order' with the ordered items and total.
--  * Storage bucket "furniture": GLB models and thumbnails, public read,
--    admin-only write.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. FURNITURE PRODUCTS
-- ---------------------------------------------------------------------

-- variants: [{ "name_uz": "...", "name_ru": "...", "name_en": "...", "hex": "#a1b2c3" }]
create or replace function public.furniture_variants_valid(v jsonb)
returns boolean
language sql
immutable
as $$
  select coalesce(jsonb_typeof(v) = 'array', false)
     and jsonb_array_length(case when jsonb_typeof(v) = 'array' then v else '[]'::jsonb end) <= 8
     and not exists (
       select 1
       from jsonb_array_elements(case when jsonb_typeof(v) = 'array' then v else '[]'::jsonb end) e
       where jsonb_typeof(e) <> 'object'
          or coalesce(e->>'hex', '') !~ '^#[0-9a-fA-F]{6}$'
          or length(trim(coalesce(e->>'name_uz', ''))) = 0
          or length(trim(coalesce(e->>'name_ru', ''))) = 0
          or length(trim(coalesce(e->>'name_en', ''))) = 0
     );
$$;

create table if not exists public.furniture_products (
  id             uuid primary key default gen_random_uuid(),
  name_uz        text not null,
  name_ru        text not null,
  name_en        text not null,
  description_uz text,
  description_ru text,
  description_en text,
  price_uzs      integer not null,
  material       text,                -- comma-separated codes: "oak,leather"
  width_cm       integer,
  depth_cm       integer,
  height_cm      integer,
  zone           text not null,
  slot           smallint not null,
  model_url      text,
  thumbnail_url  text,
  variants       jsonb not null default '[]'::jsonb,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

alter table public.furniture_products drop constraint if exists furniture_zone_check;
alter table public.furniture_products
  add constraint furniture_zone_check
  check (zone in ('living', 'bedroom', 'kitchen', 'office', 'decor'));

alter table public.furniture_products drop constraint if exists furniture_slot_check;
alter table public.furniture_products
  add constraint furniture_slot_check check (slot between 1 and 4);

alter table public.furniture_products drop constraint if exists furniture_price_check;
alter table public.furniture_products
  add constraint furniture_price_check check (price_uzs > 0);

alter table public.furniture_products drop constraint if exists furniture_size_check;
alter table public.furniture_products
  add constraint furniture_size_check
  check (
    (width_cm  is null or width_cm  between 1 and 1000) and
    (depth_cm  is null or depth_cm  between 1 and 1000) and
    (height_cm is null or height_cm between 1 and 1000)
  );

alter table public.furniture_products drop constraint if exists furniture_names_check;
alter table public.furniture_products
  add constraint furniture_names_check
  check (length(trim(name_uz)) > 0 and length(trim(name_ru)) > 0 and length(trim(name_en)) > 0);

alter table public.furniture_products drop constraint if exists furniture_variants_check;
alter table public.furniture_products
  add constraint furniture_variants_check check (public.furniture_variants_valid(variants));

-- One active product per showroom slot (inactive ones may share it).
create unique index if not exists furniture_active_slot_key
  on public.furniture_products (zone, slot)
  where is_active;

create index if not exists furniture_zone_idx on public.furniture_products (zone, slot);

create or replace function public.touch_furniture()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists touch_furniture on public.furniture_products;
create trigger touch_furniture
  before insert or update on public.furniture_products
  for each row execute function public.touch_furniture();

-- RLS: active products are public; an admin sees and writes everything.
alter table public.furniture_products enable row level security;

grant select on public.furniture_products to anon, authenticated;
grant insert, update, delete on public.furniture_products to authenticated;

drop policy if exists "furniture: read active" on public.furniture_products;
drop policy if exists "furniture: admin insert" on public.furniture_products;
drop policy if exists "furniture: admin update" on public.furniture_products;
drop policy if exists "furniture: admin delete" on public.furniture_products;

create policy "furniture: read active" on public.furniture_products
  for select to anon, authenticated
  using (is_active or public.is_admin());

create policy "furniture: admin insert" on public.furniture_products
  for insert to authenticated
  with check (public.is_admin());

create policy "furniture: admin update" on public.furniture_products
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "furniture: admin delete" on public.furniture_products
  for delete to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- 2. LEADS: furniture orders
--    items: [{ "product_id": uuid, "name": "...", "variant": "..." | null,
--              "qty": 1, "price": 12490000 }]   (price = one unit, so'm)
-- ---------------------------------------------------------------------
alter table public.leads add column if not exists items     jsonb;
alter table public.leads add column if not exists total_uzs bigint;

alter table public.leads drop constraint if exists leads_type_check;
alter table public.leads
  add constraint leads_type_check
  check (type in ('property_inquiry', 'contact', 'sell_request', 'furniture_order'));

alter table public.leads drop constraint if exists leads_order_has_items;
alter table public.leads
  add constraint leads_order_has_items
  check (
    type <> 'furniture_order'
    or coalesce(
      jsonb_typeof(items) = 'array'
      and jsonb_array_length(case when jsonb_typeof(items) = 'array' then items else '[]'::jsonb end) between 1 and 50
      and total_uzs > 0,
      false   -- NULL items or total must fail, not pass
    )
  );

create index if not exists leads_type_idx on public.leads (type, created_at desc);

-- Same rule as 005: sellers and admins only move a lead through its
-- workflow; the order contents can never change after insert.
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
  new.created_at     := old.created_at;
  return new;
end;
$$;
-- (005's trigger, grants and policies stay: a furniture order has no
--  property, so only an admin reads and updates it.)

-- ---------------------------------------------------------------------
-- 3. STORAGE: "furniture" bucket — public read, admin-only write
--    paths: products/<product id>/<uuid>.glb | .webp
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'furniture',
  'furniture',
  true,
  15728640, -- 15 MB
  array['model/gltf-binary', 'application/octet-stream', 'image/webp', 'image/png', 'image/jpeg']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "furniture: public read"  on storage.objects;
drop policy if exists "furniture: admin insert" on storage.objects;
drop policy if exists "furniture: admin update" on storage.objects;
drop policy if exists "furniture: admin delete" on storage.objects;

create policy "furniture: public read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'furniture');

create policy "furniture: admin insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'furniture' and public.is_admin());

create policy "furniture: admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'furniture' and public.is_admin())
  with check (bucket_id = 'furniture' and public.is_admin());

create policy "furniture: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'furniture' and public.is_admin());

-- ---------------------------------------------------------------------
-- 4. QUICK CHECKS (optional)
--   select zone, slot, name_uz, is_active from public.furniture_products order by zone, slot;
--   select conname from pg_constraint where conname in ('leads_type_check', 'leads_order_has_items');
--   select id, public, file_size_limit from storage.buckets where id = 'furniture';
-- =====================================================================
