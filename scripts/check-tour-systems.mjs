/*
 * Checks src/components/tour/xray/systems.json against the real flat:
 *
 *   node scripts/check-tour-systems.mjs
 *
 * right angles · runs stay inside a wall, on the floor or the ceiling · no
 * run crosses a door or window · ends touch the modelled fixture · branches
 * start on their parent · drains fall 2–3.5 % · pipes do not collide ·
 * radiators sit under a window · dimensions match the walls and the m².
 */
import { Triangle, Vector3 } from 'three';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = (p) => vite.ssrLoadModule(`/src/components/tour/${p}`);
const [plan, model, built, materials, shell, json] = await Promise.all(
  ['floorplan.js', 'xray/model.js', 'Built.js', 'materials.js', 'Apartment.jsx', 'xray/systems.json'].map(load)
);
const { WALLS, WALL_H, ROOMS, FURNITURE, roomArea, roomById } = plan;
const data = json.default;
const { ITEMS, project, slopeOf, roomSize } = model;

const problems = [];
let checks = 0;
const ok = (cond, text) => {
  checks += 1;
  if (!cond) problems.push(text);
};
const f = (p) => `[${p.map((v) => +v.toFixed(3)).join(', ')}]`;

const pipes = [
  ...data.routes,
  ...data.radiators.flatMap((r) => ['supply', 'return'].map((k) => ({ id: `${r.id}:${k}`, layer: 'heating', kind: k, d: 20, from: r[k].from, flow: k === 'return' ? 'in' : 'out', pts: r[k].pts }))),
];
const byId = Object.fromEntries(pipes.map((r) => [r.id, r]));
const segments = (r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b }));

/* 1–3. shape, support, openings */
for (const r of pipes) {
  for (const { a, b } of segments(r)) {
    const d = a.map((v, k) => Math.abs(b[k] - v));
    const flat = [d[0], d[2]].filter((v) => v > 1e-6);
    ok(flat.length <= 1, `${r.id}: diagonal ${f(a)} → ${f(b)}`);
    if (flat.length && d[1] > 1e-6) ok(r.layer === 'sewer', `${r.id}: only drains may slope ${f(a)} → ${f(b)}`);
    const len = Math.hypot(...d);
    const axis = d[0] > 1e-6 ? 'x' : d[2] > 1e-6 ? 'z' : 'y';
    const radius = r.d / 2000;
    const inWall = WALLS.filter((w) => {
      const [u, v] = w.axis === 'x' ? [0, 2] : [2, 0];
      const lo = Math.min(a[u], b[u]);
      const hi = Math.max(a[u], b[u]);
      const reach = w.t / 2 + 0.11; // corners
      return axis !== (w.axis === 'x' ? 'z' : 'x') && Math.abs(a[v] - w.at) + radius <= w.t / 2 + 0.013 && lo >= w.from - reach && hi <= w.to + reach;
    });
    const onSlab = Math.max(a[1], b[1]) >= WALL_H - 0.02 || Math.max(a[1], b[1]) <= 0.12;
    if (len > 0.55) ok(inWall.length || onSlab, `${r.id}: in the open ${f(a)} → ${f(b)}`);
    // Straight through a wall is fine, through its door or window is not.
    for (const w of WALLS) {
      const [u, v] = w.axis === 'x' ? [0, 2] : [2, 0];
      const near = Math.min(a[v], b[v]) - radius < w.at + w.t / 2 && Math.max(a[v], b[v]) + radius > w.at - w.t / 2;
      if (!near) continue;
      for (const o of w.openings) {
        const hit =
          Math.max(a[u], b[u]) + radius > o.from && Math.min(a[u], b[u]) - radius < o.to && Math.max(a[1], b[1]) + radius > o.bottom && Math.min(a[1], b[1]) - radius < o.top;
        ok(!hit, `${r.id}: crosses the ${o.kind} ${o.from}–${o.to} of wall ${w.axis}=${w.at}`);
      }
    }
  }
  /* 4. branches */
  if (r.from && r.from !== 'panel') {
    const joint = r.flow === 'in' ? r.pts.at(-1) : r.pts[0];
    const { off } = project(byId[r.from].pts, joint);
    ok(off < 0.002, `${r.id}: ${f(joint)} is ${off.toFixed(3)} m off ${r.from}`);
  } else if (r.from === 'panel') {
    const [x, y, z] = data.panel.at;
    const p = r.pts[0];
    ok(Math.abs(p[0] - x) <= data.panel.size[0] / 2 && Math.abs(p[1] - y) <= data.panel.size[1] / 2 + 0.001 && Math.abs(p[2] - z) < 0.1, `${r.id}: does not start at the panel`);
  } else ok(r.riser || r.id === 'e-feed', `${r.id}: no source`);
  /* 5. fall */
  if (r.layer === 'sewer' && !r.riser) {
    ok(slopeOf(r.pts) >= 1.9 && slopeOf(r.pts) <= 3.5, `${r.id}: slope ${slopeOf(r.pts)} %`);
    for (const { a, b } of segments(r)) ok(b[1] < a[1], `${r.id}: does not fall ${f(a)} → ${f(b)}`);
  }
}

/* 6. ends touch the modelled fixtures */
const flat = built.buildFurniture(materials.getMaterials());
const parts = [...flat.main, ...flat.ceiling];
const tri = new Triangle();
const q = new Vector3();
function gap(p, keys) {
  const P = new Vector3(...p);
  let best = Infinity;
  for (const { geometry: g } of parts.filter((m) => keys.includes(m.key))) {
    const pos = g.attributes.position;
    const n = g.index ? g.index.count : pos.count;
    for (let i = 0; i < n; i += 3) {
      const [ia, ib, ic] = [0, 1, 2].map((k) => (g.index ? g.index.getX(i + k) : i + k));
      tri.a.fromBufferAttribute(pos, ia);
      tri.b.fromBufferAttribute(pos, ib);
      tri.c.fromBufferAttribute(pos, ic);
      best = Math.min(best, tri.closestPointToPoint(P, q).distanceTo(P));
    }
  }
  return best;
}
const FIXTURE = { water: { kitchenSink: ['chrome'], bathroomBasin: ['chrome'], bathtub: ['chrome'], toilet: ['tileWall'] }, sewer: { kitchenSink: ['steel'], bathroomBasin: ['ceramic'], bathtub: ['ceramic'], toilet: ['ceramic'] } };
for (const r of data.routes.filter((x) => x.to && FIXTURE[x.layer])) {
  const end = r.flow === 'in' ? r.pts[0] : r.pts.at(-1);
  const g = gap(end, FIXTURE[r.layer][r.to]);
  // The cistern hangs inside its tiled box, up to 8 cm from its faces.
  ok(g <= (r.to === 'toilet' && r.layer === 'water' ? 0.085 : 0.03), `${r.id}: ends ${(g * 100).toFixed(1)} cm from the ${r.to}`);
}
for (const need of ['kitchenSink', 'bathroomBasin', 'bathtub', 'toilet']) {
  const kinds = data.routes.filter((r) => r.to === need).map((r) => r.kind).sort().join();
  ok(kinds === (need === 'toilet' ? 'cold,sewer' : 'cold,hot,sewer'), `${need}: has ${kinds}`);
}
const pendants = FURNITURE.filter((i) => i.ceiling).map((i) => i.at);
const lights = data.lights.flatMap((l) => l.at.map((at) => ({ at, on: l.on, room: l.room })));
for (const l of lights) {
  const near = pendants.some((p) => Math.hypot(p[0] - l.at[0], p[1] - l.at[1]) < 0.001) || gap([l.at[0], WALL_H - 0.012, l.at[1]], ['downlight', 'led', 'ceramicMatte']) < 0.05;
  ok(near, `light ${l.at}: no lamp there`);
  ok(project(byId[l.on].pts, [l.at[0], WALL_H, l.at[1]]).off < 0.02, `light ${l.at}: not on ${l.on}`);
}
ok(pendants.every((p) => lights.some((l) => Math.hypot(p[0] - l.at[0], p[1] - l.at[1]) < 0.001)), 'a pendant has no cable');
ok(gap(data.mirrorLight.at, ['led']) < 0.03, 'mirror light: no lamp there');

/* 7. sockets, switches: on a wall face, off the openings, at the end of their cable */
for (const s of [...data.sockets, ...data.switches, data.panel]) {
  const [x, y, z] = s.at;
  const w = WALLS.find((v) => Math.abs(Math.abs((v.axis === 'x' ? z : x) - v.at) - v.t / 2) < 0.014 && (v.axis === 'x') === 'ns'.includes(s.face));
  ok(w, `${s.id}: not on a wall`);
  const u = w?.axis === 'x' ? x : z;
  ok(!w?.openings.some((o) => u > o.from - 0.05 && u < o.to + 0.05 && y > o.bottom && y < o.top), `${s.id}: in an opening`);
  const [x1, z1, x2, z2] = roomById[s.room].rect;
  ok(x > x1 && x < x2 && z > z1 && z < z2, `${s.id}: not in ${s.room}`);
  if (s.on) ok(project(byId[s.on].pts, s.at).off < 0.02, `${s.id}: cable ${s.on} ends elsewhere`);
}

/* 8. pipes never overlap (a run and the one it joins do) */
const sub = (a, b) => a.map((v, k) => v - b[k]);
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
function segGap(p1, q1, p2, q2) {
  const [d1, d2, r] = [sub(q1, p1), sub(q2, p2), sub(p1, p2)];
  const [a, e, ff, b, c] = [dot(d1, d1), dot(d2, d2), dot(d2, r), dot(d1, d2), dot(d1, r)];
  const cl = (v) => Math.min(1, Math.max(0, v));
  const den = a * e - b * b;
  let s = den > 1e-12 ? cl((b * ff - c * e) / den) : 0;
  let t = (b * s + ff) / e;
  if (t < 0 || t > 1) {
    t = cl(t);
    s = cl((b * t - c) / a);
  }
  return Math.hypot(...p1.map((v, k) => v + d1[k] * s - p2[k] - d2[k] * t));
}
const wet = pipes.filter((r) => r.layer !== 'electric');
const related = (a, b) => a.from === b.id || b.from === a.id || (a.from && a.from === b.from && a.kind === b.kind);
for (let i = 0; i < pipes.length; i += 1)
  for (const b of wet) {
    const a = pipes[i];
    if (a === b || related(a, b) || (a.layer !== 'electric' && a.id > b.id)) continue;
    let min = Infinity;
    for (const s of segments(a)) for (const t of segments(b)) min = Math.min(min, segGap(s.a, s.b, t.a, t.b));
    ok(min >= (a.d + b.d) / 2000 - 0.0005, `${a.id} hits ${b.id}: ${(min * 1000).toFixed(0)} mm apart, needs ${(a.d + b.d) / 2}`);
  }

/* 9. radiators */
for (const r of data.radiators) {
  const [axis, at] = { n: ['x', 0], s: ['x', 10], w: ['z', 0], e: ['z', 12] }[r.wall];
  const win = WALLS.find((w) => w.axis === axis && w.at === at).openings.find((o) => o.kind === 'window' && Math.abs((o.from + o.to) / 2 - r.center) < 0.01);
  ok(win && r.y[1] < win.bottom && r.width <= win.to - win.from, `${r.id}: not under a window`);
}
const windows = WALLS.flatMap((w) => w.openings.filter((o) => o.kind === 'window')).length;
ok(data.radiators.length === windows, `${windows} windows, ${data.radiators.length} radiators`);

/* 10. dimensions against the built shell and the m² on screen */
const boxes = shell.wallBoxes().filter((b) => b.kind === 'wall');
const solid = (x, y, z) => boxes.some((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1);
const ray = (x, y, z, dx, dz) => {
  let d = 0;
  while (!solid(x + dx * d, y, z + dz * d) && d < 20) d += 0.005;
  return d;
};
let total = 0;
for (const room of ROOMS) {
  const s = roomSize(room);
  ok(s.area === roomArea(room), `${room.id}: ${s.width} × ${s.depth} = ${s.area}, shown ${roomArea(room)} m²`);
  total += s.width * s.depth;
  const [x1, z1, x2, z2] = room.rect;
  const [cx, cz, y] = [(x1 + x2) / 2, (z1 + z2) / 2, 2.6]; // above every door and window
  ok(Math.abs(ray(cx, y, cz, 1, 0) + ray(cx, y, cz, -1, 0) - s.clearWidth) < 0.02, `${room.id}: clear width differs from the shell`);
  ok(Math.abs(ray(cx, y, cz, 0, 1) + ray(cx, y, cz, 0, -1) - s.clearDepth) < 0.02, `${room.id}: clear depth differs from the shell`);
}
ok(Math.round(total) === plan.TOTAL_AREA, `total ${total}`);
for (const o of ITEMS.filter((i) => i.type === 'opening')) {
  const [a, , c] = o.pts;
  const m = a.map((v, k) => (v + c[k]) / 2);
  ok(!solid(...m), `${o.id}: is a solid wall`);
  const alongX = Math.abs(a[0] - c[0]) > 0.01;
  ok(Math.abs(ray(...m, alongX ? 1 : 0, alongX ? 0 : 1) + ray(...m, alongX ? -1 : 0, alongX ? 0 : -1) - o.width) < 0.02, `${o.id}: width differs from the shell`);
}

console.log(`${checks} checks, ${problems.length} problems`);
problems.forEach((p) => console.log('  ✗', p));
if (process.argv.includes('--list')) for (const i of ITEMS) console.log(i.id.padEnd(24), i.type.padEnd(9), (i.length ?? i.cable ?? i.width ?? 0).toFixed(2).padStart(6), i.heights.map((h) => h.toFixed(2)).join('–'), i.rooms.join(','), i.slope ?? '');
await vite.close();
process.exit(problems.length ? 1 : 0);
