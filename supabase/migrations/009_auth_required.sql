-- =====================================================================
-- DREAMHOME — 009: the whole site requires login
--
-- Guests (role `anon`) can no longer read the catalogue: properties,
-- their images, staff names (public_profiles) and furniture are for
-- logged-in users only. The role rules for authenticated users stay
-- exactly as they were — only the `anon` role is dropped from the
-- public read policies, and its SELECT grants are revoked as a second wall.
--
-- Leads are not touched here: browsers never insert them (migration 005),
-- and send-lead now rejects calls without a valid user JWT.
--
-- Note: the storage buckets stay public-read (images and GLB files are
-- served by URL); the URLs themselves are only found through the API above.
--
-- Safe to run again.
-- =====================================================================

-- ---- properties ------------------------------------------------------
drop policy if exists "properties: public read approved" on public.properties;
create policy "properties: public read approved" on public.properties
  for select to authenticated
  using (status = 'approved' and not is_hidden);

-- ---- property_images -------------------------------------------------
-- Same rule as before: an image is readable when its property is
-- (the properties policies decide that).
drop policy if exists "images: read if property visible" on public.property_images;
create policy "images: read if property visible" on public.property_images
  for select to authenticated
  using (exists (select 1 from public.properties p where p.id = property_images.property_id));

-- ---- furniture_products ----------------------------------------------
drop policy if exists "furniture: read active" on public.furniture_products;
create policy "furniture: read active" on public.furniture_products
  for select to authenticated
  using (is_active or public.is_admin());

-- ---- grants: anon reads nothing ---------------------------------------
-- public_profiles is a plain (owner-rights) view, so RLS does not guard it:
-- the grant is the only gate.
revoke select on public.properties         from anon;
revoke select on public.property_images    from anon;
revoke select on public.furniture_products from anon;
revoke select on public.public_profiles    from anon;
grant  select on public.public_profiles    to authenticated;
