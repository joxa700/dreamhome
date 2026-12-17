/*
 * DREAMHOME Interior showroom — set dressing plan. Pure data, no three.js:
 * where the static decor stands (lamps, plants, art, shelves, the reception,
 * the logo wall, the centre island, signs), its colliders, the featured
 * product on the island and the price stand of every product.
 *
 * Nothing here is a product: it is not clickable and the admin never sees
 * it. Zone pieces are written in zone-local metres (as SLOT_CONFIG: x across
 * the zone, z away from the back wall, rot 0 = facing the aisle) and turned
 * into world frames once; hall pieces are in world metres.
 */

import { HALL, ZONES } from './layout';

/** A zone-local spot as a world frame: { at: [x, z], yaw, y }. */
const Z = (zone, lx, lz, rot = 0) => {
  const zn = ZONES[zone];
  const [x, z] = zn.toWorld(lx, lz);
  return { zone, at: [x, z], yaw: zn.baseRot + rot, y: zn.floorY };
};
/** A world spot. */
const W = (x, z, yaw = 0) => ({ zone: null, at: [x, z], yaw, y: 0 });

/** The face of the accent wall behind a vignette, zone-local z. */
const WALL = 0.045;

/* ---------------------------------------------------------- the island */

export const ISLAND = { x: 15, z: 14.3, r: 1.45, h: 0.12 };

/* --------------------------------------------------------- the pieces */

/*
 * kind — what Dressing.jsx builds; col — collider footprint [w, d] around
 * `at`, turned by `yaw`. Plants: model p01 (tall, leafy), p02 (broad
 * leaves), p04 (small succulent); planter "white" / "dark" replaces the
 * model's own pot, h is the total height.
 */
export const PIECES = [
  /* -------------------------------------------------------- living */
  { kind: 'floorLamp', ...Z('living', -1.95, 0.5), col: [0.34, 0.34] },
  { kind: 'sideTable', ...Z('living', 1.9, 0.5), col: [0.52, 0.52] },
  { kind: 'basket', ...Z('living', -2.6, 0.6), col: [0.42, 0.42] },
  { kind: 'floorCushions', ...Z('living', 3.55, 1.4, -0.4), col: [0.7, 0.7] },
  { kind: 'curtain', ...Z('living', -3.75, 0.16), w: 1.3 },
  { kind: 'curtain', ...Z('living', 3.75, 0.16), w: 1.3 },
  { kind: 'canvas', ...Z('living', -0.48, WALL), cy: 1.62, w: 0.8, h: 1.05, art: 0 },
  { kind: 'canvas', ...Z('living', 0.48, WALL), cy: 1.62, w: 0.8, h: 1.05, art: 1 },
  { kind: 'plant', model: 'p01', ...Z('living', -4.3, 1.05), h: 1.8, planter: 'white', col: [0.56, 0.56] },
  { kind: 'plant', model: 'p02', ...Z('living', 4.35, 1.05, 0.6), h: 1.15, planter: 'dark', col: [0.6, 0.6] },

  /* ------------------------------------------------------- bedroom */
  { kind: 'slats', ...Z('bedroom', 0, 0.02), w: 2.7, h: 2.55 },
  { kind: 'frameArt', ...Z('bedroom', 0, 0.08), cy: 1.72, w: 1.1, h: 0.62, art: 2, frame: 'lightOak' },
  { kind: 'pendant', ...Z('bedroom', -1.6, 0.42), drop: 1.32, style: 'cone' },
  { kind: 'pendant', ...Z('bedroom', 1.5, 0.42), drop: 1.32, style: 'cone' },
  { kind: 'nightstand', ...Z('bedroom', 1.5, 0.56), col: [0.5, 0.42] },
  { kind: 'bench', ...Z('bedroom', 0, 2.92), w: 1.3, col: [1.3, 0.42] },
  { kind: 'plant', model: 'p01', ...Z('bedroom', -4.35, 0.6), h: 1.7, planter: 'white', col: [0.56, 0.56] },
  { kind: 'plant', model: 'p02', ...Z('bedroom', 4.4, 1.6, -0.4), h: 1.05, planter: 'dark', col: [0.58, 0.58] },

  /* ------------------------------------------------------- kitchen */
  { kind: 'counter', ...Z('kitchen', -2.2, 0.32), w: 4.2, col: [4.2, 0.66] },
  { kind: 'wallShelves', ...Z('kitchen', -2.2, WALL), w: 3.8, levels: [1.5, 1.95], items: 'kitchen' },
  { kind: 'wallShelves', ...Z('kitchen', 2.4, WALL), w: 2.0, levels: [1.3, 1.75], items: 'dining' },
  { kind: 'pendant', ...Z('kitchen', -1.3, 3.2), drop: 1.85, style: 'dome' },
  { kind: 'pendant', ...Z('kitchen', -0.8, 3.2), drop: 1.85, style: 'dome' },
  { kind: 'pendant', ...Z('kitchen', -0.3, 3.2), drop: 1.85, style: 'dome' },
  { kind: 'plant', model: 'p02', ...Z('kitchen', 4.4, 1.75, 0.3), h: 1.05, planter: 'white', col: [0.58, 0.58] },

  /* -------------------------------------------------------- office */
  { kind: 'bookcase', ...Z('office', 1.1, 0.2), w: 1.6, col: [1.62, 0.38] },
  { kind: 'pinboard', ...Z('office', 2.55, WALL), cy: 1.5, w: 0.8, h: 0.6 },
  { kind: 'clock', ...Z('office', 4.05, WALL), cy: 1.95, r: 0.19 },
  { kind: 'plant', model: 'p01', ...Z('office', 4.35, 1.3), h: 1.7, planter: 'white', col: [0.56, 0.56] },
  { kind: 'plant', model: 'p02', ...Z('office', -4.4, 0.6, 0.8), h: 1.0, planter: 'dark', col: [0.58, 0.58] },

  /* --------------------------------------------------------- decor */
  // a salon hang of framed prints
  { kind: 'frameArt', ...Z('decor', -1.15, WALL), cy: 1.8, w: 0.6, h: 0.85, art: 3, frame: 'blackMetal' },
  { kind: 'frameArt', ...Z('decor', -0.3, WALL), cy: 2.12, w: 0.75, h: 0.5, art: 4, frame: 'lightOak' },
  { kind: 'frameArt', ...Z('decor', -0.3, WALL), cy: 1.48, w: 0.55, h: 0.55, art: 5, frame: 'lacquer' },
  { kind: 'frameArt', ...Z('decor', 0.55, WALL), cy: 1.78, w: 0.7, h: 0.95, art: 6, frame: 'blackMetal' },
  { kind: 'frameArt', ...Z('decor', 1.38, WALL), cy: 2.12, w: 0.5, h: 0.6, art: 7, frame: 'lightOak' },
  { kind: 'frameArt', ...Z('decor', 1.38, WALL), cy: 1.45, w: 0.5, h: 0.5, art: 8, frame: 'blackMetal' },
  { kind: 'frameArt', ...Z('decor', 2.08, WALL), cy: 1.8, w: 0.48, h: 0.72, art: 9, frame: 'lacquer' },
  { kind: 'roundMirror', ...Z('decor', -3.0, WALL), cy: 1.85, r: 0.42 },
  { kind: 'cubes', ...Z('decor', 3.6, 0.27), col: [1.12, 0.42] },
  { kind: 'plant', model: 'p01', ...Z('decor', 4.5, 1.35), h: 1.75, planter: 'dark', col: [0.56, 0.56] },

  /* ---------------------------------------------- hall and entrance */
  { kind: 'logoWall', ...W(10.12, 16.6, Math.PI / 2), w: 4.4, col: [4.4, 0.34] },
  { kind: 'reception', ...W(11.8, 16.6, Math.PI / 2), w: 2.2, col: [2.2, 0.68] },
  { kind: 'pendant', ...W(11.8, 15.8), drop: 2.62, style: 'globe' },
  { kind: 'pendant', ...W(11.8, 17.4), drop: 2.62, style: 'globe' },
  { kind: 'island', ...W(ISLAND.x, ISLAND.z) },
  { kind: 'easel', ...W(16.6, 16.1, -0.85), col: [0.62, 0.5] },
  { kind: 'totem', ...W(12.3, 12.75), side: 'left', col: [0.6, 0.3] },
  { kind: 'totem', ...W(17.7, 12.75), side: 'right', col: [0.6, 0.3] },
  { kind: 'bench', ...W(5, 11.45, Math.PI), w: 1.6, col: [1.6, 0.46] },
  { kind: 'bench', ...W(25, 11.45, Math.PI), w: 1.6, col: [1.6, 0.46] },
  // at the ends of the partitions: the "doorways" of the vignettes
  ...[
    [10, 6.75],
    [20, 6.75],
    [10, 13.05],
    [20, 13.05],
  ].map(([x, z], i) => ({ kind: 'plant', model: 'p01', ...W(x, z, i * 1.3), h: 1.75, planter: 'white', col: [0.56, 0.56] })),
  // flanking the full-height glass at both ends of the aisle
  ...[
    [0.75, 8.75],
    [0.75, 11.25],
    [29.25, 8.75],
    [29.25, 11.25],
  ].map(([x, z], i) => ({ kind: 'plant', model: 'p02', ...W(x, z, i * 0.9), h: 1.2, planter: 'dark', col: [0.6, 0.6] })),
];

/** Small things on shelves and counters, by the GLB they come from: [x, y, z, yaw, height] in world metres. */
export const SMALL_MODELS = (() => {
  const out = { vase1: [], vase3: [], bowl: [], p04: [] };
  const put = (key, zone, lx, y, lz, h, rot = 0) => {
    const f = Z(zone, lx, lz, rot);
    out[key].push({ at: f.at, y: f.y + y, yaw: f.yaw, h });
  };
  // kitchen counter and shelves (each wall shelf keeps its first metres free on the lower
  // level and its last on the upper one: that is where these stand)
  put('bowl', 'kitchen', -1.05, 0.92, 0.33, 0.09);
  put('vase1', 'kitchen', -3.85, 1.535, 0.14, 0.26);
  put('vase3', 'kitchen', -0.6, 1.985, 0.14, 0.3);
  put('p04', 'kitchen', -2.4, 0.92, 0.4, 0.27, 0.4);
  put('vase1', 'kitchen', 3.1, 1.785, 0.14, 0.24);
  put('p04', 'kitchen', 1.75, 1.335, 0.14, 0.24);
  // living side table, bedroom nightstand, office bookcase
  put('vase3', 'living', 2.0, 0.52, 0.45, 0.28);
  put('p04', 'bedroom', 1.62, 0.52, 0.52, 0.22, 0.6);
  put('p04', 'office', 0.55, 1.305, 0.2, 0.22);
  put('vase1', 'office', 1.62, 0.905, 0.2, 0.22);
  // decor cubes
  put('vase3', 'decor', 3.25, 1.18, 0.27, 0.3);
  put('vase1', 'decor', 3.95, 0.8, 0.27, 0.24);
  put('vase1', 'decor', 3.6, 1.56, 0.27, 0.28);
  put('p04', 'decor', 3.25, 0.42, 0.27, 0.24, 0.5);
  // reception desk (world)
  out.vase3.push({ at: [11.75, 17.35], y: 1.04, yaw: 0, h: 0.32 });
  return out;
})();

/* ------------------------------------------------------- the feature */

const cm = (v, fallback) => (Number(v) > 0 ? Number(v) / 100 : fallback);

/**
 * The featured product on the centre island: real size (scaled down to fit
 * the platform), facing the entrance. Same shape as layout.placement().
 */
export function featurePlacement(product) {
  let w = cm(product.width_cm, 0.6);
  let d = cm(product.depth_cm, 0.6);
  let h = cm(product.height_cm, 0.8);
  const fit = Math.min(1, 2.3 / w, 1.6 / d, 1.8 / h);
  w *= fit;
  d *= fit;
  h *= fit;
  return { x: ISLAND.x, z: ISLAND.z - 0.1, rot: 0, w, d, h, y: ISLAND.h, base: ISLAND.h, fit, hang: false, plinth: null, collider: null };
}

/* ------------------------------------------------------ price stands */

// slots whose stand goes on the left of the piece (the right side is crowded)
const LEFT = new Set(['bedroom:2', 'kitchen:2', 'office:3']);

/**
 * Where the little price stand of a placed product stands: by its front
 * corner, turned a little towards the aisle. { x, z, yaw, y }.
 */
export function standPlace(place, key = '') {
  const side = LEFT.has(key) ? -1 : 1;
  let lx;
  let lz;
  if (place.hang) [lx, lz] = [0.6, 0];
  else if (place.plinth) [lx, lz] = [place.plinth.size / 2 + 0.2, place.plinth.size / 2 - 0.05];
  else [lx, lz] = [place.w / 2 + 0.2, place.d / 2 - 0.02];
  lx *= side;
  const c = Math.cos(place.rot);
  const s = Math.sin(place.rot);
  return { x: place.x + lx * c + lz * s, z: place.z - lx * s + lz * c, yaw: place.rot - 0.3 * side, y: place.base };
}

/* --------------------------------------------------------- colliders */

export const DRESSING_COLLIDERS = [
  ...PIECES.filter((p) => p.col).map((p) => ({ x: p.at[0], z: p.at[1], rot: p.yaw, w: p.col[0], d: p.col[1] })),
  // the round island as an octagon: two squares
  { x: ISLAND.x, z: ISLAND.z, rot: 0, w: ISLAND.r * 1.75, d: ISLAND.r * 1.75 },
  { x: ISLAND.x, z: ISLAND.z, rot: Math.PI / 4, w: ISLAND.r * 1.75, d: ISLAND.r * 1.75 },
];

export const STAND_SIZE = 0.24;

/** Track-light aim points: every product and the island. */
export function aimPoints(items) {
  const pts = items.filter((i) => i.product).map(({ place: p }) => [p.x, p.y + p.h * 0.5, p.z]);
  pts.push([ISLAND.x, ISLAND.h + 0.5, ISLAND.z]);
  return pts;
}

export const CEILING = HALL.h;
export const STAND_H = 0.8; // card centre height of a price stand
