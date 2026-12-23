import { SLOT_CONFIG } from '../showroom/layout';

/*
 * The room planner's rules, without three.js. Metres, the room centred on
 * (0, 0); an item is { id, product, hex, x, z, rot } with rot in degrees
 * (0 = facing +z, the open side). Sizes come from the catalogue.
 *
 * Every function that changes the plan returns a plan in which nothing
 * overlaps or leaves the room, or null / the old plan when that is
 * impossible, so the scene never has to show a broken state.
 *
 * Three kinds of things:
 *   floor — furniture;
 *   hang  — a pendant: from the ceiling, over whatever stands below;
 *   small — lamps, vases, frames: on the floor, or on a table / cabinet
 *           when their centre is over it. They travel with that piece.
 */

export const ROOM_H = 2.7;
export const ROOM_MIN = 2;
export const ROOM_MAX = 12;
export const DEFAULT_ROOM = { w: 5, l: 4 };
export const ITEMS_MAX = 40;
export const TURN = 15;

const EPS = 0.005; // pieces may touch: half a centimetre is not an overlap
const rad = (deg) => (deg * Math.PI) / 180;
const cm = (v, fallback) => (Number(v) > 0 ? Number(v) / 100 : fallback);
const normalDeg = (deg) => ((Math.round(deg) % 360) + 360) % 360;

const specs = new WeakMap();
/** { w, d, h, kind, support } of a product. */
export function spec(product) {
  let s = specs.get(product);
  if (s) return s;
  const w = cm(product.width_cm, 0.6);
  const d = cm(product.depth_cm, 0.6);
  const h = cm(product.height_cm, 0.8);
  const { category } = product; // absent before migration 013
  const hang = Boolean(SLOT_CONFIG[product.zone]?.[product.slot - 1]?.hang) && h <= 1.2; // same rule as the showroom
  const small = !hang && h <= 0.9 && w * d <= 0.2 && (category ? ['decor', 'lighting'].includes(category) : Math.min(w, d) < 0.3);
  s = { w, d, h, kind: hang ? 'hang' : small ? 'small' : 'floor', support: ['table', 'storage'].includes(category) && h <= 1.1 };
  specs.set(product, s);
  return s;
}

/** World offset → the item's own axes. */
function toLocal(item, x, z) {
  const c = Math.cos(rad(item.rot));
  const s = Math.sin(rad(item.rot));
  const dx = x - item.x;
  const dz = z - item.z;
  return [dx * c - dz * s, dx * s + dz * c];
}

// The middle 70 %: also on a round table that is always over the top.
const REACH = 0.35;
/** The table or cabinet a small item stands on, if any. */
export function supportOf(item, items) {
  if (spec(item.product).kind !== 'small') return null;
  let best = null;
  for (const o of items) {
    if (o.id === item.id) continue;
    const s = spec(o.product);
    if (!s.support) continue;
    const [lx, lz] = toLocal(o, item.x, item.z);
    if (Math.abs(lx) <= s.w * REACH && Math.abs(lz) <= s.d * REACH && (!best || s.h > spec(best.product).h)) best = o;
  }
  return best;
}

/** Height of the item's underside. */
export function baseY(item, items) {
  const s = spec(item.product);
  if (s.kind === 'hang') return ROOM_H - s.h;
  const under = supportOf(item, items);
  return under ? spec(under.product).h : 0;
}

/** Half extents of the turned footprint along the walls. */
function halfExtents(item) {
  const { w, d } = spec(item.product);
  const c = Math.abs(Math.cos(rad(item.rot)));
  const s = Math.abs(Math.sin(rad(item.rot)));
  return [(w * c + d * s) / 2, (w * s + d * c) / 2];
}

/** Pushed back inside the walls; null when the room is too small for it at this angle. */
export function clampToRoom(item, room) {
  const [hx, hz] = halfExtents(item);
  const mx = room.w / 2 - hx;
  const mz = room.l / 2 - hz;
  if (mx < -EPS || mz < -EPS) return null;
  const x = Math.min(Math.max(item.x, -Math.max(mx, 0)), Math.max(mx, 0));
  const z = Math.min(Math.max(item.z, -Math.max(mz, 0)), Math.max(mz, 0));
  return x === item.x && z === item.z ? item : { ...item, x, z };
}

const insideRoom = (item, room) => {
  const [hx, hz] = halfExtents(item);
  return Math.abs(item.x) + hx <= room.w / 2 + EPS && Math.abs(item.z) + hz <= room.l / 2 + EPS;
};

/** Do two turned rectangles overlap? (separating axis theorem) */
function footprintsOverlap(a, b) {
  const sa = spec(a.product);
  const sb = spec(b.product);
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const axes = [a, b].flatMap(({ rot }) => {
    const c = Math.cos(rad(rot));
    const s = Math.sin(rad(rot));
    return [
      [c, -s],
      [s, c],
    ];
  });
  const reach = (o, sz, [ux, uz]) => {
    const c = Math.cos(rad(o.rot));
    const s = Math.sin(rad(o.rot));
    return (Math.abs(c * ux - s * uz) * sz.w + Math.abs(s * ux + c * uz) * sz.d) / 2;
  };
  return axes.every((u) => Math.abs(dx * u[0] + dz * u[1]) < reach(a, sa, u) + reach(b, sb, u) - EPS);
}

export function overlaps(a, b, items) {
  const ya = baseY(a, items);
  const yb = baseY(b, items);
  if (ya + spec(a.product).h <= yb + EPS || yb + spec(b.product).h <= ya + EPS) return false; // one above the other
  return footprintsOverlap(a, b);
}

/** Is the whole plan fine? With `ids`, only those items are checked (against everything). */
export function isValid(items, room, ids = null) {
  const list = ids ? items.filter((i) => ids.has(i.id)) : items;
  return list.every((a) => insideRoom(a, room) && items.every((b) => b.id === a.id || !overlaps(a, b, items)));
}

const riders = (id, items) => items.filter((i) => supportOf(i, items)?.id === id);

/** Puts `next` in place of the item with its id, taking what stands on it along. Null when it does not fit. */
function place(items, next, room) {
  const old = items.find((i) => i.id === next.id);
  const on = riders(next.id, items);
  const ids = new Set([next.id, ...on.map((i) => i.id)]);
  const turn = next.rot - old.rot;
  const c = Math.cos(rad(turn));
  const s = Math.sin(rad(turn));
  const result = items.map((i) => {
    if (i.id === next.id) return next;
    if (!ids.has(i.id)) return i;
    const dx = i.x - old.x;
    const dz = i.z - old.z;
    return { ...i, x: next.x + dx * c + dz * s, z: next.z - dx * s + dz * c, rot: normalDeg(i.rot + turn) };
  });
  return isValid(result, room, ids) ? result : null;
}

/** Drags an item towards (x, z): stops at walls, slides along other pieces. Null when it cannot move there at all. */
export function moveItem(items, id, x, z, room) {
  const item = items.find((i) => i.id === id);
  if (!item) return null;
  for (const [nx, nz] of [
    [x, z],
    [x, item.z],
    [item.x, z],
  ]) {
    const next = clampToRoom({ ...item, x: nx, z: nz }, room);
    const result = next && place(items, next, room);
    if (result) return result;
  }
  return null;
}

/** Turns an item to `deg`, nudging it up to 40 cm when a corner would hit something. Null when there is no room to turn. */
export function turnItem(items, id, deg, room) {
  const item = items.find((i) => i.id === id);
  if (!item) return null;
  const rot = normalDeg(deg);
  for (const r of [0, 0.1, 0.2, 0.3, 0.4]) {
    for (let k = 0; k < (r ? 8 : 1); k += 1) {
      const next = clampToRoom({ ...item, rot, x: item.x + r * Math.cos((k * Math.PI) / 4), z: item.z + r * Math.sin((k * Math.PI) / 4) }, room);
      const result = next && place(items, next, room);
      if (result) return result;
    }
  }
  return null;
}

const STEP = 0.1;
/** Free place for `item`, best by `score` (lower first), as it stands or turned by 90°. */
function findSpot(item, items, room, score) {
  let best = null;
  let bestScore = Infinity;
  for (const rot of [item.rot, normalDeg(item.rot + 90)]) {
    const [hx, hz] = halfExtents({ ...item, rot });
    const mx = room.w / 2 - hx;
    const mz = room.l / 2 - hz;
    if (mx < -EPS || mz < -EPS) continue;
    const nx = Math.max(1, Math.ceil((2 * mx) / STEP));
    const nz = Math.max(1, Math.ceil((2 * mz) / STEP));
    for (let i = 0; i <= nx; i += 1) {
      for (let k = 0; k <= nz; k += 1) {
        const spot = { ...item, rot, x: -Math.max(mx, 0) + (2 * Math.max(mx, 0) * i) / nx, z: -Math.max(mz, 0) + (2 * Math.max(mz, 0) * k) / nz };
        const value = score(spot) + (rot === item.rot ? 0 : 100) // turned only when it fits no other way;
        if (value >= bestScore) continue;
        const all = [...items, spot];
        if (!isValid(all, room, new Set([spot.id]))) continue;
        best = spot;
        bestScore = value;
      }
    }
  }
  return best;
}

let counter = 0;
export const newId = () => `i${Date.now().toString(36)}${(counter++).toString(36)}`;

/** Adds a product at a sensible free place: a lamp on a table, a pendant in the middle, furniture by the back wall. Null when it does not fit. */
export function addItem(items, product, room, hex = null) {
  if (items.length >= ITEMS_MAX) return null;
  const item = { id: newId(), product, hex, x: 0, z: 0, rot: 0 };
  const { kind } = spec(product);
  if (kind === 'small') {
    for (const o of items.filter((i) => spec(i.product).support)) {
      const s = spec(o.product);
      for (const [fx, fz] of [[0, 0], [-0.3, 0], [0.3, 0], [0, -0.3], [0, 0.3]]) {
        const c = Math.cos(rad(o.rot));
        const n = Math.sin(rad(o.rot));
        const spot = { ...item, rot: o.rot, x: o.x + fx * s.w * c + fz * s.d * n, z: o.z - fx * s.w * n + fz * s.d * c };
        const all = [...items, spot];
        if (isValid(all, room, new Set([spot.id]))) return all;
      }
    }
  }
  const spot = findSpot(item, items, room, kind === 'hang' ? (p) => Math.hypot(p.x, p.z) : (p) => (p.z + room.l / 2) * 2 + Math.abs(p.x));
  return spot && [...items, spot];
}

export const removeItem = (items, id) => items.filter((i) => i.id !== id);

/** The same plan in a room of another size: pieces move only as far as they must. `lost`: what no longer fits. */
export function refit(items, room) {
  // Tables before lamps: a lamp looks for its table; big pieces before small ones.
  const order = [...items].sort((a, b) => (spec(a.product).kind === 'small') - (spec(b.product).kind === 'small') || spec(b.product).w * spec(b.product).d - spec(a.product).w * spec(a.product).d);
  let done = [];
  const lost = [];
  const moved = new Map();
  for (const item of order) {
    const under = supportOf(item, items);
    const shift = under && moved.get(under.id);
    const wish = shift ? { ...item, x: item.x + shift[0], z: item.z + shift[1] } : item;
    const near = clampToRoom(wish, room);
    const fits = near && isValid([...done, near], room, new Set([near.id]));
    const spot = fits ? near : findSpot(wish, done, room, (p) => Math.hypot(p.x - wish.x, p.z - wish.z));
    if (!spot) {
      lost.push(item);
      continue;
    }
    moved.set(item.id, [spot.x - item.x, spot.z - item.z]);
    done = [...done, spot];
  }
  const byId = new Map(done.map((i) => [i.id, i]));
  return { items: items.map((i) => byId.get(i.id)).filter(Boolean), lost };
}

export const totalPrice = (items) => items.reduce((s, i) => s + i.product.price_uzs, 0);

/** "4,25" → 4.3, inside the limits; null when it is not a number. */
export function parseSize(text) {
  const n = Number(String(text).replace(',', '.').trim());
  if (!String(text).trim() || !Number.isFinite(n)) return null;
  return Math.min(ROOM_MAX, Math.max(ROOM_MIN, Math.round(n * 10) / 10));
}

/* ------------------------------------------------------------- storage */

const KEY = 'dh_room_plan';

export function savePlan(room, items) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ v: 1, room, items: items.map((i) => ({ product_id: i.product.id, hex: i.hex, x: +i.x.toFixed(3), z: +i.z.toFixed(3), rot: i.rot })) })
    );
    return true;
  } catch {
    return false; // storage full or blocked
  }
}

/** The saved plan with today's products. `missing`: how many pieces are gone from the catalogue or no longer fit. */
export function loadPlan(products) {
  const empty = { room: DEFAULT_ROOM, items: [], missing: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!saved || !Array.isArray(saved.items)) return empty;
    const room = { w: parseSize(saved.room?.w) ?? DEFAULT_ROOM.w, l: parseSize(saved.room?.l) ?? DEFAULT_ROOM.l };
    const byId = new Map(products.map((p) => [p.id, p]));
    const items = saved.items
      .slice(0, ITEMS_MAX)
      .filter((i) => byId.has(i?.product_id) && [i.x, i.z, i.rot].every(Number.isFinite))
      .map((i) => {
        const product = byId.get(i.product_id);
        const known = (product.variants ?? []).some((v) => v.hex === i.hex);
        return { id: newId(), product, hex: known ? i.hex : null, x: i.x, z: i.z, rot: normalDeg(i.rot) };
      });
    const fitted = isValid(items, room) ? { items, lost: [] } : refit(items, room);
    return { room, items: fitted.items, missing: saved.items.length - fitted.items.length };
  } catch {
    return empty;
  }
}
