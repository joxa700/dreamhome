/*
 * DREAMHOME Interior showroom — the hall plan. Pure data, no three.js: the
 * page (minimap, search, teleport) and the 3D scene both read it.
 *
 * Units: metres. The hall is 30 × 20 m, x → east, z → south, y up,
 * the inner faces of the outer walls at x = 0 / 30 and z = 0 / 20.
 * Yaw 0 looks north (−z); a model's front faces +z at rotation 0.
 *
 *   z=0  ┌──────────┬──────────┬──────────┐  north wall: clerestory windows
 *        │  living  │ bedroom  │ kitchen  │
 *   z=8  │          ·          ·          │  low partitions (x = 10 / 20)
 *        │            aisle (glass ends W/E)
 *   z=12 │          ·          ·          │
 *        │  office  │ entrance │  decor   │
 *   z=20 └──────────┴───door───┴──────────┘  smart kiosk (checkout) near the door
 */

export const HALL = { w: 30, d: 20, h: 4.2 };
export const WALL_T = 0.25;
export const EYE = 1.65;
export const PLAYER_R = 0.32;
export const PARTITION_H = 1.2;
export const PARTITION_T = 0.12;
export const CLERESTORY = [2.7, 3.9]; // window band in the north / south walls
export const DOOR = { x0: 13.4, x1: 16.6, h: 2.8 };
export const SIDE_WINDOW = { z0: 8.2, z1: 11.8 }; // floor-to-ceiling glass at both aisle ends

export const SPAWN = { x: 15, z: 17.4, yaw: 0 };

/**
 * The smart kiosk ("aqlli kassa"): a slim pillar by the door with a floating
 * screen; walking up to it and pressing E opens the checkout. Faces west,
 * towards the entrance. w / d: the collision footprint; h: to the top of the screen.
 */
export const KIOSK = { x: 18.2, z: 17.4, rot: -Math.PI / 2, w: 0.7, d: 0.56, h: 1.85 };
export const KIOSK_ID = 'kiosk';

const ZONE_BASE = {
  living: { x0: 0, x1: 10, side: 'north', accent: '#b5bca7', rug: '#c7b79c' },
  bedroom: { x0: 10, x1: 20, side: 'north', accent: '#d6c2ad', rug: '#bdb1a1' },
  kitchen: { x0: 20, x1: 30, side: 'north', accent: '#cdbb9c', rug: '#a3998a' },
  office: { x0: 0, x1: 10, side: 'south', accent: '#68736d', rug: '#8e8981' },
  decor: { x0: 20, x1: 30, side: 'south', accent: '#c18f72', rug: null },
};
const ZONE_DEPTH = 8;
export const STAGE_H = 0.08;

/*
 * Slots, in zone-local metres: x across the zone (right as seen from the
 * aisle), z away from the back wall, rot in radians (0 = facing the aisle).
 * align "back": z is where the piece's rear sits; "center": its centre.
 * maxW / maxD: the largest footprint the slot takes; a bigger product is
 * scaled down to fit (the card still shows its real size).
 * hang: a pendant slot — a product up to 1.2 m tall hangs from the ceiling.
 */
export const SLOT_CONFIG = {
  living: [
    { x: 0, z: 0.35, rot: 0, align: 'back', maxW: 2.8, maxD: 1.3 },
    { x: -2.7, z: 3.0, rot: 0.6, align: 'center', maxW: 1.3, maxD: 1.3 },
    { x: 0, z: 2.55, rot: 0, align: 'center', maxW: 1.6, maxD: 1.0 },
    { x: 2.5, z: 3.1, rot: -0.5, align: 'center', maxW: 1.1, maxD: 1.0 },
  ],
  bedroom: [
    { x: 0, z: 0.35, rot: 0, align: 'back', maxW: 2.2, maxD: 2.5 },
    { x: -1.6, z: 0.35, rot: 0, align: 'back', maxW: 0.8, maxD: 0.7 },
    { x: 3.0, z: 0.35, rot: 0, align: 'back', maxW: 1.6, maxD: 0.8 },
    { x: -3.5, z: 1.1, rot: 0.35, align: 'center', maxW: 1.0, maxD: 0.6 },
  ],
  kitchen: [
    { x: -0.8, z: 3.2, rot: 0, align: 'center', maxW: 1.8, maxD: 1.8 },
    { x: -2.0, z: 3.2, rot: Math.PI / 2, align: 'center', maxW: 0.8, maxD: 0.8 },
    { x: 3.0, z: 3.2, rot: -0.4, align: 'center', maxW: 0.7, maxD: 0.7 },
    { x: 2.4, z: 0.35, rot: 0, align: 'back', maxW: 2.4, maxD: 0.9 },
  ],
  office: [
    { x: 0.8, z: 2.7, rot: 0, align: 'center', maxW: 2.4, maxD: 1.2 },
    { x: -2.9, z: 3.3, rot: 0.5, align: 'center', maxW: 1.3, maxD: 1.4 },
    { x: -2.0, z: 0.35, rot: 0, align: 'back', maxW: 2.6, maxD: 0.9 },
    { x: 3.5, z: 0.35, rot: 0, align: 'back', maxW: 0.8, maxD: 0.8 },
  ],
  decor: [
    { x: -3.0, z: 0.45, rot: 0, align: 'back', maxW: 1.0, maxD: 1.0 },
    { x: -1.0, z: 1.5, rot: 0, align: 'center', maxW: 0.6, maxD: 0.6 },
    { x: 1.2, z: 2.6, rot: 0, align: 'center', maxW: 1.0, maxD: 1.0, hang: true },
    { x: 3.0, z: 1.5, rot: 0.2, align: 'center', maxW: 0.6, maxD: 0.6 },
  ],
};

/** Rug (or a low stage for decor) under each vignette, zone-local. */
const RUGS = {
  living: { x: 0, z: 2.5, w: 5.6, d: 4.0 },
  bedroom: { x: 0, z: 2.0, w: 3.6, d: 3.8 },
  kitchen: { x: -0.8, z: 3.2, w: 3.0, d: 3.0 },
  office: { x: 0.2, z: 2.6, w: 4.2, d: 2.8 },
  decor: { x: 0, z: 1.55, w: 8.2, d: 2.6, stage: true },
};

/* ---------------------------------------------------------------- zones */

function makeZone(id) {
  const b = ZONE_BASE[id];
  const north = b.side === 'north';
  const f = north ? 1 : -1; // direction from the back wall into the hall
  const back = north ? 0 : HALL.d;
  const cx = (b.x0 + b.x1) / 2;
  const toWorld = (lx, lz) => [cx + lx * f, back + lz * f];
  const baseRot = north ? 0 : Math.PI;
  const rug = RUGS[id];
  const [rx, rz] = toWorld(rug.x, rug.z);
  return {
    id,
    ...b,
    cx,
    f,
    back,
    baseRot,
    toWorld,
    // world rect
    z0: north ? 0 : HALL.d - ZONE_DEPTH,
    z1: north ? ZONE_DEPTH : HALL.d,
    rug: { x: rx, z: rz, w: rug.w, d: rug.d, stage: Boolean(rug.stage), color: b.rug },
    floorY: rug.stage ? STAGE_H : 0, // every decor slot stands on the stage
    // the hanging sign over the zone's open side, facing the aisle
    sign: { x: cx, z: back + 6.6 * f, rot: baseRot },
  };
}

export const ZONE_IDS = ['living', 'bedroom', 'kitchen', 'office', 'decor'];
export const ZONES = Object.fromEntries(ZONE_IDS.map((id) => [id, makeZone(id)]));

/** Zone under a point, or null in the aisle / entrance. */
export function zoneAt(x, z) {
  for (const id of ZONE_IDS) {
    const zn = ZONES[id];
    if (x >= zn.x0 && x <= zn.x1 && z >= zn.z0 && z <= zn.z1) return id;
  }
  return null;
}

/* ------------------------------------------------------------ placement */

const PLINTH_H = 0.8;
const cm = (v, fallback) => (Number(v) > 0 ? Number(v) / 100 : fallback);

/**
 * Where and how big a product stands in its slot (or the empty plinth when
 * `product` is null). Sizes come from the catalogue (cm), not from the GLB.
 * Returns world x / z of the footprint centre, yaw, real-scale w / d / h,
 * the base height y (0, a display plinth or a pendant drop) and the
 * collision footprint (null for pendants).
 */
export function placement(zoneId, slot, product) {
  const zone = ZONES[zoneId];
  const cfg = SLOT_CONFIG[zoneId]?.[slot - 1];
  if (!zone || !cfg) return null;
  const rot = zone.baseRot + cfg.rot;

  if (!product) {
    const [x, z] = zone.toWorld(cfg.x, cfg.align === 'back' ? cfg.z + 0.45 : cfg.z);
    return { x, z, rot, w: 0.7, d: 0.7, h: 0.2, y: zone.floorY, base: zone.floorY, empty: true, collider: { x, z, rot, w: 0.7, d: 0.7 } };
  }

  let w = cm(product.width_cm, 0.6);
  let d = cm(product.depth_cm, 0.6);
  let h = cm(product.height_cm, 0.8);
  const fit = Math.min(1, cfg.maxW / w, cfg.maxD / d);
  w *= fit;
  d *= fit;
  h *= fit;

  const hang = Boolean(cfg.hang) && h <= 1.2;
  // Small things (a vase, a frame, a table mirror) stand on a display plinth.
  const plinth = !hang && Math.max(w, d) <= 0.6 && (h < 0.6 || Math.min(w, d) < 0.12);
  const plinthSize = plinth ? Math.max(0.4, Math.max(w, d) + 0.16) : 0;
  const depth = plinth ? plinthSize : d;
  const [x, z] = zone.toWorld(cfg.x, cfg.align === 'back' ? cfg.z + depth / 2 : cfg.z);
  const base = zone.floorY;
  const y = hang ? HALL.h - 0.9 - h : base + (plinth ? PLINTH_H : 0);

  let collider = null;
  if (plinth) collider = { x, z, rot, w: plinthSize, d: plinthSize };
  else if (!hang) collider = { x, z, rot, w, d };

  return { x, z, rot, w, d, h, y, base, fit, hang, plinth: plinth ? { size: plinthSize, h: PLINTH_H } : null, collider };
}

/** Every slot of the hall with its product (or null) and placement. */
export function buildItems(products) {
  const bySlot = new Map(products.map((p) => [`${p.zone}:${p.slot}`, p]));
  const list = [];
  for (const zone of ZONE_IDS) {
    for (let slot = 1; slot <= 4; slot += 1) {
      const product = bySlot.get(`${zone}:${slot}`) ?? null;
      const place = placement(zone, slot, product);
      if (place) list.push({ key: `${zone}:${slot}:${product?.id ?? 'empty'}`, zone, slot, product, place });
    }
  }
  return list;
}

/** A good spot to stand and look at a placed product: in front of it, facing it. */
export function viewpoint(p) {
  const fx = Math.sin(p.rot);
  const fz = Math.cos(p.rot);
  const dist = p.hang ? 2.4 : Math.max(p.d / 2, p.plinth ? p.plinth.size / 2 : 0) + 1.25 + Math.max(p.w, p.h) * 0.35;
  let x = p.x + fx * dist;
  let z = p.z + fz * dist;
  x = Math.min(Math.max(x, 0.6), HALL.w - 0.6);
  z = Math.min(Math.max(z, 0.6), HALL.d - 0.6);
  const lookY = p.y + p.h * 0.55;
  const yaw = Math.atan2(-(p.x - x), -(p.z - z));
  const pitch = Math.atan2(lookY - EYE, Math.hypot(p.x - x, p.z - z));
  return { x, z, yaw, pitch: Math.max(-0.6, Math.min(0.6, pitch)) };
}

/* ------------------------------------------------------------ colliders */

/** Oriented boxes on the floor plan: { x, z, rot, w, d } (centre, yaw, size). */
function wallBoxes() {
  const t = WALL_T;
  const { w: W, d: D } = HALL;
  const boxes = [
    { x: W / 2, z: -t / 2, rot: 0, w: W + 2 * t, d: t }, // north
    { x: -t / 2, z: D / 2, rot: 0, w: t, d: D }, // west
    { x: W + t / 2, z: D / 2, rot: 0, w: t, d: D }, // east
    { x: W / 2, z: D + t / 2, rot: 0, w: W + 2 * t, d: t }, // south (door is glass, closed)
  ];
  return boxes;
}

export const PARTITIONS = [
  { x: 10, z0: 0, z1: 6.2 },
  { x: 20, z0: 0, z1: 6.2 },
  { x: 10, z0: 13.6, z1: 20 },
  { x: 20, z0: 13.6, z1: 20 },
];

export const STATIC_COLLIDERS = [
  ...wallBoxes(),
  ...PARTITIONS.map((p) => ({ x: p.x, z: (p.z0 + p.z1) / 2, rot: 0, w: PARTITION_T, d: p.z1 - p.z0 })),
  { x: KIOSK.x, z: KIOSK.z, rot: KIOSK.rot, w: KIOSK.w, d: KIOSK.d },
];

/** Where to stand at the kiosk: 2.5 m in front of it (pillar and screen in view), facing it. */
export function kioskViewpoint() {
  const dist = 2.5;
  const x = KIOSK.x + Math.sin(KIOSK.rot) * dist;
  const z = KIOSK.z + Math.cos(KIOSK.rot) * dist;
  return { x, z, yaw: Math.atan2(-(KIOSK.x - x), -(KIOSK.z - z)), pitch: -0.06 };
}

/** The kiosk as a focus / tap target for the player's view ray. */
export const KIOSK_TARGET = { id: KIOSK_ID, x: KIOSK.x, z: KIOSK.z, rot: KIOSK.rot, w: KIOSK.w, d: KIOSK.d, h: KIOSK.h, cy: KIOSK.h / 2 };

/**
 * Pushes a circle (the player) out of every oriented box it overlaps.
 * Mutates and returns `pos` ({ x, z }).
 */
export function collide(pos, boxes, r = PLAYER_R) {
  for (let pass = 0; pass < 2; pass += 1) {
    for (const b of boxes) {
      const c = Math.cos(b.rot);
      const s = Math.sin(b.rot);
      // into the box frame (inverse yaw)
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      const hw = b.w / 2;
      const hd = b.d / 2;
      const qx = Math.max(-hw, Math.min(hw, lx));
      const qz = Math.max(-hd, Math.min(hd, lz));
      let nx = lx - qx;
      let nz = lz - qz;
      let dist = Math.hypot(nx, nz);
      if (dist >= r) continue;
      if (dist < 1e-6) {
        // centre inside the box: leave by the nearest face
        const ox = hw - Math.abs(lx);
        const oz = hd - Math.abs(lz);
        if (ox < oz) {
          nx = Math.sign(lx) || 1;
          nz = 0;
          dist = -ox;
        } else {
          nx = 0;
          nz = Math.sign(lz) || 1;
          dist = -oz;
        }
      } else {
        nx /= dist;
        nz /= dist;
      }
      const push = r - dist;
      const plx = lx + nx * push;
      const plz = lz + nz * push;
      // back to world
      pos.x = b.x + plx * c + plz * s;
      pos.z = b.z - plx * s + plz * c;
    }
  }
  return pos;
}

/** Path for a smooth walk to a product: out to the aisle, along it, then in. */
export function walkPath(from, to) {
  const AISLE = 10;
  const pts = [[from.x, from.z]];
  const inZone = (p) => zoneAt(p.x, p.z);
  const a = inZone(from);
  const b = inZone(to);
  if (!(a && a === b)) {
    pts.push([from.x, AISLE]);
    pts.push([to.x, AISLE]);
  }
  pts.push([to.x, to.z]);
  // drop points that nearly repeat
  return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.3);
}
