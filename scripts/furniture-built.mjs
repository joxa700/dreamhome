/*
 * DREAMHOME Interior — the demo products we model ourselves.
 *
 * Poly Haven has no modern bed, nightstand or floor mirror, so these three
 * are built here from three.js primitives (rounded boxes, an extruded arch)
 * and written as GLB to public/furniture/models/:
 *
 *   bedroom-bed-platform.glb       upholstered platform bed, channel-tufted headboard, 140 × 200 mattress
 *   bedroom-nightstand-oak.glb     oak nightstand: a drawer, an open niche, black steel legs
 *   bedroom-mirror-arched.glb      free-standing arched floor mirror on a steel foot
 *
 * Textures are the tour's own ambientCG sets (public/tour/textures, CC0),
 * 512 px WebP, mapped in real metres. The largest material of each piece
 * (upholstery, oak, frame) is the one the showroom recolours for a variant;
 * the mirror pane is named "glass" so it never is.
 *
 * Not part of the app build. Like furniture-assets.mjs, the tools are not in
 * package.json; install them next to a copy of this file and run it there:
 *
 *   npm i three @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4 meshoptimizer
 *   node furniture-built.mjs <path to dreamhome>
 *
 * Thumbnails (thumbs/<slug>.webp, 512 × 512) are renders of these GLBs in
 * three.js (RoomEnvironment, transparent background).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { BoxGeometry, Color, CylinderGeometry, Euler, ExtrudeGeometry, Matrix4, Quaternion, Shape, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const [rootArg] = process.argv.slice(2);
if (!rootArg) {
  console.error('usage: node furniture-built.mjs <dreamhome dir>');
  process.exit(1);
}
const ROOT = path.resolve(rootArg);
const TEX = path.join(ROOT, 'public/tour/textures');
const OUT = path.join(ROOT, 'public/furniture/models');

/* ------------------------------------------------------------ materials */

// texture set → metres one texture tile covers (as in src/components/tour/materials.js)
const SETS = { linen: 0.35, lightOak: 1.4 };

const MATERIALS = {
  upholstery: { set: 'linen', color: '#c9bba5', roughness: 1 },
  bedding: { set: 'linen', color: '#f4f1ec', roughness: 1 },
  throw: { set: 'linen', color: '#b98a6c', roughness: 1 },
  oak: { set: 'lightOak', color: '#e9d6bd', roughness: 0.85 },
  niche: { color: '#2b2520', roughness: 0.9 },
  steel: { color: '#1d1c1b', roughness: 0.42, metalness: 0.75 },
  frame: { color: '#b8955a', roughness: 0.3, metalness: 1 },
  glass_mirror: { color: '#ffffff', roughness: 0.03, metalness: 1 },
};

/* ------------------------------------------------------------- builder */

const tmpM = new Matrix4();
const tmpQ = new Quaternion();
const ONE = new Vector3(1, 1, 1);

class Piece {
  constructor() {
    this.parts = new Map();
  }

  add(mat, geo, [x, y, z], [rx = 0, ry = 0, rz = 0] = []) {
    tmpQ.setFromEuler(new Euler(rx, ry, rz, 'YXZ'));
    geo.applyMatrix4(tmpM.compose(new Vector3(x, y, z), tmpQ, ONE));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(geo);
  }

  /** Rounded box [w, h, d], y0 = bottom. */
  box(mat, [w, h, d], [x, y0, z], { r = 0.01, seg = 3, rot = [] } = {}) {
    const rr = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    const geo = rr > 0.001 ? new RoundedBoxGeometry(w, h, d, seg, rr) : new BoxGeometry(w, h, d);
    this.add(mat, geo, [x, y0 + h / 2, z], rot);
  }

  cyl(mat, rTop, rBottom, h, [x, y0, z], seg = 16) {
    this.add(mat, new CylinderGeometry(rTop, rBottom, h, seg), [x, y0 + h / 2, z]);
  }
}

const linear = (hex) => {
  const c = new Color(hex); // three converts hex (sRGB) to linear working space
  return [c.r, c.g, c.b, 1];
};

async function write(slug, piece) {
  const doc = new Document();
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const buffer = doc.createBuffer();
  const scene = doc.createScene(slug);
  const node = doc.createNode(slug);
  scene.addChild(node);
  const mesh = doc.createMesh(slug);
  node.setMesh(mesh);

  const textures = {};
  const texture = async (set, map) => {
    const key = `${set}_${map}`;
    if (!textures[key]) {
      textures[key] = doc
        .createTexture(key)
        .setImage(await fs.readFile(path.join(TEX, `${set}_512_${map}.webp`)))
        .setMimeType('image/webp');
    }
    return textures[key];
  };

  for (const [name, list] of piece.parts) {
    const spec = MATERIALS[name];
    const anyFlat = list.some((g) => !g.index);
    const geo = mergeGeometries(anyFlat ? list.map((g) => (g.index ? g.toNonIndexed() : g)) : list, false);
    if (spec.set) {
      // box-projected UVs in metres (the dominant normal axis picks the plane)
      const metres = SETS[spec.set];
      const pos = geo.attributes.position;
      const nor = geo.attributes.normal;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i += 1) {
        const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
        const [ax, ay, az] = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
        let u;
        let v;
        if (ay >= ax && ay >= az) [u, v] = [x, -z];
        else if (ax >= az) [u, v] = [z, y];
        else [u, v] = [x, y];
        uv[i * 2] = u / metres;
        uv[i * 2 + 1] = v / metres;
      }
      geo.setAttribute('uv', new geo.attributes.position.constructor(uv, 2));
    } else if (geo.attributes.uv) {
      geo.deleteAttribute('uv');
    }

    const material = doc
      .createMaterial(name)
      .setBaseColorFactor(linear(spec.color))
      .setRoughnessFactor(spec.roughness ?? 1)
      .setMetallicFactor(spec.metalness ?? 0);
    if (spec.set) {
      const orm = await texture(spec.set, 'orm');
      material
        .setBaseColorTexture(await texture(spec.set, 'color'))
        .setNormalTexture(await texture(spec.set, 'normal'))
        .setMetallicRoughnessTexture(orm)
        .setOcclusionTexture(orm);
    }

    const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const prim = doc
      .createPrimitive()
      .setMaterial(material)
      .setAttribute('POSITION', acc('VEC3', new Float32Array(geo.attributes.position.array)))
      .setAttribute('NORMAL', acc('VEC3', new Float32Array(geo.attributes.normal.array)));
    if (geo.attributes.uv) prim.setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(geo.attributes.uv.array)));
    if (geo.index) prim.setIndices(acc('SCALAR', new Uint32Array(geo.index.array)));
    mesh.addPrimitive(prim);
  }

  await MeshoptEncoder.ready;
  await doc.transform(weld(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const file = path.join(OUT, `${slug}.glb`);
  await io.write(file, doc);
  console.log(`${slug.padEnd(30)} ${((await fs.stat(file)).size / 1024).toFixed(0)} KB`);
}

/* -------------------------------------------------------------- pieces */

/** 172 × 214 × 100 cm: a platform bed for a 140 × 200 mattress. */
function bed() {
  const p = new Piece();
  const W = 1.72;
  const L = 2.14;
  const back = -L / 2;
  p.box('steel', [W - 0.24, 0.08, L - 0.3], [0, 0, 0.06], { r: 0.005, seg: 1 }); // recessed plinth
  p.box('upholstery', [W, 0.3, L - 0.1], [0, 0.07, 0.05], { r: 0.05, seg: 4 }); // base
  p.box('upholstery', [W, 0.98, 0.12], [0, 0.02, back + 0.06], { r: 0.05, seg: 4 }); // headboard
  const n = 6;
  for (let i = 0; i < n; i += 1) {
    const x = -W / 2 + 0.04 + ((W - 0.08) / n) * (i + 0.5);
    p.box('upholstery', [(W - 0.08) / n - 0.012, 0.6, 0.06], [x, 0.38, back + 0.13], { r: 0.026, seg: 4 }); // channels
  }
  p.box('bedding', [1.6, 0.22, 1.98], [0, 0.37, back + 0.17 + 0.99], { r: 0.06, seg: 3 }); // mattress
  p.box('bedding', [1.66, 0.06, 1.36], [0, 0.575, L / 2 - 0.05 - 0.68], { r: 0.028, seg: 3 }); // duvet
  p.box('bedding', [1.66, 0.05, 0.26], [0, 0.6, -0.27], { r: 0.024, seg: 3 }); // folded top
  p.box('throw', [1.7, 0.024, 0.44], [0, 0.632, 0.74], { r: 0.01, seg: 2 });
  for (const s of [-1, 1]) {
    p.box('bedding', [0.68, 0.44, 0.16], [s * 0.4, 0.56, back + 0.3], { r: 0.075, seg: 3, rot: [-0.3, 0, 0] });
    p.box('throw', [0.44, 0.34, 0.13], [s * 0.27, 0.6, back + 0.46], { r: 0.06, seg: 3, rot: [-0.26, s * 0.12, 0] });
  }
  return p;
}

/** 50 × 40 × 52 cm: oak body on black steel legs, a drawer over an open niche. */
function nightstand() {
  const p = new Piece();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.cyl('steel', 0.012, 0.009, 0.2, [sx * 0.205, 0, sz * 0.155]);
  p.box('oak', [0.5, 0.32, 0.4], [0, 0.2, 0], { r: 0.012, seg: 3 });
  p.box('oak', [0.46, 0.13, 0.012], [0, 0.365, 0.2], { r: 0.004, seg: 2 }); // drawer front
  p.box('niche', [0.44, 0.11, 0.004], [0, 0.225, 0.2], { r: 0, seg: 1 }); // the open niche reads as a shadow
  p.box('frame', [0.12, 0.012, 0.016], [0, 0.44, 0.214], { r: 0.004, seg: 1 }); // brass pull
  return p;
}

/** 60 × 25 × 172 cm: an arched mirror in a slim brass frame, standing on a steel foot. */
function mirror() {
  const p = new Piece();
  const arch = (hw, y0, cy) => {
    const s = new Shape();
    s.moveTo(-hw, y0);
    s.lineTo(hw, y0);
    s.lineTo(hw, cy);
    s.absarc(0, cy, hw, 0, Math.PI, false);
    s.lineTo(-hw, y0);
    return s;
  };
  const FOOT = 0.03;
  const CY = 1.39; // centre of the arch
  const outer = arch(0.3, 0, CY);
  outer.holes.push(arch(0.276, 0.024, CY));
  const frame = new ExtrudeGeometry(outer, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 40 });
  p.add('frame', frame, [0, FOOT, -0.013]);
  const pane = new ExtrudeGeometry(arch(0.278, 0.022, CY), { depth: 0.008, bevelEnabled: false, curveSegments: 40 });
  p.add('glass_mirror', pane, [0, FOOT, -0.004]);
  // the foot: a low steel sled with a slot
  p.box('steel', [0.5, FOOT, 0.25], [0, 0, 0], { r: 0.006, seg: 2 });
  p.box('steel', [0.46, 0.05, 0.05], [0, FOOT, 0], { r: 0.006, seg: 2 });
  return p;
}

await fs.mkdir(OUT, { recursive: true });
await write('bedroom-bed-platform', bed());
await write('bedroom-nightstand-oak', nightstand());
await write('bedroom-mirror-arched', mirror());
