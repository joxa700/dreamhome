/*
 * "Dark mode wipe": the new theme spreads from the click point like an ink
 * blob (wobbly edge, droplets splashing ahead of it).
 *
 * How it stays smooth:
 *  - The theme switch itself is ONE synchronous step inside the View Transition
 *    callback (class flip + `theme-switching`, which turns every CSS transition
 *    off so nothing animates twice).
 *  - The reveal is a single clip-path: path() animation on
 *    ::view-transition-new(root), run with the Web Animations API. The shapes
 *    are sampled up front as keyframes with identical path structure, so the
 *    browser only interpolates — no per-frame JS, no per-frame SVG decoding.
 *  - 3D canvases are paused for the duration (useThemeSwitching).
 */
import { useSyncExternalStore } from 'react';

const DURATION = 1300;
const FRAMES = 36;
const POINTS = 20;
const DROPLETS = 9;
const KAPPA = 0.5523;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** cubic-bezier(x1, y1, x2, y2) easing as a function of linear time. */
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sx(t) - x;
      if (Math.abs(err) < 1e-5) break;
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    return sy(clamp01(t));
  };
}
const ease = bezier(0.65, 0, 0.35, 1);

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

function circlePath(cx, cy, r) {
  const k = r * KAPPA;
  const f = (v) => v.toFixed(1);
  return (
    `M${f(cx + r)} ${f(cy)}` +
    `C${f(cx + r)} ${f(cy + k)} ${f(cx + k)} ${f(cy + r)} ${f(cx)} ${f(cy + r)}` +
    `C${f(cx - k)} ${f(cy + r)} ${f(cx - r)} ${f(cy + k)} ${f(cx - r)} ${f(cy)}` +
    `C${f(cx - r)} ${f(cy - k)} ${f(cx - k)} ${f(cy - r)} ${f(cx)} ${f(cy - r)}` +
    `C${f(cx + k)} ${f(cy - r)} ${f(cx + r)} ${f(cy - k)} ${f(cx + r)} ${f(cy)}Z`
  );
}

/** The shape at linear time t (0..1). Every call returns the same command structure. */
function shapeAt({ x, y, rMax, seed }, t) {
  const R = rMax * ease(t);
  // Wildest mid-flight, a plain circle that covers every corner at the end.
  const amp = 0.17 * Math.pow(1 - t, 0.7) + 0.012;
  const live = t * 4;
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
  let d = smoothPath(pts);

  // Droplets: born a little after the blob, fly ahead of its edge, shrink away last.
  const dt = clamp01((t - 0.1) / 0.88);
  const env = Math.pow(Math.sin(Math.PI * dt), 0.7);
  for (let k = 0; k < DROPLETS; k++) {
    const a = seed[4 + k] * Math.PI * 2;
    const lead = 1.1 + seed[13 + k] * 0.32 + 0.1 * (1 - t);
    const r = R * lead + rMax * 0.02 * env;
    const size = Math.max(0.4, rMax * (0.009 + seed[22 + k] * 0.012) * env);
    d += circlePath(x + Math.cos(a) * r, y + Math.sin(a) * r, size);
  }
  return `path("${d}")`;
}

// "Switching" flag, readable from React (3D canvases pause while it is on).
let switching = false;
const listeners = new Set();
function setSwitching(v) {
  if (switching === v) return;
  switching = v;
  listeners.forEach((l) => l());
}
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useThemeSwitching = () => useSyncExternalStore(subscribe, () => switching, () => false);

const canViewTransition = () => typeof document !== 'undefined' && typeof document.startViewTransition === 'function';
const prefersReduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let current = null;

/**
 * Runs `apply` (which must switch the theme synchronously) inside the wipe.
 * origin: { x, y } in viewport pixels.
 */
export function runThemeSwitch(apply, origin) {
  const root = document.documentElement;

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

  // Quick repeated toggles: finish the previous wipe at once and start a fresh one.
  current?.skipTransition();

  const w = window.innerWidth;
  const h = window.innerHeight;
  const x = origin?.x ?? w / 2;
  const y = origin?.y ?? h / 2;
  const far = Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));
  const params = { x, y, rMax: far * 1.25, seed: Array.from({ length: 31 }, () => Math.random()) };
  for (let i = 0; i < 4; i++) params.seed[i] *= Math.PI * 2;

  setSwitching(true);
  const transition = document.startViewTransition(() => {
    // The one synchronous step: no CSS transitions anywhere, flip the theme.
    root.classList.add('theme-switching');
    apply();
  });
  current = transition;

  const cleanup = () => {
    if (current === transition) {
      current = null;
      root.classList.remove('theme-switching');
      setSwitching(false);
    }
  };

  transition.ready
    .then(() => {
      const keyframes = Array.from({ length: FRAMES + 1 }, (_, i) => ({ clipPath: shapeAt(params, i / FRAMES) }));
      // Sampled with the easing baked in, so the animation itself is linear.
      root.animate(keyframes, { duration: DURATION, easing: 'linear', fill: 'forwards', pseudoElement: '::view-transition-new(root)' });
    })
    .catch(cleanup);
  transition.finished.then(cleanup, cleanup);
}
