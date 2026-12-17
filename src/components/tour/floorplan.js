/*
 * The flagship apartment: 120 m², 3 rooms (living room + 2 bedrooms),
 * kitchen, hallway, bathroom. Pure data in metres, no three.js here.
 *
 * Axes: x → east (0…12), z → south (0…10), y ↑. North wall (z = 0) has
 * the living room's panoramic windows; the front door is on the east wall.
 */

export const WALL_H = 2.8; // ceiling height
export const CUT_H = 1.2; // dollhouse cut: walls are shown up to this height in "Reja"
export const EYE_H = 1.6;
export const EXT_T = 0.2; // exterior wall thickness
export const INT_T = 0.12; // interior wall thickness
export const SIZE = { w: 12, d: 10 };
export const CENTER = [6, 0, 5];

/** rect: [x1, z1, x2, z2]; view: where the camera stands inside. */
export const ROOMS = [
  { id: 'living', rect: [0, 0, 7, 5], floor: 'oak', view: { pos: [5.3, 4.55], look: [0.6, 1.0, 2.0] } },
  { id: 'kitchen', rect: [7, 0, 12, 5], floor: 'tileWarm', view: { pos: [8.2, 4.25], look: [10.2, 1.0, 0.4] } },
  { id: 'hall', rect: [4, 5, 12, 6.6], floor: 'tileWarm', view: { pos: [11.2, 5.8], look: [4.2, 1.3, 5.8] } },
  { id: 'bedroom1', rect: [0, 5, 4, 10], floor: 'oak', view: { pos: [2.7, 9.3], look: [1.8, 0.8, 6.0] } },
  { id: 'bedroom2', rect: [4, 6.6, 8.2, 10], floor: 'oak', view: { pos: [5.05, 7.2], look: [7.4, 0.8, 9.3] } },
  { id: 'bathroom', rect: [8.2, 6.6, 12, 10], floor: 'tileBath', view: { pos: [8.9, 8.3], look: [11.4, 0.8, 9.0] } },
];

export const roomById = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export const roomArea = (r) => Math.round((r.rect[2] - r.rect[0]) * (r.rect[3] - r.rect[1]) * 10) / 10;
export const roomCenter = (r) => [(r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2];
export const TOTAL_AREA = Math.round(ROOMS.reduce((s, r) => s + roomArea(r), 0));

/** Passages between rooms: `at` is the middle of the opening, `spots` the floor markers on each side. */
export const DOORS = [
  { rooms: ['living', 'kitchen'], at: [7, 2.2], spots: { living: [6.3, 2.2], kitchen: [7.7, 2.2] } },
  { rooms: ['living', 'hall'], at: [6.2, 5], spots: { living: [6.2, 4.35], hall: [6.2, 5.55] } },
  { rooms: ['kitchen', 'hall'], at: [10.05, 5], spots: { kitchen: [10.05, 4.35], hall: [10.05, 5.55] } },
  { rooms: ['hall', 'bedroom1'], at: [4, 5.75], spots: { hall: [4.55, 5.6], bedroom1: [3.35, 5.75] } },
  { rooms: ['hall', 'bedroom2'], at: [5.45, 6.6], spots: { hall: [5.45, 6.1], bedroom2: [5.45, 7.2] } },
  { rooms: ['hall', 'bathroom'], at: [9.0, 6.6], spots: { hall: [9.0, 6.1], bathroom: [9.0, 7.2] } },
];

export const doorsOf = (roomId) =>
  DOORS.filter((d) => d.rooms.includes(roomId)).map((d) => ({
    ...d,
    to: d.rooms[0] === roomId ? d.rooms[1] : d.rooms[0],
    spot: d.spots[roomId],
  }));

/** Shortest list of doors from one room to another (breadth-first). */
export function doorPath(from, to) {
  if (from === to) return [];
  const prev = new Map([[from, null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const d of doorsOf(cur)) {
      if (prev.has(d.to)) continue;
      prev.set(d.to, { room: cur, door: d });
      if (d.to === to) {
        const path = [];
        for (let r = to; prev.get(r); r = prev.get(r).room) path.unshift({ ...prev.get(r).door, from: prev.get(r).room });
        return path;
      }
      queue.push(d.to);
    }
  }
  return [];
}

/*
 * Walls: axis-aligned segments. `openings` use the coordinate along the wall
 * (x for horizontal walls, z for vertical ones). kind: door | arch | window.
 */
const DOOR = (from, to) => ({ from, to, bottom: 0, top: 2.15, kind: 'door' });
const ARCH = (from, to) => ({ from, to, bottom: 0, top: 2.4, kind: 'arch' });
const WIN = (from, to, bottom = 0.6, top = 2.45) => ({ from, to, bottom, top, kind: 'window' });

export const WALLS = [
  // exterior
  { axis: 'x', at: 0, from: 0, to: 12, t: EXT_T, openings: [WIN(0.8, 3.2, 0.35), WIN(3.8, 6.2, 0.35)] }, // north
  { axis: 'x', at: 10, from: 0, to: 12, t: EXT_T, openings: [WIN(1.0, 3.0), WIN(5.3, 7.3)] }, // south
  { axis: 'z', at: 0, from: 0, to: 10, t: EXT_T, openings: [WIN(7.0, 9.0)] }, // west
  {
    axis: 'z',
    at: 12,
    from: 0,
    to: 10,
    t: EXT_T,
    openings: [WIN(1.4, 3.4, 0.9, 2.3), { ...DOOR(5.3, 6.3), kind: 'front' }, WIN(8.2, 9.1, 1.5, 2.2)],
  }, // east
  // interior
  { axis: 'z', at: 7, from: 0, to: 5, t: INT_T, openings: [ARCH(1.1, 3.3)] }, // living | kitchen
  { axis: 'x', at: 5, from: 0, to: 12, t: INT_T, openings: [ARCH(5.6, 6.8), DOOR(9.6, 10.5)] }, // living/kitchen | bed1/hall
  { axis: 'z', at: 4, from: 5, to: 10, t: INT_T, openings: [DOOR(5.3, 6.2)] }, // bed1 | hall, bed2
  { axis: 'x', at: 6.6, from: 4, to: 12, t: INT_T, openings: [DOOR(5.0, 5.9), DOOR(8.6, 9.4)] }, // hall | bed2, bath
  { axis: 'z', at: 8.2, from: 6.6, to: 10, t: INT_T, openings: [] }, // bed2 | bath
];


/*
 * Bathroom walls are clad with marble tiles to the ceiling: thin panels on
 * the inner faces, same opening rules as WALLS (kind: 'clad').
 */
const CLAD_T = 0.012;
export const CLADDING = [
  { axis: 'x', at: 6.6 + INT_T / 2 + CLAD_T / 2, from: 8.2 + INT_T / 2, to: 12 - EXT_T / 2, t: CLAD_T, openings: [DOOR(8.6, 9.4)] },
  { axis: 'x', at: 10 - EXT_T / 2 - CLAD_T / 2, from: 8.2 + INT_T / 2, to: 12 - EXT_T / 2, t: CLAD_T, openings: [] },
  { axis: 'z', at: 8.2 + INT_T / 2 + CLAD_T / 2, from: 6.6 + INT_T / 2, to: 10 - EXT_T / 2, t: CLAD_T, openings: [] },
  { axis: 'z', at: 12 - EXT_T / 2 - CLAD_T / 2, from: 6.6 + INT_T / 2, to: 10 - EXT_T / 2, t: CLAD_T, openings: [WIN(8.2, 9.1, 1.5, 2.2)] },
].map((w) => ({ ...w, kind: 'clad' }));

/*
 * Furniture models (Poly Haven, CC0 — public/tour/CREDITS.md), glTF with
 * meshopt geometry and WebP textures. Models face +z; `rot` is the yaw in
 * degrees (0 → faces south, 180 → north, 90 → east, -90 → west).
 * size: [w, h, d] in metres (null = keep the model's proportions), y: lift.
 * ceiling: hangs from the ceiling, shown only in "Ichkarida".
 * Sofas, beds, the kitchen, the bathroom and the rest are built in Built.js.
 */
const N = 180;
const S = 0;
const E = 90;
const W = -90;

export const FURNITURE = [
  // ---- living room
  { m: 'modern_wooden_cabinet', at: [0.34, 2.5], rot: E, size: [2.0, null, null] },
  { m: 'coffee_table_round_01', at: [2.15, 2.5], rot: S, size: [0.92, null, null] },
  { m: 'mid_century_lounge_chair', at: [1.3, 0.95], rot: 30, size: [null, 0.98, null] },
  { m: 'throw_pillows_01', at: [3.74, 1.92], y: 0.47, rot: W, size: [0.9, null, null] },
  { m: 'throw_pillows_01', at: [3.74, 3.12], y: 0.47, rot: W, size: [0.9, null, null] },
  { m: 'potted_plant_01', at: [0.48, 0.5], rot: 20, size: [null, 1.45, null] },
  { m: 'potted_plant_02', at: [6.55, 0.55], rot: 40, size: [null, 1.0, null] },
  { m: 'ceramic_vase_01', at: [1.55, 4.72], y: 0.64, rot: S, size: [null, 0.34, null] },
  { m: 'ceramic_vase_03', at: [2.95, 4.74], y: 0.64, rot: S, size: [null, 0.42, null] },
  { m: 'dining_chair_02', at: [4.98, 1.75], rot: E, size: [null, 0.92, null] },
  { m: 'dining_chair_02', at: [4.98, 2.65], rot: E, size: [null, 0.92, null] },
  { m: 'dining_chair_02', at: [6.22, 1.75], rot: W, size: [null, 0.92, null] },
  { m: 'dining_chair_02', at: [6.22, 2.65], rot: W, size: [null, 0.92, null] },
  { m: 'wooden_bowl_01', at: [5.6, 2.2], y: 0.75, rot: S, size: [0.3, null, null] },
  { m: 'modern_ceiling_lamp_01', at: [5.6, 1.75], y: 1.95, rot: S, size: [null, 0.85, null], ceiling: true },
  { m: 'modern_ceiling_lamp_01', at: [5.6, 2.65], y: 1.95, rot: S, size: [null, 0.85, null], ceiling: true },

  // ---- kitchen
  { m: 'wooden_bowl_01', at: [9.15, 2.72], y: 0.92, rot: 30, size: [0.34, null, null] },
  { m: 'potted_plant_04', at: [7.42, 0.36], y: 0.9, rot: S, size: [null, 0.3, null] },
  { m: 'ceramic_vase_01', at: [10.5, 0.3], y: 0.9, rot: S, size: [null, 0.3, null] },
  { m: 'potted_plant_02', at: [11.55, 4.5], rot: 120, size: [null, 0.9, null] },
  { m: 'modern_ceiling_lamp_01', at: [8.6, 2.75], y: 2.05, rot: S, size: [null, 0.75, null], ceiling: true },
  { m: 'modern_ceiling_lamp_01', at: [9.6, 2.75], y: 2.05, rot: S, size: [null, 0.75, null], ceiling: true },

  // ---- hallway
  { m: 'ceramic_vase_03', at: [7.75, 6.42], y: 0.8, rot: S, size: [null, 0.36, null] },
  { m: 'potted_plant_02', at: [8.25, 6.3], rot: 200, size: [null, 0.85, null] },

  // ---- master bedroom
  { m: 'side_table_01', at: [0.55, 5.36], rot: S, size: [0.48, null, null] },
  { m: 'side_table_01', at: [3.45, 5.36], rot: S, size: [0.48, null, null] },
  { m: 'standing_picture_frame_01', at: [3.6, 5.3], y: 0.48, rot: -110, size: [null, 0.2, null] }, // model faces +x,
  { m: 'modern_arm_chair_01', at: [0.7, 9.2], rot: 135, size: [null, 0.92, null] },
  { m: 'potted_plant_01', at: [0.45, 6.1], rot: 80, size: [null, 1.3, null] },

  // ---- second bedroom
  { m: 'wooden_display_shelves_01', at: [4.26, 7.55], rot: 0, size: [null, 1.45, null] }, // model faces +x,
  { m: 'dining_chair_02', at: [5.0, 9.2], rot: W, size: [null, 0.92, null] },
  { m: 'side_table_01', at: [7.86, 7.3], rot: W, size: [0.44, null, null] },
  { m: 'potted_plant_04', at: [4.3, 8.78], y: 0.75, rot: S, size: [null, 0.26, null] },
  { m: 'ceramic_vase_01', at: [4.26, 7.3], y: 1.45, rot: S, size: [null, 0.24, null] },

  // ---- bathroom
  { m: 'potted_plant_04', at: [11.0, 6.86], y: 0.88, rot: S, size: [null, 0.24, null] },
  { m: 'potted_plant_02', at: [8.6, 9.55], rot: 10, size: [null, 0.8, null] },
];

/** Every model file the tour loads (for preloading and progress). */
export const MODEL_NAMES = [...new Set(FURNITURE.map((f) => f.m))];
