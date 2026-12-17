-- =====================================================================
--  DREAMHOME — seed 003: demo properties (21 approved listings)
--  Run in Supabase Dashboard → SQL Editor. Safe to re-run: earlier demo
--  rows of this seller (matched by title) are replaced.
--
--  Requires: schema.sql, and a SELLER account with the email below
--  (create it in Admin → Users → "Xodim qo'shish").
--  Photos: Unsplash (free to use under the Unsplash License); every URL
--  was checked to return HTTP 200 when this file was generated.
-- =====================================================================

do $$
declare
  v_email  text := 'yusuf@gmail.com';   -- ← the seller who owns the demo listings
  v_seller uuid;
  v_role   text;
  v_id     uuid;
begin
  select u.id, p.role into v_seller, v_role
  from auth.users u
  left join public.profiles p on p.id = u.id
  where lower(u.email) = lower(v_email);

  if v_seller is null then
    raise exception 'No user with email %. Create the seller first (Admin → Users).', v_email;
  end if;
  if v_role is null then
    raise exception 'User % has no profile row. Run schema.sql first.', v_email;
  end if;
  if v_role <> 'seller' then
    raise notice 'Warning: % has role "%", not "seller". Listings are still created.', v_email, v_role;
  end if;

  -- Remove earlier copies of the demo listings (images cascade).
  delete from public.properties
  where seller_id = v_seller
    and title in (
    'Luxury Modern Apartment',
    'Chilonzorda shinam 2 xonali kvartira',
    'Mirzo Ulug''bekdagi basseynli villa',
    'Yakkasaroyda penthaus',
    'Mirobodda mebelli 3 xonali kvartira',
    'Shayxontohurda hovli uy',
    'Yunusobodda ijaraga hovli uy',
    'Chilonzorda arzon 2 xonali kvartira',
    'Mirzo Ulug''bekda yangi binodagi kvartira',
    'Yakkasaroyda studiya kvartira',
    'Samarqandda zamonaviy villa',
    'Samarqand markazida 2 xonali kvartira',
    'Samarqandda an''anaviy hovli uy',
    'Buxoroda eski shahar uyi',
    'Buxoroda ta''mirlangan kvartira',
    'Buxoroda ijaraga villa',
    'Mirobodda premium villa',
    'Yunusobodda yangi 3 xonali kvartira',
    'Shayxontohurda 2 xonali kvartira',
    'Mirzo Ulug''bekda ijaraga lyuks villa',
    'Chilonzorda ikki qavatli uy'
  );

  -- 1. Luxury Modern Apartment
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Luxury Modern Apartment', 'Yunusobodning eng nufuzli hududidagi yangi turar-joy majmuasida joylashgan zamonaviy kvartira. Keng mehmonxona, panorama derazalar va premium sifatli pardozlash. Majmuada 24/7 qo''riqlash, yer osti avtoturargohi va bolalar maydonchasi mavjud.', 125000, 'sale', 'apartment', 'Toshkent', 'Yunusobod', 'Yunusobod tumani, Amir Temur shoh ko''chasi, 108', 3, 120, 5, 12, 'new', array['parking', 'elevator', 'balcony', 'air_conditioning', 'security', 'smart_home', 'internet', 'playground']::text[], 'approved', false, true, now() - interval '0 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1600585152915-d208bec867a1?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1600607687644-c7171b42498f?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1604709177225-055f99402ea3?auto=format&fit=crop&w=1600&q=80', 4);
  -- 2. Chilonzorda shinam 2 xonali kvartira
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Chilonzorda shinam 2 xonali kvartira', 'Metroga 5 daqiqalik masofada joylashgan, yangi ta''mirlangan yorug'' kvartira. Barcha zarur mebel va maishiy texnika mavjud. Uzoq muddatli ijaraga beriladi.', 650, 'rent', 'apartment', 'Toshkent', 'Chilonzor', 'Chilonzor tumani, 9-kvartal, Bunyodkor shoh ko''chasi', 2, 65, 4, 9, 'renovated', array['furniture', 'air_conditioning', 'internet', 'balcony', 'heating']::text[], 'approved', false, false, now() - interval '3 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1460317442991-0ec209397118?auto=format&fit=crop&w=1600&q=80', 4);
  -- 3. Mirzo Ulug'bekdagi basseynli villa
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Mirzo Ulug''bekdagi basseynli villa', 'Yashil bog'' va ochiq basseyn bilan o''ralgan zamonaviy villa. Ikki qavat, beshta yotoqxona, keng terrasa va ikki avtomobilga mo''ljallangan garaj. Tinch va obod mahallada joylashgan.', 480000, 'sale', 'villa', 'Toshkent', 'Mirzo Ulug''bek', 'Mirzo Ulug''bek tumani, Qorasuv ko''chasi, 27', 5, 420, null, 2, 'new', array['pool', 'garden', 'parking', 'terrace', 'security', 'cctv', 'air_conditioning', 'fireplace']::text[], 'approved', false, false, now() - interval '5 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1600&q=80', 4);
  -- 4. Yakkasaroyda penthaus
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Yakkasaroyda penthaus', 'Shahar markazi manzarasiga ega yuqori qavatdagi penthaus. Ikki tomonlama terrasa, baland shiftlar va dizaynerlik interyeri. Konsyerj xizmati va fitnes zal bilan ta''minlangan majmua.', 310000, 'sale', 'apartment', 'Toshkent', 'Yakkasaroy', 'Yakkasaroy tumani, Shota Rustaveli ko''chasi, 45', 4, 210, 16, 16, 'new', array['elevator', 'terrace', 'concierge', 'gym', 'parking', 'air_conditioning', 'smart_home', 'security']::text[], 'approved', false, false, now() - interval '7 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1560185127-6ed189bf02f4?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1600566752355-35792bedcfea?auto=format&fit=crop&w=1600&q=80', 3);
  -- 5. Mirobodda mebelli 3 xonali kvartira
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Mirobodda mebelli 3 xonali kvartira', 'Elchixonalar hududiga yaqin, sokin ko''chadagi keng kvartira. Yevropa sifatidagi ta''mir, to''liq jihozlangan oshxona va ikki hammom. Xorijiy mutaxassislar uchun ideal.', 1200, 'rent', 'apartment', 'Toshkent', 'Mirobod', 'Mirobod tumani, Taras Shevchenko ko''chasi, 12', 3, 105, 7, 10, 'renovated', array['furniture', 'elevator', 'air_conditioning', 'internet', 'parking', 'heating']::text[], 'approved', false, false, now() - interval '9 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1556912173-3bb406ef7e77?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1560185007-cde436f6a4d0?auto=format&fit=crop&w=1600&q=80', 4);
  -- 6. Shayxontohurda hovli uy
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Shayxontohurda hovli uy', 'Eski shahar ruhini saqlagan, to''liq ta''mirlangan ikki qavatli hovli uy. Ichki hovli, mevali daraxtlar va alohida mehmonxona. Bozor va maktabga yaqin.', 185000, 'sale', 'house', 'Toshkent', 'Shayxontohur', 'Shayxontohur tumani, Samarqand darvoza ko''chasi, 61', 4, 240, null, 2, 'renovated', array['garden', 'parking', 'heating', 'storage', 'internet']::text[], 'approved', false, false, now() - interval '11 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1600121848594-d8644e57abab?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1565538810643-b5bdb714032a?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1560185893-a55cbc8c57e8?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1629079447777-1e605162dc8d?auto=format&fit=crop&w=1600&q=80', 4);
  -- 7. Yunusobodda ijaraga hovli uy
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Yunusobodda ijaraga hovli uy', 'Oilaviy hayot uchun yaratilgan keng uy: besh yotoqxona, katta bog'' va yopiq avtoturargoh. Yaqin atrofda xalqaro maktablar va savdo markazlari joylashgan.', 2500, 'rent', 'house', 'Toshkent', 'Yunusobod', 'Yunusobod tumani, 11-mavze, Bog''ishamol ko''chasi, 33', 5, 320, null, 2, 'renovated', array['garden', 'parking', 'furniture', 'air_conditioning', 'security', 'playground']::text[], 'approved', false, false, now() - interval '13 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1600047509358-9dc75507daeb?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1600210491892-03d54c0aaf87?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1600489000022-c2086d79f9d4?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=1600&q=80', 4);
  -- 8. Chilonzorda arzon 2 xonali kvartira
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Chilonzorda arzon 2 xonali kvartira', 'Birinchi uy uchun qulay variant. Kvartira ta''mirga muhtoj, ammo joylashuvi juda qulay: metro, maktab va bozor yonida. Hujjatlari tayyor.', 58000, 'sale', 'apartment', 'Toshkent', 'Chilonzor', 'Chilonzor tumani, 19-kvartal, Qatortol ko''chasi', 2, 54, 3, 5, 'needs_repair', array['balcony', 'storage', 'heating']::text[], 'approved', false, false, now() - interval '15 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1615874959474-d609969a20ed?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1600&q=80', 3);
  -- 9. Mirzo Ulug'bekda yangi binodagi kvartira
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Mirzo Ulug''bekda yangi binodagi kvartira', '2025-yilda foydalanishga topshirilgan zamonaviy majmuadagi kvartira. Ochiq rejalashtirish, keng oshxona-mehmonxona va shahar manzarasi. Yer osti avtoturargohi mavjud.', 142000, 'sale', 'apartment', 'Toshkent', 'Mirzo Ulug''bek', 'Mirzo Ulug''bek tumani, Buyuk Ipak Yo''li ko''chasi, 154', 3, 98, 9, 14, 'new', array['elevator', 'parking', 'balcony', 'security', 'playground', 'cctv']::text[], 'approved', false, false, now() - interval '17 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1600210492493-0946911123ea?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1600566752355-35792bedcfea?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=80', 4);
  -- 10. Yakkasaroyda studiya kvartira
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Yakkasaroyda studiya kvartira', 'Shahar markazida yolg''iz yoki juftlik uchun qulay studiya. Zamonaviy ta''mir, mebel va texnika bilan. Kafe va parklar piyoda masofada.', 550, 'rent', 'apartment', 'Toshkent', 'Yakkasaroy', 'Yakkasaroy tumani, Bobur ko''chasi, 8', 1, 42, 6, 9, 'renovated', array['furniture', 'air_conditioning', 'internet', 'elevator']::text[], 'approved', false, false, now() - interval '19 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1617104678098-de229db51175?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1600&q=80', 4);
  -- 11. Samarqandda zamonaviy villa
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Samarqandda zamonaviy villa', 'Registondan 15 daqiqalik masofada joylashgan yangi villa. Olti yotoqxona, basseyn, keng bog'' va mehmonlar uchun alohida uy. Butik mehmonxona sifatida ham foydalanish mumkin.', 360000, 'sale', 'villa', 'Samarqand', 'Universitet xiyoboni', 'Samarqand, Universitet xiyoboni, 17', 6, 500, null, 2, 'new', array['pool', 'garden', 'parking', 'terrace', 'security', 'air_conditioning', 'fireplace']::text[], 'approved', false, false, now() - interval '21 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1600566753151-384129cf4e3e?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1556912173-3bb406ef7e77?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1629079447777-1e605162dc8d?auto=format&fit=crop&w=1600&q=80', 4);
  -- 12. Samarqand markazida 2 xonali kvartira
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Samarqand markazida 2 xonali kvartira', 'Tarixiy markazga yaqin, yorug'' va toza kvartira. Yangi mebel, konditsioner va tez internet. Talabalar va yosh oilalar uchun mos.', 450, 'rent', 'apartment', 'Samarqand', 'Markaz', 'Samarqand, Amir Temur ko''chasi, 52', 2, 70, 2, 5, 'renovated', array['furniture', 'air_conditioning', 'internet', 'balcony']::text[], 'approved', false, false, now() - interval '23 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1600573472550-8090b5e0745e?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1565538810643-b5bdb714032a?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1556020685-ae41abfc9365?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=1600&q=80', 3);
  -- 13. Samarqandda an'anaviy hovli uy
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Samarqandda an''anaviy hovli uy', 'Milliy uslubdagi naqshinkor ayvon va keng hovliga ega uy. To''liq ta''mirlangan, gaz va suv quvurlari yangilangan. Tinch mahallada joylashgan.', 120000, 'sale', 'house', 'Samarqand', 'Bog''ishamol', 'Samarqand, Bog''ishamol mahallasi, 9', 4, 210, null, 1, 'renovated', array['garden', 'parking', 'heating', 'storage']::text[], 'approved', false, false, now() - interval '25 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1613545325278-f24b0cae1224?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1600489000022-c2086d79f9d4?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1600&q=80', 4);
  -- 14. Buxoroda eski shahar uyi
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Buxoroda eski shahar uyi', 'Ark qal''asiga yaqin joylashgan, tarixiy muhitdagi uy. Ta''mirga muhtoj, ammo mehmon uyi yoki galereya uchun noyob imkoniyat.', 95000, 'sale', 'house', 'Buxoro', 'Eski shahar', 'Buxoro, Eski shahar, Xo''ja Nurobod ko''chasi, 4', 3, 180, null, 1, 'needs_repair', array['garden', 'storage']::text[], 'approved', false, false, now() - interval '27 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1615529182904-14819c35db37?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1600566752355-35792bedcfea?auto=format&fit=crop&w=1600&q=80', 4);
  -- 15. Buxoroda ta'mirlangan kvartira
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Buxoroda ta''mirlangan kvartira', 'Yangi shahar qismidagi qulay kvartira. Sifatli ta''mir, keng balkon va yaqin atrofda barcha infratuzilma.', 48000, 'sale', 'apartment', 'Buxoro', 'Markaz', 'Buxoro, Mustaqillik ko''chasi, 21', 2, 62, 4, 9, 'renovated', array['balcony', 'elevator', 'heating', 'internet']::text[], 'approved', false, false, now() - interval '29 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1616047006789-b7af5afb8c20?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=1600&q=80', 4);
  -- 16. Buxoroda ijaraga villa
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Buxoroda ijaraga villa', 'Dam olish va mehmonlarni kutish uchun yaratilgan villa: basseyn, bog'' va keng terrasa. Qisqa va uzoq muddatli ijaraga beriladi.', 1800, 'rent', 'villa', 'Buxoro', 'Markaz', 'Buxoro, Navoiy shoh ko''chasi, 88', 5, 380, null, 2, 'new', array['pool', 'garden', 'parking', 'furniture', 'air_conditioning', 'terrace']::text[], 'approved', false, false, now() - interval '31 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1616137466211-f939a420be84?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1560185007-cde436f6a4d0?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=1600&q=80', 3);
  -- 17. Mirobodda premium villa
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Mirobodda premium villa', 'Shahar markazidagi kamyob premium villa: uch qavat, oltita yotoqxona, shaxsiy fitnes zal va basseyn. Aqlli uy tizimi va 24/7 qo''riqlash.', 650000, 'sale', 'villa', 'Toshkent', 'Mirobod', 'Mirobod tumani, Afrosiyob ko''chasi, 3', 6, 550, null, 3, 'new', array['pool', 'gym', 'smart_home', 'security', 'cctv', 'parking', 'garden', 'fireplace', 'air_conditioning']::text[], 'approved', false, false, now() - interval '33 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1560185893-a55cbc8c57e8?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1629079447777-1e605162dc8d?auto=format&fit=crop&w=1600&q=80', 4);
  -- 18. Yunusobodda yangi 3 xonali kvartira
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Yunusobodda yangi 3 xonali kvartira', 'Yangi majmuada birinchi marta ijaraga berilayotgan kvartira. Shahar manzarasi, to''liq mebel va yer osti avtoturargohi.', 900, 'rent', 'apartment', 'Toshkent', 'Yunusobod', 'Yunusobod tumani, Shahriston ko''chasi, 5', 3, 90, 11, 16, 'new', array['furniture', 'elevator', 'parking', 'air_conditioning', 'internet', 'security']::text[], 'approved', false, false, now() - interval '35 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1618219908412-a29a1bb7b86e?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1556912173-3bb406ef7e77?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1574362848149-11496d93a7c7?auto=format&fit=crop&w=1600&q=80', 4);
  -- 19. Shayxontohurda 2 xonali kvartira
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Shayxontohurda 2 xonali kvartira', 'Hadra maydoniga yaqin, ta''mirlangan kvartira. Yorug'' xonalar, oshxonada o''rnatilgan texnika. Ijara uchun investitsiya sifatida ham qulay.', 76000, 'sale', 'apartment', 'Toshkent', 'Shayxontohur', 'Shayxontohur tumani, Navoiy ko''chasi, 30', 2, 68, 5, 9, 'renovated', array['elevator', 'balcony', 'heating', 'internet']::text[], 'approved', false, false, now() - interval '37 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1618220179428-22790b461013?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1565538810643-b5bdb714032a?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1615874959474-d609969a20ed?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=80', 4);
  -- 20. Mirzo Ulug'bekda ijaraga lyuks villa
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Mirzo Ulug''bekda ijaraga lyuks villa', 'Diplomatlar va xalqaro kompaniyalar rahbarlari uchun villa. Basseyn, bog'', xizmatchilar uchun xona va to''liq jihozlangan interyer.', 4500, 'rent', 'villa', 'Toshkent', 'Mirzo Ulug''bek', 'Mirzo Ulug''bek tumani, Darxon ko''chasi, 14', 5, 450, null, 2, 'new', array['pool', 'garden', 'furniture', 'security', 'parking', 'air_conditioning', 'gym', 'concierge']::text[], 'approved', false, false, now() - interval '39 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1599809275671-b5942cabc7a2?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1600&q=80', 3);
  -- 21. Chilonzorda ikki qavatli uy
  insert into public.properties (seller_id, title, description, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, status, is_hidden, has_3d_tour, created_at)
  values (v_seller, 'Chilonzorda ikki qavatli uy', 'Keng hovli va zamonaviy ta''mirga ega ikki qavatli uy. To''rtta yotoqxona, garaj va yozgi oshxona. Oilaviy yashash uchun qulay.', 160000, 'sale', 'house', 'Toshkent', 'Chilonzor', 'Chilonzor tumani, Muqimiy ko''chasi, 77', 4, 260, null, 2, 'renovated', array['garden', 'parking', 'heating', 'storage', 'cctv']::text[], 'approved', false, false, now() - interval '41 days')
  returning id into v_id;
  insert into public.property_images (property_id, url, sort_order) values
    (v_id, 'https://images.unsplash.com/photo-1568605114967-8130f3a36994?auto=format&fit=crop&w=1600&q=80', 0),
    (v_id, 'https://images.unsplash.com/photo-1631679706909-1844bbd07221?auto=format&fit=crop&w=1600&q=80', 1),
    (v_id, 'https://images.unsplash.com/photo-1600489000022-c2086d79f9d4?auto=format&fit=crop&w=1600&q=80', 2),
    (v_id, 'https://images.unsplash.com/photo-1617104678098-de229db51175?auto=format&fit=crop&w=1600&q=80', 3),
    (v_id, 'https://images.unsplash.com/photo-1600566752355-35792bedcfea?auto=format&fit=crop&w=1600&q=80', 4);

  raise notice 'DREAMHOME demo: 21 properties created for %', v_email;
end $$;
