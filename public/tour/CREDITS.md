# 3D tour — asset credits

Every third-party asset used by the 3D tour (`/properties/:id/tour`) is **CC0 1.0 (public domain)**.
No attribution is required; it is listed here so the origin of each file is clear.

- Poly Haven license: https://polyhaven.com/license (CC0)
- ambientCG license: https://docs.ambientcg.com/license/ (CC0)

## Models — `models/*.glb` (Poly Haven, CC0)

Downloaded as 1k glTF, then simplified, textures resized and converted to WebP,
geometry compressed with meshopt (EXT_meshopt_compression) and quantized.

| File | Asset | Author | Source |
|---|---|---|---|
| `ceramic_vase_01.glb` | Ceramic Vase 01 | James Ray Cock | https://polyhaven.com/a/ceramic_vase_01 |
| `ceramic_vase_03.glb` | Ceramic Vase 03 | James Ray Cock | https://polyhaven.com/a/ceramic_vase_03 |
| `coffee_table_round_01.glb` | Coffee Table Round 01 | Ulan Cabanilla | https://polyhaven.com/a/coffee_table_round_01 |
| `dining_chair_02.glb` | Dining Chair 02 | James Ray Cock | https://polyhaven.com/a/dining_chair_02 |
| `mid_century_lounge_chair.glb` | Mid Century Lounge Chair | Kuutti Siitonen | https://polyhaven.com/a/mid_century_lounge_chair |
| `modern_arm_chair_01.glb` | Modern Arm Chair 01 | Vibrant Nordic | https://polyhaven.com/a/modern_arm_chair_01 |
| `modern_ceiling_lamp_01.glb` | Modern Ceiling Lamp 01 | James Ray Cock | https://polyhaven.com/a/modern_ceiling_lamp_01 |
| `modern_wooden_cabinet.glb` | Modern Wooden Cabinet | Patrik Pangerl | https://polyhaven.com/a/modern_wooden_cabinet |
| `potted_plant_01.glb` | Potted Plant 01 | Rico Cilliers | https://polyhaven.com/a/potted_plant_01 |
| `potted_plant_02.glb` | Potted Plant 02 | Rico Cilliers | https://polyhaven.com/a/potted_plant_02 |
| `potted_plant_04.glb` | Potted Plant 04 | James Ray Cock | https://polyhaven.com/a/potted_plant_04 |
| `side_table_01.glb` | Side Table 01 | James Ray Cock | https://polyhaven.com/a/side_table_01 |
| `standing_picture_frame_01.glb` | Standing Picture Frame 01 | James Ray Cock | https://polyhaven.com/a/standing_picture_frame_01 |
| `throw_pillows_01.glb` | Throw Pillows 01 | Serhii Khromov | https://polyhaven.com/a/throw_pillows_01 |
| `wooden_bowl_01.glb` | Wooden Bowl 01 | Oliver Harries | https://polyhaven.com/a/wooden_bowl_01 |
| `wooden_display_shelves_01.glb` | Wooden Display Shelves 01 | James Ray Cock | https://polyhaven.com/a/wooden_display_shelves_01 |

## Textures — `textures/<set>_<128|512|1024>_<color|normal|orm>.webp` (ambientCG, CC0)

Downloaded as 1K-JPG. `orm` packs ambient occlusion (R) and roughness (G).
Tile sets are our own layouts (grout lines, per-tile crops of the stone) built from the marble scans.

| Set | Used for | Source material |
|---|---|---|
| `oak` | living room and bedroom floors (chevron parquet, lightened) | WoodFloor052 — https://ambientcg.com/a/WoodFloor052 |
| `tileWarm` | kitchen and hallway floor, 60 × 120 cm tiles | Marble021 — https://ambientcg.com/a/Marble021 |
| `tileBath` | bathroom floor, 60 × 60 cm tiles | Marble012 — https://ambientcg.com/a/Marble012 |
| `tileWall` | bathroom wall cladding, 60 × 120 cm | Marble021 — https://ambientcg.com/a/Marble021 |
| `marble` | worktops, island, backsplash, vanity | Marble021 — https://ambientcg.com/a/Marble021 |
| `plaster` | walls and ceiling | Plaster001 — https://ambientcg.com/a/Plaster001 |
| `linen` | sofa, headboards, bedding, throws, curtains (tinted) | Fabric061 — https://ambientcg.com/a/Fabric061 |
| `carpet` | rugs, bath mat, towels (tinted) | Carpet016 — https://ambientcg.com/a/Carpet016 |
| `walnut` | credenza, bed frame, vanity, front door, console | Wood051 — https://ambientcg.com/a/Wood051 |
| `lightOak` | dining table, kids' bed and desk | Wood092 — https://ambientcg.com/a/Wood092 |

## Environment — `env/` (Poly Haven, CC0)

| File | Asset | Authors | Source |
|---|---|---|---|
| `hotel_rooftop_balcony_1k.hdr` | Hotel Rooftop Balcony (lighting and reflections) | Dimitrios Savva, Jarod Guest | https://polyhaven.com/a/hotel_rooftop_balcony |
| `sky_4k.webp`, `sky_2k.webp` | same HDRI, Poly Haven's tonemapped JPG resized to WebP (the view through the windows of the showroom) | Dimitrios Savva, Jarod Guest | https://polyhaven.com/a/hotel_rooftop_balcony |
| `city_4k.webp`, `city_2k.webp` | Urban City Highsky (BlenderKit asset `8a5564a3-a9b1-4310-9010-33b263ca497b`), CC0, checked on 25 December 2026: the view through the windows of the tour. Toned, resized, company signs on three buildings covered (`scripts/tour-sky.mjs`). Not from Poly Haven | Free Poly (freepoly.org) | https://www.blenderkit.com/asset-gallery-detail/8a5564a3-a9b1-4310-9010-33b263ca497b/ |

## Made in code (no third-party assets)

Sofa, beds and bedding, kitchen, island and stools, bathroom fixtures, wardrobe, desk, lamps, books,
rugs, curtains and towels are modelled in `src/components/tour/Built.js`. The abstract paintings and
the night city panorama are drawn on a canvas at runtime (`src/components/tour/materials.js`).
