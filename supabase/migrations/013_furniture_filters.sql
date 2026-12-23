-- =====================================================================
--  DREAMHOME — migration 013: furniture category and colours (filters)
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires 006; run seed 007 before it so
--  that the 20 demo products get their values here.
--
--  * category: what the piece is (sofa, chair, table …). The zone stays
--    what it was: the room of the showroom it stands in.
--  * colors: colour families of the original piece. The families of the
--    colour variants are worked out in the browser from their hex codes.
--  * material already exists (006): comma-separated codes.
--  RLS is unchanged: the policies of furniture_products (006 / 009) cover
--  the new columns too.
-- =====================================================================

alter table public.furniture_products add column if not exists category text;
alter table public.furniture_products add column if not exists colors text[] not null default '{}';

alter table public.furniture_products drop constraint if exists furniture_category_check;
alter table public.furniture_products
  add constraint furniture_category_check
  check (category is null or category in ('sofa', 'chair', 'table', 'bed', 'storage', 'lighting', 'decor'));

alter table public.furniture_products drop constraint if exists furniture_colors_check;
alter table public.furniture_products
  add constraint furniture_colors_check
  check (colors <@ array['white', 'beige', 'brown', 'grey', 'black', 'gold', 'orange', 'red', 'pink', 'green', 'blue']);

-- The 20 demo products (seed 007). Only rows that have no category yet:
-- what an admin has chosen stays.
update public.furniture_products p
set category = v.category,
    colors   = v.colors
from (values
  ('f0000000-0000-4000-8000-000000000101'::uuid, 'sofa',     array['black']),
  ('f0000000-0000-4000-8000-000000000102'::uuid, 'chair',    array['black', 'brown']),
  ('f0000000-0000-4000-8000-000000000103'::uuid, 'table',    array['grey', 'brown']),
  ('f0000000-0000-4000-8000-000000000104'::uuid, 'sofa',     array['black']),
  ('f0000000-0000-4000-8000-000000000201'::uuid, 'bed',      array['white', 'beige']),
  ('f0000000-0000-4000-8000-000000000202'::uuid, 'storage',  array['brown']),
  ('f0000000-0000-4000-8000-000000000203'::uuid, 'storage',  array['brown', 'black']),
  ('f0000000-0000-4000-8000-000000000204'::uuid, 'decor',    array['gold']),
  ('f0000000-0000-4000-8000-000000000301'::uuid, 'table',    array['brown']),
  ('f0000000-0000-4000-8000-000000000302'::uuid, 'chair',    array['brown']),
  ('f0000000-0000-4000-8000-000000000303'::uuid, 'chair',    array['brown']),
  ('f0000000-0000-4000-8000-000000000304'::uuid, 'storage',  array['brown']),
  ('f0000000-0000-4000-8000-000000000401'::uuid, 'table',    array['grey']),
  ('f0000000-0000-4000-8000-000000000402'::uuid, 'chair',    array['brown', 'black']),
  ('f0000000-0000-4000-8000-000000000403'::uuid, 'storage',  array['brown', 'black']),
  ('f0000000-0000-4000-8000-000000000404'::uuid, 'lighting', array['orange']),
  ('f0000000-0000-4000-8000-000000000501'::uuid, 'decor',    array['green', 'brown']),
  ('f0000000-0000-4000-8000-000000000502'::uuid, 'decor',    array['white']),
  ('f0000000-0000-4000-8000-000000000503'::uuid, 'lighting', array['white', 'black']),
  ('f0000000-0000-4000-8000-000000000504'::uuid, 'decor',    array['white'])
) as v (id, category, colors)
where p.id = v.id and p.category is null;

notify pgrst, 'reload schema';

-- Quick check:
--   select name_uz, category, material, colors from public.furniture_products order by zone, slot;
-- =====================================================================
