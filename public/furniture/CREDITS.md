# DREAMHOME Interior — asset credits

Every third-party asset of the demo furniture catalogue is **CC0 1.0 (public domain)**.
Three pieces (the bed, the nightstand, the mirror) are our own models, see below.
No attribution is required; it is listed here so the origin of each file is clear.
Product names, descriptions, prices and colour variants are our own ("DREAMHOME Interior"), not the asset authors'.

- Poly Haven license: https://polyhaven.com/license (CC0)

## Processing

`scripts/furniture-assets.mjs` downloads each asset as 1k glTF, then: dedup, prune, weld,
simplify meshes above ~20 000 triangles (meshoptimizer), textures resized to ≤ 1024 px and
re-encoded as WebP, geometry compressed with meshopt (`EXT_meshopt_compression`) and quantized.
Thumbnails are Poly Haven's own renders of the same asset, resized to 512 × 512 WebP.

`scripts/furniture-split.mjs` then splits the single material of four seating models into upholstery and frame
(same texture, two materials) so a colour variant repaints only the upholstery: `living-chesterfield-sofa`
(`leather` / `wood`), `living-leather-pouf` (`leather` / `feet`), `kitchen-dining-chair-leather` (`eco_leather` / `beech_legs`),
`office-lounge-chair-swivel` (`leather` / `plywood_steel`).

## Models — `models/<slug>.glb`, thumbnails — `thumbs/<slug>.webp` (Poly Haven, CC0)

| Slug | Asset | Author | Source |
|---|---|---|---|
| `living-chesterfield-sofa` | Sofa 02 | Kirill Sannikov | https://polyhaven.com/a/sofa_02 |
| `living-armchair-oslo` | Modern Arm Chair 01 | Vibrant Nordic | https://polyhaven.com/a/modern_arm_chair_01 |
| `living-coffee-table-concrete` | Modern Coffee Table 01 | Amin | https://polyhaven.com/a/modern_coffee_table_01 |
| `living-leather-pouf` | Ottoman 01 | Caspian Fortune | https://polyhaven.com/a/Ottoman_01 |
| `bedroom-chest-of-drawers` | Drawer Cabinet | Ulan Cabanilla | https://polyhaven.com/a/drawer_cabinet |
| `kitchen-dining-table-round` | Round Wooden Table 01 | Ulan Cabanilla | https://polyhaven.com/a/round_wooden_table_01 |
| `kitchen-dining-chair-leather` | Dining Chair 02 | James Ray Cock | https://polyhaven.com/a/dining_chair_02 |
| `kitchen-bar-stool` | Bar Chair Round 01 | Dairon Sanchez | https://polyhaven.com/a/bar_chair_round_01 |
| `kitchen-sideboard` | Modern Wooden Cabinet | Patrik Pangerl | https://polyhaven.com/a/modern_wooden_cabinet |
| `office-desk-steel` | Metal Office Desk | Ulan Cabanilla | https://polyhaven.com/a/metal_office_desk |
| `office-lounge-chair-swivel` | Mid Century Lounge Chair | Kuutti Siitonen | https://polyhaven.com/a/mid_century_lounge_chair |
| `office-shelving-loft` | Steel Frame Shelves 03 | Ulan Cabanilla | https://polyhaven.com/a/steel_frame_shelves_03 |
| `office-desk-lamp` | Desk Lamp Arm 01 | Yann Kervran, Kuutti Siitonen | https://polyhaven.com/a/desk_lamp_arm_01 |
| `decor-plant-alocasia` | Potted Plant 02 | Rico Cilliers | https://polyhaven.com/a/potted_plant_02 |
| `decor-vase-jug` | Ceramic Vase 04 | James Ray Cock | https://polyhaven.com/a/ceramic_vase_04 |
| `decor-pendant-globe` | Modern Ceiling Lamp 01 | James Ray Cock | https://polyhaven.com/a/modern_ceiling_lamp_01 |
| `decor-picture-frame` | Standing Picture Frame 02 | James Ray Cock | https://polyhaven.com/a/standing_picture_frame_02 |

## Our own models — `scripts/furniture-built.mjs`

Poly Haven has no modern bed, nightstand or floor mirror, so these are built from three.js
primitives (rounded boxes, an extruded arch) and written as GLB with meshopt. Textures are the
tour's ambientCG sets (`public/tour/textures`, CC0): `linen` and `lightOak`, 512 px WebP.
Thumbnails are three.js renders of the GLBs (RoomEnvironment, transparent background).

| Slug | What |
|---|---|
| `bedroom-bed-platform` | upholstered platform bed, channel-tufted headboard, 172 × 214 × 100 cm |
| `bedroom-nightstand-oak` | oak nightstand on black steel legs, 50 × 42 × 52 cm |
| `bedroom-mirror-arched` | arched floor mirror in a brass frame on a steel foot, 60 × 25 × 172 cm |

Replaced in the showroom dressing pass (antique / gothic style): Gothic Bed 01, Classic Nightstand 01,
Gothic Commode 01, Ornate Mirror 01, Vintage Cabinet 01, Chandelier 02.

## Showroom set dressing

The decor around the products (plants, vases, the bowl, the cube shelf) reuses the tour's models in
`public/tour/models` (see `public/tour/CREDITS.md`); everything else — lamps, shelves, the reception,
signs, art, the pinboard, the clock — is modelled and drawn in code (`src/components/showroom/Dressing.jsx`).
