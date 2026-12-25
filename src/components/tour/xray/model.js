import { EXT_T, INT_T, ROOMS, SIZE, WALL_H, WALLS } from '../floorplan';
import data from './systems.json';

/*
 * "Texnik ko'rinish" without three.js: turns systems.json (runs, sockets,
 * radiators …) and the walls of floorplan.js into a flat list of items the
 * scene draws and the info card describes. Lengths, heights, rooms and the
 * whole "dimensions" layer are computed here, never typed in.
 */

export const LAYERS = ['water', 'sewer', 'electric', 'heating', 'dims'];

/** Colours of the scene and of the legend. */
export const COLORS = {
  cold: '#1766d1',
  hot: '#d42020',
  sewer: '#7d838b',
  supply: '#ea6a0a',
  return: '#0d8f7c',
  cable: '#d99400',
  socket: '#e8a200',
  switch: '#fff3c4',
  light: '#ffc62e',
  radiator: '#f6b98a',
  panel: '#4a4d52',
  dims: '#1f1f1f',
  dimsNight: '#f5efe4',
};

/** What each layer's legend explains: colour + how the swatch looks. */
export const LEGEND = {
  water: [['cold', 'line'], ['hot', 'line']],
  sewer: [['sewer', 'thick']],
  electric: [['cable', 'line'], ['socket', 'square'], ['switch', 'square'], ['light', 'dot'], ['panel', 'square']],
  heating: [['supply', 'line'], ['return', 'line'], ['radiator', 'square']],
  dims: [['dims', 'line']],
};

/* ------------------------------------------------------------- geometry */

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const lengthOf = (pts) => pts.slice(1).reduce((s, p, i) => s + dist3(pts[i], p), 0);

/** Nearest point of a polyline: how far off it is, and how far along the run it sits. */
export function project(pts, p) {
  let best = { off: Infinity, along: 0 };
  let done = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const [a, b] = [pts[i - 1], pts[i]];
    const len = dist3(a, b);
    const dot = a.reduce((s, v, k) => s + (p[k] - v) * (b[k] - v), 0);
    const t = len ? Math.min(1, Math.max(0, dot / (len * len))) : 0;
    const q = a.map((v, k) => v + (b[k] - v) * t);
    const off = dist3(q, p);
    if (off < best.off - 1e-9) best = { off, along: done + len * t };
    done += len;
  }
  return best;
}

/** The room a point belongs to; pipes inside an outer wall count for the room behind it. */
export function roomAt(x, z) {
  const px = Math.min(SIZE.w, Math.max(0, x));
  const pz = Math.min(SIZE.d, Math.max(0, z));
  return ROOMS.find(({ rect: [x1, z1, x2, z2] }) => px >= x1 && px <= x2 && pz >= z1 && pz <= z2)?.id ?? null;
}

/** Every room a point touches: two for a point inside a partition wall. */
function roomsAt(x, z) {
  const near = INT_T / 2 + 0.001;
  const inside = ROOMS.filter(({ rect: [x1, z1, x2, z2] }) => x >= x1 - near && x <= x2 + near && z >= z1 - near && z <= z2 + near);
  return inside.length ? inside.map((r) => r.id) : [roomAt(x, z)].filter(Boolean);
}

/**
 * Rooms a run passes, in order. Inside a partition both of its rooms count,
 * unless one of them is the room the run serves (where its free end is).
 */
function roomsOf(pts, end) {
  const served = roomsAt(end[0], end[2]);
  const metres = new Map();
  for (let i = 1; i < pts.length; i += 1) {
    const [a, b] = [pts[i - 1], pts[i]];
    const n = Math.max(1, Math.ceil(dist3(a, b) / 0.1));
    for (let k = 0; k < n; k += 1) {
      const t = (k + 0.5) / n;
      const here = roomsAt(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t);
      const home = served.length === 1 && here.includes(served[0]) ? served : here;
      for (const id of home) metres.set(id, (metres.get(id) ?? 0) + dist3(a, b) / n);
    }
  }
  const all = [...metres.keys()];
  const long = all.filter((id) => metres.get(id) >= 0.25);
  return long.length ? long : all.slice(0, 1);
}

const heightsOf = (pts) => {
  const ys = pts.map((p) => p[1]);
  return [Math.min(...ys), Math.max(...ys)];
};

/* ---------------------------------------------------------------- items */

const routeById = Object.fromEntries(data.routes.map((r) => [r.id, r]));
const isPanel = (id) => id === data.panel.id;

/** Metres from the source (riser or switchboard) to the start of a run. */
const offsets = new Map();
export function offsetOf(id) {
  if (offsets.has(id)) return offsets.get(id);
  const r = routeById[id];
  let at = 0;
  if (r.from && !isPanel(r.from)) {
    const parent = routeById[r.from];
    const joint = r.flow === 'in' ? r.pts.at(-1) : r.pts[0];
    // Risers are the source themselves: their own height does not count.
    if (!parent.riser) {
      const { along } = project(parent.pts, joint);
      at = offsetOf(r.from) + (parent.flow === 'in' ? lengthOf(parent.pts) - along : along);
    }
  }
  offsets.set(id, at);
  return at;
}

function routeItems() {
  return data.routes.map((r) => ({
    id: r.id,
    layer: r.layer,
    type: 'run',
    kind: r.kind,
    riser: Boolean(r.riser),
    to: r.to ?? null,
    pts: r.pts,
    radius: r.d / 2000,
    diameter: r.layer === 'electric' ? null : r.d,
    inward: r.flow === 'in',
    offset: offsetOf(r.id),
    length: lengthOf(r.pts),
    heights: heightsOf(r.pts),
    slope: r.layer === 'sewer' && !r.riser ? slopeOf(r.pts) : null,
    rooms: r.riser ? [roomAt(r.pts[0][0], r.pts[0][2])] : roomsOf(r.pts, r.flow === 'in' ? r.pts[0] : r.pts.at(-1)),
  }));
}

/** Fall of a drain's sloped part, in per cent. */
export function slopeOf(pts) {
  let fall = 0;
  let run = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const flat = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
    if (flat < 0.01) continue;
    run += flat;
    fall += pts[i - 1][1] - pts[i][1];
  }
  return run ? Math.round((fall / run) * 1000) / 10 : 0;
}

const cableTo = (on, p) => offsetOf(on) + project(routeById[on].pts, p).along;

function pointItems() {
  const point = (type) => (s) => ({
    id: s.id,
    layer: 'electric',
    type,
    kind: type,
    use: s.use ?? null,
    at: s.at,
    face: s.face,
    cable: cableTo(s.on, s.at),
    heights: [s.at[1], s.at[1]],
    rooms: [s.room],
  });
  const lights = data.lights.flatMap((l) =>
    l.at.map(([x, z], i) => point('light')({ id: `${l.on}-light-${i + 1}`, room: l.room, on: l.on, at: [x, WALL_H, z], face: 'down' }))
  );
  const { panel, mirrorLight } = data;
  return [
    {
      id: panel.id,
      layer: 'electric',
      type: 'panel',
      kind: 'panel',
      at: panel.at,
      face: panel.face,
      size: panel.size,
      heights: [panel.at[1] - panel.size[1] / 2, panel.at[1] + panel.size[1] / 2],
      rooms: [panel.room],
    },
    ...data.sockets.map(point('socket')),
    ...data.switches.map(point('switch')),
    ...lights,
    { ...point('light')({ ...mirrorLight, face: 's' }), use: 'mirror' },
  ];
}

function radiatorItems() {
  return data.radiators.map((r) => {
    const alongX = r.wall === 'n' || r.wall === 's';
    const end = (s) => {
      const u = r.center + (s * r.width) / 2;
      const y = (r.y[0] + r.y[1]) / 2;
      return alongX ? [u, y, r.line] : [r.line, y, u];
    };
    const supplyAt = offsetOf(r.supply.from) + project(routeById[r.supply.from].pts, r.supply.pts[0]).along;
    const back = routeById[r.return.from];
    const returnAt = offsetOf(back.id) + lengthOf(back.pts) - project(back.pts, r.return.pts.at(-1)).along;
    return {
      id: r.id,
      layer: 'heating',
      type: 'radiator',
      kind: 'radiator',
      alongX,
      pts: [end(-1), end(1)],
      radius: (r.y[1] - r.y[0]) / 2,
      width: r.width,
      length: r.width,
      heights: r.y,
      rooms: [r.room],
      branches: [
        { kind: 'supply', pts: r.supply.pts, offset: supplyAt, inward: false, radius: 0.01 },
        { kind: 'return', pts: r.return.pts, offset: returnAt, inward: true, radius: 0.01 },
      ],
    };
  });
}

/* ----------------------------------------------------------- dimensions */

const round2 = (v) => Math.round(v * 100) / 100;

/**
 * The four walls around a room, found from the wall geometry. Sizes run from
 * wall axis to wall axis, the way the plan's m² are counted; `clear` is the
 * distance between the wall faces.
 */
export function roomSize(room) {
  const [x1, z1, x2, z2] = room.rect;
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const around = (axis, along, across) => {
    const hit = WALLS.filter((w) => w.axis === axis && w.from <= along && w.to >= along);
    const before = hit.filter((w) => w.at < across).sort((a, b) => b.at - a.at)[0];
    const after = hit.filter((w) => w.at > across).sort((a, b) => a.at - b.at)[0];
    return [before, after];
  };
  const [w, e] = around('z', cz, cx);
  const [n, s] = around('x', cx, cz);
  const width = round2(e.at - w.at);
  const depth = round2(s.at - n.at);
  return {
    walls: { w, e, n, s },
    width,
    depth,
    height: WALL_H,
    area: Math.round(width * depth * 10) / 10,
    clearWidth: round2(width - (w.t + e.t) / 2),
    clearDepth: round2(depth - (n.t + s.t) / 2),
  };
}

function dimensionItems() {
  const items = [];
  for (const room of ROOMS) {
    const size = roomSize(room);
    const { w, e, n, s } = size.walls;
    // Lines lie on the floor by the walls the visitor looks at.
    const far = (a, b, eye) => (Math.abs(eye - a.at) > Math.abs(eye - b.at) ? a.at + 0.32 : b.at - 0.32);
    const z = far(n, s, room.view.pos[1]);
    const x = far(w, e, room.view.pos[0]);
    const base = { layer: 'dims', type: 'size', kind: 'size', rooms: [room.id], size, radius: 0.007, offset: 0 };
    const y = 0.03;
    items.push(
      { ...base, id: `d-${room.id}-w`, side: 'width', length: size.width, clear: size.clearWidth, heights: [0, WALL_H], pts: [[w.at, y, z], [e.at, y, z]], label: size.width, rank: 1 },
      { ...base, id: `d-${room.id}-d`, side: 'depth', length: size.depth, clear: size.clearDepth, heights: [0, WALL_H], pts: [[x, y, n.at], [x, y, s.at]], label: size.depth, rank: 2 },
      { ...base, id: `d-${room.id}-h`, side: 'height', length: WALL_H, heights: [0, WALL_H], pts: [[x, 0, z], [x, WALL_H, z]], label: WALL_H, rank: 4 }
    );
  }
  for (const wall of WALLS) {
    for (const o of wall.openings) {
      const p = (u, y) => (wall.axis === 'x' ? [u, y, wall.at] : [wall.at, y, u]);
      const mid = (o.from + o.to) / 2;
      const off = wall.t === EXT_T ? 0.3 : 0.2;
      const sides = wall.axis === 'x' ? [roomAt(mid, wall.at - off), roomAt(mid, wall.at + off)] : [roomAt(wall.at - off, mid), roomAt(wall.at + off, mid)];
      items.push({
        id: `d-${wall.axis}${wall.at}-${o.from}`,
        layer: 'dims',
        type: 'opening',
        kind: o.kind,
        width: round2(o.to - o.from),
        height: round2(o.top - o.bottom),
        heights: [o.bottom, o.top],
        rooms: [...new Set(sides.filter(Boolean))],
        radius: 0.007,
        offset: 0,
        pts: [p(o.from, o.bottom), p(o.from, o.top), p(o.to, o.top), p(o.to, o.bottom), p(o.from, o.bottom)],
        rank: 3,
      });
    }
  }
  return items;
}

/* ----------------------------------------------------------------- list */

export const ITEMS = [...routeItems(), ...pointItems(), ...radiatorItems(), ...dimensionItems()];
export const itemById = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const metres = (v) => v.toFixed(2);
