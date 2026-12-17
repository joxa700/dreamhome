import {
  BoxGeometry,
  BufferAttribute,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Euler,
  LatheGeometry,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WALL_H, WALLS } from './floorplan';
import { spineColors, worldUV } from './materials';

/*
 * Everything we model ourselves instead of loading: upholstery, beds, the
 * kitchen, the bathroom, wardrobe, desk, lamps, books, rugs, curtains.
 * Every piece has rounded edges (RoundedBoxGeometry, lathes, tori) and a PBR
 * material; textured ones get world-metre UVs. Pieces are merged per
 * material, so the whole flat is a few dozen draw calls.
 *
 * Coordinates follow floorplan.js: x east, z south, y up, metres.
 * A piece is placed with a frame: position on the floor + yaw (same degrees
 * as FURNITURE.rot: 0 faces south, 90 east, -90 west, 180 north). Inside a
 * frame, +z is the piece's front and +x its left-to-right.
 */

const DEG = Math.PI / 180;
const tmpM = new Matrix4();
const tmpQ = new Quaternion();
const tmpE = new Euler();
const tmpS = new Vector3(1, 1, 1);

export class Builder {
  constructor(mats) {
    this.mats = mats;
    this.groups = new Map(); // material key → geometries
  }

  /** geo: centred geometry; pos: world centre; rot: [x, y, z] radians. */
  add(key, geo, pos, rot = [0, 0, 0], color = null) {
    tmpE.set(rot[0], rot[1], rot[2], 'YXZ');
    tmpQ.setFromEuler(tmpE);
    tmpM.compose(new Vector3(...pos), tmpQ, tmpS);
    geo.applyMatrix4(tmpM);
    if (color) {
      const c = new Color(color);
      const n = geo.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i += 1) [arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]] = [c.r, c.g, c.b];
      geo.setAttribute('color', new BufferAttribute(arr, 3));
    }
    if (!this.groups.has(key)) this.groups.set(key, []);
    this.groups.get(key).push(geo);
    return geo;
  }

  build() {
    const out = [];
    for (const [key, list] of this.groups) {
      const material = this.mats[key];
      const metres = material.userData.metres;
      const anyFlat = list.some((g) => !g.index);
      const geos = list.map((g) => {
        let geo = anyFlat && g.index ? g.toNonIndexed() : g;
        if (metres) worldUV(geo, metres);
        if (!material.vertexColors && geo.attributes.color) geo.deleteAttribute('color');
        return geo;
      });
      const geometry = mergeGeometries(geos, false);
      geometry.computeBoundingSphere();
      out.push({ key, material, geometry });
    }
    return out;
  }
}

/** A local frame on the floor: (x, z) position + yaw in degrees. */
export function frame(b, [cx, cz], yawDeg = 0, baseY = 0) {
  const t = yawDeg * DEG;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  const p = (lx, y, lz) => [cx + lx * cos + lz * sin, baseY + y, cz - lx * sin + lz * cos];
  return {
    /** Rounded box, [w, h, d] in local axes, y0 = bottom. */
    box(key, [w, h, d], [lx, y0, lz], { r = 0.012, rx = 0, rz = 0, ry = 0, color = null, seg = 2 } = {}) {
      const rr = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
      const geo = rr > 0.001 ? new RoundedBoxGeometry(w, h, d, seg, rr) : new BoxGeometry(w, h, d);
      return b.add(key, geo, p(lx, y0 + h / 2, lz), [rx, t + ry, rz], color);
    },
    /** Vertical cylinder, y0 = bottom. */
    cyl(key, rTop, rBottom, h, [lx, y0, lz], { seg = 24, open = false, rx = 0, rz = 0 } = {}) {
      return b.add(key, new CylinderGeometry(rTop, rBottom, h, seg, 1, open), p(lx, y0 + h / 2, lz), [rx, t, rz]);
    },
    /** Rod between two local points. */
    rod(key, r, a, c, seg = 12) {
      const A = new Vector3(...p(...a));
      const C = new Vector3(...p(...c));
      const len = A.distanceTo(C);
      const geo = new CylinderGeometry(r, r, len, seg, 1);
      const dir = C.clone().sub(A).normalize();
      geo.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir));
      return b.add(key, geo, A.add(C).multiplyScalar(0.5).toArray());
    },
    lathe(key, points, [lx, y0, lz], seg = 32) {
      return b.add(key, new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), seg), p(lx, y0, lz), [0, t, 0]);
    },
    torus(key, R, r, [lx, y, lz], { rx = Math.PI / 2, ry = 0, arc = Math.PI * 2, seg = 48 } = {}) {
      return b.add(key, new TorusGeometry(R, r, 10, seg, arc), p(lx, y, lz), [rx, t + ry, 0]);
    },
    disc(key, r, [lx, y, lz], { rx = -Math.PI / 2, ry = 0, seg = 40 } = {}) {
      return b.add(key, new CircleGeometry(r, seg), p(lx, y, lz), [rx, t + ry, 0]);
    },
    sphere(key, r, [lx, y, lz], scale = [1, 1, 1]) {
      const geo = new SphereGeometry(r, 24, 16);
      geo.scale(...scale);
      return b.add(key, geo, p(lx, y, lz), [0, t, 0]);
    },
  };
}

/* ================================================================ pieces */

function sofa(b, at, yaw) {
  const f = frame(b, at, yaw);
  const L = 2.4;
  f.box('blackMetal', [L - 0.2, 0.06, 0.78], [0, 0, -0.02], { r: 0.01 });
  f.box('sofa', [L, 0.3, 0.95], [0, 0.06, 0], { r: 0.05, seg: 3 });
  f.box('sofa', [L, 0.46, 0.24], [0, 0.32, -0.355], { r: 0.09, seg: 3 }); // back
  for (const s of [-1, 1]) f.box('sofa', [0.2, 0.56, 0.95], [s * (L / 2 - 0.1), 0.06, 0], { r: 0.08, seg: 3 }); // arms
  const inner = L - 0.4;
  for (let i = 0; i < 3; i += 1) {
    const x = -inner / 2 + inner / 6 + (i * inner) / 3;
    f.box('sofa', [inner / 3 - 0.012, 0.15, 0.66], [x, 0.34, 0.12], { r: 0.06, seg: 3 }); // seat
    f.box('sofa', [inner / 3 - 0.02, 0.4, 0.18], [x, 0.46, -0.17], { r: 0.08, seg: 3, rx: -0.14 }); // back cushion
  }
  // a folded throw over one arm
  f.box('throwSage', [0.42, 0.03, 0.62], [L / 2 - 0.3, 0.5, 0.08], { r: 0.012 });
}

function credenza(b, at, yaw) {
  const f = frame(b, at, yaw);
  const W = 1.9;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.cyl('blackMetal', 0.014, 0.01, 0.14, [sx * (W / 2 - 0.08), 0, sz * 0.16]);
  f.box('walnut', [W, 0.5, 0.44], [0, 0.14, 0], { r: 0.012 });
  for (let i = 0; i < 3; i += 1) f.box('walnut', [W / 3 - 0.012, 0.44, 0.02], [-W / 3 + (i * W) / 3, 0.17, 0.225], { r: 0.004 });
  for (let i = 0; i < 3; i += 1) f.box('brass', [0.12, 0.012, 0.012], [-W / 3 + (i * W) / 3, 0.56, 0.24], { r: 0.004 });
  books(b, f, [-0.25, 0.64, 0.0], 5, { lying: true, seed: 3 });
}

/** Books: vertical rows or a lying stack. */
export function books(b, f, [lx, y0, lz], n, { lying = false, seed = 1, depth = 0.2, along = 1 } = {}) {
  const colors = spineColors(seed, n);
  if (lying) {
    let y = y0;
    for (let i = 0; i < n; i += 1) {
      const h = 0.025 + (i % 3) * 0.008;
      f.box('books', [0.24 - (i % 2) * 0.03, h, 0.17 - (i % 3) * 0.01], [lx + (i % 2) * 0.01, y, lz], { r: 0.004, color: colors[i], ry: (i % 2 ? 0.08 : -0.05) });
      y += h;
    }
    return;
  }
  let x = lx;
  for (let i = 0; i < n; i += 1) {
    const w = 0.022 + ((i * 7) % 5) * 0.006;
    const h = 0.18 + ((i * 5) % 4) * 0.025;
    f.box('books', [w, h, depth - ((i * 3) % 3) * 0.015], [x + (w / 2) * along, y0, lz], { r: 0.003, color: colors[i] });
    x += (w + 0.003) * along;
  }
}

export function floorLamp(b, at) {
  const f = frame(b, at, 0);
  f.cyl('blackMetal', 0.15, 0.16, 0.025, [0, 0, 0], { seg: 32 });
  f.cyl('blackMetal', 0.011, 0.011, 1.38, [0, 0.025, 0], { seg: 10 });
  f.cyl('shade', 0.19, 0.23, 0.32, [0, 1.3, 0], { seg: 40, open: true });
  f.sphere('bulb', 0.045, [0, 1.42, 0]);
}

export function tableLamp(b, at, y0) {
  const f = frame(b, at, 0, y0);
  f.lathe('ceramicMatte', [[0, 0], [0.07, 0], [0.085, 0.06], [0.08, 0.15], [0.03, 0.22], [0.012, 0.25], [0, 0.25]], [0, 0, 0], 32);
  f.cyl('shade', 0.1, 0.13, 0.18, [0, 0.21, 0], { seg: 36, open: true });
  f.sphere('bulb', 0.03, [0, 0.27, 0]);
}

function tv(b, at, yaw, y0) {
  const f = frame(b, at, yaw);
  f.box('blackMetal', [1.46, 0.84, 0.035], [0, y0, 0], { r: 0.006 });
  f.box('screen', [1.43, 0.81, 0.004], [0, y0 + 0.015, 0.018], { r: 0 });
}

function diningTable(b, at, yaw) {
  const f = frame(b, at, yaw);
  f.box('lightOak', [0.92, 0.04, 1.8], [0, 0.71, 0], { r: 0.012 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.box('lightOak', [0.06, 0.71, 0.06], [sx * 0.36, 0, sz * 0.78], { r: 0.012 });
  f.box('lightOak', [0.04, 0.08, 1.5], [0, 0.63, 0], { r: 0.01 });
}

/* ---------------------------------------------------------------- kitchen */

function kitchen(b) {
  // Base run along the north wall, x 7.1 → 10.7, fronts facing south.
  const f = frame(b, [8.9, 0.4], 0); // local x = world x - 8.9, local z = world z - 0.4
  const units = 6;
  const uw = 0.6;
  const x0 = -1.8;
  f.box('cooktop', [3.56, 0.1, 0.5], [0, 0, -0.04], { r: 0 }); // plinth
  for (let i = 0; i < units; i += 1) {
    const cx = x0 + uw / 2 + i * uw;
    f.box('lacquer', [uw - 0.006, 0.76, 0.58], [cx, 0.1, 0], { r: 0.006 });
    if (i === 3) {
      // three drawers under the cooktop
      for (let k = 0; k < 3; k += 1) f.box('steel', [0.3, 0.012, 0.014], [cx, 0.3 + k * 0.24, 0.297], { r: 0.005 });
    } else f.box('steel', [0.36, 0.012, 0.014], [cx, 0.8, 0.297], { r: 0.005 });
  }
  f.box('marble', [3.62, 0.04, 0.64], [0, 0.86, 0.01], { r: 0.006 });
  f.box('marble', [3.6, 0.6, 0.018], [0, 0.9, -0.291], { r: 0.004 }); // backsplash
  // sink (unit 1) and tap
  f.box('steel', [0.5, 0.004, 0.4], [x0 + uw * 1.5, 0.9, 0.02], { r: 0.002 });
  f.box('cooktop', [0.44, 0.003, 0.34], [x0 + uw * 1.5, 0.9035, 0.02], { r: 0 });
  f.cyl('chrome', 0.018, 0.022, 0.3, [x0 + uw * 1.5, 0.9, -0.2], { seg: 16 });
  f.torus('chrome', 0.09, 0.012, [x0 + uw * 1.5, 1.2, -0.11], { rx: 0, ry: Math.PI / 2, arc: Math.PI, seg: 20 });
  // cooktop (unit 3)
  const ck = x0 + uw * 3.5;
  f.box('cooktop', [0.58, 0.006, 0.5], [ck, 0.9, 0.02], { r: 0.003 });
  for (const [dx, dz, r] of [[-0.14, -0.11, 0.09], [0.14, -0.11, 0.07], [-0.14, 0.13, 0.07], [0.14, 0.13, 0.09]])
    f.torus('steel', r, 0.0035, [ck + dx, 0.907, 0.02 + dz], { seg: 40 });
  // upper cabinets with LED strip, the hood in the gap
  for (let i = 0; i < units; i += 1) {
    if (i === 3) continue;
    const cx = x0 + uw / 2 + i * uw;
    f.box('lacquer', [uw - 0.006, 0.74, 0.35], [cx, 1.5, -0.125], { r: 0.006 });
    f.box('steel', [0.012, 0.012, 0.014], [cx, 1.52, 0.055], { r: 0.004 }); // touch latch
    f.box('led', [uw - 0.03, 0.008, 0.02], [cx, 1.492, 0.02], { r: 0 });
  }
  f.box('steel', [0.6, 0.07, 0.5], [ck, 1.55, -0.04], { r: 0.01 });
  f.box('steel', [0.28, WALL_H - 1.62, 0.26], [ck, 1.62, -0.16], { r: 0.008 });
  // fridge column, x 10.75 → 11.5
  const fr = frame(b, [11.13, 0.44], 0);
  fr.box('steel', [0.74, 1.24, 0.66], [0, 0.02, 0], { r: 0.012 });
  fr.box('steel', [0.74, 0.76, 0.66], [0, 1.27, 0], { r: 0.012 });
  fr.box('lacquer', [0.74, WALL_H - 2.04, 0.66], [0, 2.04, 0], { r: 0.006 });
  fr.box('chrome', [0.02, 0.6, 0.03], [-0.3, 0.6, 0.345], { r: 0.008 });
  fr.box('chrome', [0.02, 0.4, 0.03], [-0.3, 1.33, 0.345], { r: 0.008 });
  // counter details: board, jars
  f.box('lightOak', [0.42, 0.022, 0.28], [x0 + uw * 2.55, 0.9, -0.08], { r: 0.008, ry: 0.12 });
  for (let i = 0; i < 3; i += 1) {
    f.cyl('ceramicMatte', 0.05, 0.05, 0.12 + i * 0.04, [x0 + uw * 4.6 + i * 0.12, 0.9, -0.16], { seg: 24 });
    f.cyl('lightOak', 0.051, 0.051, 0.02, [x0 + uw * 4.6 + i * 0.12, 0.9 + 0.12 + i * 0.04, -0.16], { seg: 24 });
  }

  // Island: dark lacquer body, marble top with waterfall ends, seats on the south side.
  const is = frame(b, [9.0, 2.75], 0);
  is.box('cooktop', [1.86, 0.08, 0.7], [0, 0, -0.05], { r: 0 });
  is.box('lacquerDark', [1.9, 0.8, 0.78], [0, 0.08, -0.06], { r: 0.008 });
  is.box('marble', [2.06, 0.04, 1.0], [0, 0.88, 0], { r: 0.006 });
  for (const s of [-1, 1]) is.box('marble', [0.04, 0.88, 1.0], [s * 1.05, 0, 0], { r: 0.006 });
  for (const x of [-0.6, 0, 0.6]) stool(b, [9.0 + x, 3.5], 180);
}

function stool(b, at, yaw) {
  const f = frame(b, at, yaw);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) f.rod('blackMetal', 0.011, [sx * 0.17, 0, sz * 0.17], [sx * 0.12, 0.64, sz * 0.12], 8);
  f.torus('blackMetal', 0.165, 0.009, [0, 0.26, 0], { seg: 32 });
  f.cyl('walnut', 0.19, 0.18, 0.045, [0, 0.64, 0], { seg: 32 });
  f.cyl('leather', 0.185, 0.19, 0.035, [0, 0.685, 0], { seg: 32 });
}

/* ---------------------------------------------------------------- hallway */

function hallway(b) {
  const f = frame(b, [7.3, 6.38], 180); // console on the south wall, facing north
  for (const sx of [-1, 1]) {
    f.box('blackMetal', [0.02, 0.78, 0.02], [sx * 0.62, 0, -0.14], { r: 0.006 });
    f.box('blackMetal', [0.02, 0.78, 0.02], [sx * 0.62, 0, 0.14], { r: 0.006 });
  }
  f.box('walnut', [1.3, 0.045, 0.34], [0, 0.78, 0], { r: 0.01 });
  f.box('walnut', [1.24, 0.03, 0.3], [0, 0.18, 0], { r: 0.008 });
  books(b, f, [0.1, 0.825, 0.0], 3, { lying: true, seed: 9 });
  tableLamp(b, [6.85, 6.4], 0.825);
  // round mirror with a brass ring
  f.torus('brass', 0.42, 0.016, [0, 1.62, -0.15], { rx: 0, seg: 64 });
  f.disc('mirror', 0.41, [0, 1.62, -0.148], { rx: 0, ry: 0, seg: 64 });
  // coat rail by the front door, on the north wall
  const c = frame(b, [11.2, 5.08], 0);
  c.box('walnut', [0.9, 0.08, 0.025], [0, 1.65, 0], { r: 0.006 });
  for (const x of [-0.3, -0.1, 0.1, 0.3]) c.cyl('brass', 0.012, 0.012, 0.07, [x, 1.69, 0.045], { rx: Math.PI / 2, seg: 10 });
  c.box('walnut', [0.9, 0.42, 0.36], [0, 0, 0.17], { r: 0.012 }); // shoe bench
  c.box('pillowSand', [0.86, 0.05, 0.33], [0, 0.42, 0.17], { r: 0.02 });
  // front door handle
  const d = frame(b, [11.9, 6.15], -90);
  d.box('chrome', [0.14, 0.02, 0.03], [0, 1.02, 0.03], { r: 0.008 });
  // runner and doormat
  frame(b, [8.0, 5.8], 0).box('rugGrey', [3.4, 0.012, 0.8], [0, 0, 0], { r: 0.004 });
  frame(b, [11.4, 5.8], 0).box('rugGrey', [0.6, 0.015, 0.85], [0, 0, 0], { r: 0.004 });
}

/* --------------------------------------------------------------- bedrooms */

function bed(b, at, yaw, { width, length = 2.1, frameMat = 'walnut', duvet = 'bedding', head = 'headboard', throwMat = 'throwClay', deco = 'pillowSand' }) {
  const f = frame(b, at, yaw); // local +z: towards the foot
  const W = width;
  f.box('cooktop', [W - 0.2, 0.08, length - 0.25], [0, 0, length / 2], { r: 0 }); // recessed plinth
  f.box(frameMat, [W + 0.06, 0.24, length], [0, 0.08, length / 2], { r: 0.02 });
  f.box(head, [W + 0.2, 1.05, 0.1], [0, 0.08, 0.05], { r: 0.04, seg: 3 });
  f.box('bedding', [W - 0.04, 0.22, length - 0.14], [0, 0.32, length / 2 + 0.03], { r: 0.06, seg: 3 }); // mattress
  f.box(duvet, [W + 0.02, 0.3, length - 0.6], [0, 0.26, length / 2 + 0.25], { r: 0.06, seg: 3 });
  f.box(throwMat, [W + 0.04, 0.035, 0.45], [0, 0.56, length - 0.32], { r: 0.015 });
  f.box(throwMat, [W + 0.04, 0.26, 0.035], [0, 0.32, length - 0.1], { r: 0.015 });
  const pillows = W > 1.5 ? [-W / 4, W / 4] : [0];
  for (const x of pillows) f.box('bedding', [W > 1.5 ? 0.72 : 0.8, 0.16, 0.46], [x, 0.56, 0.36], { r: 0.07, seg: 3, rx: -0.45 });
  for (const x of pillows) f.box(deco, [0.46, 0.13, 0.4], [x * 0.9, 0.56, 0.6], { r: 0.06, seg: 3, rx: -0.3 });
}

function wardrobe(b, at, yaw, width) {
  const f = frame(b, at, yaw);
  const H = 2.4;
  f.box('lacquer', [width, H, 0.6], [0, 0, 0], { r: 0.006 });
  const n = 3;
  for (let i = 0; i < n; i += 1) {
    const x = -width / 2 + width / n / 2 + (i * width) / n;
    f.box('lacquer', [width / n - 0.006, H - 0.12, 0.02], [x, 0.08, 0.305], { r: 0.004 });
    f.box('brass', [0.016, 0.9, 0.016], [x + (i === n - 1 ? -1 : 1) * (width / n / 2 - 0.06), 0.7, 0.325], { r: 0.006 });
  }
}

function bedrooms(b) {
  // Master: headboard on the north wall.
  bed(b, [2.0, 5.06], 0, { width: 1.8 });
  frame(b, [2.0, 6.95], 0).box('rug', [2.7, 0.014, 1.9], [0, 0, 0], { r: 0.006 });
  tableLamp(b, [0.55, 5.34], 0.48);
  tableLamp(b, [3.45, 5.42], 0.48);
  wardrobe(b, [3.64, 8.35], -90, 2.6);

  // Kids' room: headboard on the east wall.
  bed(b, [8.14, 8.4], -90, { width: 1.4, length: 2.0, frameMat: 'lightOak', head: 'lightOak', duvet: 'kidsBedding', throwMat: 'throwSage', deco: 'pillowSand' });
  b.add('rugKids', new CylinderGeometry(0.85, 0.85, 0.014, 48), [5.45, 0.007, 8.35]);
  tableLamp(b, [7.86, 7.3], 0.44);
  // desk on the west wall
  const d = frame(b, [4.36, 9.2], 90);
  d.box('lightOak', [1.2, 0.03, 0.6], [0, 0.72, 0], { r: 0.008 });
  for (const s of [-1, 1]) d.box('lightOak', [0.03, 0.72, 0.56], [s * 0.57, 0, 0], { r: 0.008 });
  d.box('lightOak', [0.4, 0.14, 0.5], [0.35, 0.57, -0.02], { r: 0.006 }); // drawer
  books(b, d, [-0.5, 0.75, -0.18], 6, { seed: 5, depth: 0.16 });
  // desk lamp
  d.cyl('blackMetal', 0.07, 0.075, 0.018, [-0.38, 0.75, 0.0], { seg: 24 });
  d.rod('blackMetal', 0.007, [-0.38, 0.768, 0.0], [-0.33, 1.15, -0.05], 8);
  d.cyl('blackMetal', 0.035, 0.08, 0.1, [-0.27, 1.07, -0.03], { seg: 24, open: true, rx: -0.6 });
}

/* --------------------------------------------------------------- bathroom */

function bathroom(b) {
  // Bathtub on the south wall: five rounded slabs make a real basin.
  const t = frame(b, [10.97, 9.51], 180); // faces north
  const L = 1.7;
  const D = 0.76;
  const H = 0.56;
  const w = 0.07;
  t.box('ceramic', [L, 0.08, D], [0, 0, 0], { r: 0.03 });
  for (const s of [-1, 1]) t.box('ceramic', [L, H, w], [0, 0, s * (D / 2 - w / 2)], { r: 0.03 });
  for (const s of [-1, 1]) t.box('ceramic', [w, H, D], [s * (L / 2 - w / 2), 0, 0], { r: 0.03 });
  t.cyl('chrome', 0.02, 0.02, 0.18, [0.55, H, -D / 2 + 0.035], { seg: 14 });
  t.torus('chrome', 0.06, 0.012, [0.55, H + 0.18, -D / 2 + 0.095], { rx: 0, ry: Math.PI / 2, arc: Math.PI, seg: 16 });
  t.box('towel', [0.75, 0.012, 0.48], [-0.1, 0, D / 2 + 0.32], { r: 0.005 }); // bath mat

  // Wall-hung WC on the east wall, with a tiled box for the cistern.
  const c = frame(b, [11.82, 7.45], -90);
  c.box('tileWall', [0.62, 1.1, 0.16], [0, 0, 0], { r: 0.004 });
  c.box('marble', [0.64, 0.03, 0.18], [0, 1.1, 0], { r: 0.004 });
  c.box('chrome', [0.22, 0.14, 0.012], [0, 0.95, 0.086], { r: 0.006 });
  c.box('ceramic', [0.37, 0.3, 0.54], [0, 0.22, 0.35], { r: 0.13, seg: 4 });
  c.box('ceramic', [0.38, 0.03, 0.5], [0, 0.52, 0.36], { r: 0.012 });

  // Floating walnut vanity on the north wall, vessel basin, LED mirror.
  const v = frame(b, [10.75, 6.92], 0);
  v.box('walnut', [1.0, 0.42, 0.46], [0, 0.42, 0], { r: 0.01 });
  v.box('brass', [0.3, 0.012, 0.014], [0, 0.78, 0.236], { r: 0.005 });
  v.box('marble', [1.04, 0.03, 0.5], [0, 0.84, 0.01], { r: 0.006 });
  v.lathe('ceramic', [[0, 0], [0.14, 0], [0.2, 0.05], [0.215, 0.13], [0.2, 0.13], [0.185, 0.06], [0.12, 0.012], [0, 0.012]], [-0.12, 0.87, 0.02], 40);
  v.cyl('chrome', 0.014, 0.018, 0.3, [-0.12, 0.87, -0.2], { seg: 14 });
  v.box('chrome', [0.022, 0.022, 0.16], [-0.12, 1.15, -0.13], { r: 0.008 });
  v.box('led', [0.86, 0.96, 0.01], [0, 1.1, -0.23], { r: 0.04 });
  v.box('mirror', [0.8, 0.9, 0.02], [0, 1.13, -0.215], { r: 0.035 });

  // Towel ladder on the west wall.
  const r = frame(b, [8.3, 8.1], 90);
  for (const s of [-1, 1]) r.cyl('chrome', 0.012, 0.012, 1.2, [s * 0.24, 0.25, 0.04], { seg: 10 });
  for (let i = 0; i < 4; i += 1) r.rod('chrome', 0.01, [-0.24, 0.45 + i * 0.25, 0.04], [0.24, 0.45 + i * 0.25, 0.04], 8);
  r.box('towelSage', [0.42, 0.5, 0.035], [0, 0.5, 0.065], { r: 0.012 });
  r.box('towel', [0.42, 0.38, 0.035], [0, 0.88, 0.07], { r: 0.012 });
}

/* ------------------------------------------------------------ curtains */

/** Window spans that get curtains: [wall axis, wall line, from, to]. */
const CURTAIN_WINDOWS = [
  ['x', 0, 0.8, 3.2, 'in+'],
  ['x', 0, 3.8, 6.2, 'in+'],
  ['x', 10, 1.0, 3.0, 'in-'],
  ['x', 10, 5.3, 7.3, 'in-'],
  ['z', 0, 7.0, 9.0, 'in+'],
];

export function curtainPanel(width, height, folds) {
  const geo = new PlaneGeometry(width, height, folds * 6, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const u = (pos.getX(i) + width / 2) / width;
    pos.setZ(i, Math.sin(u * Math.PI * 2 * folds) * 0.035);
  }
  geo.computeVertexNormals();
  return geo;
}

function curtains(b, track) {
  const H = WALL_H - 0.06;
  const panelW = 0.5;
  for (const [axis, line, from, to, side] of CURTAIN_WINDOWS) {
    const wall = WALLS.find((w) => w.axis === axis && w.at === line);
    const inset = wall.t / 2 + 0.11;
    const off = side === 'in+' ? line + inset : line - inset;
    for (const centre of [from - panelW / 2 + 0.08, to + panelW / 2 - 0.08]) {
      const geo = curtainPanel(panelW, H, 4);
      if (axis === 'x') b.add('curtain', geo, [centre, 0.02 + H / 2, off], [0, 0, 0]);
      else b.add('curtain', geo, [off, 0.02 + H / 2, centre], [0, Math.PI / 2, 0]);
    }
    // ceiling track (shown with the ceiling)
    const len = to - from + 0.9;
    const mid = (from + to) / 2;
    if (axis === 'x') track.add('blackMetal', new BoxGeometry(len, 0.025, 0.04), [mid, WALL_H - 0.02, off]);
    else track.add('blackMetal', new BoxGeometry(0.04, 0.025, len), [off, WALL_H - 0.02, mid]);
  }
}

/* ------------------------------------------------------------ ceilings */

const DOWNLIGHTS = [
  [1.3, 1.4], [1.3, 3.6], [3.1, 1.4], [3.1, 3.6], // living
  [7.8, 1.0], [9.0, 1.0], [10.2, 1.0], [11.3, 2.4], [11.3, 3.9], // kitchen
  [5.0, 5.8], [7.0, 5.8], [9.0, 5.8], [11.0, 5.8], // hall
  [9.2, 7.6], [10.9, 7.6], [9.2, 9.2], [10.9, 9.2], // bathroom
];

function ceilingFixtures(b) {
  for (const [x, z] of DOWNLIGHTS) {
    b.add('blackMetal', new CylinderGeometry(0.05, 0.05, 0.012, 24), [x, WALL_H - 0.006, z]);
    b.add('downlight', new CylinderGeometry(0.038, 0.038, 0.004, 24), [x, WALL_H - 0.014, z]);
  }
  // flush discs in the bedrooms
  for (const [x, z, r] of [[2.0, 7.6, 0.26], [6.1, 8.3, 0.22]]) {
    b.add('ceramicMatte', new CylinderGeometry(r, r, 0.05, 40), [x, WALL_H - 0.025, z]);
    b.add('led', new CylinderGeometry(r - 0.02, r - 0.02, 0.004, 40), [x, WALL_H - 0.052, z]);
  }
}

/* ------------------------------------------------------------------ art */

/** Framed abstract prints: { at, yaw, y, w, h, seed }. Rendered by Furniture.jsx (one texture each). */
export const ART = [
  { at: [2.2, 4.935], yaw: 180, y: 1.55, w: 1.1, h: 0.8, seed: 1 }, // living, over the credenza
  { at: [2.0, 5.065], yaw: 0, y: 1.72, w: 1.2, h: 0.62, seed: 2 }, // master, over the bed
  { at: [8.135, 8.4], yaw: -90, y: 1.6, w: 0.8, h: 0.55, seed: 3 }, // kids, over the bed
  { at: [4.065, 9.2], yaw: 90, y: 1.45, w: 0.5, h: 0.65, seed: 4 }, // kids, over the desk
  { at: [9.0, 5.065], yaw: 0, y: 1.5, w: 0.7, h: 0.9, seed: 5 }, // hallway
];

function artFrames(b) {
  for (const a of ART) {
    const f = frame(b, a.at, a.yaw);
    f.box('blackMetal', [a.w + 0.06, a.h + 0.06, 0.03], [0, a.y - (a.h + 0.06) / 2, 0.015], { r: 0.004 });
  }
}

/* ================================================================ build */

export function buildFurniture(mats) {
  const main = new Builder(mats);
  const ceiling = new Builder(mats);
  const drapes = new Builder(mats);

  sofa(main, [3.75, 2.5], -90);
  frame(main, [2.15, 2.5], 0).box('rug', [2.3, 0.014, 3.1], [0, 0, 0], { r: 0.006 });
  credenza(main, [2.2, 4.7], 180);
  tv(main, [0.12, 2.5], 90, 0.95);
  floorLamp(main, [4.45, 0.62]);
  diningTable(main, [5.6, 2.2], 0);
  kitchen(main);
  hallway(main);
  bedrooms(main);
  bathroom(main);
  artFrames(main);

  curtains(drapes, ceiling);
  ceilingFixtures(ceiling);

  return { main: main.build(), ceiling: ceiling.build(), drapes: drapes.build() };
}
