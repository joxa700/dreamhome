-- =====================================================================
--  DREAMHOME — 021: new pictures for ONE listing
--  "Luxury Modern Apartment", id a44a6cda-776f-4685-ae20-f66d7e4cdf1e
--
--  Run in Supabase Dashboard → SQL Editor, AFTER the site is deployed
--  (the pictures are served from the site: /listings/luxury-modern-apartment/).
--  Touches only this listing's rows in public.property_images. The listing
--  itself (status, owner, price, updated_at …) is not written at all.
--  Safe to re-run. If anything is not as expected, it stops and changes nothing.
--
--  ---- OLD VALUES (read from production on 2026-12-25) ----------------
--  sort_order | id                                   | url
--  0 | 83806147-3c88-4745-b2a1-90bf037d4c8e | https://images.unsplash.com/photo-1600585152915-d208bec867a1?auto=format&fit=crop&w=1600&q=80
--  1 | 6f9175b4-24a6-4f4a-b2ce-37b39390954c | https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=80
--  2 | f73315a8-6d4c-4f9c-acca-74a040cac734 | https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1600&q=80
--  3 | 0372befd-8874-4d8b-8bbc-460b3d9a26da | https://images.unsplash.com/photo-1600607687644-c7171b42498f?auto=format&fit=crop&w=1600&q=80
--  4 | 5da68c23-9c8b-4cce-93f9-bfc4ad44ea1a | https://images.unsplash.com/photo-1604709177225-055f99402ea3?auto=format&fit=crop&w=1600&q=80
--  created_at of all five: 2026-12-16 18:37:00.631112+00
--
--  ---- TO GO BACK: run only the lines between /* and */ ---------------
/*
begin;
delete from public.property_images where property_id = 'a44a6cda-776f-4685-ae20-f66d7e4cdf1e';
insert into public.property_images (id, property_id, url, sort_order, created_at) values
  ('83806147-3c88-4745-b2a1-90bf037d4c8e', 'a44a6cda-776f-4685-ae20-f66d7e4cdf1e', 'https://images.unsplash.com/photo-1600585152915-d208bec867a1?auto=format&fit=crop&w=1600&q=80', 0, '2026-12-16 18:37:00.631112+00'),
  ('6f9175b4-24a6-4f4a-b2ce-37b39390954c', 'a44a6cda-776f-4685-ae20-f66d7e4cdf1e', 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=80', 1, '2026-12-16 18:37:00.631112+00'),
  ('f73315a8-6d4c-4f9c-acca-74a040cac734', 'a44a6cda-776f-4685-ae20-f66d7e4cdf1e', 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1600&q=80', 2, '2026-12-16 18:37:00.631112+00'),
  ('0372befd-8874-4d8b-8bbc-460b3d9a26da', 'a44a6cda-776f-4685-ae20-f66d7e4cdf1e', 'https://images.unsplash.com/photo-1600607687644-c7171b42498f?auto=format&fit=crop&w=1600&q=80', 3, '2026-12-16 18:37:00.631112+00'),
  ('5da68c23-9c8b-4cce-93f9-bfc4ad44ea1a', 'a44a6cda-776f-4685-ae20-f66d7e4cdf1e', 'https://images.unsplash.com/photo-1604709177225-055f99402ea3?auto=format&fit=crop&w=1600&q=80', 4, '2026-12-16 18:37:00.631112+00');
commit;
*/
-- =====================================================================

do $$
declare
  v_id    constant uuid := 'a44a6cda-776f-4685-ae20-f66d7e4cdf1e';
  -- Full address: the Telegram channel post needs one. The site itself always
  -- loads its own copy (src/lib/listingRenders.js), so a new domain breaks nothing there.
  v_base  constant text := 'https://dreamhome-sand.vercel.app/listings/luxury-modern-apartment/';
  v_files constant text[] := array[
    '01-mehmonxona', '02-oshxona', '03-yotoqxona', '04-bolalar-xonasi', '05-hammom', '06-dahliz'
  ];
  v_old   constant uuid[] := array[
    '83806147-3c88-4745-b2a1-90bf037d4c8e', '6f9175b4-24a6-4f4a-b2ce-37b39390954c',
    'f73315a8-6d4c-4f9c-acca-74a040cac734', '0372befd-8874-4d8b-8bbc-460b3d9a26da',
    '5da68c23-9c8b-4cce-93f9-bfc4ad44ea1a'
  ]::uuid[];
  v_before public.properties%rowtype;
  v_after  public.properties%rowtype;
begin
  select * into v_before from public.properties where id = v_id for update;
  if not found or v_before.title <> 'Luxury Modern Apartment' then
    raise exception 'Listing % not found or renamed: nothing changed', v_id;
  end if;

  -- Pictures added since the list above was written would be lost: stop instead.
  if exists (
    select 1 from public.property_images
     where property_id = v_id and id <> all (v_old) and url not like v_base || '%'
  ) then
    raise exception 'The listing has pictures that are not in the backup list: nothing changed';
  end if;

  delete from public.property_images where property_id = v_id;
  insert into public.property_images (property_id, url, sort_order)
  select v_id, v_base || f.name || '.webp', f.n - 1
    from unnest(v_files) with ordinality as f(name, n);

  select * into v_after from public.properties where id = v_id;
  if v_after is distinct from v_before then
    raise exception 'The listing row changed: rolled back';
  end if;
end
$$;

-- Check: 6 rows, 0 = 01-mehmonxona, status approved.
select i.sort_order, i.url, p.status, p.is_hidden
  from public.property_images i
  join public.properties p on p.id = i.property_id
 where i.property_id = 'a44a6cda-776f-4685-ae20-f66d7e4cdf1e'
 order by i.sort_order;
