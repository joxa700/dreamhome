import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import {
  AdditiveBlending,
  Box3,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Builder, books, curtainPanel, floorLamp, frame, tableLamp } from '../tour/Built';
import { artTexture, getMaterials, pbr, spineColors, tourUrl } from '../tour/materials';
import { hallMaterials } from './Hall';
import { HALL } from './layout';
import { ISLAND, PIECES, SMALL_MODELS, STAND_H, standPlace } from './dressingPlan';

/*
 * Set dressing of the showroom: what makes the vignettes read as rooms and
 * the hall as a store — lamps, curtains, art, shelves full of things, the
 * reception and logo wall, the centre island, signs, benches, plants and a
 * price stand by every product. Nothing here is clickable.
 *
 * Draw calls stay low: every built piece is merged per material (tour
 * Built.js), every picture comes from one canvas atlas, every sign and price
 * card from another, and repeated GLBs (plants, vases) are instanced.
 * The GLBs are the tour's own (public/tour/models), loaded after the first
 * zone is on screen.
 */

const H = HALL.h;
const deg = (r) => (r * 180) / Math.PI;
const F = (b, p, y0 = p.y) => frame(b, p.at, deg(p.yaw), y0);
/** Frame-local (lx, lz) of a piece to world [x, z]. */
const toW = (p, lx, lz) => {
  const c = Math.cos(p.yaw);
  const s = Math.sin(p.yaw);
  return [p.at[0] + lx * c + lz * s, p.at[1] - lx * s + lz * c];
};

/* ------------------------------------------------------------ materials */

let mcache = null;
function dressMaterials() {
  if (mcache) return mcache;
  const t = getMaterials();
  const h = hallMaterials();
  const ds = (m) => {
    const c = m.clone();
    c.side = DoubleSide;
    return c;
  };
  mcache = {
    blackMetal: t.blackMetal,
    blackDS: ds(t.blackMetal),
    brass: t.brass,
    brassDS: ds(t.brass),
    steel: t.steel,
    walnut: t.walnut,
    lightOak: t.lightOak,
    lacquer: t.lacquer,
    lacquerDark: t.lacquerDark,
    ceramic: t.ceramic,
    ceramicMatte: t.ceramicMatte,
    books: t.books,
    curtain: t.curtain,
    sofa: t.sofa,
    throwSage: t.throwSage,
    throwClay: t.throwClay,
    pillowSand: t.pillowSand,
    screen: t.screen,
    mirror: t.mirror,
    wall: h.wall,
    plinth: h.plinth,
    basket: pbr('carpet', { color: '#bda27a', roughness: 1, normalScale: 1.4 }),
    fruit: new MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, vertexColors: true }),
    // lamps are on in the showroom (the tour drives its own at night)
    shade: new MeshStandardMaterial({ color: '#f5ecdc', emissive: new Color('#ffcf8a'), emissiveIntensity: 0.8, roughness: 0.7, side: DoubleSide }),
    bulb: new MeshStandardMaterial({ color: '#ffffff', emissive: new Color('#ffe0b0'), emissiveIntensity: 3.5 }),
    globe: new MeshStandardMaterial({ color: '#f3eee6', emissive: new Color('#ffd9a8'), emissiveIntensity: 0.9, roughness: 0.3 }),
  };
  return mcache;
}

/* ---------------------------------------------------- built set dressing */

function pendant(b, p) {
  const f = F(b, p, 0);
  const d = p.drop;
  const top = p.style === 'globe' ? d + 0.32 : p.style === 'dome' ? d + 0.17 : d + 0.21;
  f.cyl('blackMetal', 0.06, 0.06, 0.02, [0, H - 0.02, 0], { seg: 20 });
  f.cyl('blackMetal', 0.003, 0.003, H - 0.02 - top, [0, top, 0], { seg: 5 });
  if (p.style === 'cone') {
    f.lathe('brassDS', [[0.12, 0], [0.034, 0.2], [0.02, 0.21]], [0, d, 0], 28);
    f.lathe('shade', [[0.116, 0.002], [0.031, 0.197]], [0, d, 0], 28);
    f.sphere('bulb', 0.03, [0, d + 0.08, 0]);
  } else if (p.style === 'dome') {
    const out = [];
    const inn = [];
    for (let i = 0; i <= 8; i += 1) {
      const a = (Math.PI / 2) * (1 - i / 8) + 0.12 * (i / 8);
      out.push([0.2 * Math.sin(a), 0.16 * Math.cos(a)]);
      inn.push([0.195 * Math.sin(a), 0.156 * Math.cos(a)]);
    }
    f.lathe('blackDS', out, [0, d, 0], 32);
    f.lathe('shade', inn, [0, d, 0], 32);
    f.sphere('bulb', 0.035, [0, d + 0.05, 0]);
  } else {
    f.sphere('globe', 0.15, [0, d + 0.15, 0]);
    f.cyl('brass', 0.035, 0.035, 0.05, [0, d + 0.28, 0], { seg: 16 });
  }
}

function bench(b, p) {
  const f = F(b, p);
  const w = p.w;
  for (const s of [-1, 1]) f.box('blackMetal', [0.03, 0.4, 0.36], [s * (w / 2 - 0.12), 0, 0], { r: 0.004 });
  f.box('lightOak', [w, 0.05, 0.42], [0, 0.4, 0], { r: 0.01 });
  f.box('sofa', [w - 0.06, 0.07, 0.36], [0, 0.45, 0], { r: 0.03, seg: 3 });
  if (p.zone === 'bedroom') f.box('throwSage', [0.42, 0.03, 0.4], [w / 2 - 0.3, 0.52, 0], { r: 0.01 });
}

function wallShelves(b, p) {
  const f = F(b, p);
  const { w } = p;
  let seed = 3;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  p.levels.forEach((y, li) => {
    f.box('lightOak', [w, 0.035, 0.24], [0, y, 0.12], { r: 0.006 });
    for (const s of [-1, 1]) f.box('blackMetal', [0.02, 0.16, 0.2], [s * (w / 2 - 0.15), y - 0.16, 0.1], { r: 0 });
    const top = y + 0.035;
    // the lower level starts, the upper one ends, with room for a vase or a plant (SMALL_MODELS)
    let x = -w / 2 + 0.12 + (li === 0 ? 0.33 : 0);
    const end = w / 2 - 0.2 - (li === 1 ? 0.3 : 0);
    while (x < end - 0.25) {
      const r = rnd();
      if (r < 0.3) {
        // a row of plates standing on edge
        for (let i = 0; i < 4; i += 1) f.cyl('ceramic', 0.11, 0.11, 0.012, [x + i * 0.018, top, 0.1], { seg: 28, rx: Math.PI / 2 - 0.18 });
        x += 0.32;
      } else if (r < 0.55) {
        // storage jars with oak lids
        for (let i = 0; i < 3; i += 1) {
          const hj = 0.13 + (i % 2) * 0.05;
          f.cyl('ceramicMatte', 0.045, 0.045, hj, [x + i * 0.11, top, 0.12], { seg: 20 });
          f.cyl('lightOak', 0.047, 0.047, 0.022, [x + i * 0.11, top + hj, 0.12], { seg: 20 });
        }
        x += 0.4;
      } else if (r < 0.75) {
        // a stack of bowls and two cups
        for (let i = 0; i < 3; i += 1) f.cyl('ceramic', 0.08 - i * 0.004, 0.05 - i * 0.004, 0.045, [x + 0.08, top + i * 0.035, 0.12], { seg: 24 });
        f.cyl('ceramicMatte', 0.035, 0.03, 0.08, [x + 0.24, top, 0.1], { seg: 16 });
        f.cyl('ceramicMatte', 0.035, 0.03, 0.08, [x + 0.33, top, 0.13], { seg: 16 });
        x += 0.45;
      } else {
        books(b, f, [x, top, 0.12], 5 + Math.floor(rnd() * 4), { seed: 20 + li * 7 + Math.floor(x * 10), depth: 0.18 });
        x += 0.32;
      }
    }
  });
}

function counter(b, p) {
  const f = F(b, p);
  const { w } = p;
  f.box('blackMetal', [w - 0.04, 0.08, 0.54], [0, 0, -0.03], { r: 0 });
  const n = 7;
  for (let i = 0; i < n; i += 1) {
    const x = -w / 2 + (w / n) * (i + 0.5);
    f.box('lacquerDark', [w / n - 0.006, 0.8, 0.6], [x, 0.08, 0], { r: 0.004, seg: 1 });
    f.box('brass', [0.18, 0.012, 0.016], [x, 0.78, 0.305], { r: 0.004, seg: 1 });
  }
  f.box('lightOak', [w + 0.02, 0.04, 0.64], [0, 0.88, 0], { r: 0.004 });
  // sink and tap
  f.box('steel', [0.5, 0.004, 0.38], [0.6, 0.92, 0], { r: 0 });
  f.cyl('steel', 0.014, 0.014, 0.32, [0.6, 0.92, -0.24], { seg: 12 });
  f.box('steel', [0.024, 0.024, 0.2], [0.6, 1.23, -0.15], { r: 0.008 });
  // a cutting board leaning on the wall, jars, fruit in the bowl
  f.box('lightOak', [0.36, 0.48, 0.02], [-1.2, 0.92, -0.27], { r: 0.008, rx: -0.12 });
  for (let i = 0; i < 3; i += 1) {
    const hj = 0.16 + i * 0.04;
    f.cyl('ceramicMatte', 0.055, 0.055, hj, [-1.85 + i * 0.13, 0.92, -0.18], { seg: 20 });
    f.cyl('lightOak', 0.057, 0.057, 0.025, [-1.85 + i * 0.13, 0.92 + hj, -0.18], { seg: 20 });
  }
  const fruit = ['#c33b2c', '#d8b43c', '#a8b83d', '#c33b2c', '#e08a2c'];
  fruit.forEach((c, i) => {
    const a = (i / fruit.length) * Math.PI * 2;
    const k = i === 4 ? 0 : 0.055;
    const g = f.sphere('fruit', 0.042, [1.15 + Math.cos(a) * k, 0.985 + (i === 4 ? 0.045 : 0), 0.01 + Math.sin(a) * k]);
    const col = new Color(c);
    const arr = new Float32Array(g.attributes.position.count * 3);
    for (let j = 0; j < arr.length; j += 3) [arr[j], arr[j + 1], arr[j + 2]] = [col.r, col.g, col.b];
    g.setAttribute('color', new g.attributes.position.constructor(arr, 3));
  });
}

function bookcase(b, p) {
  const f = F(b, p);
  const { w } = p;
  const D = 0.36;
  const Ht = 2.1;
  for (const s of [-1, 1]) f.box('walnut', [0.025, Ht, D], [s * (w / 2 - 0.0125), 0, 0], { r: 0.004 });
  const shelves = [0.06, 0.48, 0.88, 1.28, 1.68, Ht - 0.025];
  for (const y of shelves) f.box('walnut', [w - 0.05, 0.025, D - 0.01], [0, y, 0], { r: 0.003 });
  f.box('lacquer', [w - 0.05, Ht - 0.08, 0.01], [0, 0.06, -D / 2 + 0.008], { r: 0 });
  const tops = shelves.slice(0, 5).map((y) => y + 0.025);
  const iw = w - 0.06;
  books(b, f, [-iw / 2 + 0.02, tops[0], 0], 26, { seed: 41, depth: 0.24 });
  books(b, f, [-iw / 2 + 0.02, tops[1], 0], 12, { seed: 42, depth: 0.24 });
  books(b, f, [0.2, tops[1], 0], 6, { lying: true, seed: 43 });
  books(b, f, [-iw / 2 + 0.02, tops[2], 0], 9, { seed: 44, depth: 0.24 });
  books(b, f, [0.1, tops[2], 0], 7, { seed: 45, depth: 0.24 });
  books(b, f, [-0.1, tops[3], 0], 10, { seed: 46, depth: 0.24 });
  books(b, f, [0.45, tops[3], 0], 4, { lying: true, seed: 47 });
  books(b, f, [0.1, tops[4], 0], 8, { seed: 48, depth: 0.24 });
  tableLamp(b, toW(p, -0.42, 0), tops[4]);
}

function reception(b, p) {
  const f = F(b, p);
  const { w } = p;
  f.box('blackMetal', [w - 0.06, 0.03, 0.54], [0, 0, -0.02], { r: 0 });
  f.box('lacquer', [w, 0.97, 0.6], [0, 0.03, -0.01], { r: 0.02 });
  const n = Math.round(w / 0.07);
  for (let i = 0; i < n; i += 1) f.cyl('lacquer', 0.032, 0.032, 0.9, [-w / 2 + 0.035 + i * ((w - 0.07) / (n - 1)), 0.06, 0.29], { seg: 12 });
  f.box('walnut', [w + 0.06, 0.04, 0.68], [0, 1.0, 0], { r: 0.008 });
  // the staff side: a screen and a keyboard, a lamp, books
  f.box('screen', [0.52, 0.32, 0.02], [0.15, 1.14, -0.16], { r: 0.006, rx: 0.1 });
  f.box('blackMetal', [0.04, 0.12, 0.04], [0.15, 1.04, -0.2], { r: 0 });
  f.box('ceramicMatte', [0.36, 0.012, 0.12], [0.15, 1.04, 0.0], { r: 0.004 });
  tableLamp(b, toW(p, 0.8, -0.12), 1.04);
  books(b, f, [-0.35, 1.04, -0.12], 3, { lying: true, seed: 9 });
  // a stand for the "information" card
  f.box('brass', [0.38, 0.012, 0.06], [-0.2, 1.04, 0.24], { r: 0.003 });
}

function buildStatic() {
  const b = new Builder(dressMaterials());
  for (const p of PIECES) {
    switch (p.kind) {
      case 'floorLamp':
        floorLamp(b, p.at);
        break;
      case 'sideTable': {
        const f = F(b, p);
        f.cyl('blackMetal', 0.16, 0.17, 0.02, [0, 0, 0], { seg: 32 });
        f.cyl('blackMetal', 0.018, 0.018, 0.48, [0, 0.02, 0], { seg: 12 });
        f.cyl('lightOak', 0.25, 0.25, 0.03, [0, 0.49, 0], { seg: 40 });
        books(b, f, [-0.07, 0.52, -0.02], 3, { lying: true, seed: 5 });
        break;
      }
      case 'basket': {
        const f = F(b, p);
        f.cyl('basket', 0.2, 0.16, 0.38, [0, 0, 0], { seg: 32 });
        f.cyl('throwSage', 0.08, 0.08, 0.5, [-0.04, 0.22, 0], { seg: 16, rz: 0.25 });
        f.cyl('throwClay', 0.07, 0.07, 0.46, [0.06, 0.2, 0.03], { seg: 16, rz: -0.2 });
        break;
      }
      case 'floorCushions': {
        const f = F(b, p);
        f.box('pillowSand', [0.62, 0.14, 0.62], [0, 0, 0], { r: 0.06, seg: 3 });
        f.box('throwClay', [0.54, 0.13, 0.54], [0.03, 0.14, -0.02], { r: 0.055, seg: 3, ry: 0.35 });
        break;
      }
      case 'curtain': {
        const hc = 2.6;
        for (const s of [-1, 1]) {
          const [x, z] = toW(p, (s * p.w) / 4, 0);
          b.add('curtain', curtainPanel(p.w / 2, hc, 3), [x, p.y + 0.02 + hc / 2, z], [0, p.yaw, 0]);
        }
        const f = F(b, p);
        f.box('blackMetal', [p.w + 0.1, 0.03, 0.03], [0, 2.64, 0], { r: 0 });
        for (const s of [-1, 1]) f.box('blackMetal', [0.02, 0.02, 0.13], [s * (p.w / 2), 2.645, -0.06], { r: 0 });
        break;
      }
      case 'canvas':
        F(b, p).box('lacquer', [p.w, p.h, 0.04], [0, p.cy - p.h / 2, 0.02], { r: 0.004 });
        break;
      case 'frameArt': {
        const f = F(b, p);
        f.box(p.frame, [p.w + 0.06, p.h + 0.06, 0.03], [0, p.cy - (p.h + 0.06) / 2, 0.015], { r: 0.004 });
        f.box('lacquer', [p.w, p.h, 0.006], [0, p.cy - p.h / 2, 0.031], { r: 0 });
        break;
      }
      case 'slats': {
        const f = F(b, p);
        f.box('walnut', [p.w, p.h, 0.015], [0, 0, 0.0075], { r: 0 });
        const n = Math.floor(p.w / 0.06);
        for (let i = 0; i < n; i += 1) f.box('walnut', [0.034, p.h, 0.025], [-p.w / 2 + 0.03 + i * (p.w - 0.06) / (n - 1), 0, 0.027], { r: 0 });
        break;
      }
      case 'pendant':
        pendant(b, p);
        break;
      case 'nightstand': {
        const f = F(b, p);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.cyl('blackMetal', 0.012, 0.009, 0.18, [sx * 0.2, 0, sz * 0.15], { seg: 10 });
        f.box('lightOak', [0.5, 0.34, 0.4], [0, 0.18, 0], { r: 0.012 });
        f.box('lightOak', [0.46, 0.13, 0.012], [0, 0.36, 0.2], { r: 0.004, seg: 1 });
        f.box('brass', [0.12, 0.012, 0.016], [0, 0.43, 0.212], { r: 0.004, seg: 1 });
        books(b, f, [-0.1, 0.52, 0], 2, { lying: true, seed: 8 });
        break;
      }
      case 'bench':
        bench(b, p);
        break;
      case 'counter':
        counter(b, p);
        break;
      case 'wallShelves':
        wallShelves(b, p);
        break;
      case 'bookcase':
        bookcase(b, p);
        break;
      case 'pinboard':
        F(b, p).box('lightOak', [p.w + 0.04, p.h + 0.04, 0.025], [0, p.cy - (p.h + 0.04) / 2, 0.0125], { r: 0.004 });
        break;
      case 'clock': {
        const f = F(b, p);
        f.cyl('ceramic', p.r, p.r, 0.03, [0, p.cy - 0.015, 0.015], { seg: 48, rx: Math.PI / 2 });
        f.torus('blackMetal', p.r, 0.014, [0, p.cy, 0.03], { rx: 0, seg: 64 });
        break;
      }
      case 'roundMirror': {
        const f = F(b, p);
        f.disc('mirror', p.r, [0, p.cy, 0.02], { rx: 0, seg: 64 });
        f.torus('brass', p.r, 0.016, [0, p.cy, 0.02], { rx: 0, seg: 72 });
        break;
      }
      case 'logoWall': {
        const f = F(b, p);
        f.box('wall', [p.w, 2.95, 0.12], [0, 0, 0], { r: 0.01 });
        f.box('walnut', [3.4, 1.05, 0.05], [0, 1.45, 0.145], { r: 0.01 });
        for (const s of [-1, 1]) f.box('brass', [0.04, 0.04, 0.09], [s * 1.5, 1.95, 0.09], { r: 0 }); // stand-offs
        break;
      }
      case 'reception':
        reception(b, p);
        break;
      case 'island': {
        const f = F(b, p);
        f.cyl('plinth', ISLAND.r, ISLAND.r, ISLAND.h - 0.004, [0, 0, 0], { seg: 72 });
        f.torus('brass', ISLAND.r, 0.007, [0, ISLAND.h - 0.006, 0], { rx: Math.PI / 2, seg: 120 });
        break;
      }
      case 'easel': {
        const f = F(b, p);
        f.cyl('blackMetal', 0.2, 0.22, 0.03, [0, 0, 0], { seg: 32 });
        f.cyl('blackMetal', 0.015, 0.015, 0.62, [0, 0.03, 0], { seg: 10 });
        f.box('blackMetal', [0.64, 0.9, 0.03], [0, 0.6, 0], { r: 0.006 });
        break;
      }
      case 'totem': {
        const f = F(b, p);
        f.box('blackMetal', [0.6, 0.04, 0.26], [0, 0, 0], { r: 0.004 });
        f.box('lacquer', [0.56, 1.9, 0.08], [0, 0.04, 0], { r: 0.01 });
        f.box('brass', [0.56, 0.012, 0.082], [0, 1.93, 0], { r: 0 });
        break;
      }
      default:
        break; // plants and cubes are GLBs (DressingModels)
    }
  }
  return b.build();
}

/* ---------------------------------------------------------- canvas atlas */

const SERIF = '"Playfair Display", Georgia, serif';
const SANS = 'Inter, system-ui, sans-serif';

function canvasTexture(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A plane mapped to an atlas cell, placed in a piece's frame. */
function cellPlane(atlas, cell, w, h, p, [lx, y, lz], rx = 0) {
  const g = new PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, (cell.x + uv.getX(i) * cell.w) / atlas.w, 1 - (cell.y + (1 - uv.getY(i)) * cell.h) / atlas.h);
  }
  if (rx) g.rotateX(rx);
  g.translate(lx, y, lz);
  g.rotateY(p.yaw);
  g.translate(p.at[0], p.y, p.at[1]);
  return g;
}

const mergeAll = (list) => {
  const g = mergeGeometries(list, false);
  list.forEach((x) => x.dispose());
  return g;
};

/* ---- pictures: abstract art, the pinboard, the clock face (static) */

const ART_ATLAS = { w: 2048, h: 1536 };
const artCell = (i) => ({ x: (i % 5) * 384 + 64, y: Math.floor(i / 5) * 512, w: 384, h: 512 });
const PIN_CELL = { x: 0, y: 1024, w: 683, h: 512 };
const CLOCK_CELL = { x: 768, y: 1024, w: 512, h: 512 };

/** Fits an aspect inside a cell (centred), returning the sub-cell. */
function fitCell(cell, aspect) {
  if (aspect > cell.w / cell.h) {
    const h = cell.w / aspect;
    return { x: cell.x, y: cell.y + (cell.h - h) / 2, w: cell.w, h };
  }
  const w = cell.h * aspect;
  return { x: cell.x + (cell.w - w) / 2, y: cell.y, w, h: cell.h };
}

function drawPinboard(g, c) {
  g.fillStyle = '#b48a5e';
  g.fillRect(c.x, c.y, c.w, c.h);
  let s = 7;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 5000; i += 1) {
    g.fillStyle = r() > 0.5 ? 'rgba(80,50,25,0.25)' : 'rgba(230,200,160,0.25)';
    g.fillRect(c.x + r() * c.w, c.y + r() * c.h, 2, 2);
  }
  const notes = ['#f2ede4', '#d8ccb7', '#9aa58f', '#e3c9a8', '#ffffff', '#c9825f'];
  for (let i = 0; i < 9; i += 1) {
    const w = 90 + r() * 70;
    const h = 70 + r() * 70;
    const x = c.x + 30 + (i % 3) * (c.w / 3) + r() * 40;
    const y = c.y + 30 + Math.floor(i / 3) * (c.h / 3) + r() * 30;
    g.save();
    g.translate(x + w / 2, y + h / 2);
    g.rotate((r() - 0.5) * 0.18);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);
    g.fillStyle = notes[i % notes.length];
    g.fillRect(-w / 2, -h / 2, w, h);
    g.strokeStyle = 'rgba(40,40,40,0.55)';
    g.lineWidth = 2;
    for (let l = 0; l < 3; l += 1) {
      g.beginPath();
      g.moveTo(-w / 2 + 12, -h / 2 + 20 + l * 16);
      g.lineTo(-w / 2 + 12 + (w - 30) * (0.5 + r() * 0.5), -h / 2 + 20 + l * 16);
      g.stroke();
    }
    g.fillStyle = ['#a2473c', '#b8975a', '#2f3b3a'][i % 3];
    g.beginPath();
    g.arc(0, -h / 2 + 8, 6, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

function drawClock(g, c) {
  const cx = c.x + c.w / 2;
  const cy = c.y + c.h / 2;
  const R = c.w / 2;
  g.fillStyle = '#fbfaf7';
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#1f1f1f';
  for (let i = 0; i < 60; i += 1) {
    const a = (i / 60) * Math.PI * 2;
    const big = i % 5 === 0;
    g.lineWidth = big ? 9 : 3;
    const r0 = R * (big ? 0.78 : 0.86);
    g.beginPath();
    g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
    g.lineTo(cx + Math.sin(a) * R * 0.92, cy - Math.cos(a) * R * 0.92);
    g.stroke();
  }
  const hand = (a, len, wd, col) => {
    g.strokeStyle = col;
    g.lineWidth = wd;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - Math.sin(a) * len * 0.15, cy + Math.cos(a) * len * 0.15);
    g.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len);
    g.stroke();
  };
  hand((10.17 / 12) * Math.PI * 2, R * 0.5, 14, '#1f1f1f');
  hand((10 / 60) * Math.PI * 2, R * 0.74, 9, '#1f1f1f');
  hand((38 / 60) * Math.PI * 2, R * 0.8, 3, '#b8975a');
  g.fillStyle = '#1f1f1f';
  g.beginPath();
  g.arc(cx, cy, 12, 0, Math.PI * 2);
  g.fill();
}

const ART_PIECES = PIECES.filter((p) => p.kind === 'canvas' || p.kind === 'frameArt' || p.kind === 'pinboard' || p.kind === 'clock');

function Pictures() {
  const { texture, geometry } = useMemo(() => {
    const tex = canvasTexture(ART_ATLAS.w, ART_ATLAS.h);
    const g = tex.image.getContext('2d');
    g.fillStyle = '#f2ede4';
    g.fillRect(0, 0, ART_ATLAS.w, ART_ATLAS.h);
    const cells = {};
    for (const p of ART_PIECES) {
      if (p.art == null) continue;
      const aspect = p.kind === 'frameArt' ? (p.w - 0.1) / (p.h - 0.1) : p.w / p.h;
      const cell = fitCell(artCell(p.art), aspect);
      const art = artTexture(p.art * 3 + 11, aspect);
      g.drawImage(art.image, cell.x, cell.y, cell.w, cell.h);
      art.dispose();
      cells[p.art] = cell;
    }
    drawPinboard(g, PIN_CELL);
    drawClock(g, CLOCK_CELL);
    tex.needsUpdate = true;

    const planes = ART_PIECES.map((p) => {
      if (p.kind === 'canvas') return cellPlane(ART_ATLAS, cells[p.art], p.w, p.h, p, [0, p.cy, 0.0405]);
      if (p.kind === 'frameArt') return cellPlane(ART_ATLAS, cells[p.art], p.w - 0.1, p.h - 0.1, p, [0, p.cy, 0.0345]);
      if (p.kind === 'pinboard') return cellPlane(ART_ATLAS, fitCell(PIN_CELL, p.w / p.h), p.w, p.h, p, [0, p.cy, 0.0255]);
      return cellPlane(ART_ATLAS, CLOCK_CELL, p.r * 2 - 0.004, p.r * 2 - 0.004, p, [0, p.cy, 0.0305]);
    });
    return { texture: tex, geometry: mergeAll(planes) };
  }, []);
  const material = useMemo(() => new MeshStandardMaterial({ map: texture, roughness: 0.85 }), [texture]);
  useEffect(
    () => () => {
      texture.dispose();
      geometry.dispose();
      material.dispose();
    },
    [texture, geometry, material]
  );
  // the clock face is round: alphaTest is not needed, its square corners hide behind the rim and body
  return <mesh geometry={geometry} material={material} receiveShadow />;
}

/* ---- signs and price cards: redrawn with the language */

const SIGN_ATLAS = { w: 2048, h: 2048 };
const SIGN = {
  logo: { x: 0, y: 0, w: 2048, h: 360 },
  left: { x: 0, y: 360, w: 512, h: 900 },
  right: { x: 512, y: 360, w: 512, h: 900 },
  easel: { x: 1024, y: 360, w: 512, h: 711 },
  reception: { x: 1536, y: 360, w: 512, h: 160 },
};
const cardCell = (i) => ({ x: (i % 5) * 408, y: 1270 + Math.floor(i / 5) * 190, w: 408, h: 180 });

function fitFont(g, text, maxW, size, weight, family, min = 14) {
  let s = size;
  g.font = `${weight} ${s}px ${family}`;
  while (g.measureText(text).width > maxW && s > min) {
    s -= 2;
    g.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

/** Splits text into at most two lines that fit `maxW` at the current font. */
function twoLines(g, text, maxW) {
  if (g.measureText(text).width <= maxW) return [text];
  const words = text.split(' ');
  for (let i = words.length - 1; i > 0; i -= 1) {
    const a = words.slice(0, i).join(' ');
    if (g.measureText(a).width <= maxW) return [a, words.slice(i).join(' ')];
  }
  return [text];
}

function arrow(g, x, y, size, angle, color) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.strokeStyle = color;
  g.lineWidth = size * 0.11;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-size / 2, 0);
  g.lineTo(size / 2, 0);
  g.moveTo(size / 2 - size * 0.32, -size * 0.3);
  g.lineTo(size / 2, 0);
  g.lineTo(size / 2 - size * 0.32, size * 0.3);
  g.stroke();
  g.restore();
}

const ANGLE = { up: -Math.PI / 2, left: Math.PI, right: 0, upLeft: (-3 * Math.PI) / 4, upRight: -Math.PI / 4 };
const TOTEM_ROWS = {
  left: [
    ['bedroom', 'up'],
    ['living', 'upLeft'],
    ['office', 'left'],
  ],
  right: [
    ['bedroom', 'up'],
    ['kitchen', 'upRight'],
    ['decor', 'right'],
  ],
};

function drawSigns(g, labels, cards) {
  const { w: AW, h: AH } = SIGN_ATLAS;
  g.clearRect(0, 0, AW, AH);
  g.textBaseline = 'middle';

  // logo: light letters on transparent (the panel is walnut, lit from behind)
  {
    const c = SIGN.logo;
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    fitFont(g, labels.brand, c.w * 0.9, 190, 500, SERIF);
    g.fillText(labels.brand, c.x + c.w / 2, c.y + c.h * 0.42);
    g.fillStyle = '#e8d3a6';
    fitFont(g, labels.tagline, c.w * 0.7, 54, 400, SANS);
    g.fillText(labels.tagline, c.x + c.w / 2, c.y + c.h * 0.83);
  }

  // direction totems
  for (const side of ['left', 'right']) {
    const c = SIGN[side];
    g.fillStyle = '#f7f4ee';
    g.fillRect(c.x, c.y, c.w, c.h);
    g.textAlign = 'left';
    g.fillStyle = '#977a44';
    fitFont(g, labels.brand, c.w - 80, 34, 500, SANS);
    g.fillText(labels.brand, c.x + 40, c.y + 70);
    g.fillStyle = '#b8975a';
    g.fillRect(c.x + 40, c.y + 112, c.w - 80, 3);
    TOTEM_ROWS[side].forEach(([zone, dir], i) => {
      const y = c.y + 220 + i * 200;
      arrow(g, c.x + 85, y, 70, ANGLE[dir], '#1f1f1f');
      g.fillStyle = '#1f1f1f';
      fitFont(g, labels.zones[zone], c.w - 190, 52, 500, SERIF, 24);
      g.fillText(labels.zones[zone], c.x + 150, y);
      if (i < 2) {
        g.fillStyle = '#d8ccb7';
        g.fillRect(c.x + 40, y + 100, c.w - 80, 2);
      }
    });
  }

  // "new collection" sign
  {
    const c = SIGN.easel;
    g.fillStyle = '#1f1f1f';
    g.fillRect(c.x, c.y, c.w, c.h);
    g.textAlign = 'center';
    g.fillStyle = '#b8975a';
    fitFont(g, labels.brand, c.w - 80, 34, 500, SANS);
    g.fillText(labels.brand, c.x + c.w / 2, c.y + 110);
    g.fillStyle = '#ffffff';
    g.font = `500 76px ${SERIF}`;
    const lines = twoLines(g, labels.newCollection, c.w - 70);
    if (lines.length === 1) fitFont(g, lines[0], c.w - 70, 76, 500, SERIF);
    lines.forEach((l, i) => g.fillText(l, c.x + c.w / 2, c.y + c.h * 0.46 + (i - (lines.length - 1) / 2) * 90));
    g.fillStyle = '#b8975a';
    g.fillRect(c.x + c.w / 2 - 50, c.y + c.h * 0.7, 100, 3);
    g.fillStyle = '#d8ccb7';
    fitFont(g, labels.tagline, c.w - 80, 30, 400, SANS);
    g.fillText(labels.tagline, c.x + c.w / 2, c.y + c.h * 0.8);
  }

  // reception card
  {
    const c = SIGN.reception;
    g.fillStyle = '#ffffff';
    g.fillRect(c.x, c.y, c.w, c.h);
    g.textAlign = 'center';
    g.fillStyle = '#1f1f1f';
    fitFont(g, labels.reception, c.w - 60, 70, 500, SERIF);
    g.fillText(labels.reception, c.x + c.w / 2, c.y + c.h / 2);
  }

  // price cards
  cards.forEach((card, i) => {
    const c = cardCell(i);
    g.fillStyle = '#ffffff';
    g.fillRect(c.x, c.y, c.w, c.h);
    g.strokeStyle = '#d8ccb7';
    g.lineWidth = 3;
    g.strokeRect(c.x + 6, c.y + 6, c.w - 12, c.h - 12);
    g.textAlign = 'left';
    g.fillStyle = '#1f1f1f';
    g.font = `600 46px ${SERIF}`;
    let lines = twoLines(g, card.name, c.w - 56);
    if (lines.length === 1) fitFont(g, lines[0], c.w - 56, 46, 600, SERIF, 22);
    else {
      fitFont(g, lines[0].length > lines[1].length ? lines[0] : lines[1], c.w - 56, 38, 600, SERIF, 20);
      lines = twoLines(g, card.name, c.w - 56);
    }
    const top = lines.length === 1 ? c.y + 62 : c.y + 46;
    lines.slice(0, 2).forEach((l, k) => g.fillText(l, c.x + 28, top + k * 44));
    g.fillStyle = '#6f5428';
    fitFont(g, card.price, c.w - 56, 40, 700, SANS);
    g.fillText(card.price, c.x + 28, c.y + c.h - 42);
  });
}

/**
 * Signs (logo, totems, the "new collection" board, the reception card) and
 * a price stand by every product. `stands`: [{ id, name, price, place, key }].
 */
function Signs({ labels, stands }) {
  const mats = dressMaterials();
  const texture = useMemo(() => canvasTexture(SIGN_ATLAS.w, SIGN_ATLAS.h), []);
  const cards = useMemo(() => {
    const byId = new Map();
    stands.forEach((s) => byId.has(s.id) || byId.set(s.id, { name: s.name, price: s.price, i: byId.size }));
    return byId;
  }, [stands]);

  useEffect(() => {
    let alive = true;
    const draw = () => {
      if (!alive) return;
      drawSigns(texture.image.getContext('2d'), labels, [...cards.values()]);
      texture.needsUpdate = true;
    };
    draw();
    document.fonts?.ready.then(draw);
    document.fonts?.load(`500 64px ${SERIF}`).then(draw, () => {});
    return () => {
      alive = false;
    };
  }, [texture, labels, cards]);

  const pieces = useMemo(() => {
    const at = (kind, side) => PIECES.find((p) => p.kind === kind && (!side || p.side === side));
    const logo = at('logoWall');
    const planes = [
      cellPlane(SIGN_ATLAS, SIGN.left, 0.5, 0.879, at('totem', 'left'), [0, 1.42, 0.0405]),
      cellPlane(SIGN_ATLAS, SIGN.right, 0.5, 0.879, at('totem', 'right'), [0, 1.42, 0.0405]),
      cellPlane(SIGN_ATLAS, SIGN.easel, 0.6, 0.833, at('easel'), [0, 1.05, 0.0155]),
    ];
    const rec = at('reception');
    planes.push(cellPlane(SIGN_ATLAS, SIGN.reception, 0.36, 0.1125, rec, [-0.2, 1.1, 0.27], -0.3));

    // price stands: a weighted base, a post and a tilted card holder
    const b = new Builder(mats);
    for (const s of stands) {
      const sp = standPlace(s.place, s.key);
      const p = { at: [sp.x, sp.z], yaw: sp.yaw, y: sp.y };
      const f = F(b, p);
      f.cyl('blackMetal', 0.11, 0.12, 0.014, [0, 0, 0], { seg: 24 });
      f.cyl('blackMetal', 0.009, 0.009, STAND_H - 0.06, [0, 0.014, 0], { seg: 8 });
      f.box('blackMetal', [0.37, 0.17, 0.012], [0, STAND_H - 0.085, 0], { r: 0.003, seg: 1, rx: -0.6 });
      const card = cards.get(s.id);
      const g = cellPlane(SIGN_ATLAS, cardCell(card.i), 0.35, 0.154, p, [0, 0, 0]);
      // put the card on the holder's face: undo the frame, tilt, then place again
      g.translate(-p.at[0], -p.y, -p.at[1]);
      g.rotateY(-p.yaw);
      g.translate(0, 0, 0.0065);
      g.rotateX(-0.6);
      g.translate(0, STAND_H, 0);
      g.rotateY(p.yaw);
      g.translate(p.at[0], p.y, p.at[1]);
      planes.push(g);
    }
    const posts = b.build();

    const logoPlane = cellPlane(SIGN_ATLAS, SIGN.logo, 3.2, 0.5625, logo, [0, 1.975, 0.1705]);
    const halo = new PlaneGeometry(3.95, 1.55);
    halo.translate(0, 1.975, 0.061);
    halo.rotateY(logo.yaw);
    halo.translate(logo.at[0], 0, logo.at[1]);
    return { signs: mergeAll(planes), posts, logoPlane, halo };
  }, [stands, cards, mats]);

  const materials = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 64, 10, 128, 64, 128);
    grad.addColorStop(0, 'rgba(255,214,160,0.85)');
    grad.addColorStop(0.55, 'rgba(255,200,140,0.35)');
    grad.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 128);
    const haloTex = new CanvasTexture(c);
    haloTex.colorSpace = SRGBColorSpace;
    return {
      signs: new MeshBasicMaterial({ map: texture, toneMapped: false }),
      logo: new MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false, color: new Color('#ffe6bf') }),
      halo: new MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }),
    };
  }, [texture]);

  useEffect(
    () => () => {
      pieces.signs.dispose();
      pieces.logoPlane.dispose();
      pieces.halo.dispose();
      pieces.posts.forEach((x) => x.geometry.dispose());
    },
    [pieces]
  );
  useEffect(
    () => () => {
      texture.dispose();
      Object.values(materials).forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    },
    [texture, materials]
  );

  return (
    <>
      <mesh geometry={pieces.signs} material={materials.signs} />
      <mesh geometry={pieces.halo} material={materials.halo} renderOrder={1} />
      <mesh geometry={pieces.logoPlane} material={materials.logo} renderOrder={2} />
      {pieces.posts.map(({ key, material, geometry }) => (
        <mesh key={key} geometry={geometry} material={material} castShadow />
      ))}
    </>
  );
}

/* ------------------------------------------------------------ the scene */

/** The warm spot that lights the island and its featured piece. */
function IslandSpot() {
  const target = useMemo(() => {
    const o = new Object3D();
    o.position.set(ISLAND.x, 0.5, ISLAND.z);
    o.updateMatrixWorld();
    return o;
  }, []);
  return (
    <spotLight
      position={[ISLAND.x, H - 0.25, ISLAND.z + 1.8]}
      target={target}
      color="#ffd6a6"
      intensity={26}
      distance={9}
      decay={2}
      angle={0.62}
      penumbra={0.8}
    />
  );
}

/**
 * Everything static that needs no download: built pieces, pictures, signs,
 * price stands. `labels`: { brand, tagline, newCollection, reception,
 * zones }, `stands`: see Signs.
 */
export default function Dressing({ labels, stands }) {
  const built = useMemo(buildStatic, []);
  useEffect(() => () => built.forEach((p) => p.geometry.dispose()), [built]);
  return (
    <>
      {built.map(({ key, material, geometry }) => (
        <mesh
          key={key}
          geometry={geometry}
          material={material}
          castShadow={key !== 'curtain' && key !== 'books' && key !== 'fruit'}
          receiveShadow
        />
      ))}
      <Pictures />
      <Signs labels={labels} stands={stands} />
      <IslandSpot />
    </>
  );
}

/* -------------------------------------------------- instanced GLB models */

const MODEL_FILES = {
  p01: 'potted_plant_01',
  p02: 'potted_plant_02',
  p04: 'potted_plant_04',
  vase1: 'ceramic_vase_01',
  vase3: 'ceramic_vase_03',
  bowl: 'wooden_bowl_01',
  cubes: 'wooden_display_shelves_01',
};
const url = (key) => tourUrl(`models/${MODEL_FILES[key]}.glb`);

/** model key → [{ at, y, yaw, h, planter? }] */
const INSTANCES = (() => {
  const m = Object.fromEntries(Object.keys(MODEL_FILES).map((k) => [k, []]));
  for (const p of PIECES) {
    if (p.kind === 'plant') m[p.model].push({ at: p.at, y: p.y, yaw: p.yaw, h: p.h, planter: p.planter });
    if (p.kind === 'cubes') m.cubes.push({ at: p.at, y: p.y, yaw: p.yaw + Math.PI / 2, h: 1.56 });
  }
  for (const [k, list] of Object.entries(SMALL_MODELS)) m[k].push(...list);
  return m;
})();

const loaded = new Map(); // url → gltf scene

/** Frees the dressing GLBs and drops them from the useGLTF cache. */
export function disposeDressing() {
  for (const [u, scene] of loaded) {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
        m.dispose();
      }
    });
    useGLTF.clear(u);
  }
  loaded.clear();
}

// height of each model's own pot (model units): the planter covers it (p01 keeps
// its pot and stem in one mesh, so the mesh bounds cannot tell)
const POT_TOP = { p01: 0.47, p02: 0.34 };
const PLANTER = { white: new Color('#e8e5df'), dark: new Color('#3b3a37') };
let planterParts = null;
const planterGeo = () =>
  (planterParts ??= {
    body: new CylinderGeometry(1, 0.84, 1, 32).translate(0, 0.5, 0),
    soil: new CircleGeometry(1, 24).rotateX(-Math.PI / 2),
    bodyMat: new MeshStandardMaterial({ color: '#ffffff', roughness: 0.62 }),
    soilMat: new MeshStandardMaterial({ color: '#3a2e24', roughness: 1 }),
  });

const tmp = { m: new Matrix4(), q: new Quaternion(), p: new Vector3(), s: new Vector3(), up: new Vector3(0, 1, 0) };

function Instanced({ name, list }) {
  const potTop = POT_TOP[name];
  const u = url(name);
  const { scene } = useGLTF(u);
  loaded.set(u, scene);

  const meshes = useMemo(() => {
    scene.updateMatrixWorld(true);
    const box = new Box3().setFromObject(scene);
    const size = box.getSize(new Vector3());
    const centre = box.getCenter(new Vector3());
    const norm = new Matrix4().makeTranslation(-centre.x, -box.min.y, -centre.z);
    const parts = [];
    scene.traverse((o) => o.isMesh && parts.push(o));
    const isPot = (o) => /_pot$/i.test(o.material?.name ?? '');
    const out = [];

    const place = (it) => {
      const k = it.h / size.y;
      tmp.q.setFromAxisAngle(tmp.up, it.yaw);
      return new Matrix4().compose(tmp.p.set(it.at[0], it.y, it.at[1]), tmp.q, tmp.s.set(k, k, k)).multiply(norm);
    };

    for (const o of parts) {
      const im = new InstancedMesh(o.geometry, o.material, list.length);
      list.forEach((it, i) => im.setMatrixAt(i, tmp.m.copy(place(it)).multiply(o.matrixWorld)));
      im.castShadow = true;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      out.push(im);
    }

    // a modern planter around the model's own pot
    const pot = potTop && list.some((i) => i.planter) && parts.find(isPot);
    if (pot) {
      const pb = new Box3().setFromObject(pot);
      const ps = pb.getSize(new Vector3());
      const pc = pb.getCenter(new Vector3());
      const items = list.filter((i) => i.planter);
      const { body, soil, bodyMat, soilMat } = planterGeo();
      const bodies = new InstancedMesh(body, bodyMat, items.length);
      const soils = new InstancedMesh(soil, soilMat, items.length);
      items.forEach((it, i) => {
        const k = it.h / size.y;
        const r = (Math.max(ps.x, ps.z) / 2) * k * 1.12;
        const hp = (potTop - box.min.y) * k * 1.04;
        // the pot's centre in the instance's frame
        const off = new Vector3(pc.x - centre.x, 0, pc.z - centre.z).multiplyScalar(k).applyAxisAngle(tmp.up, it.yaw);
        const x = it.at[0] + off.x;
        const z = it.at[1] + off.z;
        bodies.setMatrixAt(i, tmp.m.compose(tmp.p.set(x, it.y, z), tmp.q.identity(), tmp.s.set(r, hp, r)));
        bodies.setColorAt(i, PLANTER[it.planter] ?? PLANTER.white);
        soils.setMatrixAt(i, tmp.m.compose(tmp.p.set(x, it.y + hp - 0.03, z), tmp.q.identity(), tmp.s.set(r * 0.9, 1, r * 0.9)));
      });
      bodies.castShadow = true;
      bodies.receiveShadow = true;
      bodies.computeBoundingSphere();
      soils.computeBoundingSphere();
      out.push(bodies, soils);
    }
    return out;
  }, [scene, list]);

  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);
  return meshes.map((m) => <primitive key={m.uuid} object={m} />);
}

/** The downloaded part of the dressing; mounted after the first zone is on screen. */
export function DressingModels({ onLoaded }) {
  useEffect(() => {
    onLoaded?.();
  }, [onLoaded]);
  return Object.entries(INSTANCES)
    .filter(([, list]) => list.length)
    .map(([name, list]) => <Instanced key={name} name={name} list={list} />);
}
