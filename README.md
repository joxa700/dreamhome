# DREAMHOME

A premium real-estate platform for apartments, houses and villas in Tashkent, Samarkand and Bukhara.
Listings for sale and rent go live only after admin moderation. The site also has a 3D apartment tour
and **DREAMHOME Interior**, a walk-through 3D furniture showroom with a cart and a self-service checkout kiosk.

**Live demo:** https://dreamhome-sand.vercel.app

UI languages: Uzbek (default), Russian, English.

---

## Features

**Accounts**
- Sign up with email + password and confirm with a 6-digit code from the email (resend after 60 s), or continue with Google. Password reset also works with a 6-digit code. Every new account is a buyer.
- Email templates for the codes are in `supabase/templates/` (uz/ru/en in one email).

**Login required**
- The whole site is for logged-in users. A guest only sees login, sign-up and password reset; any other page sends them to `/login?next=<page>` and back there after login.
- Enforced in the database too (migration 009): the `anon` role cannot read listings, photos, staff profiles or furniture, and `send-lead` rejects calls without a user token.

**Catalogue and listings**
- Catalogue with filters and sorting kept in the URL, "show more" paging, and a listing page with a gallery and lightbox
- List / map switch: every filter also works on the map (Leaflet + OpenStreetMap, no API key). Prices are the pins. A listing without a marked place gets its own point near the centre of its district or city and is labelled as approximate.
- Favourites with optimistic hearts
- Compare up to 3 listings side by side (the best value in each row is marked) and a list of the 10 most recently viewed listings

**Roles and moderation**
- Three roles: `buyer`, `seller`, `admin`. Public sign-up always creates a buyer.
- Sellers (staff) can only be created by an admin, through the `create-staff` Edge Function. Admins are assigned only in SQL.
- Every new listing starts as `pending`. Any content or photo change by a seller sends it back to moderation.
- The admin approves a listing, or rejects it with a required reason. The admin dashboard has statistics and charts.
- An approved listing is posted once to the public Telegram channel (photo, price, place, rooms, area, floor, link), without the seller's name or phone. If Telegram fails, the approval still stands and the admin gets a button to send it again.
- Seller dashboard: a 5-step listing form with drag-and-drop photos compressed to WebP in the browser, status statistics, and hide / edit / delete actions

**Leads and Telegram**
- "Contact the seller" modal, a contact page and a "sell your property" request, with a `+998` phone mask
- All leads go through the `send-lead` Edge Function. It validates input, has a honeypot field, allows at most 3 leads per phone per 10 minutes, saves the lead and sends a message to the team's Telegram chat.
- Sellers and admins work their leads in the dashboard by status (new → contacted → closed)

**3D apartment tour** (`/properties/:id/tour`)
- A 120 m², six-room apartment with a dollhouse "plan" view and a first-person "inside" view
- PBR materials, HDRI lighting, soft sun shadows and post-processing (N8AO, Bloom, SMAA, ACES)
- Day and night modes. Quality switches between High and Medium on its own when the frame rate drops.

**DREAMHOME Interior — 3D furniture showroom** (`/interior`)
- A 30 × 20 m hall with five furnished zones. Walk with WASD and the mouse on desktop, or the joystick and swipes on a phone.
- Look at a piece to see its card. The product view has a 360° viewer, dimension lines and colour variants that recolour only the upholstery.
- Minimap, search that walks you to a product, and models streamed in zone by zone
- **Cart:** stored in localStorage. Add a variant and quantity, and the thumbnail flies into the cart. Open the side panel with **B**.
- **Smart kiosk:** a glowing pillar with a floating holographic screen by the door, with no cashier. Walk up and press **E** to check out (name, phone, delivery address, comment). A receipt then "prints" out of the kiosk, with confetti. This is a demo: no payment is taken.
- Orders reach the admin's **Orders** page and Telegram. The server re-reads every price from the catalogue and never trusts the browser's prices.
- Admin catalogue: 3D model upload with a live preview, a thumbnail taken from the 3D view, colour variants, and the choice of which GLB material the variants repaint

**About page** (`/about`)
- Scroll story of a listing's journey, a schematic map of Uzbekistan with live listing counts, live platform statistics, FAQ
- Mortgage calculator (annuity). The user enters the interest rate. A listing can open it pre-filled with its price.

---

## Tech stack

| Area | Tools |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, JavaScript |
| Styling | Tailwind CSS 4 (design tokens in `src/index.css`), framer-motion |
| i18n | i18next, react-i18next, browser language detector |
| 3D | three.js, @react-three/fiber, @react-three/drei, @react-three/postprocessing (loaded only on 3D pages) |
| Charts | recharts (admin only, lazy-loaded) |
| Maps | Leaflet with OpenStreetMap tiles (lazy-loaded; `VITE_MAP_TILE_URL` switches the tile provider) |
| Backend | Supabase: Postgres + Row Level Security, Auth (PKCE), Storage, Edge Functions (Deno) |
| Notifications | Telegram Bot API (from the Edge Function) |
| Hosting | Vercel (SPA rewrites, immutable asset cache) |

---

## Architecture

```
Browser (React SPA, publishable key only)
   │  reads / writes allowed by RLS
   ▼
Supabase Postgres ── RLS policies + triggers
   ▲
   │  service role (server side only)
Edge Functions ── create-staff (admin)
               ├─ send-lead  (logged-in users) ──► Telegram (team chat)
               └─ post-to-channel (admin) ───────► Telegram (public channel)
```

- **Row Level Security does the access control.** The browser only has the publishable key. Policies decide what each role can read and write.
  - Guests (`anon`) read nothing. Logged-in users see only approved, visible listings.
  - Sellers see and edit only their own listings.
  - Admins see everything.
- **Triggers protect key fields.**
  - Non-admins cannot change a listing's `status`, `seller_id` or rejection reason.
  - A content or photo change sends the listing back to `pending`.
  - Users cannot change their own role.
  - Staff can change only a lead's `status`.
- **Leads and orders are written only by `send-lead`**, using the service role, and only for a caller with a valid user JWT. Browsers have no insert rights on `leads`. For furniture orders the function prices everything itself from `furniture_products`, checks variants and quantities, computes the total and notifies Telegram.
- **`create-staff`** checks the caller's JWT and admin role. It then creates, lists, deactivates, reactivates or deletes seller accounts. Deactivating a seller also hides their listings.
- **`post-to-channel`** checks the caller's JWT and admin role, reads the listing itself and records it in `channel_posts`, which sellers cannot access. One SQL statement claims the listing before sending, so parallel clicks cannot post it twice.
- **Storage buckets** (`property-images`, `avatars`, `furniture`) are public to read by URL (the URLs are only found through the protected API). Writes are limited to the owner's own folder, or to admins only.
- 3D code lives in lazy chunks, so the main bundle carries no three.js.

The full schema is in `supabase/schema.sql`. Later changes are in `supabase/migrations/` (002, 004, 005, 006, 008–015, 017–020, run in that order). Demo data is in `supabase/seed/`.

---

## Local setup

Requirements: Node.js ≥ 20.19 and a Supabase project.

```bash
git clone https://github.com/joxa700/dreamhome.git
cd dreamhome
npm install
cp .env.example .env      # fill in VITE_SUPABASE_URL and VITE_SUPABASE_KEY (publishable key)
npm run dev
```

Database (Supabase Dashboard → SQL Editor), in order:

1. `supabase/schema.sql`
2. `supabase/migrations/002_buyer_only_signup.sql`
3. `supabase/seed/003_demo_properties.sql` (create the demo seller account named in the file first)
4. `supabase/migrations/004_day3.sql`
5. `supabase/migrations/005_leads.sql`
6. `supabase/migrations/006_furniture.sql`
7. `supabase/migrations/008_interior_checkout.sql`
8. `supabase/seed/007_demo_furniture.sql`
9. `supabase/migrations/009_auth_required.sql`
10. `supabase/migrations/010_oauth_signup.sql`
11. `supabase/migrations/011` to `015`, `supabase/seed/016_demo_bundles.sql`, then `017` to `020`

Make yourself an admin:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

Edge Functions:

```bash
npx supabase functions deploy create-staff --no-verify-jwt
npx supabase functions deploy send-lead --no-verify-jwt
npx supabase functions deploy post-to-channel --no-verify-jwt
npx supabase secrets set TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=... TELEGRAM_CHANNEL_ID=... SITE_URL=https://your-domain
```

Other commands: `npm run build` builds the production bundle, and `npm run preview` serves it locally.

> Never put the service role key or Telegram secrets in `.env`, in the frontend or in git. They belong only in the Edge Function environment.

---

## Credits

- 3D models: [Poly Haven](https://polyhaven.com) (CC0). Textures: [ambientCG](https://ambientcg.com) (CC0).
  - Every file is listed in `public/tour/CREDITS.md` and `public/furniture/CREDITS.md`.
  - A few pieces are modelled in code: the tour furniture in `Built.js`, and the demo bed, nightstand and mirror in `scripts/furniture-built.mjs`.
- Photos: [Unsplash](https://unsplash.com)
- Maps and district centres: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL)
- Fonts: Playfair Display and Inter (Google Fonts)
- Product names, descriptions, prices and colour variants of the demo catalogue are made up for the demo.

---

## O'zbekcha qisqacha

**DREAMHOME** — Toshkent, Samarqand va Buxorodagi kvartira, hovli uy va villalar uchun premium ko'chmas mulk platformasi.
**Jonli demo:** https://dreamhome-sand.vercel.app

- **Rollar:** xaridor, sotuvchi, admin.
  - Ro'yxatdan o'tgan har kim xaridor bo'ladi.
  - Sotuvchini faqat admin ochadi.
  - E'lonlar faqat admin moderatsiyasidan o'tgach katalogga chiqadi.
- **Telegram kanal:** tasdiqlangan e'lon kanalga avtomatik joylanadi (sotuvchi ismi va telefonisiz, bir marta).
- **Zayavkalar:** sotuvchiga murojaat va mulk sotish arizasi Telegram'ga keladi. Spamdan himoyalangan: bitta raqamdan 10 daqiqada ko'pi bilan 3 ta.
- **3D tur:** 6 xonali kvartira bo'ylab "Reja" va "Ichkarida" rejimlarida sayr qilish mumkin.
- **DREAMHOME Interior:** 3D mebel shourumi.
  - Jihozlarni aylantirib ko'rish va rangini tanlash mumkin.
  - Tanlangan jihoz savatga qo'shiladi.
  - Eshik yonidagi "aqlli kassa"da buyurtma beriladi: chek chiqadi, buyurtma Telegram'ga va admin paneliga tushadi.
  - Bu demo: to'lov olinmaydi.
- **About sahifasi:** e'lon yo'li, O'zbekiston xaritasi, jonli statistika va ipoteka kalkulyatori.
- **Tillar:** o'zbek, rus, ingliz.
- **Texnologiyalar:**
  - Frontend: React 19, Vite, Tailwind CSS 4, three.js / React Three Fiber.
  - Backend: Supabase — Postgres, RLS, Auth, Storage, Edge Functions.
  - Hosting: Vercel.
- **Ishga tushirish:**
  1. `npm install`
  2. `.env.example` ni `.env` ga nusxalab, Supabase URL va publishable kalitni yozing.
  3. `npm run dev`
  4. SQL fayllarni yuqoridagi tartibda ishga tushiring.
