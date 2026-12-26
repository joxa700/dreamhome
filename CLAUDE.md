# DREAMHOME

Toshkent, Samarqand va Buxorodagi kvartira, hovli uy va villalar uchun premium ko'chmas mulk platformasi.
Sotuv va ijara e'lonlari admin moderatsiyasidan o'tgachgina katalogda chiqadi. **Butun sayt faqat kirgan foydalanuvchilar uchun** (009). UI tillari: o'zbek (asosiy), rus, ingliz.
Foydalanuvchi bilan muloqot tili — o'zbekcha.

## Stack

- React 19 + Vite 8, React Router 7 (`BrowserRouter`), JavaScript (TypeScript yo'q)
- Tailwind CSS 4 (`@tailwindcss/vite`, sozlamalar `src/index.css` dagi `@theme` ichida — `tailwind.config` fayli yo'q)
- framer-motion (sahifa/modal animatsiyalari, `MotionConfig reducedMotion="user"`)
- i18next + react-i18next + browser-languagedetector
- Supabase: Postgres + RLS, Auth (PKCE; email + parol 6 xonali kod bilan, Google OAuth), Storage, Edge Function (`create-staff`, Deno)
- recharts (admin grafiklari), browser-image-compression (rasmlarni brauzerda WebP ga siqish) — ikkalasi ham faqat kerak bo'lganda yuklanadi
- read-excel-file (o'qish) va write-excel-file (namuna) — Excel import, faqat import sahifasida, fayl tanlanganda yoki namuna so'ralganda yuklanadi. npm'dagi `xlsx` va `exceljs` ishlatilmasin: `npm audit` ikkalasida ham zaiflik ko'rsatadi
- leaflet — xaritalar, faqat `components/map/` ichida (`React.lazy`, xarita ekranga yaqinlashganda yuklanadi)
- three + @react-three/fiber + @react-three/drei — faqat 3D chunk'larda (`TourCanvas`, `ShowroomCanvas`, `ModelPreview`), asosiy paketga tushmaydi
- @react-three/postprocessing + postprocessing (N8AO, Bloom, ACES, Vignette, SMAA) — alohida `Effects` chunk'i, tur ekranga chiqqandan keyin yuklanadi
- Edge Functions: `create-staff` (admin), `send-lead` (ommaviy, zayavka → Telegram), `assistant` (AI yordamchi → Gemini API), `post-to-channel` (admin, tasdiqlangan e'lon → Telegram kanal)

Buyruqlar: `npm run dev`, `npm run build`, `npm run preview`. Node `>=20.19` (`package.json` → `engines`). Test va linter sozlanmagan — har o'zgarishdan keyin `npm run build` ishlatiladi.

`.env` (gitda yo'q, namunasi `.env.example`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY` (publishable/anon kalit). Ixtiyoriy: `VITE_MAP_TILE_URL`, `VITE_MAP_TILE_CREDIT` (boshqa xarita provayderi).
Service role kaliti hech qachon frontendga yoki gitga tushmasligi kerak — u faqat Edge Function muhitida.

## Papkalar

```
src/
  App.jsx                 marshrutlar; dashboard sahifalari React.lazy bilan
  main.jsx                provayderlar: Router > Auth > MotionConfig > Toast > Favorites > Cart
  fonts.css               Inter va Playfair Display (`assets/fonts/`, o'zimizda; lotin fayllarini `index.html` oldindan so'raydi)
  index.css               dizayn tokenlari va .btn / .card-lux / .input-lux kabi klasslar
  context/                AuthContext (session, profile, role; signInWithGoogle, verifySignupCode, resendSignupCode, verifyResetCode, `recovering`), FavoritesContext, CartContext (Interior savati, localStorage `dh_cart`)
  hooks/useCompare.js     taqqoslash ro'yxati + toastlar
  hooks/useSceneRecovery.js   3D sahna grafikasi uzilsa yoki qotsa: "O'rta" sifat, sahnani yangidan qurish, bo'lmasa xabar (tur va shourum)
  hooks/useAddToCart.js   Interior savatiga qo'shish + toast; useRatings.js — o'rtacha baholar (Map yoki null); useBundles.js / useAddBundle.js — komplektlar; useChannelPosts.js — moderatsiya sahifasida Telegram kanal holati va yuborish
  lib/
    supabase.js           klient; "Meni eslab qol" (localStorage / sessionStorage)
    properties.js         ommaviy so'rovlar (faqat approved && !is_hidden)
    listings.js           sotuvchi/admin: CRUD, rasm yuklash, moderatsiya, statistika, profil/avatar
    listingImport.js      e'lonlarni Excel'dan import: `COLUMNS`, namuna, o'qish (`readRows`), tekshirish va takrorlar (`checkRows`), qo'shish (`insertRows`)
    fetchAll.js           API bir so'rovda ko'pi bilan 1000 qator beradi — hammasini sahifalab oladi
    localList.js          localStorage ro'yxatlari: compare (max 3), recent (oxirgi 10)
    authRedirect.js       `?next=` yordamchilari: loginUrl, nextFrom, withNext, verifyEmailUrl, safeNext (faqat o'z sayt yo'li, auth sahifalarisiz)
    freshness.js          useReloadOnNewBuild: ochiq tab yangi deploy'ni sezsa (fokusda, ≤ 1/daq), keyingi o'tishda sahifani qayta yuklaydi (faqat PROD)
    staffApi.js           create-staff Edge Function klienti
    leads.js              send-lead klienti (`sendOrder` — furniture_order), +998 telefon maskasi, zayavkalar ro'yxati/holati, badge hisoblagichi (furniture_order'siz)
    furniture.js          DREAMHOME Interior: jihozlar CRUD, GLB/rasm yuklash (furniture bucket)
    orders.js             jihoz buyurtmalari: ORDER_STATUSES, admin ro'yxati/holati, `fetchMyOrders` (012 yo'q bo'lsa null), yangi buyurtmalar soni
    reviews.js            jihoz sharhlari: o'qish (6 tadan), saqlash, o'chirish, `fetchRatings` (014 yo'q bo'lsa null)
    bundles.js            komplektlar: narx (`discounted` — send-lead'dagi bilan bir xil bo'lsin), ommaviy va admin ro'yxati, saqlash (RPC)
    estimate.js           jihozlash smetasi: `canFurnish`, xonalar rejasi, 3 paket (rol → mahsulot, arzonroq bo'lsa komplektga yig'adi), almashtirish/ajratish, jami (React'siz mantiq)
    exchangeRate.js       USD → so'm kursi (017 yo'q bo'lsa `ready: false`), admin saqlashi
    assistant.js          `assistant` funksiyasi klienti, xato kodlari
    channel.js            `post-to-channel` klienti, `fetchChannelPosts` (020 yo'q bo'lsa null), xato kodlari
    webgl.js              `hasWebGL`
    dbErrors.js           `isMissingSchema(error)` — migratsiya hali ishga tushirilmagan (ustun/jadval yo'q); sahifalar shu bilan yiqilmay ishlaydi
    images.js             rasm o'lchami (`sized`, `photoProps` — srcset, `photoAlt` — xona nomi bilan alt), marketing rasmlari
    listingRenders.js     e'lonning vizualizatsiya rasmlari (`public/listings/`): manzildan taniydi, xona nomi, kichik nusxalar
    lazyPage.jsx          `lazyPage` (oldindan yuklansa kutish belgisisiz ochiladigan lazy sahifa, fayl topilmasa bir marta qayta yuklaydi), `onFirstInteraction`
    afterPaint.js         kadr chizilgandan keyin bajarish (scroll o'qish/yozish forced reflow bermasligi uchun)
    heroSlides.js         bosh sahifa slayderi: rasmlar tartibi, srcset, qoplama kuchi (`index.html` dagi preload bilan bir xil bo'lsin)
  components/
    layout/               Navbar, Footer, UserMenu (Avatar), LanguageSwitcher, Logo
    home/                 HeroSlider (bosh sahifa fonidagi 4 ta rasm va nuqtalar), SearchPanel
    property/             PropertyCard (FavoriteButton), Gallery, FiltersPanel, CompareBar, amenities.js
    map/                  LazyMap.jsx (xaritaga yagona kirish: ekranga yaqinlashganda yuklaydi, xatoda matn; `PropertyLocation` — e'lon sahifasi va admin ko'rigi),
                          leaflet.js (`createMap`: tile manzili, attribution, tugmalar — Leaflet'ni faqat shu papka import qiladi), map.css (qorong'i mavzu, narx yozuvlari),
                          ListingsMap (katalog), LocationMap (bitta joy), LocationPicker (formada belgilash), groups.js (ustma-ust tushgan narxlarni guruhlash — Leaflet'siz)
    about/                ListingJourney (scroll-hikoya, 5 qadam), CityMap (sxematik SVG xarita), LiveStats (count-up),
                          MortgageCalculator (annuitet, stavkani foydalanuvchi kiritadi), Faq
    leads/                LeadForm (PhoneField, honeypot), ContactSellerModal
    interior/             ProductView (360° + rang + soni — shourum modali va mahsulot sahifasi uchun umumiy), FurnitureCard, BundleCard (+ DiscountTag, OldPrice), FurnitureFilters
                          (katalog va shourum qidiruvi uchun), CartDock (shourumdan tashqarida suzuvchi savat tugmasi + savat/kassa panellari), ModelPreview (admin formasidagi GLB ko'rish, lazy chunk, `ref.snapshot()` → WebP)
    showroom/             DREAMHOME Interior 3D shourumi: layout.js (zal rejasi, zonalar, SLOT_CONFIG, placement, to'qnashuvlar —
                          three'siz), floor.js (pol materiali: och eman "archa" parket + oltin chiziqlar, shader), rig.js (o'yinchi holati, page ↔ sahna), Hud (minixarita, fokus kartasi, qidiruv, joystik —
                          three'siz), ProductModal (three'siz) + ProductViewer (360°, lazy), ShowroomCanvas, Hall, Products,
                          Player (WASD/pointer lock/touch, OBB to'qnashuv, nur bilan fokus), model.js (GLB nusxa, real o'lcham, rang),
                          dressingPlan.js (bezaklar rejasi, kolliderlar, orolcha, narx stendi joyi — three'siz),
                          Dressing (bezaklar: tour Built.js bilan qurilgan, rasm/yozuv atlaslari, instanced GLB o'simliklar),
                          Kiosk (aqlli kassa: ustun + suzuvchi golografik ekran, chek chiqishi), CartPanel (Drawer, QtyStepper,
                          VariantTag, savat — three'siz), CheckoutPanel (forma → chek + konfetti — three'siz)
    tour/                 floorplan.js (xonalar, devorlar, hammom qoplamasi, mebel joylashuvi — toza ma'lumot),
                          Apartment (qobiq, `shell.grow`), Furniture (Poly Haven GLB + Built), Built.js (o'zimiz modellagan
                          mebel: yumaloq qirrali, material bo'yicha birlashtirilgan), materials.js (PBR to'plamlar, progressiv
                          yuklash, world-UV, canvas rasmlar), sky.js (HDRI + panorama, shourum bilan umumiy),
                          quality.js (Yuqori/O'rta, three'siz), Effects (postprocessing, shourum ham ishlatadi),
                          GraphicsGuard (canvas ichida: kontekst yo'qolishi va < 5 fps ni sezadi, shourum ham ishlatadi),
                          TourCanvas (sahna, kamera, quyosh/HDRI/chiroqlar), TourLoader (three'siz)
    tour/xray/            "Texnik ko'rinish": systems.json (hamma trassa, radiator, rozetka, kalit va chiroq koordinatalari — toza ma'lumot),
                          model.js (elementlar, uzunlik, o'lchamlar `wallBoxes` va floorplan'dan, ranglar — three'siz), geometry.js (qatlam = bitta mesh va shader),
                          ghosts.js (shaffof materiallar), XrayScene (sahna, bosish, o'lcham yozuvlari), XrayPanel (tugmalar, ranglar izohi, kartochka — three'siz)
    orders/OrderParts.jsx OrderStatusBadge, OrderProgress (4 qadam), OrderItems, OrderNumber — xaridor va admin sahifalari uchun
    planner/              xona rejalashtirgich: plan.js (qoidalar: OBB to'qnashuv, devor, stol ustidagi mayda buyumlar, joy topish, localStorage
                          `dh_room_plan` — three'siz), PlannerScene (3D xona, sudrash va burish tutqichi; `frameloop="demand"`)
    estimate/             FurnishingEstimate (e'lon sahifasidagi bo'lim, lazy), EstimateSummary, EstimateModals (almashtirish, yuborish), EstimateDetails (zayavkalar sahifasi)
    assistant/            AssistantWidget (burchakdagi tugma, suhbat xotirada; `App.jsx` da marshrutlar yonida), ChatPanel (lazy oyna), useDodge (suzuvchi tugmalar sahifa tugmalarini to'smaydi), Answer (javob: kartochkalar, matnlar faqat i18n'dan)
    reviews/              Reviews (mahsulot sahifasidagi bo'lim), Stars (Stars, RatingBadge, StarInput)
    dashboard/ExchangeRateCard.jsx   Admin → Umumiy ko'rinish: dollar kursi va sanasi
    dashboard/ChannelPosts.jsx  Admin → E'lonlar: «Kanalda» belgisi, yuborish tugmasi, yuborilmaganlar ro'yxati
    dashboard/DashboardUI.jsx   PageHeader, StatCard, StatusBadge, EmptyState, ConfirmModal, FilterTabs
    ui/                   Icons (o'zimizning SVG), Modal, Toast, FormControls, Spinner, OtpInput (6 katak, paste), BrandLoader (sessiya tiklanguncha butun ekran), ImageWithFallback, FilterDrawer (telefonda filtrlar paneli)
  layouts/                MainLayout (Navbar + Footer + CompareBar), DashboardLayout (sidebar)
  pages/auth/             Login, Register, VerifyEmail (`/verify-email`), ForgotPassword (pochta → kod), ResetPassword (yangi parol),
                          CodeStep (kod + 60 s qayta yuborish, sessionStorage), GoogleButton, AuthLayout
  pages/                  Home, Properties, PropertyDetail, PropertyTour, Interior (lazy), FurnitureCatalog (lazy), FurnitureProduct (lazy), RoomPlanner (lazy), Contact, Compare, About (lazy), auth/*,
                          dashboard/LeadsPage (seller + admin), dashboard/{buyer,seller,admin}/*
                          admin/ImportListings — e'lonlarni Excel'dan import; admin/AdminFurniture, admin/FurnitureForm, admin/AdminBundles, admin/AdminOrders — DREAMHOME Interior
public/furniture/         demo jihozlar: models/*.glb (meshopt + WebP), thumbs/*.webp, CREDITS.md (Poly Haven, CC0)
scripts/furniture-assets.mjs  demo GLB'larni Poly Haven'dan yuklab optimallashtiradi (deps package.json'da yo'q, fayl boshida yozilgan)
scripts/furniture-built.mjs   o'zimiz modellagan 3 ta demo jihoz (karavot, tumba, oyna) → GLB (deps xuddi shunday)
scripts/furniture-split.mjs   bitta materialli o'rindiqlarni (divan, pufik, stul, kreslo) "qoplama" + "karkas" materiallariga ajratadi
scripts/showroom-floor.mjs    shourum polidagi "archa" parket teksturasini yig'adi (eman skanlari Poly Haven'dan, fayl boshida yozilgan)
scripts/tour-sky.mjs          turda deraza ortidagi shahar panoramasini (`env/city_{2k,4k}.webp`) Free Poly HDR rasmidan (CC0) tayyorlaydi
scripts/listing-photos.mjs    "Luxury Modern Apartment" vizualizatsiyalarini WebP qiladi (480, 960, 1200, 1536 px); asl rasmlar gitda yo'q
scripts/check-tour-systems.mjs  systems.json ni kvartira geometriyasi bilan solishtiradi (`--list` — hamma element ro'yxati)
scripts/hero-images.mjs       bosh sahifa slayderi rasmlarini Pexels'dan olib, 16:9 va 3:5 (telefon) WebP qiladi
public/home/hero/         slayder rasmlari, manba va litsenziya public/CREDITS.md da
public/listings/          e'lon rasmlari (hozircha faqat "Luxury Modern Apartment" vizualizatsiyalari)
public/showroom/floor/    herringbone_{256,1024,2048}_*.webp — shourum poli (jami ~0.5 MB, CC0, manbasi public/CREDITS.md da)
public/tour/              models/ (Poly Haven glTF, meshopt + WebP), textures/ (ambientCG PBR, 128/512/1024 WebP),
                          env/ (HDRI; `city_*` — turda deraza ortidagi panorama, `sky_*` — shourumniki), CREDITS.md — har bir asset manbasi (hammasi CC0)
  utils/                  geo.js (`locate(p)` → aniq joy yoki tuman/shahar markazi; shaharlar va Toshkent tumanlari markazlari, `COORD_LIMITS`), scatter.js (taxminiy e'lonlarni markaz atrofida tarqatish), format.js, validation.js (i18n kalit qaytaradi), listingRules.js (e'lon qoidalari: `validateStep`, `CITIES` — forma va import uchun umumiy), propertyFilters.js, furnitureFilters.js (kategoriya/rang ro'yxatlari, `colorFamily(hex)`,
                          qidiruv va filtr — brauzerda, chunki faol jihozlar ko'pi bilan 20 ta)
  i18n/                   index.js, locales/{uz,ru,en}.json
supabase/
  schema.sql              to'liq sxema (idempotent)
  migrations/             002, 004, 005, 006, 008, 009, 010, 011, 012, 013, 014, 015, 017, 018, 019, 020 (pastga qarang)
  templates/              confirm-signup.html, reset-password.html — Supabase email shablonlari (spam-xavfsiz: oddiy HTML, rasm/havolasiz; Subject 1-qatorda), dashboard'ga qo'lda
  seed/003_demo_properties.sql   21 ta demo e'lon
  seed/007_demo_furniture.sql    20 ta demo jihoz (5 zona × 4 joy), o'rindiqlarda `variant_material`
  seed/016_demo_bundles.sql      3 ta demo komplekt
  seed/021_luxury_apartment_photos.sql   faqat "Luxury Modern Apartment" ning rasmlari (eski qiymatlar va qaytarish SQL'i fayl boshida)
  functions/create-staff/ admin uchun xodimlarni boshqarish
  functions/_shared/phone.js  O'zbekiston mobil operator kodlari — yagona ro'yxat, saytdagi formalar ham, `send-lead` ham shundan oladi
  functions/_shared/estimate.js  smeta arifmetikasi (uy USD + jihoz so'm) — sayt ham, `send-lead` ham shundan oladi
  functions/_shared/colors.js  jihoz rang oilalari (`colorFamily`, `productColors`) — katalog filtri ham, `assistant` ham shundan oladi
  functions/_shared/redact.js  AI'ga ketadigan matndan telefon, email, havola, hujjat raqami va aytilgan ismni olib tashlaydi (narxlar qoladi)
  functions/assistant/    AI yordamchi: index.ts (JWT, limit, Gemini, bazadan qidiruv), plan.js (AI javobi sxemasi, prompt, tekshirish, shartlarni yumshatish — tarmoqsiz, Node'da sinaladi)
  functions/post-to-channel/  e'lonni Telegram kanalga joylash: index.ts (JWT + admin, belgi, Telegram), post.js (post matni, Telegram xatolari — tarmoqsiz, Node'da sinaladi)
  functions/send-lead/    ommaviy zayavka: validatsiya, spam himoyasi, insert, Telegram xabari
```

## Marshrutlar

- **Butun sayt login talab qiladi.** Mehmon faqat `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password` ni ochadi; boshqa har qanday yo'l
  (404 ham) → `/login?next=<yo'l+query+hash>`, kirgach (yoki ro'yxatdan o'tgach) o'sha yerga qaytadi (`next` bo'lmasa — bosh sahifa `/`, barcha rollar uchun; kabinet — avatar menyusida).
  Auth holati yuklanguncha `App` faqat `BrandLoader` ni chizadi (hech narsa miltillamaydi). Ataylab chiqishda (`signOut` → `signedOut`) — oddiy `/login`, `next`siz.
  Mehmon navbari: logo + til + Kirish / Ro'yxatdan o'tish (telefonda faqat logo + til — sahifaning o'zi forma); footer'da havolalar yo'q, CompareBar yo'q.
- Kirgan foydalanuvchi uchun: `/`, `/properties`, `/properties/:id`, `/compare`, `/about` (`?price=` + `#mortgage` → kalkulyator shu narx bilan), `/contact` (`?type=sell` → sotish arizasi)
- `/properties?view=map` — katalog xaritada, qolgan filtrlar o'sha-o'sha
- `/properties/:id/tour` — to'liq ekranli 3D tur, MainLayout'dan tashqarida, faqat `has_3d_tour = true` uchun
- `/interior/showroom` — DREAMHOME Interior 3D shourumi (to'liq ekran, MainLayout'dan tashqarida); savat va aqlli kassa shu sahifada; chiqish `/interior` ga; `?product=<id>` — kirgach o'sha jihoz oldiga yuradi
- `/interior?q=&category=&minPrice=&maxPrice=&color=a,b&material=a,b&sort=price_asc|price_desc` — mebel katalogi, navbar'da "Interior" (eski `/interior/catalog` shu yerga yo'naltiradi, filtrlar saqlanadi); `/interior/products/:id` — mahsulot sahifasi
- `/interior/planner` — 3D xona rejalashtirgich (to'liq ekran, MainLayout'dan tashqarida); `?add=<id>` — o'sha jihozni xonaga qo'yadi
- Faqat mehmonlar (`GuestRoute`): `/login`, `/register`, `/verify-email`, `/forgot-password`. `recovering` (parol kodi qabul qilindi) → `/reset-password`. Kirgandan keyin `?next=` ga, bo'lmasa `/` ga qaytaradi (kirgan foydalanuvchi `/login` ni ochsa ham). Auth sahifalari orasidagi havolalar `next` ni saqlaydi (`withNext`).
- `/buyer` — overview, `favorites`, `recent`, `orders` (Mening buyurtmalarim), `viewings`, `profile`
- `/seller` — overview, `properties`, `properties/new`, `properties/:id/edit`, `leads?status=`, `viewings`, `orders` (o'zi bergan buyurtmalar), `profile`
- `/admin` — overview, `properties?tab=pending|approved|rejected|all`, `properties/import`, `properties/:id/edit` (faqat adminning o'z e'loni), `users`, `leads?type=&status=`, `furniture?zone=`, `furniture/new`, `furniture/:id/edit`, `bundles`, `orders?status=`, `profile`
- `ProtectedRoute` (rolsiz — har qanday kirgan foydalanuvchi) barcha sahifalarni o'raydi; `roles={[...]}` — dashboardlar.

## Rollar mantiqi

- `profiles.role`: `buyer | seller | admin`.
- **Ommaviy ro'yxatdan o'tish faqat `buyer` yaratadi** (email ham, Google ham). `handle_new_user` triggeri metadata'dagi rolni e'tiborsiz qoldiradi,
  ism `full_name`/`name`, avatar `avatar_url`/`picture` (faqat https) dan (migratsiya 010; production'da 002 qo'llanmagan ekan — 010 tuzatdi).
- **Auth oqimlari:** ro'yxatdan o'tish → `/verify-email` (6 xonali kod, `verifyOtp type 'signup'`, `resend`, 60 s taymer); tasdiqlanmagan login →
  yangi kod + `/verify-email` (`notice: 'unverified'`); parolni tiklash → `/forgot-password` da kod (`type 'recovery'`) → `/reset-password`;
  Google → `signInWithOAuth` (avval `/auth/v1/settings` da provider yoqilganini tekshiradi), qaytish `/login?next=...`, PKCE kodni `detectSessionInUrl` almashtiradi.
  Ro'yxatdan o'tish (sessiyasiz javob) va tasdiqlanmagan login doim `/verify-email?email=…&next=…` ga (`verifyEmailUrl`); manzil `?email=` →
  router state → sessionStorage `dh_verify_email` dan olinadi. Eski "havola yuborildi" ekrani butunlay olib tashlangan.
- **Sotuvchini (xodimni) faqat admin ochadi** — Admin → Foydalanuvchilar → "Xodim qo'shish" → `create-staff` Edge Function (`list | create | deactivate | activate | delete`). Funksiya JWT'ni o'zi tekshiradi (gateway'da `verify_jwt` o'chiq, `supabase/config.jsonc`), chaqiruvchi `admin` bo'lishi shart, service role bilan ishlaydi. Deactivate — auth ban + sotuvchining barcha e'lonlari `is_hidden = true`.
- **Admin faqat SQL orqali tayinlanadi:** `update public.profiles set role = 'admin' where id = (select id from auth.users where email = '...');`
- `protect_profile_role` triggeri: foydalanuvchi o'z rolini o'zgartira olmaydi.

## Supabase jadvallari

| Jadval | Asosiy ustunlar |
|---|---|
| `profiles` | id (= auth.users.id), full_name, phone, avatar_url, role, created_at |
| `properties` | seller_id, title, description, price, listing_type (sale/rent), property_type (apartment/house/villa), city, district, address, bedrooms, area_m2, floor, total_floors, condition (new/renovated/needs_repair), amenities text[], status (pending/approved/rejected), rejection_reason, is_hidden, has_3d_tour, created_at, updated_at, latitude, longitude (019: ixtiyoriy, ikkalasi birga, O'zbekiston chegarasida) |
| `property_images` | property_id, url, sort_order (0 = muqova) |
| `favorites` | (user_id, property_id) PK |
| `leads` | property_id, property_title (snapshot), type (property_inquiry/contact/sell_request), status (new/contacted/closed), name, phone (`+998XXXXXXXXX`), message (≤ 1000), created_at, updated_at |
| `furniture_products` | name_uz/ru/en, description_uz/ru/en, price_uzs (int, so'm), material (vergul bilan kodlar: `oak,leather`), width_cm, depth_cm, height_cm, zone (living/bedroom/kitchen/office/decor), slot (1–4), model_url, thumbnail_url, variants jsonb `[{name_uz,name_ru,name_en,hex}]` (≤ 8), variant_material (008: GLB material nomi — rang faqat shunga tushadi; null = eng katta material), category (013: sofa/chair/table/bed/storage/lighting/decor), colors text[] (013: asl rang oilalari; variantlarniki brauzerda hex'dan topiladi), is_active, created_at, updated_at. Faol mahsulotlar orasida (zone, slot) unikal (`furniture_active_slot_key`) |
| `leads` (006, 008) | + type `furniture_order`, items jsonb `[{product_id,name,variant,variant_hex,qty,price}]` (name/variant — o'zbekcha, price — bir dona, so'm, serverda qayta o'qilgan), total_uzs bigint, address (008, ≤ 300). Buyurtmada items (1–50), total va address (≥ 5) majburiy |
| `leads` (012) | + user_id (buyurtma egasi, `send-lead` JWT'dan yozadi; 012 dan oldingi buyurtmalarda null — ularni faqat admin ko'radi), order_status (accepted → assembling → on_the_way → delivered, yoki cancelled; faqat `furniture_order` da, boshqa turlarda null). `items` qatorlarida name_ru/name_en, variant_ru/variant_en ham bor |
| `leads` (017) | + type `furnishing_estimate` (property bor, items/total_uzs buyurtmadagidek), estimate jsonb `{package, edited, listing_type, home_usd, list_total_uzs, discount_uzs, usd_uzs, rate_date, total_uzs, total_usd}` (total_* ijarada va kurssiz null) |
| `exchange_rate` (017) | id (doim true — bitta qator), usd_uzs, rate_date (kelajak sana rad etiladi), updated_at. Migratsiya kurs kiritmaydi — admin kiritguncha bo'sh |
| `furniture_reviews` (014) | product_id, user_id (birga unikal), author_name ("Aziz K." — bazadagi trigger profildan yozadi, email chiqmaydi), rating 1–5, comment (≤ 1000, ixtiyoriy), created_at, updated_at |
| `furniture_ratings` (view, 014) | product_id, average, reviews — `security_invoker` |
| `furniture_bundles` (015) | name_uz/ru/en, description_uz/ru/en, discount_percent (1–70), is_active. Narx saqlanmaydi — mahsulotlardan hisoblanadi |
| `furniture_bundle_items` (015) | bundle_id, product_id, qty (1–10), sort_order; komplektda 2–6 xil mahsulot |
| `ai_usage` (018) | (user_id, day) PK, requests — AI yordamchiga kunlik savollar soni (Toshkent kuni). Savol matni saqlanmaydi |
| `channel_posts` (020) | property_id (PK, e'lon o'chsa o'chadi), status (sending/sent/failed/unsure), error, message_id, updated_at. Qator yo'q = kanalga hech qachon yuborilmagan |
| `public_profiles` (view) | sotuvchi/admin ismi va avatari — telefonsiz |

Yordamchi funksiyalar: `is_admin()`, `user_role()` (SECURITY DEFINER, RLS rekursiyasiz).

Storage bucketlari (public read):
- `property-images` — yo'l `<user_id>/<property_id>/<uuid>.webp`, max 10 MB, ko'pi bilan 10 ta rasm
- `avatars` — yo'l `<user_id>/<uuid>.webp`, max 2 MB
- `furniture` (006) — yo'l `products/<product_id>/<uuid>.glb|.webp`, max 15 MB, yozish faqat admin. Demo jihozlar bucket'da emas, `/furniture/...` (public/) dan beriladi — ularni o'chirishda fayl o'chirilmaydi

## RLS qoidalari (qisqa)

- **009 — anon hech narsa o'qimaydi:** `properties`, `property_images`, `furniture_products` ning SELECT siyosatlari faqat `authenticated`, `anon` dan SELECT grantlari (va `public_profiles` view'dan — u owner-rights, RLS uni himoyalamaydi) olib tashlangan.
- **properties:** kirgan foydalanuvchi `status = 'approved' and not is_hidden` ni o'qiydi; egasi o'zinikini hammasini o'qiydi/tahrirlaydi/o'chiradi (rol hali `seller` yoki `admin` bo'lsa); faqat seller/admin yaratadi (`seller_id = auth.uid()`); admin hammasini o'qiydi/tahrirlaydi/o'chiradi.
- **Trigger `protect_property_fields`:** admin bo'lmagan foydalanuvchi `status`, `seller_id`, `created_at`, `rejection_reason` ni o'zgartira olmaydi. INSERT doim `pending`. `is_hidden`dan boshqa har qanday kontent o'zgarsa → `pending` + sabab tozalanadi. Faqat yashirish/ko'rsatish statusni saqlaydi.
- **Trigger `resubmit_on_image_change`:** sotuvchi rasm qo'shsa/o'chirsa/tartibini o'zgartirsa ham e'lon `pending` ga qaytadi.
- `rejected` holatida `rejection_reason` majburiy (constraint `rejected_needs_reason`).
- **property_images:** ota e'lon ko'rinsa o'qiladi; yozish — e'lon egasi yoki admin.
- **favorites:** faqat o'zinikini o'qish/qo'shish/o'chirish; faqat ko'rinadigan e'longa qo'shiladi.
- **profiles:** o'zinikini o'qish/tahrirlash; admin hammasini.
- **leads (005):** brauzerdan INSERT yo'q — faqat `send-lead` (service role). Sotuvchi o'z e'lonlarinikini, admin hammasini o'qiydi va **faqat `status`** ni o'zgartiradi (column grant + `protect_lead_fields` triggeri). O'chirish — admin.
- **Buyurtma holati (012):** xaridor o'z buyurtmalarini o'qiydi (`leads: buyer reads own orders`), `order_status` ni faqat admin o'zgartiradi (RLS + column grant + `protect_lead_fields` xato qaytaradi).
- **furniture_products (006):** kirgan foydalanuvchi `is_active` ni o'qiydi, admin hammasini o'qiydi/yozadi. Furniture buyurtmalari (`leads`) property'siz — egasi (012) va admin ko'radi; `items`/`total_uzs`/`address` ni hech kim o'zgartira olmaydi (column grant + `protect_lead_fields`).
- **furniture_reviews (014):** kirgan har kim o'qiydi; faqat o'z nomidan, faol jihozga, bittadan yozadi; o'zinikini tahrirlaydi (faqat `rating`, `comment` granti); o'chirish — egasi yoki admin.
- **furniture_bundles / _items (015):** kirgan foydalanuvchi faqat faol komplektlarni o'qiydi, yozish — admin (`save_furniture_bundle` RPC: komplekt va tarkibi bitta tranzaksiyada).
- **exchange_rate (017):** kirgan har kim o'qiydi, faqat admin yozadi, o'chirish yo'q. `furnishing_estimate` zayavkasini admin va o'sha e'lon sotuvchisi o'qiydi (005 siyosati), `estimate` ni brauzerdan o'zgartirib bo'lmaydi.
- **ai_usage (018):** RLS yoqilgan, siyosat yo'q: faqat service role. `ai_take_request` / `ai_return_request` funksiyalari ham faqat service role uchun.
- **channel_posts (020):** faqat admin o'qiydi, brauzerdan hech kim yozmaydi (admin ham). `claim_channel_post` RPC faqat service role uchun.
- **Storage:** bucketlar URL orqali ommaviy o'qiladi (009 da o'zgarmagan; URL'lar faqat himoyalangan API orqali topiladi). `property-images` ga faqat `<o'z id>/<o'z e'loni id>/` ichiga yuklash; o'chirish — egasi yoki admin. `avatars` — faqat o'z papkasi.

Frontend RLS'ga tayanadi, lekin ommaviy so'rovlar baribir `approved` + `!is_hidden` ni aniq filtrlaydi (`lib/properties.js`), chunki sotuvchi/admin RLS bo'yicha ko'proq ko'radi.

## Migratsiyalar

SQL Editor'da qo'lda ishga tushiriladi, barchasi qayta ishga tushirsa xavfsiz. Tartib:

1. `supabase/schema.sql` — to'liq sxema, RLS, `property-images` bucket
2. `supabase/migrations/002_buyer_only_signup.sql` — ro'yxatdan o'tish faqat buyer
3. `supabase/seed/003_demo_properties.sql` — demo e'lonlar (`v_email` dagi sotuvchi oldin yaratilgan bo'lishi kerak)
4. `supabase/migrations/004_day3.sql` — `rejection_reason`, `updated_at`, qayta tasdiqlash triggerlari, RLS yangilanishi, `avatars` bucket
5. `supabase/migrations/005_leads.sql` — leads: type/status/property_title, brauzerdan insert yopiladi, seller/admin status yangilaydi
6. `supabase/migrations/006_furniture.sql` — `furniture_products`, leads `furniture_order` + items/total_uzs, `furniture` bucket
7. `supabase/migrations/008_interior_checkout.sql` — `furniture_products.variant_material`, `leads.address`, `protect_lead_fields` yangilanishi
8. `supabase/seed/007_demo_furniture.sql` — 20 ta demo jihoz (qayta ishga tushirsa yangilaydi; 008 dan keyin — `variant_material` ustuni kerak)
9. `supabase/migrations/009_auth_required.sql` — butun sayt login talab qiladi: anon katalog, rasm, `public_profiles`, jihozlarni o'qimaydi
10. `supabase/migrations/010_oauth_signup.sql` — `handle_new_user`: har doim buyer, Google ismi/avatari
11. `supabase/migrations/011_viewings.sql` — ko'rishga yozilish (`viewing_requests`)
12. `supabase/migrations/012_order_status.sql` — buyurtma egasi (`user_id`) va holati (`order_status`)
13. `supabase/migrations/013_furniture_filters.sql` — jihoz kategoriyasi va ranglari (seed 007 dan keyin: 20 ta demo jihozni ham to'ldiradi)
14. `supabase/migrations/014_reviews.sql` — jihoz sharhlari va o'rtacha baho
15. `supabase/migrations/015_bundles.sql` — komplektlar, keyin `supabase/seed/016_demo_bundles.sql` (3 ta demo komplekt) va `send-lead` ni qayta deploy
16. `supabase/migrations/017_furnishing_estimate.sql` — `exchange_rate`, `furnishing_estimate` zayavkasi; keyin `send-lead` ni qayta deploy va Admin → Umumiy ko'rinish'da kursni kiritish
17. `supabase/migrations/018_ai_assistant.sql` — AI yordamchi kunlik limiti (`ai_usage`)
18. `supabase/migrations/019_property_location.sql` — e'lon koordinatalari (`latitude`, `longitude`)
19. `supabase/migrations/020_channel_posts.sql` — Telegram kanalga joylangan e'lonlar belgisi
20. `supabase/seed/021_luxury_apartment_photos.sql` — bitta e'lonning rasmlari (sayt deploy bo'lgandan keyin)

Yangi migratsiya: `supabase/migrations/00N_<nom>.sql`, idempotent (`if not exists`, `drop policy if exists`, `create or replace`), shu ro'yxatga qo'shing. Sxema o'zgarsa `schema.sql` ni ham yangilash kerakligini unutmang (010 schema.sql ga kiritilgan; 004, 005, 006, 008, 009, 011, 012, 013, 014, 015, 017, 018, 019, 020 kiritilmagan — schema.sql qayta ishga tushirilsa, ularni ham qayta ishga tushiring, (006 qayta ishga tushirilsa 017 ni ham: ikkalasi `leads_type_check` ni yozadi) aks holda eski `leads: anyone insert` siyosati va anon o'qishi qaytadi).

## Deploy (Vercel)

- `vercel.json`: framework `vite`, chiqish `dist`, barcha yo'llar `index.html` ga (SPA rewrite; mavjud fayllar — `/assets`, `/tour` — avval beriladi), `/assets/*` uchun 1 yillik immutable kesh.
- Vercel → Settings → Environment Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY` (Production va Preview). Ular build vaqtida bundle'ga yoziladi — o'zgarsa qayta deploy kerak.
- Supabase → Authentication → URL Configuration: Site URL = Vercel domeni, Redirect URLs ga `https://<domen>/login` va `https://<domen>/reset-password` (kod `window.location.origin` ishlatadi).
- `send-lead` secreti `SITE_URL` ni Vercel domeniga yangilang (Telegram xabaridagi havolalar).

## Edge Functions va secretlar

- Deploy: `npx supabase functions deploy <nom> --remote=dkseutvhviwhfcptcegl --no-verify-jwt --use-api` (barcha funksiyalarda `verify_jwt` o'chiq, `supabase/config.jsonc` — JWT'ni funksiyaning o'zi tekshiradi).
- Migratsiyani CLI bilan qo'llash: `npx supabase db query --remote -f supabase/migrations/<fayl>.sql` (agent rejimida `--yes` kerak; faqat o'qish uchun `--read-only`).
- `send-lead` secretlari: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `SITE_URL` — faqat `supabase secrets set` orqali, hech qachon frontend yoki gitga emas.
- `send-lead` qoidalari (009): `Authorization: Bearer <user JWT>` majburiy (`auth.getUser`), yo'q yoki yaroqsiz bo'lsa — 401 `unauthorized` (frontend: `leads.errors.unauthorized`); honeypot maydoni `website` (to'lsa — soxta muvaffaqiyat, hech narsa saqlanmaydi); bitta telefondan 10 daqiqada ko'pi bilan 3 ta (buyurtmalar ham shu hisobda); Telegram xatosi foydalanuvchiga ko'rsatilmaydi (zayavka baribir saqlanadi). Xato kodlari: `unauthorized`, `invalid_input` (+`fields`), `rate_limited`, `property_unavailable`, `product_unavailable` (+`products`: id'lar), `bundle_unavailable` (+`bundles`), `server_error`.
- Telefon: faqat haqiqiy mobil operator kodlari (`supabase/functions/_shared/phone.js`, `normalizeUzMobile`). Ro'yxat o'zgarsa `send-lead` ni qayta deploy qiling.
- `furniture_order`: brauzer faqat `items: [{product_id, variant: hex|null, qty}]` (1–20 qator, qty 1–10, bir xil qatorlar qo'shiladi), `address` (5–300), `message` (izoh) yuboradi. Funksiya narxni **har doim** `furniture_products` dan qayta o'qiydi (faol bo'lishi shart), variant hex mahsulotnikida bo'lishi shart, `total_uzs` ni o'zi hisoblaydi va `{ ok, id, items, total_uzs, created_at }` qaytaradi
  (komplekt qatori `items` ichida `{bundle_id, qty}`, ko'pi bilan 5 xil: tarkib va chegirma foizi bazadan o'qiladi, brauzerdan kelgan narx/foiz e'tiborsiz; javobda har mahsulot alohida, `bundle_id/bundle/discount_percent/list_price` bilan) — chek shu javobdan chiziladi. Telegram: «🛋 Yangi buyurtma», qatorlar (nom, rang, soni × narx), jami so'mda, ism, telefon, manzil, izoh, Toshkent vaqti.

- `furnishing_estimate` (017): `property_id`, `items` (buyurtmadagidek), `package`, `edited`. Uy narxi e'londan, kurs `exchange_rate` dan, chegirma komplektdan o'qiladi; brauzerdagi summalar e'tiborsiz. 017 yo'q bo'lsa 503 `not_ready`. Javob: `{ ok, id, items, total_uzs, estimate, created_at }`.

- `assistant` secretlari: `GEMINI_API_KEY` (majburiy), ixtiyoriy `GEMINI_MODEL` (standart `gemini-3.5-flash-lite`, 2026-12-24 da rasmiy hujjatdan: barqaror, bepul tarifda, o'chirish sanasi yo'q) va `AI_DAILY_LIMIT` (standart 20). Modelni almashtirish: `npx supabase secrets set GEMINI_MODEL=<nom> --remote=dkseutvhviwhfcptcegl`, qayta deploy kerak emas.
- `assistant` qoidasi: Gemini **faqat gapni filtrlarga aylantiradi** (`plan.js` sxemasi). E'lon, narx va sonlar bazadan, javob matni i18n'dan (`assistant.*`), modelning matni saytga chiqmaydi. Yangi imkoniyat qo'shganda shu qoida saqlansin.
- `assistant` so'rovi: `{ message (≤ 500), history? (oxirgi 3 tasi: { text, plan }) }`. Xato kodlari: `unauthorized`, `invalid_input`, `message_long`, `daily_limit` (429, foydalanuvchi limiti), `ai_limit` (503, Gemini 429), `ai_unavailable`, `not_ready` (018 yoki kalit yo'q), `server_error`. Gemini javob bermasa savol limitdan qaytariladi.
- Gemini'ga foydalanuvchi id'si, emaili va profili yuborilmaydi. Bepul tarifda Google so'rov matnini o'z mahsulotlarini yaxshilashda ishlatishi mumkin, shuning uchun chatda ogohlantirish bor.

- `post-to-channel` secretlari: `TELEGRAM_BOT_TOKEN` (`send-lead` bilan umumiy), `TELEGRAM_CHANNEL_ID`, `SITE_URL`. So'rov: `{ property_id, force? }`, faqat admin (JWT + `profiles.role`). E'lon bazadan qayta o'qiladi; sotuvchi ismi va telefoni umuman o'qilmaydi, sarlavhadagi telefon, email va havolalar olib tashlanadi (`_shared/redact.js`).
- `post-to-channel` xato kodlari: `unauthorized`, `forbidden`, `invalid_input`, `not_found`, `not_public`, `not_ready` (020 yo'q), `not_configured`, `busy`, `unsure`, `telegram_setup` (bot huquqi yoki kanal ID), `telegram_limit` (429), `telegram_refused`, `server_error`.
- `_shared/redact.js` o'zgarsa, `assistant` bilan birga `post-to-channel` ni ham qayta deploy qiling.

## Dizayn tizimi

- Ranglar (`@theme`): ivory `#faf8f3` (fon), beige `#e8dfd0`, beige-dark `#d8ccb7`, ink `#1f1f1f`, ink-soft `#4a4844`, muted `#77726a`, gold `#b8975a`, gold-dark `#977a44`. Holat ranglari: yashil `#3f6b4a`/`#5c9a6b`, qizil `#a2473c`/`#b4483c`, pending fon `#f6efe0`.
- Shriftlar: sarlavhalar Playfair Display (`font-serif`, weight 500), matn Inter.
- Klasslar: `.container-lux`, `.eyebrow` (sarlavha ustidagi kichik gold yorliq, oddiy yozuvda — uppercase va keng harf oralig'isiz), `.btn` + `.btn-primary | -outline | -gold | -ghost | -danger`, `.card-lux` (oq, beige chegara, `rounded-[1.25rem]`), `.card-hover` (hoverda 2px ko'tariladi), `.input-lux`, `.link-underline`.
- Tugmalar: pill shakl, hoverda 1px ko'tariladi, bosilganda `scale(0.98)`. Ease: `--ease-lux` / `EASE_LUX`.
- Sahifa shabloni: `<Page>` (fade-and-rise), dashboardda `PageHeader` → kontent; kartalar `card-lux`; bo'sh holat `EmptyState`.
- Har bir foydalanuvchi amali uchun toast (`useToast().show(t('...'))`).
- Ikonkalar: `components/ui/Icons.jsx` (1.5px stroke SVG) — yangi ikonka shu yerga qo'shiladi.
- Grafik ranglari (rang ko'rlikka validatordan o'tgan): bar `#a87d2c`; turlar apartment `#a87d2c`, house `#2a6a9a`, villa `#b4573c`.
- Responsiv: telefon 390px gacha, gorizontal toshish bo'lmasin; dashboard sidebar `lg` dan, undan kichikda pill tablar.
- Binafsha rang ishlatilmaydi.

## i18n qoidalari

- Asosiy paketda faqat `uz`, `ru` va `en` alohida chunk (`i18n/index.js`). Uchala til matni birdan kerak bo'lsa, avval `loadAllLanguages()` ni kuting (Excel import shunday).
- UI matni hech qachon kodga yozilmaydi — faqat `t('kalit')`. Har yangi kalit **uchala** faylga (`uz`, `ru`, `en`) birdan qo'shiladi.
- Standart til `uz` (`fallbackLng`), tanlov `localStorage.dh_lang` da.
- O'zbekcha lotin yozuvida, apostrof oddiy `'` (`o'`, `g'`, `ko'rish`) — `‘` yoki `ʻ` emas.
- Sonli shakllar: `_one` / `_other` (ru da `_few`, `_many` ham). Ko'pligi kerak bo'lmasa, base kalit + `{{count}}` yetadi.
- Validatorlar matn emas, i18n kalit qaytaradi (`utils/validation.js`, `tError`).
- Kalit nomlari bo'lim bo'yicha: `nav`, `auth`, `catalog`, `detail`, `property`, `amenities`, `compare`, `favorites`, `recent`, `profile`, `listing.status`, `listingForm`, `seller`, `admin.users`, `admin.properties`, `admin.overview`, `dashboard.<role>`.
- Jihoz narxi: so'm, `formatUzs(value, t)` → `12 490 000 so'm` / `сум` / `UZS` (`interior.price`). Kalitlar: `interior.*` (zonalar, materiallar), `interior.showroom.*` (shourum UI), `interior.cart.*`, `interior.kiosk.*`, `interior.checkout.*`, `admin.furniture.*`, `admin.orders.*`.
- Narx: USD, `formatPrice` (ijara uchun `/oy`). Sana: `formatDate(value, i18n.resolvedLanguage)` → uz `16-dekabr, 2026` (oy nomlari qo'lda, brauzerlarda uz CLDR yo'q), ru `16 декабря 2026 г.`, en `16 December 2026`; vaqt bilan — `formatDateTime`. `Intl.DateTimeFormat` ni `uz` uchun to'g'ridan-to'g'ri ishlatmang.

## Bajarilgan ishlar

Git tarixi Day 2 dan boshlanadi (`e38604d` Day 1–2 ni birga saqlaydi), shuning uchun Day 1/Day 2 bo'linishi taxminiy.

**Day 1 — poydevor**
- Vite + React + Tailwind 4 loyihasi, dizayn tokenlari, MainLayout, Navbar (mobil menyu), Footer
- i18n (uz/ru/en), til almashtirgich
- Supabase `schema.sql`: jadvallar, RLS, triggerlar, `property-images` bucket
- Auth: login (meni eslab qol), register, parolni tiklash, `ProtectedRoute` / `GuestRoute`, rol bo'yicha yo'naltirish
- Bosh sahifa: hero, qidiruv paneli, toifalar, hududlar

**Day 2 — katalog va xodimlar**
- Katalog: URL'dagi filtrlar, saralash, "yana ko'rsatish"
- E'lon sahifasi: galereya + lightbox, tafsilotlar, qulayliklar, o'xshash e'lonlar
- Migratsiya 002 (faqat buyer), `create-staff` Edge Function, Admin → Foydalanuvchilar (xodim qo'shish, faolsizlantirish, o'chirish)
- Seed 003: 21 ta demo e'lon

**Day 3 — `fc22094`**
- Migratsiya 004: `rejection_reason`, `updated_at`, tahrirdan keyin qayta tasdiqlash, RLS va storage qoidalari, `avatars`
- Sevimlilar: kartochka va e'lon sahifasida optimistik yurakcha; mehmon login'ga yuboriladi va qaytgach yurak avtomatik saqlanadi
- Taqqoslash: localStorage, max 3, pastki suzuvchi panel, `/compare` jadvali (eng yaxshi qiymat belgilanadi)
- Yaqinda ko'rilganlar: localStorage, oxirgi 10 ta
- Xaridor kabineti: statistika, sevimlilar, ko'rilganlar, profil (avatar yuklash)
- Sotuvchi kabineti: holat bo'yicha statistika, e'lonlar ro'yxati (tahrirlash, yashirish, o'chirish + storage tozalash), 5 qadamli forma (drag & drop rasmlar, siqish, tartiblash, muqova)
- Admin kabineti: statistika kartalari, shahar (bar) va tur (donut) grafiklari, moderatsiya (tablar, qidiruv, ko'rish oynasi, tasdiqlash / sabab bilan rad etish / o'chirish), sidebar'da kutilayotganlar soni

**Day 4 — zayavkalar va 3D tur**
- Migratsiya 005, `send-lead` Edge Function (validatsiya, honeypot, 3 ta/10 daqiqa, Telegram HTML xabar, Toshkent vaqti)
- E'lon sahifasi: "Sotuvchi bilan bog'lanish" modali (+998 maska, tayyor xabar); `/contact` sahifasi (savol / mulkni sotish)
- Sotuvchi va admin "Zayavkalar" sahifasi: holat, tur, qidiruv filtrlari, holatni almashtirish, sidebar'da yangi zayavkalar badge'i
- 3D tur `/properties/:id/tour`: 120 m² kvartira (6 xona), "Reja" (dollhouse, OrbitControls, xona yorliqlari) va "Ichkarida" (sudrab qarash, poldagi nuqtalar, eshiklar orqali yurish), kunduz/kechasi, ContactShadows, yuklanish foizi, WebGL fallback, dpr ≤ 1.5

**Day 5 — realistik 3D tur**
- Kenney low-poly modellari o'rniga Poly Haven CC0 modellari (meshopt + WebP) va `Built.js` dagi yumaloq qirrali mebel (divan, karavotlar, oshxona, hammom, shkaf, chiroqlar, kitoblar, pardalar, gilamlar)
- ambientCG PBR teksturalari (rang/normal/ORM), world-UV — eman "archa" parket, 60×120 marmar plitka, hammom devorlari to'liq marmar, suvoq
- HDRI yoritish (pastki yarmi neytrallashtirilgan), derazada shahar panoramasi, kechasi canvas'da chizilgan tungi shahar
- Quyosh + PCF yumshoq soyalar (soya xaritasi faqat o'zgarganda), kontakt soyalar, ship uchun "bounce" emissiv
- ACES Filmic, N8AO, Bloom, Vignette, SMAA; sifat Yuqori/O'rta (avto: telefon → O'rta, FPS < 26 → O'rta, qo'lda tanlov `dh_tour_quality`)
- Progressiv yuklash: 128px teksturalar → 512/1024, HDRI, panorama va effektlar xonadon ko'ringandan keyin

**Day 6 — About sahifasi**
- `/about`: missiya, "E'lonning yo'li" (scroll bilan yonadigan 5 qadam + UI illyustratsiyalar), O'zbekiston SVG xaritasi (hover → shahardagi e'lonlar soni, bosish → katalog filtri), jonli statistika (`fetchPlatformStats`), ipoteka kalkulyatori, FAQ, CTA
- E'lon sahifasida (faqat sotuv) "Ipotekani hisoblash" → `/about?price=<narx>#mortgage`
- Soxta jamoa, sharh yoki raqamlar yo'q — hamma raqam bazadan, kalkulyatorda bank stavkalari yo'q

**Day 7 — DREAMHOME Interior, 1-bosqich (`Interior phase 1`)**
- Migratsiya 006, seed 007: 20 ta demo jihoz, har zonada 4 ta, Poly Haven CC0 modellari (eng kattasi ~870 KB, jami 7.4 MB)
- Admin → Jihozlar: jadval (telefonda kartalar), zona/joy xaritasi, faol toggle, o'chirish (storage bilan); forma: 3 tilda nom/tavsif, narx, o'lcham, material, zona + joy (band joylar ko'rinadi), GLB (15 MB) + jonli 3D ko'rish, rasm yuklash yoki 3D'dan snapshot, rang variantlari
- Admin → Buyurtmalar: mijoz, telefon, mahsulotlar, jami, holat; sidebar'da yangi buyurtmalar badge'i
- Hali yo'q: 3D shourum (2-bosqich), savat va `send-lead` da `furniture_order` qabul qilish (3-bosqich)

**Day 8 — DREAMHOME Interior, 2-bosqich (`Interior phase 2`)**
- `/interior`: 30 × 20 m zal — mikrotsement pol, oq suvoq, shimol/janubda baland deraza tasmasi, yo'lak uchlarida butun bo'yli oyna
  (HDRI + shahar panoramasi), qora trek chiroqlar (har zonaga bitta spot), past to'siqlar, gilamlar, aksent devorlar, 3 tilda osma
  zona yozuvlari, eshik yonida "Aqlli kassa — tez kunda" (3-bosqich joyi)
- 5 zona × 4 joy (`SLOT_CONFIG`: joy, burchak, max footprint, `align`, decor 3-joy — osma). Jihoz katalogdagi sm o'lchamida
  (footprint'dan katta bo'lsa kichraytiriladi, kartada asl o'lcham); kichik buyumlar (vaza, ramka, stol oynasi) podiumda; bo'sh joy — "Bo'sh joy" podiumi
- Kirish ekrani = yuklanish ekrani (xira sahna ustida, foiz), modellar zona-zona (kirishga yaqini birinchi), birinchi zona tayyor
  bo'lgach kirish mumkin, qolgani yurganda yuklanadi; sahifadan chiqishda GLB'lar dispose + `useGLTF.clear`
- Boshqaruv: desktop — pointer lock, WASD/strelkalar + Shift, ko'z balandligi 1.65 m, silliq tezlanish, to'qnashuv (devor, to'siq,
  kassa, jihozlar — OBB); Esc → pauza kartasi. Telefon — chap joystik (chetga itarilsa tezroq), o'ngda suring — qarash, bosish — ko'rish
- 2.5 m ichida qaralgan jihoz: yengil oltin emissive + poldagi halqa + pastki karta (rasm, nom, material, o'lcham, narx, "E — ko'rish")
- E / bosish → modal: 360° ko'rish, rang variantlari asosiy materialni jonli bo'yaydi (zaldagi jihozni ham), o'lcham chiziqlari,
  tavsif, "Savatga" (tez kunda). M → minixarita (zonalar, jihoz nuqtalari — bosilsa o'sha yerga yuradi, o'yinchi strelkasi) + zona belgisi.
  F → qidiruv (3 tildagi nom yoki zona), natija → yo'lak orqali jihoz oldiga silliq yurish
- Sifat turdagi kabi (Yuqori/O'rta, FPS < 30 → avtomatik O'rta), telefonda dpr ≤ 1.25, WebGL yo'q bo'lsa xabar
- O'lchov (Intel HD 530, 1440×900): O'rta ~43 fps, Yuqori ~24 fps (avtomatik O'rta'ga tushadi); 390px emulyatsiyada ~75 fps

**Day 9 — shourum bezaklari (`Interior showroom dressing`)**
- Har zona to'liq xona: mehmonxona (katta gilam, torsher, kitobli stolcha, savat va pledlar, pardalar, 2 ta abstrakt kanvas, o'simliklar),
  yotoqxona (reykali devor paneli, ramkadagi rasm, osma tungi chiroqlar, ikkinchi tumba, skameyka), oshxona (pastki shkaflar + eman
  stoleshnitsa, rakovina, idish/banka/kitobli devor tokchalari, meva idishi, stol ustida 3 ta osma chiroq), ish xonasi (kitob javoni,
  stol chirog'i, devor soati, probkali doska), dekor (7 ramkali galereya devori, dumaloq oyna, kubli tokcha va vazalar)
- Zal: kirishda "DREAMHOME Interior" logo devori (orqadan yorug'lik), qabulxona stoyka + "Ma'lumot" kartasi, markazda orolcha (birinchi
  faol living jihozi, alohida spot; fokus/E ishlaydi), "Yangi kolleksiya" taxtasi, zonalarga strelkali 2 ta totem, yo'lakda skameykalar
  va katta o'simliklar; har jihoz yonida narx stendi (nom + narx, joriy tilda, bitta atlas); trek chiroqlar eng yaqin jihozga buriladi, iliqroq nur
- Bezaklar mahsulot emas, bosilmaydi; slot/admin mantig'i o'zgarmagan. Kattalari kolliderli. Qurilgan qismlar material bo'yicha
  birlashtirilgan, rasmlar bitta atlasda, yozuvlar bitta atlasda, o'simlik/vazalar instanced; GLB'lar (tur modellari, ~1.5 MB) birinchi zona
  tayyor bo'lgach yuklanadi
- Antik/gotik demo jihozlar zamonaviyga almashtirildi (seed 007, CREDITS.md): karavot, tumba, oyna (o'zimiz, `furniture-built.mjs`),
  komod (drawer_cabinet), bufet (modern_wooden_cabinet), qandil → shar osma chiroq. Id, zona, joy va narxlar o'sha; demo modellar 7.7 → 6.7 MB
- O'lchov (GTX 950M, vsync'siz): 1440px O'rta 139–222 fps, Yuqori 75–111 fps; 390px O'rta 269–434 fps

**Day 10 — DREAMHOME Interior, 3-bosqich (`Interior phase 3`)**
- Savat (`CartContext`, localStorage `dh_cart`): mahsulot id, rang varianti, soni (1–10, ≤ 20 qator), narx/nom/rasm nusxasi; shourum
  ochilganda katalogdan narxlar yangilanadi, sotuvdan olinganlar savatdan tushadi
- Mahsulot oynasi: rang + soni, "Savatga" → toast + rasm savat tugmasiga uchib boradi (badge sakraydi)
- B / yuqori o'ngdagi savat tugmasi (telefonda ham): o'ng panel (telefonda pastki varaq) — rang belgisi, +/−, o'chirish, jami,
  "Kassaga borish" → o'yinchi kioskka yuradi va kassa o'zi ochiladi
- Aqlli kassa (eshik yonida, `KIOSK` — layout.js): qora lak ustun, oltin qirralar, chek tirqishi, tepada suzuvchi golografik ekran
  (savat soni va summasi, "E — buyurtma berish"), poldagi oltin nur; real chiroq yo'q (unumdorlik). Fokus (2.5 m) → kiosk kartasi,
  E / bosish → kassa paneli. Minixaritada kiosk belgisi — bosilsa o'sha yerga yuradi
- Kassa: buyurtma ro'yxati, ism, +998 telefon, manzil, izoh, honeypot, "Demo: to'lov olinmaydi"; muvaffaqiyatda chek tirqishdan
  chiqadi (HTML chek + 3D kioskdagi qog'oz), konfetti, "Rahmat! Tez orada qo'ng'iroq qilamiz", savat tozalanadi
- `send-lead`: `furniture_order` (narxlar serverda, variant va soni tekshiriladi, Telegram xabari); Admin → Buyurtmalar manzil va rang belgisini ko'rsatadi
- Rang faqat qoplamaga: `variant_material` (migratsiya 008), admin formasida GLB materiallari ro'yxati (standart — eng katta);
  `furniture-split.mjs` divan, pufik, ovqat stuli va aylanuvchi kreslo GLB'larini qoplama/karkasga ajratdi; tekstura o'rtachasi faqat
  qoplama UV'laridan olinadi (to'q teri ham "Konyak" bo'ladi)

**Day 11 — butun sayt login bilan (`Login required`)**
- Marshrutlar: hamma sahifa `ProtectedRoute` ichida, mehmon → `/login?next=...` (`lib/authRedirect.js`, ochiq redirektdan himoya), kirgach qaytadi;
  sessiya tiklanguncha `BrandLoader`; login sahifasida `next` bo'lsa "Saytdan foydalanish uchun kiring" xabari
- Mehmon navbari/footeri minimal, CompareBar yo'q
- Migratsiya 009: anon uchun SELECT siyosatlari va grantlar olib tashlandi (properties, property_images, public_profiles, furniture_products);
  `send-lead` foydalanuvchi JWT'sini talab qiladi (spam himoyasi o'zgarmagan). Ikkalasi ham production'ga qo'llandi
- Navbar: havolalar `whitespace-nowrap`, gap 6 (2xl da 8), burger `xl` (1280px) dan pastda — 1280/1440px da uchala tilda bir qator
- Sinov: mehmon (13 ta yo'l → login, `next` saqlanadi, `//evil.com` rad etiladi), anon REST/Function → 401/42501, ro'yxatdan o'tish → `next`,
  login → `/interior`, logout → `/login`; 1440px va 390px (toshishsiz). Vaqtinchalik test akkaunt o'chirildi

**Day 12 — Google + email kod (`Google + email code auth`)**
- Login/Register: "Google bilan davom etish" (provider o'chiq bo'lsa — tushunarli xato), `?next=` saqlanadi; OAuth `?error=` → xabar
- Ro'yxatdan o'tish va parolni tiklash havola o'rniga 6 xonali kod bilan: `OtpInput` (6 katak, paste/autofill, Backspace, strelkalar),
  avtomatik yuborish, 60 s qayta yuborish taymeri (qayta yuklashda ham), noto'g'ri/eskirgan kod xabari; tasdiqlanmagan login → kod ekrani
- Migratsiya 010 (production'ga qo'llandi): trigger har doim buyer + Google ismi/avatari — eski trigger metadata'dagi `seller` ni qabul qilardi
- Email shablonlari `supabase/templates/` (uz/ru/en bitta xatda, katta kod)
- Sinov: trigger (Google metadata + soxta `role: seller` → buyer), kod ekrani (paste, terish, xato, taymer, qayta yuborish), tiklash
  oqimi (noto'g'ri kod), tasdiqlanmagan login → `/verify-email?next=`, 390px. To'g'ri kod bilan oxirigacha sinalmagan (pochtaga kirish yo'q)

**Day 12.1 — `Fix signup code screen`**
- Production'da ro'yxatdan o'tgach eski "havola yuborildi" ekrani chiqqan: deploy qilingan bundle yangi edi (eski matn unda yo'q),
  ya'ni deploy'dan oldin ochilgan tab eski JS bilan ishlagan. Tuzatish: `useReloadOnNewBuild` + doim `/verify-email?email=`

**Day 13 — premium auth sahifalari (`Premium auth pages`)**
- Auth sahifalari (`AUTH_PATHS`, `layouts/AuthShell.jsx`) qorong'i qobiqda: to'liq ekran video (`public/brand/hero*.mp4|webm`, 720p/480p, poster darhol, video intro'dan keyin yuklanadi, reduced-motion → faqat poster), shaffof navbar, shisha forma (`.glass-card`, `.auth-dark` — tema o'zgaruvchilarini aylantiradi), manba `public/CREDITS.md`
- Intro (`components/auth/AuthIntro.jsx`): tom chiziladi → harflar → oltin nuqta; sessiyada bir marta (`sessionStorage dh_intro_seen`), bosish/tugma o'tkazadi
- Yangi logo: `components/brand/logoData.js` (skript bilan yaratilgan yo'llar) + `LogoSvg`; `public/brand/*.svg`, favicon, apple-touch-icon. Navbar/footer/BrandLoader shuni ishlatadi

**Day 14 — yorug' / qorong'i mavzu (`Dark mode`)**
- Tokenlar CSS o'zgaruvchi: `--color-ivory/beige/ink/muted/gold…` + yangi `surface` (karta/input, avval `bg-white`), `on-ink` (`bg-ink` ustidagi matn, avval `text-white`), `band` (ikkala mavzuda qorong'i blok). `html.dark` (index.css) ularni almashtiradi; `.theme-light` kichik qismni yorug' qoldiradi (chek qog'ozi). Qattiq hex holat ranglari `html.dark [class~="bg-[#…]"]` bilan qayta xaritalangan
- `context/ThemeContext.jsx`: standart — tizim (`prefers-color-scheme`), tanlov `localStorage.dh_theme`; index.html'dagi inline skript birinchi chizishdan oldin klassni qo'yadi. Auth sahifalari (`AUTH_PATHS`) hech qachon `dark` klassini olmaydi (o'z `.auth-dark`i bor). 3D sahnalar o'z yoritishida, faqat UI qatlamlari mavzuga ergashadi; Recharts `var(--color-*)` ishlatadi
- `components/layout/ThemeToggle.jsx` (quyosh ⇄ oy, navbar va mobil menyuda). `lib/inkWipe.js`: View Transitions + `::view-transition-new(root)` da bitta clip-path: path() animatsiyasi (oldindan hisoblangan 36 kalit kadr, ~1300 ms, cubic-bezier(.65,0,.35,1), tomchilar blobdan keyin tug'ilib oxirida so'nadi). O'tish paytida `html.theme-switching` barcha CSS transition'larni o'chiradi, 3D canvaslar `useThemeSwitching` bilan to'xtaydi, tez-tez bosilsa oldingisi `skipTransition` qilinadi; View Transitions yo'q → qisqa fade; reduced-motion → darhol
- Yangi bo'yoq kerak bo'lsa `bg-white` / `text-white` (bg-ink ustida) emas, `bg-surface` / `text-on-ink` ishlating

**Day 15 — DREAMHOME Interior: buyurtma holati (`Order status`)**
- Migratsiya 012, `send-lead` buyurtmani kirgan foydalanuvchiga bog'laydi (012 yo'q bo'lsa ham buyurtma qabul qilinadi)
- Xaridor va sotuvchi: "Mening buyurtmalarim" (4 qadamli progress, bekor qilingan holat); admin: 5 holat, tablar, qidiruv. Chekdan keyin buyurtmalarga havola
- Migratsiya ishga tushirilmagan bo'lsa: xaridor — "hali yoqilmagan" xabari, admin — ro'yxat ishlaydi, holat o'zgarmaydi (012 haqida toast)

**Day 16 — DREAMHOME Interior: filtrlar va qidiruv (`Furniture filters and search`)**
- Mebel katalogi `/interior/catalog` va mahsulot sahifasi: nom bo'yicha qidiruv (3 til), kategoriya, narx oralig'i, rang, material, narx bo'yicha saralash — hammasi URL'da. Shourumdagi qidiruv (F) ham shu filtrlarni ishlatadi
- Migratsiya 013 (`category`, `colors`), admin formasida kategoriya (majburiy) va asl rang. 013 yo'q bo'lsa: kategoriya filtri ko'rinmaydi, rang variantlardan olinadi, admin saqlashi ishlaydi (toast 013 ni eslatadi)
- `.furn-tile` — jihoz rasmi orqasidagi och fon (qorong'i mavzuda ham qora teri ko'rinsin); yangi joyda `bg-ivory` o'rniga shuni ishlating

**Day 17 — DREAMHOME Interior: sharhlar (`Reviews`)**
- Migratsiya 014; mahsulot sahifasida `#reviews`: 1–5 yulduz + ixtiyoriy izoh, bitta mahsulotga bitta, o'zinikini tahrirlash/o'chirish, admin istalganini o'chiradi (sotib olgan bo'lish shart emas)
- O'rtacha baho katalog kartasi, mahsulot sahifasi va shourum oynasida. 014 yo'q bo'lsa bo'lim ko'rinmaydi (adminga eslatma chiqadi)

**Day 18 — DREAMHOME Interior: komplektlar (`Bundles`)**
- Migratsiya 015, seed 016; Admin → Komplektlar (2–6 mahsulot, chegirma %, yoqish/o'chirish). Ko'rinadi: katalog tepasida, mahsulot sahifasida, shourumda (panel va mahsulot oynasi)
- Savatda komplekt bitta qator (`bundle_id`), asl rangda. Chegirma `send-lead` da hisoblanadi. Eski `send-lead` komplektli buyurtmani rad etadi (jim tashlab ketmaydi) — shuning uchun qator `items` ichida yuboriladi
- Bitta mahsuloti sotuvdan olingan komplekt saytda ko'rinmaydi va buyurtma qilinmaydi

**Day 19 — DREAMHOME Interior: 3D xona rejalashtirgich (`Room planner`)**
- `/interior/planner`: xona 2–12 m (0,1 m qadam), katalogdan jihoz qo'yish, sichqoncha/barmoq bilan sudrash, tutqich yoki tugma bilan burish (15°), rang, o'chirish, jami narx, "Hammasini savatga" (`CartContext.addMany`), localStorage'ga avtomatik saqlash. Klaviatura: strelkalar, R, Delete, Esc
- Qoidalar `plan.js` da: har o'zgarishdan keyin hech narsa ustma-ust tushmaydi va xonadan chiqmaydi (aks holda jihoz joyida qoladi, ramkasi qizaradi). Osma chiroq shiftga ilinadi; chiroq, vaza kabi mayda buyum stol/tumba ustida turadi va u bilan birga yuradi (`category` kerak — 013). Mebel ustidagi quti — bosish uchun hitbox, GLB'ga raycast yo'q
- Kirish: katalog tepasida va mahsulot sahifasida "Xonamda ko'rish". Migratsiya kerak emas; sahna chunk'i ~7 KB, three umumiy chunk'dan
- Xonada eshik/deraza yo'q; komplekt qo'shilsa ham chegirma rejalashtirgichda hisoblanmaydi (alohida mahsulotlar)

**Day 20 — Interior navigatsiyasi va tuzatishlar (`Interior navigation and fixes`)**
- "Interior" endi katalogni ochadi: `/interior` — katalog, `/interior/showroom` — 3D shourum, `/interior/catalog` → `/interior`. Shourum va rejalashtirgichdan chiqish — `/interior`
- `FilterTabs` gorizontal surilmaydi, keyingi qatorga o'tadi (barcha dashboard sahifalarida)
- Telefon: `+998 08…` kabi yo'q kodlar rad etiladi (zayavka, ko'rish, kassa, profil, xodim qo'shish formalari va `send-lead`; `create-staff` funksiyasining o'zi eski yumshoq tekshiruvda). `99 8xx…` raqamlarini formaga kiritib bo'lmasligi ham tuzatildi (`phoneDigits` ularni mamlakat kodi deb o'chirardi)

**Day 21 — shourum poli (`Showroom herringbone floor`)**
- Kulrang mikrotsement o'rniga och eman "archa" parket (taxta 60 × 12 sm), yo'lak chetlarida (z = 8 va 12 m) ikkita 16 mm oltin chiziq. Material — `showroom/floor.js`, tekstura — `scripts/showroom-floor.mjs`
- 3,39 m li tayyor tekstura (160 taxta) + shader har taxtaga o'z tusini beradi, shuning uchun takror ko'rinmaydi. Taxta naqshi formulasi ikkala faylda bir xil bo'lishi shart. Chiziqlar ham shaderda (alohida mesh emas), uzoqda miltillamaydi
- Rang tekstura emas, `floorMaterial()` dagi `color` bilan sozlanadi. Yoritish o'zgarmagan: devor va mebel ranglari oldingi bilan bir xil o'lchandi

**Day 22 — jihozlash smetasi (`Furnishing estimate`)**
- E'lon sahifasida `#furnishing`: Tejamkor / Qulay / Premium paketlari xonalar soni bo'yicha (`properties.bedrooms` = jami xonalar: 1 mehmonxona, 4 xonadan boshlab 1 ish xonasi, qolgani yotoqxona, ko'pi bilan 5 ta). Mahsulot rol bo'yicha tanlanadi (zona + kategoriya + o'lcham), id kodga yozilmagan; bar stoliga faqat bar stuli tushadi
- Ko'rsatilmaydi: qulayliklarda `furniture` bor, `needs_repair`, xonalar soni noma'lum yoki 15 dan ko'p, katalogda divan/karavot/oshxona stoli yo'q. Barcha demo ijara e'lonlari mebelli, shuning uchun ularda chiqmaydi
- Almashtirish, olib tashlash, soni (1–10); komplektni alohida buyumlarga ajratish mumkin (chegirma yo'qoladi). Sotuvda uy + jihoz «Taxminiy jami» (kurs va sanasi bilan), ijarada qo'shilmaydi, kurs yo'q bo'lsa jami yo'q
- «Hammasini savatga» (`addMany` endi `{ bundle, qty }` ni ham oladi), «Smetani yuborish» → `send-lead` → Telegram va Zayavkalar

**Day 23 — e'lonlarni Excel'dan import (`Excel import`)**
- `/admin/properties/import`: namuna (joriy tilda, 2 varaq: misol qator va izoh) → fayl → oldindan ko'rish (To'g'ri / Takror / Xato, Excel'dagi qator raqami va sabab) → tasdiq → qo'shish. Ko'pi bilan 500 qator, 5 MB, faqat `.xlsx`. Migratsiya kerak emas
- Ustun nomlari va qiymatlar uch tilning istalganida yoki baza kodi bilan o'qiladi (`listingForm.fields.*`, `property.*`, `amenities.*` tarjimalaridan). Bu tarjimalar o'zgarsa, eski namunalar tanilmay qolishi mumkin
- E'lonlar import qilgan adminning nomida (RLS: faqat o'z nomidan) va `pending` holatida, bitta so'rovda qo'shiladi: yo hammasi, yo hech biri. Id'lar brauzerda yaratiladi, shuning uchun javob yo'qolib qayta bosilsa ham takror qo'shilmaydi
- Takror: manzil + turi + xona + maydon + qavat yoki sarlavha + shahar + maydon + qavat bir xil (baza va faylning o'zi bilan solishtiriladi). Standart holda qo'shilmaydi, tugma bilan qo'shsa bo'ladi
- «125,000» kabi ikki xil o'qiladigan son, sanaga aylangan katak — xato; ro'yxatda yo'q shahar — faqat ogohlantirish. Namunadagi misol qator sarlavhasidan tanilib, tashlab ketiladi
- Rasm: `/admin/properties/:id/edit` (`PropertyForm role="admin"`) — storage siyosati sabab faqat o'z e'loniga; admin tahriri holatni o'zgartirmaydi. Rasmsiz kelgan e'lonni admin rasmsiz ham saqlay oladi, sotuvchida rasm majburiy. Admin ro'yxatida «Rasmsiz» belgisi, 50 tadan ko'rsatiladi

**Day 24 — AI yordamchi (`AI assistant`)**
- Pastki o'ng burchakda chat tugmasi: oddiy gap (uz/ru/en) → e'lon va jihoz kartochkalari, tushunilgan shartlar ro'yxati, katalogga havola. 3D sahifalarda, `/admin` va `/seller` da ko'rinmaydi (formalarning saqlash paneli shu burchakda)
- Tugma belgisi — `HomeSearchIcon` (uy + lupa), oltin, ikkala mavzuda ham qora doira (`bg-band`, chunki `bg-ink` qorong'i mavzuda oqaradi). `dark:` varianti tizim sozlamasiga qaraydi, sayt mavzusi uchun `[html.dark_&]:` yozing
- Hech narsa mos kelmasa, shartlar navbat bilan yumshatiladi (`PROPERTY_STEPS`: avval qulaylik va maydon, keyin tuman, xona ±1, oxirida narx ×1.5 gacha) va qaysi biri buzilgani aytiladi. Shahar va sotuv/ijara hech qachon almashtirilmaydi
- Sotuv/ijara aytilmasa, byudjetdan aniqlanadi: $10 000 dan sotuv, kami ijara. So'mdagi narx `exchange_rate` kursi bilan o'giriladi
- Migratsiya 018, limit bitta SQL so'rovida sanaladi (30 ta parallel so'rovda ham aniq 20 ta o'tadi)
- `CartDock` tugmasi chat tugmasining chap tomoniga surildi; `PropertyDetail` dagi takror React key tuzatildi

**Day 25 — xarita (`Listings map`)**
- Katalogda "Ro'yxat / Xarita" (`?view=map`), e'lon sahifasida "Joylashuv", formada joyni bosib belgilash, admin ko'rigida ham xarita. Excel'da ixtiyoriy «Kenglik» va «Uzunlik» ustunlari (eski namunalar ham o'qiladi)
- Joyi belgilanmagan e'lon `utils/geo.js` → `locate()` bilan tuman (faqat Toshkent) yoki shahar markazi atrofiga qo'yiladi (Day 25.1) va doim «Taxminiy joylashuv» deb yoziladi. Markazi noma'lum shahar (masalan, Chirchiq) xaritaga chiqmaydi, ostida nechtaligi aytiladi. Yangi shahar yoki tuman shu faylga qo'shiladi; `CITIES` ham undan olinadi
- Koordinata "kontent": sotuvchi belgini o'zgartirsa, e'lon qayta tekshiruvga ketadi (004 triggeri)
- 019 yo'q bo'lsa: hamma joy taxminiy, saqlash va import ishlaydi, belgi esa saqlanmaydi va bu toast'da aytiladi (`writeListings` → `placeLost`)
- Leaflet xaritasi til o'zgarganda qayta yaratiladi (`LazyMap` dagi `key`); `t` ni xarita yaratadigan effektga qo'shmang, aks holda qolgan effektlar o'chirilgan xaritaga yozib yiqiladi
- OSM tile qoidalari (2026-12-24 da o'qilgan, operations.osmfoundation.org/policies/tiles): tijoriy sayt taqiqlanmagan, lekin kafolat yo'q va ogohlantirishsiz yopilishi mumkin. Shart: attribution doim ko'rinsin, `Referer` yuborilsin (saytga `Referrer-Policy: no-referrer` qo'ymang), tile'lar oldindan yuklanmasin yoki ommaviy ko'chirilmasin. Provayderni almashtirish: Vercel'da `VITE_MAP_TILE_URL` va qayta deploy

**Day 25.1 — taxminiy nuqtalar (`Spread approximate map points`)**
- `utils/scatter.js`: shahar bo'ylab bitta 400 m li to'r, joyni e'lon id'si tanlaydi (markazga yaqin 96 ta joydan), band bo'lsa keyingi bo'sh joy. Istalgan ikki taxminiy e'lon orasi ≥ 310 m, tumanda 30 tagacha e'lon bo'lsa markazdan ≤ 2,3 km (300 ta bo'lsa ~4 km)
- `scatter()` ga doim **barcha** ommaviy e'lonlar, eskisidan yangisiga tartibda beriladi (`lib/properties.js` → `withPlaces`, 5 daqiqa keshlanadi). Filtrlangan ro'yxat berilsa nuqtalar sakraydi. Yangi e'lon eskisini siljitmaydi; eskisi o'chsa, yashirilsa yoki kechroq tasdiqlansa, u bilan bir joyni tanlagan e'lon siljishi mumkin
- `SPACING`, `JITTER`, `HOME` yoki tuman markazlari o'zgarsa, hamma taxminiy nuqta ko'chadi
- Xarita ochilganda va filtr o'zgarganda filtrdagi barcha e'lonlar ko'rinadigan masshtab tanlanadi va xarita ekranga to'liq suriladi. Oldingi joy faqat brauzerning «Orqaga» tugmasi bilan e'londan qaytganda tiklanadi

**Day 26 — tasdiqlangan e'lon Telegram kanalga (`Post approved listings to Telegram`)**
- Admin tasdiqlagach, brauzer `post-to-channel` ni chaqiradi: muqova rasm + o'zbekcha matn, rasmsiz bo'lsa faqat matn. Tasdiqlash Telegram'ni kutmaydi va uning xatosiga bog'liq emas
- Bir e'lon bir marta: yuborishdan oldin `claim_channel_post` qatorni bitta SQL buyrug'ida band qiladi. Tahrirlanib qayta tasdiqlangan e'lon ham qayta joylanmaydi, kanaldagi eski post o'zgarmaydi. E'lon o'chirilsa, rad etilsa yoki yashirilsa, kanaldagi postni qo'lda o'chirish kerak
- Belgi `properties` ustuni emas, alohida jadval: sotuvchi o'z qatorini tahrirlay oladi, bu jadvalga esa umuman kira olmaydi; `updated_at` ham o'zgarmaydi
- Telegram javob bermasa (timeout, 5xx) holat `unsure`: post chiqqan bo'lishi mumkin, shuning uchun qayta yuborish avval kanalni tekshirishni so'raydi (`force`). Bunday holatda avtomatik qayta urinish qo'shmang — takror post chiqadi
- Rasm avval URL bilan yuboriladi; Telegram rad etsa, faqat o'z bucket'imizdagi fayl yuklab yuboriladi (sotuvchi yozgan begona manzilni server ochmaydi), u ham o'tmasa — matn
- Avval tasdiqlangan e'lonlarda «Kanalga yuborish», xatodan keyin «Kanalga qayta yuborish» tugmasi. 020 yo'q bo'lsa tugmalar ko'rinmaydi, tasdiqlash ishlaydi va 020 haqida xabar chiqadi

**Day 27 — bosh sahifa slayderi (`Home hero slider`)**
- 4 ta Pexels rasmi: Toshkent silueti, zamonaviy turar-joy binosi, mehmonxona, oshxona. Har 6 s da 1,6 s crossfade va 4,5% zoom, nuqtalar matn va qidiruv paneli orasida. Hammasi `absolute`, sarlavha va panel qimirlamaydi
- Rasmlar navbat bilan yuklanadi (oldingisi tushgach keyingisi), yuklanmagani tashlab ketiladi. Birinchisini kirgan foydalanuvchi uchun `index.html` dagi skript JS bilan bir vaqtda so'raydi: fayl nomi, o'lchamlar va `sizes` `lib/heroSlides.js` bilan bir xil bo'lmasa, rasm ikki marta yuklanadi
- Eski rasm crossfade tugaguncha tagida to'liq turadi (`stack`), aks holda o'rtada fon qorayib ko'rinadi. "Harakatni kamaytirish" yoqilgan bo'lsa almashmaydi va zoom yo'q, nuqtalar ishlaydi
- Matn kontrasti `.hero-scrim-soft | -strong` bilan ta'minlanadi (piksel bo'yicha o'lchangan). Yangi rasm qo'yilsa, kontrastni qayta tekshiring. `/home/hero/*` 30 kun keshlanadi: rasm almashsa, fayl nomini ham o'zgartiring

**Day 28 — 3D turda "Texnik ko'rinish" (`Technical view in the 3D tour`)**
- Pastki paneldagi tugma: devor va mebel shaffoflashadi, 5 ta qatlam alohida yoqiladi: suv, kanalizatsiya, elektr, isitish, o'lchamlar. Reja va Ichkarida, kunduz va kechasi. Element bosilsa — uzunligi, balandligi, diametri, xonasi. "Namunaviy sxema…" yozuvi doim ko'rinadi, uni olib tashlamang
- Trassalar faqat `xray/systems.json` da. Uni, `floorplan.js` ni yoki jihozlar joyini o'zgartirgach `node scripts/check-tour-systems.mjs` ni ishlating: to'g'ri burchak, devor/pol/shift ichida ekani, eshik va derazani kesmasligi, jihozga ulanishi, qiyalik, quvurlar to'qnashuvi, o'lchamlar va m² mosligi
- Uzunlik va o'lchamlar hisoblanadi, qo'lda yozilmaydi. Xona o'lchami devor o'qidan o'qqacha (shunda ko'paytmasi m² ga teng), kartochkada devorlar orasidagi sof masofa ham bor
- Ikkita stoyak bor (oshxona burchagi va hammom): bittasidan tortilsa, kanalizatsiya qiyaligi yetmaydi yoki kirish eshigi ostidan o'tadi
- Har qatlam bitta mesh (1 draw call), ko'rinishi shaderda: eng kam qalinlik pikselda, chizilib paydo bo'lish, oqim (harakat kamaytirilgan bo'lsa oqim yo'q). Asl materiallarga tegilmaydi: rejim yoqiqligida meshlarga nusxasi kiydiriladi. Yangi mesh qo'shilsa: devor/ramka/pol uchun `userData.xray = 'wall' | 'frame' | 'keep'`, belgisi yo'q — mebel
- Panel uch xil: keng ekran (≥ 1024×640) — yon panel, yotiq telefon — kataklar bloki, qolganida pastda ustma-ust. Reja panel ostida qolmasligi uchun kamera emas, `setViewOffset` siljiydi
- Rejim o'chiq bo'lsa uning kodi yuklanmaydi (yoqilganda ~26 KB). Kadrlar soni ~20% kamayadi (GTX 950M, O'rta, vsync'siz: 1440px 246 → 191, 390px 366 → 297)
- Tuzatildi: tanlangan xona tugmasidagi m² qorong'i mavzuda ko'rinmasdi; yotoqxona derazasida begona tom chiqardi — endi to'rt tomonda ham shahar (`city_*.webp`, burilishi `CITY_ROTATION`); Reja'da "Mehmonxona" yorlig'i yo'qolib qolardi

**Day 29 — namuna kvartira vizualizatsiyalari (`Apartment renders and city view`)**
- "Luxury Modern Apartment" da 6 ta vizualizatsiya. Bazada to'liq manzil (Telegram uchun), sayt esa `renderOf` orqali doim o'z nusxasini yuklaydi, domen almashsa ham ishlaydi. Yangi ustun yo'q: "Rasmlar vizualizatsiya" yozuvi va xona nomi rasm manzilidan aniqlanadi, shuning uchun boshqa e'lonlarda chiqmaydi
- Rasm almashsa fayl nomini ham o'zgartiring: `/listings/*` 30 kun keshlanadi
- Turda deraza ortida avtoturargoh o'rniga dronda olingan 360° shahar (Free Poly, CC0). Uchta binodagi reklama yozuvlari `tour-sky.mjs` da yopilgan. Bu Toshkent emas, shunday deb yozmang

**Day 30 — aniq teksturalar, grafika uzilishi va AI tugmasi (`Sharp textures, graphics recovery, assistant dodge`)**
- three.js teksturaga birinchi yuklashda qat'iy o'lchamli xotira beradi. Rasm o'lchami almashsa, avval `tex.dispose()` kerak, aks holda yangi rasm rad etiladi (`glTexSubImage2D: Offset overflows`) va 128 px qoladi. "O'rta"da hamma tekstura shunday qolib ketgan edi. "Yuqori" tasodifan ishlagan: `anisotropy` ham o'zgargani uchun three.js xotirani o'zi yangilagan. Teksturani faqat `loadMap` (`materials.js`) orqali almashtiring
- 512 px "O'rta"ni xona ichida ~10% sekinlashtirardi (GPU ms), shuning uchun: relyef xaritalarida anizotropiya yo'q (`reliefAnisotropy`), AO va g'adir-budurlik bir marta o'qiladi, quyoshga teskari yuzada soya hisoblanmaydi (`lighten`), avval mebel, keyin devor va pol chiziladi (`renderOrder`, `Apartment.jsx`). Oxirgi uchtasi rasmni o'zgartirmaydi, three yangilansa `lighten` dagi almashtirishlar hali topilishini tekshiring
- Tezlikni vsync'siz fps bilan solishtirmang (shovqin ±20%), GPU taymeri (`EXT_disjoint_timer_query_webgl2`) takrorlarda 1–2% farq beradi. "O'rta", GTX 950M, 1440×900, eski → yangi: reja 4,1 → 3,7 ms, mehmonxona 4,5 → 4,3, oshxona 3,8 → 3,6, hammom 3,4 → 3,6; shourum o'zgarmagan
- "Yuqori"dagi qotish tekstura xatosidan emas: WebGL konteksti uzilganda uni hech kim ushlamagan (qotgan ekran, sifat almashtirilsa `reading 'alpha'`). Endi `GraphicsGuard` + `useSceneRecovery` canvasni olib tashlaydi, WebGL qaytishini kutadi (≤ 6 s) va sahnani "O'rta"da, o'sha xonada yangidan quradi. 1 daqiqada 4-uzilishda "Grafika uzilib qoldi" xabari. Qayta tiklangan eski kontekstdan foydalanmang: aks etish, soya va effektlar yo'qolgan bo'ladi
- Ketma-ket 8 kadr 200 ms dan uzun bo'lsa ham "O'rta"ga o'tadi, qo'lda "Yuqori" tanlangan bo'lsa ham. Bu tanlovni o'chirmaydi: `sessionStorage.dh_tour_unstable` faqat shu tab uchun, "Yuqori" qayta bosilsa o'chadi
- AI tugmasi va Interior savat tugmasi (`data-floating`) aylantirish to'xtagach eng yaqin bo'sh joyga ko'tariladi (`--dh-dodge`). Yangi suzuvchi tugma qo'shilsa, unga ham `data-floating` bering. Balandligi 96 px dan katta havolalar (karta, rasm) to'siq hisoblanmaydi

**Day 31 — tezlik (`tezlik` branch)**
- `public/robots.txt`. Vercel avval haqiqiy faylni beradi, rewrite faqat fayl yo'q bo'lsa ishlaydi, shuning uchun `vercel.json` o'zgarmagan
- Shriftlar Google Fonts'dan emas, saytning o'zidan: sahifani to'xtatib turadigan begona CSS yo'q. Google Fonts havolasini qaytarmang
- Properties, PropertyDetail, Compare, Contact, `ru` va `en` alohida chunk'larda. Ochilayotgan sahifa darhol, qolganlari birinchi harakatda (sichqoncha, barmoq, klaviatura) yuklanadi, shuning uchun o'tishda kutish belgisi chiqmaydi. Login va boshqa auth sahifalari ataylab asosiy paketda
- Birinchi chizishdagi forced reflow `ScrollToTop` (`window.scrollTo`) va `Navbar` (`scrollY`) dan edi, endi ikkalasi `afterPaint` bilan. Boshqa sahifaga o'tishdagi scroll o'zgarmagan
- Qolgan ishlatilmaydigan JS (~126 KB) React, framer-motion va Supabase ichida. Supabase'ning Realtime qismi (~56 KB, siqilmagan) ishlatilmaydi, lekin `createClient` uni doim qo'shadi
- Third-party cookie: bosh sahifa murojaat qiladigan hostlardan faqat Supabase cookie yuboradi (`__cf_bm`, Cloudflare bot himoyasi, `supabase.co`). Kod bilan o'chirib bo'lmaydi

## Ochiq ishlar

- Day 31: production build lokal stendda (soxta Supabase API, headless Chromium) tekshirildi. Haqiqiy login bilan, Safari va telefonda sinalmagan. Lighthouse'dagi ikkita cookie toza profilda takrorlanmadi

- Day 30: production build headless Chromium'da (GTX 950M, 320–1920px, soxta Supabase API) tekshirildi, grafika uzilishi `loseContext()` va GPU jarayonini yiqitish bilan sinaldi. Haqiqiy telefon va Safari'da sinalmagan. About'dagi FAQ past ekranda (610 px) butun ustunni egallasa, tugma bitta savol qatori chetiga tegib turadi. Xona rejalashtirgich va mahsulotning 360° ko'rinishida grafika uzilishidan tiklash yo'q

- Day 29: `021` SQL production'da ishga tushirilishi kerak. Headless Chromium'da (320–1440px, soxta Supabase API) tekshirildi, haqiqiy telefonda sinalmagan

- Day 28: production build headless Chromium'da (GTX 950M, 320–1440px, soxta Supabase API) tekshirildi, haqiqiy telefonda va Safari'da sinalmagan. Trassalar namunaviy, muhandis tekshirmagan

- Day 27: headless Chromium'da (320–1920px, soxta Supabase API) tekshirildi, haqiqiy telefonda va Safari'da sinalmagan

- Day 26: `post-to-channel` deploy qilingan (2026-12-24), 020 production'ga qo'yilmagan, haqiqiy bot va kanal bilan sinalmagan. Haqiqiy Postgres + PostgREST, Deno'dagi funksiya, soxta Telegram va headless Chromium'da tekshirildi. Haqiqiy kanalda WebP rasm chiqishini ko'rish kerak

- Day 25: 019 production'da bor (2026-12-24 da tekshirildi). PGlite (haqiqiy migratsiyalar) va headless Chromium'da tekshirildi, haqiqiy telefonda va haqiqiy akkauntlar bilan sinalmagan. Trafik oshsa, pullik yoki kafolatli tile provayderiga o'tish kerak

- Day 24: haqiqiy Gemini javoblari sinalmagan (kalit faqat Supabase secret'da). Lokal Postgres + PostgREST, soxta Gemini va headless Chromium'da tekshirildi; 018 dan keyin saytda uch tilda sinash kerak

- Day 23 production'da haqiqiy admin akkaunti va haqiqiy Excel'da saqlangan fayl bilan sinalmagan: PGlite (haqiqiy migratsiyalar) va headless Chromium'da soxta API bilan tekshirildi
- E'lonlar 1000 tadan oshsa: `fetchLocations`, `fetchPlatformStats` (`lib/properties.js`) va `fetchAdminStats` faqat birinchi 1000 qatorni sanaydi — `fetchAll` ga o'tkazish kerak

- Day 22 (017, yangi `send-lead`) production'da, haqiqiy Telegram bot va haqiqiy telefonda sinalmagan: lokal Postgres + PostgREST va headless Chromium'da tekshirildi

- Day 15–20 (012–015 migratsiyalar, yangi `send-lead`) production'da va haqiqiy telefonda sinalmagan: lokal Postgres + PostgREST va headless Chromium'da tekshirildi

- Bazada test buyurtma bor (Day 10, ism "TEST buyurtma (Claude)") — Admin → Buyurtmalar'da ko'rib, kerak bo'lmasa o'chiring
- Admin formasidagi material tanlovi va Admin → Buyurtmalar sahifasi admin akkaunti bilan brauzerda sinalmagan
- Bezaklar faqat GTX 950M va headless Chromium'da o'lchandi (Intel HD 530 da qayta tekshirilmagan)

- Sotuvchi va admin oqimlari haqiqiy akkauntlar bilan to'liq sinalmagan (migratsiya 004 ishga tushirilgandan keyin)
- Shourum faqat Intel HD 530 va headless Chromium'da sinaldi — haqiqiy telefon (iOS Safari, Android) va o'rta noutbukda FPS tekshirilmagan
- 3D tur hozircha bitta kvartira modeli (flagship rejasi) — har bir `has_3d_tour` e'lon shu modelni ko'rsatadi
- 3D tur assetlarini qayta tayyorlash skripti repoda yo'q (gltf-transform simplify/meshopt/WebP, sharp bilan tekstura to'plamlari) — tartib `public/tour/CREDITS.md` da
- Supabase dashboard sozlamalari kerak (kodda emas): Confirm email ON, Email OTP length 6, shablonlar, Google provider, Redirect URLs
  (`https://<domen>/**`, `http://localhost:5173/**`), custom SMTP (standart SMTP faqat jamoa a'zolariga va soatiga 2 ta xat)
- Google va to'g'ri kod bilan to'liq oqim haqiqiy pochta/Google akkaunt bilan sinalmagan
- Storage bucketlari hali URL orqali ommaviy (rasm/GLB havolasini bilgan mehmon ochadi) — to'liq yopish uchun private bucket + signed URL kerak
- Telegram oqimi migratsiya 005 va secretlar qo'yilgandan keyin haqiqiy bot bilan sinalishi kerak
- Asosiy JS paket ~0.9 MB / 282 KB gzip (Vite ogohlantiradi); Leaflet alohida: 150 KB / 44 KB gzip; umumiy three chunk'i ~1.05 MB / 282 KB gzip + Effects ~380 KB / 185 KB gzip, faqat tur yoki shourum ochilganda.
  Shourum: sahifa 30 KB / 10 KB gzip, sahna (bezaklar bilan) 50 KB / 18 KB, 360° ko'ruvchi 23 KB / 7.3 KB; assetlar — 4 ta tekstura to'plami (128px 27 KB, keyin 512px 0.3 MB yoki 1024px 1.4 MB), HDRI 1.6 MB, panorama 0.1/0.5 MB, demo modellar 6.7 MB (zona-zona), bezak GLB'lari ~1.5 MB.
  Tur assetlari jami 8.5 MB: birinchi ekrangacha ~3.2 MB (JS + modellar + 128px teksturalar), keyin Yuqori ~5 MB / O'rta ~2.5 MB
