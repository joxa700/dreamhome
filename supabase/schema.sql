-- =====================================================================
--  DREAMHOME — full database schema
--  Run once in Supabase Dashboard → SQL Editor → New query → Run.
--  The script is idempotent: it can be re-run safely.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. PROFILES
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  phone       text,
  avatar_url  text,
  role        text not null default 'buyer'
              check (role in ('buyer', 'seller', 'admin')),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. HELPER FUNCTIONS
--    SECURITY DEFINER so they can read profiles without RLS recursion.
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

grant execute on function public.is_admin()  to anon, authenticated;
grant execute on function public.user_role() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. NEW USER → PROFILE TRIGGER
--    Every signup is a 'buyer'; metadata role is ignored completely.
--    Sellers (staff) are created by an admin via the "create-staff"
--    Edge Function; admins are set manually in the DB.
--    Google sign-in: full_name / name and avatar_url / picture are copied.
--    (Same as supabase/migrations/010_oauth_signup.sql.)
-- ---------------------------------------------------------------------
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

-- Users must never change their own role. Admins (and the SQL editor /
-- service role, where auth.uid() is null) may.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.is_admin() then
    new.role := old.role;
  end if;
  new.id := old.id;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------------------------------------------------------------------
-- 4. PROPERTIES
-- ---------------------------------------------------------------------
create table if not exists public.properties (
  id             uuid primary key default gen_random_uuid(),
  seller_id      uuid not null references public.profiles (id) on delete cascade,
  title          text not null check (char_length(title) between 3 and 200),
  description    text,
  price          numeric(14, 2) not null check (price >= 0),
  listing_type   text not null check (listing_type in ('sale', 'rent')),
  property_type  text not null check (property_type in ('apartment', 'house', 'villa')),
  city           text not null,
  district       text,
  address        text,
  bedrooms       integer check (bedrooms >= 0),
  area_m2        numeric(10, 2) check (area_m2 > 0),
  floor          integer,
  total_floors   integer check (total_floors > 0),
  condition      text check (condition in ('new', 'renovated', 'needs_repair')),
  amenities      text[] not null default '{}',
  status         text not null default 'pending'
                 check (status in ('pending', 'approved', 'rejected')),
  is_hidden      boolean not null default false,
  has_3d_tour    boolean not null default false,
  created_at     timestamptz not null default now(),
  constraint floor_not_above_total
    check (floor is null or total_floors is null or floor <= total_floors)
);

create index if not exists properties_seller_idx   on public.properties (seller_id);
create index if not exists properties_public_idx   on public.properties (status, is_hidden, created_at desc);
create index if not exists properties_city_idx     on public.properties (city);
create index if not exists properties_price_idx    on public.properties (price);
create index if not exists properties_types_idx    on public.properties (listing_type, property_type);

-- Sellers cannot approve their own listings or reassign ownership.
create or replace function public.protect_property_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.seller_id := auth.uid();
  else
    new.status := old.status;
    new.seller_id := old.seller_id;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_property_fields on public.properties;
create trigger protect_property_fields
  before insert or update on public.properties
  for each row execute function public.protect_property_fields();

-- ---------------------------------------------------------------------
-- 5. PROPERTY IMAGES
-- ---------------------------------------------------------------------
create table if not exists public.property_images (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties (id) on delete cascade,
  url          text not null,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now()
);

create index if not exists property_images_property_idx
  on public.property_images (property_id, sort_order);

-- ---------------------------------------------------------------------
-- 6. FAVORITES
-- ---------------------------------------------------------------------
create table if not exists public.favorites (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  property_id  uuid not null references public.properties (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (user_id, property_id)
);

create index if not exists favorites_property_idx on public.favorites (property_id);

-- ---------------------------------------------------------------------
-- 7. LEADS (contact requests) — anyone can create
-- ---------------------------------------------------------------------
create table if not exists public.leads (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid references public.properties (id) on delete set null,
  name         text not null check (char_length(name) between 2 and 120),
  phone        text not null check (char_length(phone) between 5 and 30),
  message      text check (message is null or char_length(message) <= 2000),
  created_at   timestamptz not null default now()
);

create index if not exists leads_property_idx on public.leads (property_id, created_at desc);

-- ---------------------------------------------------------------------
-- 8. PUBLIC PROFILE VIEW (safe columns only — no phone)
--    Used later to show the seller's name on a listing.
-- ---------------------------------------------------------------------
create or replace view public.public_profiles as
  select id, full_name, avatar_url, role
  from public.profiles
  where role in ('seller', 'admin');

-- ---------------------------------------------------------------------
-- 9. GRANTS
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select                         on public.properties      to anon, authenticated;
grant insert, update, delete         on public.properties      to authenticated;
grant select                         on public.property_images to anon, authenticated;
grant insert, update, delete         on public.property_images to authenticated;
grant select, insert, delete         on public.favorites       to authenticated;
grant insert                         on public.leads           to anon, authenticated;
grant select, delete                 on public.leads           to authenticated;
grant select, update                 on public.profiles        to authenticated;
grant select                         on public.public_profiles to anon, authenticated;

-- ---------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.properties      enable row level security;
alter table public.property_images enable row level security;
alter table public.favorites       enable row level security;
alter table public.leads           enable row level security;

-- ---- profiles -------------------------------------------------------
drop policy if exists "profiles: read own"        on public.profiles;
drop policy if exists "profiles: admin read all"  on public.profiles;
drop policy if exists "profiles: update own"      on public.profiles;
drop policy if exists "profiles: admin update"    on public.profiles;

create policy "profiles: read own" on public.profiles
  for select to authenticated
  using (id = auth.uid());

create policy "profiles: admin read all" on public.profiles
  for select to authenticated
  using (public.is_admin());

create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "profiles: admin update" on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---- properties -----------------------------------------------------
drop policy if exists "properties: public read approved" on public.properties;
drop policy if exists "properties: seller read own"      on public.properties;
drop policy if exists "properties: admin read all"       on public.properties;
drop policy if exists "properties: seller insert"        on public.properties;
drop policy if exists "properties: seller update own"    on public.properties;
drop policy if exists "properties: seller delete own"    on public.properties;
drop policy if exists "properties: admin update"         on public.properties;
drop policy if exists "properties: admin delete"         on public.properties;

create policy "properties: public read approved" on public.properties
  for select to anon, authenticated
  using (status = 'approved' and is_hidden = false);

create policy "properties: seller read own" on public.properties
  for select to authenticated
  using (seller_id = auth.uid());

create policy "properties: admin read all" on public.properties
  for select to authenticated
  using (public.is_admin());

create policy "properties: seller insert" on public.properties
  for insert to authenticated
  with check (
    seller_id = auth.uid()
    and public.user_role() in ('seller', 'admin')
  );

create policy "properties: seller update own" on public.properties
  for update to authenticated
  using (seller_id = auth.uid())
  with check (seller_id = auth.uid());

create policy "properties: seller delete own" on public.properties
  for delete to authenticated
  using (seller_id = auth.uid());

create policy "properties: admin update" on public.properties
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "properties: admin delete" on public.properties
  for delete to authenticated
  using (public.is_admin());

-- ---- property_images ------------------------------------------------
-- Visible whenever the parent property is visible to the current user
-- (the sub-select is itself filtered by the properties policies).
drop policy if exists "images: read if property visible" on public.property_images;
drop policy if exists "images: owner insert"             on public.property_images;
drop policy if exists "images: owner update"             on public.property_images;
drop policy if exists "images: owner delete"             on public.property_images;

create policy "images: read if property visible" on public.property_images
  for select to anon, authenticated
  using (exists (select 1 from public.properties p where p.id = property_id));

create policy "images: owner insert" on public.property_images
  for insert to authenticated
  with check (exists (
    select 1 from public.properties p
    where p.id = property_id and (p.seller_id = auth.uid() or public.is_admin())
  ));

create policy "images: owner update" on public.property_images
  for update to authenticated
  using (exists (
    select 1 from public.properties p
    where p.id = property_id and (p.seller_id = auth.uid() or public.is_admin())
  ))
  with check (exists (
    select 1 from public.properties p
    where p.id = property_id and (p.seller_id = auth.uid() or public.is_admin())
  ));

create policy "images: owner delete" on public.property_images
  for delete to authenticated
  using (exists (
    select 1 from public.properties p
    where p.id = property_id and (p.seller_id = auth.uid() or public.is_admin())
  ));

-- ---- favorites ------------------------------------------------------
drop policy if exists "favorites: read own"   on public.favorites;
drop policy if exists "favorites: insert own" on public.favorites;
drop policy if exists "favorites: delete own" on public.favorites;

create policy "favorites: read own" on public.favorites
  for select to authenticated
  using (user_id = auth.uid());

create policy "favorites: insert own" on public.favorites
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.properties p where p.id = property_id)
  );

create policy "favorites: delete own" on public.favorites
  for delete to authenticated
  using (user_id = auth.uid());

-- ---- leads ----------------------------------------------------------
drop policy if exists "leads: anyone insert"       on public.leads;
drop policy if exists "leads: seller or admin read" on public.leads;
drop policy if exists "leads: admin delete"        on public.leads;

create policy "leads: anyone insert" on public.leads
  for insert to anon, authenticated
  with check (
    property_id is null
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.status = 'approved' and p.is_hidden = false
    )
  );

create policy "leads: seller or admin read" on public.leads
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.seller_id = auth.uid()
    )
  );

create policy "leads: admin delete" on public.leads
  for delete to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- 11. STORAGE: bucket "property-images"
--     Public read; authenticated upload into a folder named by their
--     user id, e.g.  <user_id>/<property_id>/photo-1.webp
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'property-images',
  'property-images',
  true,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "property-images: public read"         on storage.objects;
drop policy if exists "property-images: authenticated upload" on storage.objects;
drop policy if exists "property-images: owner update"         on storage.objects;
drop policy if exists "property-images: owner delete"         on storage.objects;

create policy "property-images: public read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'property-images');

create policy "property-images: authenticated upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "property-images: owner update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'property-images'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

create policy "property-images: owner delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'property-images'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- ---------------------------------------------------------------------
-- 12. BACKFILL: profiles for users who signed up before this script ran
-- ---------------------------------------------------------------------
insert into public.profiles (id, full_name, role)
select
  u.id,
  nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
  'buyer'
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- MAKE A USER ADMIN (run manually, replace the email):
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'you@example.com');
-- =====================================================================
