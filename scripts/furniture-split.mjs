/*
 * DREAMHOME Interior — split the upholstery of demo seating into its own material.
 *
 * Several Poly Haven models use one material (one texture atlas) for the
 * whole piece, so a colour variant tinted the legs and the wooden frame too.
 * This script cuts each listed GLB's primitives in two — the upholstery and
 * the rest — sharing the same texture, so the showroom recolours only the
 * material the product's `variant_material` names (seed 007, migration 008).
 *
 *   islands  : connected pieces of the mesh (welded by position), decided as
 *              a whole — legs touching the floor, or by their average colour
 *   triangles: each triangle by the colour of the texture under it (for the
 *              sofa, whose wooden trim and leather are one connected surface)
 *
 * Runs on the already optimised files in place (idempotent: a model that
 * already has the target material names is skipped). The tools are not in
 * package.json; install them next to a copy of this file and run it there:
 *
 *   npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
 *   node furniture-split.mjs <path to dreamhome>/public/furniture/models
 */
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const FLOOR = 0.02; // m: an island that reaches this low is a leg / foot

/*
 * slug → { fabric, rest, mode, isFabric(island | triangle) }
 * `fabric` is the material the colour variants change.
 */
const SPLITS = {
  'living-chesterfield-sofa': {
    fabric: 'leather',
    rest: 'wood',
    mode: 'triangles',
    // black leather vs reddish carved wood
    isFabric: ({ color: [r, g, b] }) => !(r > 45 && r > g * 1.35 && r > b * 1.6),
  },
  'living-leather-pouf': {
    fabric: 'leather',
    rest: 'feet',
    mode: 'islands',
    isFabric: ({ min }) => min[1] > FLOOR,
  },
  'kitchen-dining-chair-leather': {
    fabric: 'eco_leather',
    rest: 'beech_legs',
    mode: 'islands',
    isFabric: ({ min }) => min[1] > FLOOR,
  },
  'office-lounge-chair-swivel': {
    fabric: 'leather',
    rest: 'plywood_steel',
    mode: 'islands',
    // dark brown cushions; the orange plywood shell and the grey steel base stay
    isFabric: ({ color: [r, g, b] }) => r < 95 && r - b > 20,
  },
};

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

async function texel(texture, info) {
  const { data, info: meta } = await sharp(Buffer.from(texture.getImage())).raw().toBuffer({ resolveWithObject: true });
  // KHR_texture_transform (quantised UVs): uv' = uv * scale + offset
  const tt = info?.getExtension?.('KHR_texture_transform');
  const [ox, oy] = tt?.getOffset() ?? [0, 0];
  const [sx, sy] = tt?.getScale() ?? [1, 1];
  return (u, v) => {
    const uu = (((u * sx + ox) % 1) + 1) % 1;
    const vv = (((v * sy + oy) % 1) + 1) % 1;
    const x = Math.min(meta.width - 1, Math.floor(uu * meta.width));
    const y = Math.min(meta.height - 1, Math.floor(vv * meta.height));
    const o = (y * meta.width + x) * meta.channels;
    return [data[o], data[o + 1], data[o + 2]];
  };
}

async function split(file, rule) {
  const doc = await io.read(file);
  const root = doc.getRoot();
  if (root.listMaterials().some((m) => m.getName() === rule.fabric)) return 'already split';

  const made = new Map(); // source material → { fabric, rest }
  const materialsFor = (src) => {
    if (!made.has(src)) made.set(src, { fabric: src.clone().setName(rule.fabric), rest: src.clone().setName(rule.rest) });
    return made.get(src);
  };

  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const M = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const src = prim.getMaterial();
      const pos = prim.getAttribute('POSITION');
      const uv = prim.getAttribute('TEXCOORD_0');
      const indices = prim.getIndices();
      const sample = await texel(src.getBaseColorTexture(), src.getBaseColorTextureInfo());
      const n = pos.getCount();
      const a = [0, 0, 0];
      const t = [0, 0];
      const P = new Float32Array(n * 3);
      const C = new Float32Array(n * 3);
      for (let i = 0; i < n; i += 1) {
        pos.getElement(i, a);
        for (let k = 0; k < 3; k += 1) P[i * 3 + k] = M[k] * a[0] + M[4 + k] * a[1] + M[8 + k] * a[2] + M[12 + k];
        uv.getElement(i, t);
        C.set(sample(t[0], t[1]), i * 3);
      }
      const I = indices.getArray();
      const tris = I.length / 3;
      const fabric = new Uint8Array(tris);

      if (rule.mode === 'triangles') {
        for (let f = 0; f < tris; f += 1) {
          const color = [0, 0, 0];
          for (let k = 0; k < 3; k += 1) for (let c = 0; c < 3; c += 1) color[c] += C[I[f * 3 + k] * 3 + c] / 3;
          fabric[f] = rule.isFabric({ color }) ? 1 : 0;
        }
      } else {
        // islands: union-find over vertices welded by position
        const ids = new Map();
        const weld = new Int32Array(n);
        for (let i = 0; i < n; i += 1) {
          const key = `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`;
          if (!ids.has(key)) ids.set(key, ids.size);
          weld[i] = ids.get(key);
        }
        const parent = Int32Array.from({ length: ids.size }, (_, i) => i);
        const find = (x) => {
          while (parent[x] !== x) x = parent[x] = parent[parent[x]];
          return x;
        };
        for (let f = 0; f < tris; f += 1) {
          const r = find(weld[I[f * 3]]);
          parent[find(weld[I[f * 3 + 1]])] = r;
          parent[find(weld[I[f * 3 + 2]])] = r;
        }
        const islands = new Map();
        for (let f = 0; f < tris; f += 1) {
          const r = find(weld[I[f * 3]]);
          let s = islands.get(r);
          if (!s) islands.set(r, (s = { tris: 0, sum: [0, 0, 0], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }));
          s.tris += 1;
          for (let k = 0; k < 3; k += 1) {
            const v = I[f * 3 + k];
            for (let c = 0; c < 3; c += 1) {
              s.sum[c] += C[v * 3 + c] / 3;
              s.min[c] = Math.min(s.min[c], P[v * 3 + c]);
              s.max[c] = Math.max(s.max[c], P[v * 3 + c]);
            }
          }
        }
        const verdict = new Map([...islands].map(([r, s]) => [r, rule.isFabric({ ...s, color: s.sum.map((v) => v / s.tris) })]));
        for (let f = 0; f < tris; f += 1) fabric[f] = verdict.get(find(weld[I[f * 3]])) ? 1 : 0;
      }

      const parts = [[], []];
      for (let f = 0; f < tris; f += 1) parts[fabric[f]].push(I[f * 3], I[f * 3 + 1], I[f * 3 + 2]);
      const mats = materialsFor(src);
      const Ctor = I.constructor;
      const make = (list) => doc.createAccessor().setType('SCALAR').setArray(new Ctor(list)).setBuffer(indices.getBuffer());
      // rest first, fabric replaces this primitive
      if (parts[0].length) {
        const restPrim = doc.createPrimitive().setMode(prim.getMode()).setMaterial(mats.rest).setIndices(make(parts[0]));
        for (const sem of prim.listSemantics()) restPrim.setAttribute(sem, prim.getAttribute(sem));
        mesh.addPrimitive(restPrim);
      }
      if (parts[1].length) prim.setIndices(make(parts[1])).setMaterial(mats.fabric);
      else mesh.removePrimitive(prim);
      console.log(`  ${mesh.getName()}: ${parts[1].length / 3} fabric / ${parts[0].length / 3} other triangles`);
    }
  }
  await doc.transform(prune());
  await io.write(file, doc);
  return 'split';
}

const dir = process.argv[2];
if (!dir) {
  console.error('usage: node furniture-split.mjs <public/furniture/models>');
  process.exit(1);
}
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
for (const [slug, rule] of Object.entries(SPLITS)) {
  console.log(slug);
  console.log(' ', await split(path.join(dir, `${slug}.glb`), rule));
}
