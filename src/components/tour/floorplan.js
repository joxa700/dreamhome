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
  { id: 'living', rect: [0, 0, 7, 5], floor: 'parquet', view: { pos: [5.3, 4.55], look: [0.6, 1.0, 2.0] } },
  { id: 'kitchen', rect: [7, 0, 12, 5], floor: 'tile', view: { pos: [8.2, 4.25], look: [10.2, 1.0, 0.4] } },
  { id: 'hall', rect: [4, 5, 12, 6.6], floor: 'parquet', view: { pos: [11.2, 5.8], look: [4.2, 1.3, 5.8] } },
  { id: 'bedroom1', rect: [0, 5, 4, 10], floor: 'parquet', view: { pos: [2.7, 9.3], look: [1.8, 0.8, 6.0] } },
  { id: 'bedroom2', rect: [4, 6.6, 8.2, 10], floor: 'parquet', view: { pos: [4.8, 7.6], look: [7.6, 0.8, 8.8] } },
  { id: 'bathroom', rect: [8.2, 6.6, 12, 10], floor: 'stone', view: { pos: [8.9, 8.3], look: [11.4, 0.8, 9.0] } },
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
 * Furniture (Kenney Furniture Kit, CC0). Models face +z; `rot` is the yaw in
 * degrees (0 → faces south, 180 → north, 90 → east, -90 → west).
 * size: [w, h, d] in metres (null = keep the model's proportions), y: lift.
 * tone: material overrides by Kenney material name (see Furniture.jsx).
 */
const N = 180;
const S = 0;
const E = 90;
const W = -90;

export const FURNITURE = [
  // ---- living room
  { m: 'rugRectangle', at: [2.2, 2.5], rot: E, size: [3.4, 0.012, 2.3], tone: 'rug' },
  { m: 'cabinetTelevision', at: [0.42, 2.5], rot: E, size: [2.0, 0.55, 0.48] },
  { m: 'televisionModern', at: [0.36, 2.5], y: 0.55, rot: E, size: [1.5, 0.9, 0.12] },
  { m: 'loungeDesignSofa', at: [3.6, 2.5], rot: W, size: [2.5, 0.85, 0.95], tone: 'sofa' },
  { m: 'tableCoffee', at: [2.2, 2.5], rot: E, size: [1.2, 0.4, 0.7], tone: 'walnut' },
  { m: 'loungeDesignChair', at: [2.0, 0.9], rot: S, size: [0.95, 0.8, 0.85], tone: 'sofa' },
  { m: 'lampSquareFloor', at: [4.25, 0.75], rot: S, size: [0.38, 1.6, 0.38] },
  { m: 'pottedPlant', at: [0.5, 0.5], rot: S, size: [null, 1.15, null] },
  { m: 'pottedPlant', at: [6.6, 0.5], rot: W, size: [null, 1.0, null] },
  { m: 'bookcaseClosedWide', at: [2.2, 4.72], rot: N, size: [1.9, 0.8, 0.45], tone: 'walnut' },
  { m: 'table', at: [5.6, 2.2], rot: E, size: [1.7, 0.75, 0.9], tone: 'oak' },
  { m: 'chairModernCushion', at: [4.75, 1.75], rot: E, size: [0.46, 0.85, 0.46], tone: 'sofa' },
  { m: 'chairModernCushion', at: [4.75, 2.65], rot: E, size: [0.46, 0.85, 0.46], tone: 'sofa' },
  { m: 'chairModernCushion', at: [6.45, 1.75], rot: W, size: [0.46, 0.85, 0.46], tone: 'sofa' },
  { m: 'chairModernCushion', at: [6.45, 2.65], rot: W, size: [0.46, 0.85, 0.46], tone: 'sofa' },

  // ---- kitchen
  { m: 'kitchenCabinet', at: [7.8, 0.41], rot: S, size: [0.6, 0.9, 0.62], tone: 'kitchen' },
  { m: 'kitchenSink', at: [8.4, 0.41], rot: S, size: [0.6, 0.96, 0.62], tone: 'kitchen' },
  { m: 'kitchenCabinet', at: [9.0, 0.41], rot: S, size: [0.6, 0.9, 0.62], tone: 'kitchen' },
  { m: 'kitchenStoveElectric', at: [9.6, 0.41], rot: S, size: [0.6, 0.9, 0.62], tone: 'kitchen' },
  { m: 'kitchenCabinet', at: [10.2, 0.41], rot: S, size: [0.6, 0.9, 0.62], tone: 'kitchen' },
  { m: 'kitchenFridgeLarge', at: [11.2, 0.45], rot: S, size: [0.9, 2.0, 0.7] },
  { m: 'kitchenCabinetUpper', at: [7.8, 0.28], y: 1.5, rot: S, size: [0.6, 0.72, 0.36], tone: 'kitchen' },
  { m: 'kitchenCabinetUpper', at: [8.4, 0.28], y: 1.5, rot: S, size: [0.6, 0.72, 0.36], tone: 'kitchen' },
  { m: 'kitchenCabinetUpper', at: [9.0, 0.28], y: 1.5, rot: S, size: [0.6, 0.72, 0.36], tone: 'kitchen' },
  { m: 'hoodModern', at: [9.6, 0.33], y: 1.55, rot: S, size: [0.6, 0.62, 0.46] },
  { m: 'kitchenCabinetUpper', at: [10.2, 0.28], y: 1.5, rot: S, size: [0.6, 0.72, 0.36], tone: 'kitchen' },
  { m: 'kitchenCabinet', at: [8.4, 2.7], rot: N, size: [0.6, 0.9, 0.62], tone: 'kitchen' },
  { m: 'kitchenCabinet', at: [9.0, 2.7], rot: N, size: [0.6, 0.9, 0.62], tone: 'kitchen' },
  { m: 'kitchenCabinet', at: [9.6, 2.7], rot: N, size: [0.6, 0.9, 0.62], tone: 'kitchen' },
  { m: 'stoolBar', at: [8.45, 3.45], rot: N, size: [0.42, 0.75, 0.42], tone: 'walnut' },
  { m: 'stoolBar', at: [9.05, 3.45], rot: N, size: [0.42, 0.75, 0.42], tone: 'walnut' },
  { m: 'stoolBar', at: [9.65, 3.45], rot: N, size: [0.42, 0.75, 0.42], tone: 'walnut' },
  { m: 'plantSmall1', at: [11.5, 4.5], rot: S, size: [null, 0.5, null] },

  // ---- hallway
  { m: 'rugDoormat', at: [11.45, 5.8], rot: E, size: [1.0, 0.012, 0.65], tone: 'rug' },
  { m: 'coatRackStanding', at: [11.55, 6.25], rot: W, size: [null, 1.8, null], tone: 'walnut' },
  { m: 'sideTable', at: [7.6, 6.32], rot: N, size: [1.3, 0.8, 0.4], tone: 'walnut' },
  { m: 'lampSquareTable', at: [7.2, 6.35], y: 0.8, rot: N, size: [null, 0.5, null] },

  // ---- master bedroom
  { m: 'rugRectangle', at: [2.0, 7.4], rot: S, size: [2.6, 0.012, 1.8], tone: 'rug' },
  { m: 'bedDouble', at: [2.0, 6.12], rot: S, size: [1.85, null, null], tone: 'bed' },
  { m: 'cabinetBedDrawerTable', at: [0.72, 5.3], rot: S, size: [0.5, 0.5, 0.42], tone: 'walnut' },
  { m: 'cabinetBedDrawerTable', at: [3.28, 5.3], rot: S, size: [0.5, 0.5, 0.42], tone: 'walnut' },
  { m: 'lampSquareTable', at: [0.72, 5.3], y: 0.5, rot: S, size: [null, 0.45, null] },
  { m: 'lampSquareTable', at: [3.28, 5.3], y: 0.5, rot: S, size: [null, 0.45, null] },
  { m: 'bookcaseClosedWide', at: [3.64, 8.3], rot: W, size: [1.7, 2.2, 0.6], tone: 'oak' },
  { m: 'pottedPlant', at: [0.5, 9.5], rot: S, size: [null, 1.0, null] },

  // ---- second bedroom
  { m: 'rugRound', at: [6.0, 8.5], rot: S, size: [1.7, 0.012, 1.7], tone: 'rug' },
  { m: 'bedDouble', at: [7.2, 8.4], rot: W, size: [1.6, null, null], tone: 'bed' },
  { m: 'cabinetBedDrawerTable', at: [7.88, 7.2], rot: W, size: [0.5, 0.5, 0.42], tone: 'walnut' },
  { m: 'lampSquareTable', at: [7.88, 7.2], y: 0.5, rot: W, size: [null, 0.45, null] },
  { m: 'desk', at: [4.38, 9.1], rot: E, size: [1.25, 0.75, 0.62], tone: 'oak' },
  { m: 'chairDesk', at: [5.0, 9.1], rot: W, size: [null, 0.95, null] },
  { m: 'bookcaseOpenLow', at: [4.24, 7.6], rot: E, size: [0.9, 0.9, 0.35], tone: 'oak' },
  { m: 'plantSmall1', at: [4.3, 9.6], y: 0.75, rot: S, size: [null, 0.35, null] },

  // ---- bathroom
  { m: 'bathtub', at: [10.85, 9.5], rot: N, size: [1.75, 0.6, 0.8] },
  { m: 'toiletSquare', at: [11.55, 7.6], rot: W, size: [0.45, 0.8, 0.7] },
  { m: 'bathroomSinkSquare', at: [10.6, 6.92], rot: S, size: [0.75, 0.9, 0.5], tone: 'vanity' },
  { m: 'bathroomMirror', at: [10.6, 6.7], y: 1.15, rot: S, size: [0.75, 0.9, 0.08], tone: 'walnut' },
  { m: 'washer', at: [8.57, 9.45], rot: E, size: [0.6, 0.85, 0.6] },
];

/** Every model file the tour loads (for preloading and progress). */
export const MODEL_NAMES = [...new Set(FURNITURE.map((f) => f.m))];
