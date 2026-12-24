-- =====================================================================
--  DREAMHOME — migration 019: the place of a listing on the map
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires 004.
--
--  * latitude / longitude: optional, set by the owner on the listing form
--    or by the Excel import. Empty = the map shows the centre of the
--    district or city and says that the place is approximate.
--  * RLS does not change: whoever may read or edit a listing may read or
--    edit its place. protect_property_fields (004) treats the new columns
--    as content, so a seller who moves the pin sends the listing back to
--    review.
-- =====================================================================

alter table public.properties add column if not exists latitude  numeric(9, 6);
alter table public.properties add column if not exists longitude numeric(9, 6);

-- Both or neither, and inside a box around Uzbekistan (the same box is in
-- src/utils/geo.js). Swapped coordinates fall outside of it.
alter table public.properties drop constraint if exists properties_place_valid;
alter table public.properties
  add constraint properties_place_valid
  check (
    (latitude is null and longitude is null)
    or (
      latitude is not null and longitude is not null
      and latitude between 37 and 46
      and longitude between 55 and 74
    )
  );

-- The API must see the new columns right away.
notify pgrst, 'reload schema';

-- Check (optional):
--   select column_name, data_type from information_schema.columns
--    where table_name = 'properties' and column_name in ('latitude', 'longitude');
