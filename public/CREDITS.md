# Credits

## Auth pages background video — `public/brand/hero*.mp4|webm`, `hero-poster.webp`

- Source: "Luxurious modern home exterior at sunset" (Pexels video 40807486) — https://www.pexels.com/video/luxurious-modern-home-exterior-at-sunset-40807486/
- License: Pexels License (free for commercial use, no attribution required) — https://www.pexels.com/license/
- Edited by us: played forward then in reverse for a seamless ~13 s loop, re-encoded (H.264 + VP9; 1920×1080 desktop, 1280×720 phones), no audio.

## Home page hero slides — `public/home/hero/*.webp`

Four photos from Pexels, checked on 24 December 2026.

| Slide | Photo | Author |
|---|---|---|
| 1. `tashkent` | Tashkent skyline: Tashkent City with the Nest One tower, the TV tower, Minor Mosque (location on Pexels: Tashkent, Uzbekistan) — https://www.pexels.com/photo/aerial-view-of-tashkent-cityscape-at-day-38057064/ | Zokir |
| 2. `building` | Modern apartment buildings — https://www.pexels.com/photo/a-modern-apartment-building-with-balconies-and-balconies-27307397/ | Volker Thimm |
| 3. `living` | Living room in a modern apartment — https://www.pexels.com/photo/interior-of-living-room-in-modern-apartment-7214166/ | Max Vakhtbovych |
| 4. `kitchen` | Kitchen with a dining table — https://www.pexels.com/photo/a-dining-table-and-chairs-near-the-kitchen-cabinets-8134987/ | Max Vakhtbovych |

- License: Pexels License (free for commercial use, no attribution required, editing allowed) — https://www.pexels.com/license/
- Slide 2 is a stock photo, not a building in Uzbekistan: do not caption it as one.
- Edited by us: cropped to 16:9 and 3:5 (phones), resized, WebP (`scripts/hero-images.mjs`).

## View through the windows of the 3D tour — `public/tour/env/city_4k.webp`, `city_2k.webp`

- Source: "Urban City Highsky" by Free Poly (freepoly.org), a 360° HDR photo of a city taken from the air — https://www.blenderkit.com/asset-gallery-detail/8a5564a3-a9b1-4310-9010-33b263ca497b/
- License: CC0 1.0 (public domain: commercial use and editing allowed, no attribution required), checked on 25 December 2026 — https://creativecommons.org/publicdomain/zero/1.0/
- It is not a photo of Tashkent: do not caption it as one.
- Edited by us: toned, resized, company signs on three buildings covered, WebP (`scripts/tour-sky.mjs`).

## "Luxury Modern Apartment" listing — `public/listings/luxury-modern-apartment/*.webp`

- The owner's own visualizations made from the sample flat of the 3D tour. Not photos: the gallery says so.
- Edited by us: resized, WebP (`scripts/listing-photos.mjs`).

## Showroom floor — `public/showroom/floor/herringbone_*.webp`

- Source: Silver Oak Veneer 01 and Silver Oak Veneer 02 by Jenelle van Heerden (Poly Haven) — https://polyhaven.com/a/silver_oak_veneer_01, https://polyhaven.com/a/silver_oak_veneer_02
- License: CC0 1.0 (public domain) — https://polyhaven.com/license
- Edited by us: cut into 60 × 12 cm planks and laid as a seamless herringbone tile, toned, with our own relief and roughness maps (`scripts/showroom-floor.mjs`).

## Text fonts — `src/assets/fonts/*.woff2`

- Inter — The Inter Project Authors, https://github.com/rsms/inter
- Playfair Display — The Playfair Project Authors, https://github.com/clauseggers/Playfair
- License: SIL Open Font License 1.1 (hosting and commercial use allowed) — https://openfontlicense.org
- The files Google Fonts serves (Inter v21, Playfair Display v40; latin, latin-ext, cyrillic, cyrillic-ext), unchanged.

## Logo

- DREAMHOME logo — the owner's own; SVG redraw in `public/brand/*.svg` (wordmark letters outlined from Cormorant Garamond, SIL OFL).

Furniture models: see `public/furniture/CREDITS.md`. 3D tour assets: see `public/tour/CREDITS.md`.
