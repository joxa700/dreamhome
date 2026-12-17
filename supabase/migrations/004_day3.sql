-- =====================================================================
--  DREAMHOME — migration 004: Day 3
--  Favorites, seller listing management, admin moderation, avatars.
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. NEW COLUMNS
-- ---------------------------------------------------------------------
alter table public.properties add column if not exists rejection_reason text;
alter table public.properties add column if not exists updated_at timestamptz not null default now();

-- A rejected listing always carries a reason (admin must write one).
-- NOT VALID: old rows are not checked, every new write is.
alter table public.properties drop constraint if exists rejected_needs_reason;
alter table public.properties
  add constraint rejected_needs_reason
  check (status <> 'rejected' or char_length(trim(coalesce(rejection_reason, ''))) >= 3)
  not valid;

create index if not exists properties_status_idx on public.properties (status, updated_at desc);

-- ---------------------------------------------------------------------
-- 2. PROPERTY PROTECTION TRIGGER (replaces the Day 1 version)
--
--  * Service role / SQL editor (auth.uid() is null) and admins: no limits,
--    except that a reason only lives on a rejected listing.
--  * Everyone else (sellers):
--      - INSERT: always status 'pending', own seller_id, no reason.
--      - UPDATE: status, seller_id, created_at, rejection_reason can never
--        be set by the seller. If ANY content column changed (everything
--        except is_hidden), the listing goes back to 'pending' and the
--        old rejection reason is cleared: edited listings need re-approval.
--        Toggling only is_hidden keeps the current status.
-- ---------------------------------------------------------------------
create or replace function public.protect_property_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  -- Columns that are NOT "content": changing them alone never re-submits.
  non_content constant text[] := array[
    'is_hidden', 'status', 'rejection_reason', 'seller_id', 'created_at', 'updated_at'
  ];
  content_changed boolean;
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;

  if auth.uid() is null or public.is_admin() then
    if new.status <> 'rejected' then
      new.rejection_reason := null;
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.seller_id := auth.uid();
    new.rejection_reason := null;
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  -- UPDATE by a non-admin
  new.seller_id := old.seller_id;
  new.created_at := old.created_at;
  new.status := old.status;
  new.rejection_reason := old.rejection_reason;

  content_changed :=
    (to_jsonb(new) - non_content) is distinct from (to_jsonb(old) - non_content);

  -- Set by the property_images trigger below when photos change.
  if content_changed or coalesce(current_setting('dreamhome.resubmit', true), '') = 'on' then
    new.status := 'pending';
    new.rejection_reason := null;
  end if;

  return new;
end;
$$;

drop trigger if exists protect_property_fields on public.properties;
create trigger protect_property_fields
  before insert or update on public.properties
  for each row execute function public.protect_property_fields();

-- ---------------------------------------------------------------------
-- 3. PHOTOS ARE CONTENT TOO
--    When a seller adds, removes or reorders photos, the listing goes
--    back to moderation (same rule as editing the text).
-- ---------------------------------------------------------------------
create or replace function public.resubmit_on_image_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_property uuid := coalesce(new.property_id, old.property_id);
begin
  if auth.uid() is null or public.is_admin() then
    return null;
  end if;

  perform set_config('dreamhome.resubmit', 'on', true);
  update public.properties
     set updated_at = now()
   where id = v_property
     and (status <> 'pending' or rejection_reason is not null);
  perform set_config('dreamhome.resubmit', '', true);

  return null;
end;
$$;

drop trigger if exists resubmit_on_image_change on public.property_images;
create trigger resubmit_on_image_change
  after insert or update or delete on public.property_images
  for each row execute function public.resubmit_on_image_change();

-- ---------------------------------------------------------------------
-- 4. RLS REVIEW
--    properties: public read approved+visible; owner reads/updates/deletes
--    own; admin reads/updates/deletes all; insert only seller/admin.
--    (Unchanged from schema.sql, re-created here so this file alone
--    leaves the database in the expected state.)
-- ---------------------------------------------------------------------
alter table public.properties      enable row level security;
alter table public.property_images enable row level security;
alter table public.favorites       enable row level security;
alter table public.profiles        enable row level security;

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

-- Only sellers (and admins) may create listings, always as themselves.
create policy "properties: seller insert" on public.properties
  for insert to authenticated
  with check (
    seller_id = auth.uid()
    and public.user_role() in ('seller', 'admin')
  );

-- A seller edits only own listings AND only while still a seller
-- (a demoted account can no longer touch them).
create policy "properties: seller update own" on public.properties
  for update to authenticated
  using (seller_id = auth.uid() and public.user_role() in ('seller', 'admin'))
  with check (seller_id = auth.uid());

create policy "properties: seller delete own" on public.properties
  for delete to authenticated
  using (seller_id = auth.uid() and public.user_role() in ('seller', 'admin'));

create policy "properties: admin update" on public.properties
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "properties: admin delete" on public.properties
  for delete to authenticated
  using (public.is_admin());

-- ---- favorites: own rows only; only listings the user can see --------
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

grant select, insert, delete on public.favorites to authenticated;
grant select, insert, update, delete on public.properties to authenticated;
grant select on public.properties to anon;

-- ---------------------------------------------------------------------
-- 5. STORAGE
-- 5a. property-images: a seller may upload only into
--     <own user id>/<own property id>/... (the property must be theirs).
-- ---------------------------------------------------------------------
drop policy if exists "property-images: authenticated upload" on storage.objects;
drop policy if exists "property-images: owner upload"         on storage.objects;
drop policy if exists "property-images: owner update"         on storage.objects;

create policy "property-images: owner upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.properties p
      where p.id::text = (storage.foldername(name))[2]
        and p.seller_id = auth.uid()
    )
  );

create policy "property-images: owner update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'property-images'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  )
  with check (
    bucket_id = 'property-images'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );
-- ("public read" and "owner delete" from schema.sql stay as they are.)

-- 5b. avatars: public read, each user writes only <own user id>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152, -- 2 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars: public read"  on storage.objects;
drop policy if exists "avatars: owner insert" on storage.objects;
drop policy if exists "avatars: owner update" on storage.objects;
drop policy if exists "avatars: owner delete" on storage.objects;

create policy "avatars: public read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'avatars');

create policy "avatars: owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------
-- 6. QUICK CHECKS (optional — run after the migration)
--   select column_name from information_schema.columns
--    where table_name = 'properties' and column_name in ('rejection_reason', 'updated_at');
--   select tgname from pg_trigger where tgname in ('protect_property_fields', 'resubmit_on_image_change');
--   select id, public from storage.buckets where id in ('property-images', 'avatars');
-- =====================================================================
