/*
 * DREAMHOME Interior — demo furniture assets.
 *
 * Downloads the Poly Haven (CC0) models of the 20 demo products as 1k glTF,
 * optimises them into one GLB each and writes them with a WebP thumbnail to
 * public/furniture/:
 *
 *   models/<slug>.glb    simplified (only heavy meshes), textures ≤ 1024 px WebP,
 *                        geometry compressed with meshopt (EXT_meshopt_compression)
 *   thumbs/<slug>.webp   512 × 512, Poly Haven's own render of the asset
 *
 * Not part of the app build. The tools are not in package.json; install them
 * next to a copy of this file and run it from there:
 *
 *   npm i @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4 meshoptimizer sharp
 *   node furniture-assets.mjs <path to dreamhome>/public/furniture [slug ...]
 *
 * Sources are listed in public/furniture/CREDITS.md.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

// slug (file name) → Poly Haven asset id
export const ASSETS = {
  // living
  'living-chesterfield-sofa': 'sofa_02',
  'living-armchair-oslo': 'modern_arm_chair_01',
  'living-coffee-table-concrete': 'modern_coffee_table_01',
  'living-leather-pouf': 'Ottoman_01',
  // bedroom
  'bedroom-bed-carved': 'GothicBed_01',
  'bedroom-nightstand-classic': 'ClassicNightstand_01',
  'bedroom-chest-of-drawers': 'GothicCommode_01',
  'bedroom-mirror-arched': 'ornate_mirror_01',
  // kitchen / dining
  'kitchen-dining-table-round': 'round_wooden_table_01',
  'kitchen-dining-chair-leather': 'dining_chair_02',
  'kitchen-bar-stool': 'bar_chair_round_01',
  'kitchen-sideboard': 'vintage_cabinet_01',
  // office
  'office-desk-steel': 'metal_office_desk',
  'office-lounge-chair-swivel': 'mid_century_lounge_chair',
  'office-shelving-loft': 'steel_frame_shelves_03',
  'office-desk-lamp': 'desk_lamp_arm_01',
  // decor
  'decor-plant-alocasia': 'potted_plant_02',
  'decor-vase-jug': 'ceramic_vase_04',
  'decor-chandelier': 'Chandelier_02',
  'decor-picture-frame': 'standing_picture_frame_02',
};

const MAX_TRIANGLES = 20000; // heavier meshes are simplified towards this
const TEXTURE_SIZE = 1024;
const UA = { 'User-Agent': 'dreamhome-asset-build' };

async function get(url, as = 'json') {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return as === 'json' ? res.json() : Buffer.from(await res.arrayBuffer());
}

async function download(id, dir) {
  const files = await get(`https://api.polyhaven.com/files/${id}`);
  const gltf = files.gltf?.['1k']?.gltf;
  if (!gltf) throw new Error(`${id}: no 1k glTF`);
  await fs.mkdir(dir, { recursive: true });
  const main = path.join(dir, path.basename(new URL(gltf.url).pathname));
  await fs.writeFile(main, await get(gltf.url, 'buf'));
  for (const [rel, file] of Object.entries(gltf.include ?? {})) {
    const out = path.join(dir, rel);
    await fs.mkdir(path.dirname(out), { recursive: true });
    await fs.writeFile(out, await get(file.url, 'buf'));
  }
  return main;
}

function triangles(doc) {
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      n += (idx ? idx.getCount() : prim.getAttribute('POSITION').getCount()) / 3;
    }
  return Math.round(n);
}

async function build(slug, id, outDir, tmpDir) {
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

  const src = await download(id, path.join(tmpDir, id));
  const doc = await io.read(src);
  const before = triangles(doc);

  const steps = [dedup(), prune(), weld()];
  if (before > MAX_TRIANGLES) {
    steps.push(simplify({ simplifier: MeshoptSimplifier, ratio: MAX_TRIANGLES / before, error: 0.002 }));
  }
  steps.push(
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [TEXTURE_SIZE, TEXTURE_SIZE], quality: 82 }),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
  );
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;
  await doc.transform(...steps);

  const glb = path.join(outDir, 'models', `${slug}.glb`);
  await io.write(glb, doc);

  const thumb = await get(`https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?width=640&height=640`, 'buf');
  await sharp(thumb)
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 85 })
    .toFile(path.join(outDir, 'thumbs', `${slug}.webp`));

  const size = (await fs.stat(glb)).size;
  console.log(`${slug.padEnd(32)} ${id.padEnd(26)} ${before} → ${triangles(doc)} tris  ${(size / 1024).toFixed(0)} KB`);
  return size;
}

const [outArg, ...only] = process.argv.slice(2);
if (!outArg) {
  console.error('usage: node furniture-assets.mjs <public/furniture dir> [slug ...]');
  process.exit(1);
}
const outDir = path.resolve(outArg);
const tmpDir = path.resolve('.furniture-src');
await fs.mkdir(path.join(outDir, 'models'), { recursive: true });
await fs.mkdir(path.join(outDir, 'thumbs'), { recursive: true });

let total = 0;
for (const [slug, id] of Object.entries(ASSETS)) {
  if (only.length && !only.includes(slug)) continue;
  total += await build(slug, id, outDir, tmpDir);
}
console.log(`total ${(total / 1024 / 1024).toFixed(2)} MB`);
