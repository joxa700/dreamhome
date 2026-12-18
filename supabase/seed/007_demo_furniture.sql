-- =====================================================================
--  DREAMHOME — seed 007: DREAMHOME Interior demo products (20)
--  Run after migrations 006 and 008. Safe to re-run: rows are keyed by fixed ids
--  and updated in place.
--
--  Five zones × four slots, every slot filled. Prices in so'm.
--  Models and thumbnails ship with the site (public/furniture/, served at
--  /furniture/...), so nothing has to be uploaded to the bucket for the
--  demo. Products the admin adds later go to the "furniture" bucket.
--  Model sources: public/furniture/CREDITS.md (Poly Haven, CC0).
--  variant_material: the GLB material a colour variant paints — for seating
--  only the upholstery (scripts/furniture-split.mjs), never legs or frame;
--  null = the largest material of the model.
--
--  If an admin already put an *active* product into one of these slots,
--  the insert for that slot fails on furniture_active_slot_key: deactivate
--  or move that product first.
-- =====================================================================

insert into public.furniture_products (
  id, zone, slot, name_uz, name_ru, name_en,
  description_uz, description_ru, description_en,
  price_uzs, material, width_cm, depth_cm, height_cm,
  model_url, thumbnail_url, variants, variant_material, is_active
)
values
-- ------------------------------------------------------------ living
(
  'f0000000-0000-4000-8000-000000000101', 'living', 1,
  'Chesterfield divani', 'Диван Chesterfield', 'Chesterfield sofa',
  'Ikki o''rinli klassik divan: qo''lda tikilgan kapiton, buklangan suyanchiqlar va naturallik saqlangan teri. Qattiq qayin karkasi, poroloni yuqori zichlikda.',
  'Классический двухместный диван: ручная каретная стяжка, скруглённые подлокотники и натуральная кожа. Каркас из массива берёзы, наполнитель — ППУ высокой плотности.',
  'A classic two-seater with hand-tufted buttons, rolled arms and full-grain leather. Solid birch frame, high-density foam seat.',
  18900000, 'leather,oak', 181, 82, 71,
  '/furniture/models/living-chesterfield-sofa.glb', '/furniture/thumbs/living-chesterfield-sofa.webp',
  '[{"name_uz":"Qora","name_ru":"Чёрный","name_en":"Black","hex":"#1f1d1b"},
    {"name_uz":"Konyak","name_ru":"Коньяк","name_en":"Cognac","hex":"#8a4b26"},
    {"name_uz":"Shokolad","name_ru":"Шоколад","name_en":"Chocolate","hex":"#4a2e22"}]',
  'leather',
  true
),
(
  'f0000000-0000-4000-8000-000000000102', 'living', 2,
  'Oslo kreslosi', 'Кресло Oslo', 'Oslo armchair',
  'Eman karkasli past kreslo: keng qo''l tayanchlari, teri o''rindiq va yostiqli suyanchiq. Kitob o''qish va mehmon kutish uchun.',
  'Низкое кресло на дубовом каркасе: широкие подлокотники, кожаное сиденье и мягкая спинка. Для чтения и приёма гостей.',
  'A low armchair on an oak frame with wide arms, a leather seat and a cushioned back. Made for reading and for guests.',
  7490000, 'oak,leather', 82, 99, 102,
  '/furniture/models/living-armchair-oslo.glb', '/furniture/thumbs/living-armchair-oslo.webp',
  '[{"name_uz":"Qora","name_ru":"Чёрный","name_en":"Black","hex":"#1c1c1c"},
    {"name_uz":"Karamel","name_ru":"Карамель","name_en":"Caramel","hex":"#a0693a"},
    {"name_uz":"Zaytun","name_ru":"Оливковый","name_en":"Olive","hex":"#5b5a3c"}]',
  'modern_arm_chair_01_pillow',
  true
),
(
  'f0000000-0000-4000-8000-000000000103', 'living', 3,
  'Beton jurnal stoli', 'Журнальный стол из бетона', 'Concrete coffee table',
  'Yengil arxitektura betonidan stol usti va eman oyoqlar. Sirti namlik va dog''dan himoyalangan.',
  'Столешница из облегчённого архитектурного бетона на дубовых опорах. Поверхность защищена от влаги и пятен.',
  'A lightweight architectural-concrete top on oak legs, sealed against moisture and stains.',
  4290000, 'concrete,oak', 120, 60, 39,
  '/furniture/models/living-coffee-table-concrete.glb', '/furniture/thumbs/living-coffee-table-concrete.webp',
  '[{"name_uz":"Tabiiy eman","name_ru":"Натуральный дуб","name_en":"Natural oak","hex":"#b88a55"},
    {"name_uz":"Yong''oq","name_ru":"Орех","name_en":"Walnut","hex":"#6b4a2f"}]',
  null,
  true
),
(
  'f0000000-0000-4000-8000-000000000104', 'living', 4,
  'Teri pufik', 'Кожаный пуф', 'Leather pouf',
  'Divan yoki kreslo yonidagi oyoq qo''yish uchun yumshoq pufik. Ikki qavatli tikuv, yashirin oyoqchalar.',
  'Мягкий пуф для ног у дивана или кресла. Двойная отстрочка, скрытые ножки.',
  'A soft footrest for the sofa or armchair, with double stitching and hidden feet.',
  2890000, 'leather', 88, 62, 62,
  '/furniture/models/living-leather-pouf.glb', '/furniture/thumbs/living-leather-pouf.webp',
  '[{"name_uz":"Qora","name_ru":"Чёрный","name_en":"Black","hex":"#1f1d1b"},
    {"name_uz":"Konyak","name_ru":"Коньяк","name_en":"Cognac","hex":"#8a4b26"}]',
  'leather',
  true
),
-- ----------------------------------------------------------- bedroom
(
'f0000000-0000-4000-8000-000000000201', 'bedroom', 1,
  'Platforma karavot', 'Кровать-платформа', 'Platform bed',
  'Past platformali karavot: vertikal tikuvli yumshoq bosh qismi va zig''ir mato qoplama. 140 × 200 sm matras uchun, ortopedik reykali asos bilan.',
  'Низкая кровать-платформа с мягким изголовьем в вертикальную стёжку и льняной обивкой. Под матрас 140 × 200 см, ортопедическое основание в комплекте.',
  'A low platform bed with a channel-tufted headboard and linen upholstery. Takes a 140 × 200 cm mattress; slatted base included.',
  24500000, 'linen,metal', 172, 214, 100,
  '/furniture/models/bedroom-bed-platform.glb', '/furniture/thumbs/bedroom-bed-platform.webp',
  '[{"name_uz":"Qum","name_ru":"Песочный","name_en":"Sand","hex":"#c9bba5"},
    {"name_uz":"Grafit","name_ru":"Графит","name_en":"Graphite","hex":"#5b5853"},
    {"name_uz":"Shalfey","name_ru":"Шалфей","name_en":"Sage","hex":"#9aa58f"}]',
  'upholstery',
  true
),
(
'f0000000-0000-4000-8000-000000000202', 'bedroom', 2,
  'Eman tumba', 'Дубовая тумба', 'Oak nightstand',
  'Qora po''lat oyoqlardagi eman tumba: latun tutqichli tortma va kitob uchun ochiq tokcha. Platforma karavot bilan bir to''plamda.',
  'Дубовая тумба на чёрных стальных ножках: ящик с латунной ручкой и открытая ниша для книг. В одной серии с кроватью-платформой.',
  'An oak nightstand on black steel legs, with a brass-handled drawer and an open niche for books. Matches the platform bed.',
  2650000, 'oak,metal', 50, 42, 52,
  '/furniture/models/bedroom-nightstand-oak.glb', '/furniture/thumbs/bedroom-nightstand-oak.webp',
  '[{"name_uz":"Asal eman","name_ru":"Медовый дуб","name_en":"Honey oak","hex":"#c99a63"},
    {"name_uz":"Tabiiy eman","name_ru":"Натуральный дуб","name_en":"Natural oak","hex":"#d9bf98"},
    {"name_uz":"Yong''oq","name_ru":"Орех","name_en":"Walnut","hex":"#6b4a2f"}]',
  null,
  true
),
(
'f0000000-0000-4000-8000-000000000203', 'bedroom', 3,
  'To''rt tortmali komod', 'Комод с четырьмя ящиками', 'Four-drawer chest',
  'Qora po''lat ramkadagi baland komod: to''rtta eman tortma va tepada ikki ochiq tokcha. Kitob, savat va dekor uchun.',
  'Высокий комод в чёрной стальной раме: четыре дубовых ящика и две открытые полки сверху — для книг, корзин и декора.',
  'A tall chest in a black steel frame: four oak drawers below, two open shelves above for books, baskets and decor.',
  9800000, 'oak,metal', 114, 49, 188,
  '/furniture/models/bedroom-chest-of-drawers.glb', '/furniture/thumbs/bedroom-chest-of-drawers.webp',
  '[{"name_uz":"Tabiiy eman","name_ru":"Натуральный дуб","name_en":"Natural oak","hex":"#b88a55"},
    {"name_uz":"Yong''oq","name_ru":"Орех","name_en":"Walnut","hex":"#5a3a24"},
    {"name_uz":"Qora","name_ru":"Чёрный","name_en":"Black","hex":"#262422"}]',
  null,
  true
),
(
'f0000000-0000-4000-8000-000000000204', 'bedroom', 4,
  'Ravoqli oyna', 'Арочное зеркало', 'Arched mirror',
  'Ingichka latun ramkadagi bo''y-bast ravoqli oyna, po''lat tayanchda turadi. Yotoqxona yoki kiyinish xonasi uchun.',
  'Арочное зеркало в полный рост в тонкой латунной раме, на стальной опоре. Для спальни или гардеробной.',
  'A full-length arched mirror in a slim brass frame, on a steel foot. For a bedroom or a dressing room.',
  1950000, 'brass,glass', 60, 25, 172,
  '/furniture/models/bedroom-mirror-arched.glb', '/furniture/thumbs/bedroom-mirror-arched.webp',
  '[{"name_uz":"Latun","name_ru":"Латунь","name_en":"Brass","hex":"#b8955a"},
    {"name_uz":"Qora","name_ru":"Чёрный","name_en":"Black","hex":"#1d1c1b"}]',
  null,
  true
),
-- ----------------------------------------------------------- kitchen
(
  'f0000000-0000-4000-8000-000000000301', 'kitchen', 1,
  'Dumaloq bar stoli', 'Круглый барный стол', 'Round bar table',
  'Diametri 140 sm, balandligi 101 sm bo''lgan baland stol: oshxona orolchasi yoki nonushta burchagi uchun. To''rtta bar stul sig''adi.',
  'Высокий стол диаметром 140 см и высотой 101 см — для кухонной зоны или уголка для завтрака. Помещаются четыре барных стула.',
  'A tall table, 140 cm across and 101 cm high, for a kitchen corner or breakfast nook. Seats four bar stools.',
  6400000, 'oak', 140, 140, 101,
  '/furniture/models/kitchen-dining-table-round.glb', '/furniture/thumbs/kitchen-dining-table-round.webp',
  '[{"name_uz":"Tabiiy eman","name_ru":"Натуральный дуб","name_en":"Natural oak","hex":"#b88a55"},
    {"name_uz":"Yong''oq","name_ru":"Орех","name_en":"Walnut","hex":"#6b4a2f"},
    {"name_uz":"Qora","name_ru":"Чёрный","name_en":"Black","hex":"#262422"}]',
  null,
  true
),
(
  'f0000000-0000-4000-8000-000000000302', 'kitchen', 2,
  'Teri ovqat stuli', 'Обеденный стул с кожей', 'Leather dining chair',
  'Kapitonli baland suyanchiq va eko-teri qoplama. Oyoqlari massiv buk, ostida kigiz qo''yilgan.',
  'Высокая спинка с каретной стяжкой и обивка из экокожи. Ножки из массива бука с войлочными накладками.',
  'A tall tufted back in eco-leather on solid beech legs with felt pads.',
  2190000, 'eco_leather,oak', 43, 58, 97,
  '/furniture/models/kitchen-dining-chair-leather.glb', '/furniture/thumbs/kitchen-dining-chair-leather.webp',
  '[{"name_uz":"Qora","name_ru":"Чёрный","name_en":"Black","hex":"#23201e"},
    {"name_uz":"Kulrang","name_ru":"Серый","name_en":"Grey","hex":"#6b6661"},
    {"name_uz":"Konyak","name_ru":"Коньяк","name_en":"Cognac","hex":"#8a4b26"}]',
  'eco_leather',
  true
),
(
  'f0000000-0000-4000-8000-000000000303', 'kitchen', 3,
  'Yog''och bar stuli', 'Деревянный барный стул', 'Wooden bar stool',
  'Dumaloq o''rindiqli, oyoq tayanchli bar stuli. Bar stoli bilan bir balandlikda.',
  'Барный стул с круглым сиденьем и подставкой для ног. По высоте подходит к барному столу.',
  'A bar stool with a round seat and a foot ring, sized for the round bar table.',
  1690000, 'oak', 48, 49, 75,
  '/furniture/models/kitchen-bar-stool.glb', '/furniture/thumbs/kitchen-bar-stool.webp',
  '[{"name_uz":"Yong''oq","name_ru":"Орех","name_en":"Walnut","hex":"#6b4a2f"},
    {"name_uz":"Tabiiy eman","name_ru":"Натуральный дуб","name_en":"Natural oak","hex":"#b88a55"},
    {"name_uz":"Qora","name_ru":"Чёрный","name_en":"Black","hex":"#262422"}]',
  null,
  true
),
(
'f0000000-0000-4000-8000-000000000304', 'kitchen', 4,
  'Reykali bufet', 'Буфет с рейками', 'Slatted sideboard',
  'Past va uzun yong''oq bufet: reykali surma eshiklar, ichida tokchalar, ingichka metall oyoqlar. Idish, choy to''plami yoki televizor uchun.',
  'Низкий длинный буфет из ореха: раздвижные двери из реек, полки внутри, тонкие металлические ножки. Для посуды, сервизов или телевизора.',
  'A long, low walnut sideboard with slatted sliding doors, shelves inside and slim metal legs. For china, tea sets or a TV.',
  21900000, 'walnut,metal', 244, 52, 68,
  '/furniture/models/kitchen-sideboard.glb', '/furniture/thumbs/kitchen-sideboard.webp',
  '[{"name_uz":"Qora yong''oq","name_ru":"Тёмный орех","name_en":"Dark walnut","hex":"#3a271c"},
    {"name_uz":"Yong''oq","name_ru":"Орех","name_en":"Walnut","hex":"#5a3a24"}]',
  null,
  true
),
-- ------------------------------------------------------------ office
(
  'f0000000-0000-4000-8000-000000000401', 'office', 1,
  'Po''lat ish stoli', 'Стальной рабочий стол', 'Steel desk',
  '200 sm keng ish stoli: ikki tomonida tortmali tumbalar, kukun bo''yoqli po''lat korpus. Ikki monitor bemalol sig''adi.',
  'Рабочий стол шириной 200 см с тумбами по обеим сторонам, стальной корпус с порошковой покраской. Свободно помещаются два монитора.',
  'A 200 cm desk with drawer pedestals on both sides in powder-coated steel. Room for two monitors.',
  8700000, 'metal', 200, 95, 79,
  '/furniture/models/office-desk-steel.glb', '/furniture/thumbs/office-desk-steel.webp',
  '[]',
  null,
  true
),
(
  'f0000000-0000-4000-8000-000000000402', 'office', 2,
  'Aylanuvchi kreslo', 'Вращающееся кресло', 'Swivel lounge chair',
  'Egilgan faner qobiq ichida yumshoq teri yostiqlar, aylanuvchi to''rt oyoqli asos. Uzoq ishlash va dam olish uchun.',
  'Мягкие кожаные подушки в гнутой фанерной оболочке на вращающейся четырёхлучевой опоре. Для долгой работы и отдыха.',
  'Soft leather cushions in a bent-plywood shell on a four-star swivel base. For long work sessions and breaks.',
  11400000, 'leather,walnut,metal', 101, 119, 117,
  '/furniture/models/office-lounge-chair-swivel.glb', '/furniture/thumbs/office-lounge-chair-swivel.webp',
  '[{"name_uz":"Konyak","name_ru":"Коньяк","name_en":"Cognac","hex":"#8a4b26"},
    {"name_uz":"Qora","name_ru":"Чёрный","name_en":"Black","hex":"#1f1d1b"},
    {"name_uz":"Shokolad","name_ru":"Шоколад","name_en":"Chocolate","hex":"#4a2e22"}]',
  'leather',
  true
),
(
  'f0000000-0000-4000-8000-000000000403', 'office', 3,
  'Loft stellaji', 'Стеллаж в стиле лофт', 'Loft shelving',
  'Qora po''lat rama va eman tokchalardan iborat keng stellaj, pastida tortmali blok. Kitoblar, papkalar va dekor uchun.',
  'Широкий стеллаж: чёрная стальная рама, дубовые полки и блок ящиков внизу. Для книг, папок и декора.',
  'A wide unit with a black steel frame, oak shelves and a drawer block below, for books, files and decor.',
  7900000, 'metal,oak', 235, 72, 231,
  '/furniture/models/office-shelving-loft.glb', '/furniture/thumbs/office-shelving-loft.webp',
  '[{"name_uz":"Tabiiy eman","name_ru":"Натуральный дуб","name_en":"Natural oak","hex":"#b88a55"},
    {"name_uz":"Yong''oq","name_ru":"Орех","name_en":"Walnut","hex":"#6b4a2f"}]',
  null,
  true
),
(
  'f0000000-0000-4000-8000-000000000404', 'office', 4,
  'Stol chirog''i', 'Настольная лампа', 'Desk lamp',
  'Prujinali, istalgan burchakka buriladigan stol chirog''i. Stol chetiga qisqich bilan mahkamlanadi, E27 patron.',
  'Настольная лампа на пружинном кронштейне, поворачивается под любым углом. Крепится струбциной к краю стола, патрон E27.',
  'A spring-balanced lamp that holds any angle. Clamps to the edge of the desk; E27 socket.',
  890000, 'metal', 20, 61, 89,
  '/furniture/models/office-desk-lamp.glb', '/furniture/thumbs/office-desk-lamp.webp',
  '[{"name_uz":"Apelsin","name_ru":"Оранжевый","name_en":"Orange","hex":"#d0612b"},
    {"name_uz":"Qora","name_ru":"Чёрный","name_en":"Black","hex":"#1f1f1f"},
    {"name_uz":"Oq","name_ru":"Белый","name_en":"White","hex":"#efede8"}]',
  null,
  true
),
-- ------------------------------------------------------------- decor
(
  'f0000000-0000-4000-8000-000000000501', 'decor', 1,
  'Alokaziya, sopol tuvakda', 'Алоказия в керамическом горшке', 'Alocasia in a clay pot',
  'Keng bargli jonli o''simlik, qo''lda yasalgan terrakota tuvakda. Yarim soya va haftasiga bir marta sug''orishni yaxshi ko''radi.',
  'Живое растение с крупными листьями в терракотовом горшке ручной работы. Любит полутень и полив раз в неделю.',
  'A live broad-leaf plant in a handmade terracotta pot. Likes partial shade and water once a week.',
  1250000, 'live_plant,terracotta', 70, 66, 84,
  '/furniture/models/decor-plant-alocasia.glb', '/furniture/thumbs/decor-plant-alocasia.webp',
  '[]',
  null,
  true
),
(
  'f0000000-0000-4000-8000-000000000502', 'decor', 2,
  'Keramik ko''za', 'Керамический кувшин', 'Ceramic jug vase',
  'Bir dastali qo''lda yasalgan keramik ko''za-guldon. Quruq gullar yoki yolg''iz shox uchun.',
  'Керамический кувшин-ваза ручной работы с одной ручкой. Для сухоцветов или одной ветки.',
  'A handmade single-handle ceramic jug, for dried flowers or a single branch.',
  420000, 'ceramic', 18, 18, 34,
  '/furniture/models/decor-vase-jug.glb', '/furniture/thumbs/decor-vase-jug.webp',
  '[{"name_uz":"Sut rang","name_ru":"Молочный","name_en":"Milk","hex":"#ece6da"},
    {"name_uz":"Qum","name_ru":"Песочный","name_en":"Sand","hex":"#cdb89a"},
    {"name_uz":"Grafit","name_ru":"Графит","name_en":"Graphite","hex":"#4a4844"}]',
  null,
  true
),
(
'f0000000-0000-4000-8000-000000000503', 'decor', 3,
  'Shar osma chiroq', 'Подвесной светильник-шар', 'Globe pendant lamp',
  'Opal shishadan shar plafon va qora metall patron. Ovqat stoli yoki oshxona orolchasi ustiga, E27 lampa.',
  'Шар из опалового стекла и чёрный металлический патрон. Над обеденным столом или кухонным островом, лампа E27.',
  'An opal-glass globe on a black metal holder, for over a dining table or a kitchen island. E27 bulb.',
  5600000, 'glass,metal', 43, 43, 95,
  '/furniture/models/decor-pendant-globe.glb', '/furniture/thumbs/decor-pendant-globe.webp',
  '[]',
  null,
  true
),
(
  'f0000000-0000-4000-8000-000000000504', 'decor', 4,
  'Stol ramkasi', 'Настольная рамка', 'Standing picture frame',
  'Oq yog''och ramka, 13 × 18 sm surat uchun. Tokcha yoki tumba ustiga qo''yiladi.',
  'Белая деревянная рамка для фото 13 × 18 см — на полку или тумбу.',
  'A white wooden frame for a 13 × 18 cm print, for a shelf or a nightstand.',
  290000, 'oak,glass', 10, 22, 27,
  '/furniture/models/decor-picture-frame.glb', '/furniture/thumbs/decor-picture-frame.webp',
  '[{"name_uz":"Oq","name_ru":"Белый","name_en":"White","hex":"#f1ede4"},
    {"name_uz":"Tabiiy eman","name_ru":"Натуральный дуб","name_en":"Natural oak","hex":"#b88a55"}]',
  null,
  true
)
on conflict (id) do update set
  zone           = excluded.zone,
  slot           = excluded.slot,
  name_uz        = excluded.name_uz,
  name_ru        = excluded.name_ru,
  name_en        = excluded.name_en,
  description_uz = excluded.description_uz,
  description_ru = excluded.description_ru,
  description_en = excluded.description_en,
  price_uzs      = excluded.price_uzs,
  material       = excluded.material,
  width_cm       = excluded.width_cm,
  depth_cm       = excluded.depth_cm,
  height_cm      = excluded.height_cm,
  model_url      = excluded.model_url,
  thumbnail_url  = excluded.thumbnail_url,
  variants       = excluded.variants,
  variant_material = excluded.variant_material,
  is_active      = excluded.is_active;

-- Check:
--   select zone, count(*) from public.furniture_products where is_active group by zone order by zone;
