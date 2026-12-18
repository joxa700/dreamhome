/*
 * "Dark mode wipe": the new theme spreads from the click point like an ink
 * blob (wobbly edge, a few droplets splashing ahead of it). It runs on the
 * View Transitions API — the browser snapshots old and new page, and the new
 * snapshot is revealed through an SVG mask (CSS variable --ink-mask, used by
 * ::view-transition-new(root) in index.css) that we redraw every frame.
 */

const DURATION = 720;
const POINTS = 20;
const DROPLETS = 8;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

/** Closed, smooth path (Catmull-Rom → cubic Bézier) through the given points. */
function smoothPath(pts) {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

function makeMask({ w, h, x, y, rMax, seed }, t) {
  const grow = easeOut(t);
  const R = rMax * grow;
  // The edge is wildest mid-flight and settles into a plain circle that covers every corner.
  const amp = 0.17 * Math.pow(1 - t, 0.7) + 0.012;
  const live = t * 5;
  const pts = [];
  for (let i = 0; i < POINTS; i++) {
    const a = (i / POINTS) * Math.PI * 2;
    const wob =
      0.55 * Math.sin(2 * a + seed[0] + live * 1.1) +
      0.3 * Math.sin(3 * a + seed[1] - live * 1.7) +
      0.22 * Math.sin(5 * a + seed[2] + live * 2.3) +
      0.12 * Math.sin(8 * a + seed[3] - live * 3.1);
    const r = R * (1 + amp * wob);
    pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  let shapes = `<path d="${smoothPath(pts)}"/>`;

  // Droplets fly ahead of the front, then get swallowed by it.
  const env = Math.sin(Math.PI * clamp01(t * 1.25));
  if (env > 0.02 && t < 0.92) {
    for (let k = 0; k < DROPLETS; k++) {
      const a = seed[4 + k] * Math.PI * 2;
      const lead = 1.1 + seed[12 + k] * 0.3 + 0.12 * (1 - t);
      const r = R * lead + rMax * 0.015;
      const size = rMax * (0.009 + seed[20 + k] * 0.013) * Math.pow(env, 0.8);
      shapes += `<circle cx="${(x + Math.cos(a) * r).toFixed(1)}" cy="${(y + Math.sin(a) * r).toFixed(1)}" r="${size.toFixed(1)}"/>`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g fill="#000">${shapes}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const canViewTransition = () => typeof document !== 'undefined' && typeof document.startViewTransition === 'function';
const prefersReduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let running = false;

/**
 * Runs `apply` (which must switch the theme synchronously) inside the wipe.
 * origin: { x, y } in viewport pixels.
 */
export function runThemeSwitch(apply, origin) {
  const root = document.documentElement;

  if (running) {
    apply();
    return;
  }
  if (prefersReduced()) {
    apply();
    return;
  }
  if (!canViewTransition()) {
    // Quick fade: colours ease for ~0.4 s.
    root.classList.add('theme-fade');
    apply();
    window.setTimeout(() => root.classList.remove('theme-fade'), 450);
    return;
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  const x = origin?.x ?? w / 2;
  const y = origin?.y ?? h / 2;
  const far = Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));
  const params = { w, h, x, y, rMax: far * 1.22, seed: Array.from({ length: 28 }, () => Math.random()) };
  for (let i = 0; i < 4; i++) params.seed[i] *= Math.PI * 2;

  running = true;
  root.style.setProperty('--ink-mask', makeMask(params, 0));
  const transition = document.startViewTransition(apply);

  let stopped = false;
  const cleanup = () => {
    stopped = true;
    root.style.removeProperty('--ink-mask');
    running = false;
  };

  transition.ready
    .then(() => {
      const t0 = performance.now();
      // A transition ends when its pseudo-element animations do; this no-op one holds it open for the wipe.
      root.animate({ opacity: [1, 1] }, { duration: DURATION + 60, pseudoElement: '::view-transition-new(root)' });
      const frame = (now) => {
        if (stopped) return;
        const t = clamp01((now - t0) / DURATION);
        root.style.setProperty('--ink-mask', makeMask(params, t));
        if (t < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    })
    .catch(cleanup);
  transition.finished.then(cleanup, cleanup);
}
