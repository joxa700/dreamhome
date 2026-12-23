-- =====================================================================
--  DREAMHOME — seed 016: 3 demo bundles
--  Run in SQL Editor after seed 007 and migration 015.
--  Safe to re-run: a bundle that already exists is left as it is, with
--  whatever an admin has changed in it.
-- =====================================================================

with bundles (id, name_uz, name_ru, name_en, description_uz, description_ru, description_en, discount_percent) as (
  values
    ('e0000000-0000-4000-8000-000000000001'::uuid,
     'Mehmonxona komplekti', 'Комплект для гостиной', 'Living room bundle',
     'Charm divan, kreslo va beton jurnal stoli: bir uslubdagi tayyor mehmonxona.',
     'Кожаный диван, кресло и журнальный стол из бетона: готовая гостиная в одном стиле.',
     'Leather sofa, armchair and a concrete coffee table: a finished living room in one style.', 12),
    ('e0000000-0000-4000-8000-000000000002'::uuid,
     'Yotoqxona komplekti', 'Комплект для спальни', 'Bedroom bundle',
     'Platforma karavot va ikki yonida bir xil eman tumbalar.',
     'Кровать-платформа и одинаковые дубовые тумбы с двух сторон.',
     'A platform bed with a matching oak nightstand on each side.', 10),
    ('e0000000-0000-4000-8000-000000000003'::uuid,
     'Ish burchagi', 'Рабочий уголок', 'Home office bundle',
     'Yozuv stoli, aylanuvchi kreslo va stol chirog''i: uyda ishlash uchun hammasi.',
     'Письменный стол, вращающееся кресло и лампа: всё для работы дома.',
     'Desk, swivel chair and lamp: everything for working from home.', 15)
),
added as (
  insert into public.furniture_bundles (id, name_uz, name_ru, name_en, description_uz, description_ru, description_en, discount_percent)
  select * from bundles
  on conflict (id) do nothing
  returning id
)
insert into public.furniture_bundle_items (bundle_id, product_id, qty, sort_order)
select i.bundle_id, i.product_id, i.qty, i.sort_order
from (values
  ('e0000000-0000-4000-8000-000000000001'::uuid, 'f0000000-0000-4000-8000-000000000101'::uuid, 1, 1),
  ('e0000000-0000-4000-8000-000000000001'::uuid, 'f0000000-0000-4000-8000-000000000102'::uuid, 1, 2),
  ('e0000000-0000-4000-8000-000000000001'::uuid, 'f0000000-0000-4000-8000-000000000103'::uuid, 1, 3),
  ('e0000000-0000-4000-8000-000000000002'::uuid, 'f0000000-0000-4000-8000-000000000201'::uuid, 1, 1),
  ('e0000000-0000-4000-8000-000000000002'::uuid, 'f0000000-0000-4000-8000-000000000202'::uuid, 2, 2),
  ('e0000000-0000-4000-8000-000000000003'::uuid, 'f0000000-0000-4000-8000-000000000401'::uuid, 1, 1),
  ('e0000000-0000-4000-8000-000000000003'::uuid, 'f0000000-0000-4000-8000-000000000402'::uuid, 1, 2),
  ('e0000000-0000-4000-8000-000000000003'::uuid, 'f0000000-0000-4000-8000-000000000404'::uuid, 1, 3)
) as i (bundle_id, product_id, qty, sort_order)
join added on added.id = i.bundle_id
join public.furniture_products p on p.id = i.product_id;
