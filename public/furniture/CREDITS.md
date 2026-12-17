# DREAMHOME Interior — asset credits

Every third-party asset of the demo furniture catalogue is **CC0 1.0 (public domain)**.
No attribution is required; it is listed here so the origin of each file is clear.
Product names, descriptions, prices and colour variants are our own ("DREAMHOME Interior"), not the asset authors'.

- Poly Haven license: https://polyhaven.com/license (CC0)

## Processing

`scripts/furniture-assets.mjs` downloads each asset as 1k glTF, then: dedup, prune, weld,
simplify meshes above ~20 000 triangles (meshoptimizer), textures resized to ≤ 1024 px and
re-encoded as WebP, geometry compressed with meshopt (`EXT_meshopt_compression`) and quantized.
Thumbnails are Poly Haven's own renders of the same asset, resized to 512 × 512 WebP.

## Models — `models/<slug>.glb`, thumbnails — `thumbs/<slug>.webp` (Poly Haven, CC0)

| Slug | Asset | Author | Source |
|---|---|---|---|
| `living-chesterfield-sofa` | Sofa 02 | Kirill Sannikov | https://polyhaven.com/a/sofa_02 |
| `living-armchair-oslo` | Modern Arm Chair 01 | Vibrant Nordic | https://polyhaven.com/a/modern_arm_chair_01 |
| `living-coffee-table-concrete` | Modern Coffee Table 01 | Amin | https://polyhaven.com/a/modern_coffee_table_01 |
| `living-leather-pouf` | Ottoman 01 | Caspian Fortune | https://polyhaven.com/a/Ottoman_01 |
| `bedroom-bed-carved` | Gothic Bed 01 | Kirill Sannikov | https://polyhaven.com/a/GothicBed_01 |
| `bedroom-nightstand-classic` | Classic Nightstand 01 | Kirill Sannikov | https://polyhaven.com/a/ClassicNightstand_01 |
| `bedroom-chest-of-drawers` | Gothic Commode 01 | Kirill Sannikov | https://polyhaven.com/a/GothicCommode_01 |
| `bedroom-mirror-arched` | Ornate Mirror 01 | James Ray Cock | https://polyhaven.com/a/ornate_mirror_01 |
| `kitchen-dining-table-round` | Round Wooden Table 01 | Ulan Cabanilla | https://polyhaven.com/a/round_wooden_table_01 |
| `kitchen-dining-chair-leather` | Dining Chair 02 | James Ray Cock | https://polyhaven.com/a/dining_chair_02 |
| `kitchen-bar-stool` | Bar Chair Round 01 | Dairon Sanchez | https://polyhaven.com/a/bar_chair_round_01 |
| `kitchen-sideboard` | Vintage Cabinet 01 | Rico Cilliers | https://polyhaven.com/a/vintage_cabinet_01 |
| `office-desk-steel` | Metal Office Desk | Ulan Cabanilla | https://polyhaven.com/a/metal_office_desk |
| `office-lounge-chair-swivel` | Mid Century Lounge Chair | Kuutti Siitonen | https://polyhaven.com/a/mid_century_lounge_chair |
| `office-shelving-loft` | Steel Frame Shelves 03 | Ulan Cabanilla | https://polyhaven.com/a/steel_frame_shelves_03 |
| `office-desk-lamp` | Desk Lamp Arm 01 | Yann Kervran, Kuutti Siitonen | https://polyhaven.com/a/desk_lamp_arm_01 |
| `decor-plant-alocasia` | Potted Plant 02 | Rico Cilliers | https://polyhaven.com/a/potted_plant_02 |
| `decor-vase-jug` | Ceramic Vase 04 | James Ray Cock | https://polyhaven.com/a/ceramic_vase_04 |
| `decor-chandelier` | Chandelier 02 | Kirill Sannikov | https://polyhaven.com/a/Chandelier_02 |
| `decor-picture-frame` | Standing Picture Frame 02 | James Ray Cock | https://polyhaven.com/a/standing_picture_frame_02 |
