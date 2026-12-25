import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { COLORS, lengthOf } from './model';

/*
 * One merged geometry per layer: every pipe, cable and fixture of a layer is
 * a single draw call. Extra attributes let one shader do the rest:
 *   aAxis  the point a vertex is thickened from (pipe axis, fixture centre)
 *   aSize  [real radius, smallest width on screen in px]: a 18 mm pipe stays
 *          visible from above and keeps its true size up close
 *   aRun   [metres along the flow, 0…1 distance from the source, flows?]
 */

const SIDES = 8;
const UP = new Vector3(0, 1, 0);

export class Builder {
  constructor() {
    this.parts = [];
  }

  /** `run(p)` gives aRun for a world point; `axis` is a point or (p) => point. */
  add(geometry, color, { axis, radius, px, run }) {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry;
    const pos = geo.attributes.position;
    const n = pos.count;
    const c = new Color(color);
    const colors = new Float32Array(n * 3);
    const axes = new Float32Array(n * 3);
    const sizes = new Float32Array(n * 2);
    const runs = new Float32Array(n * 3);
    const p = new Vector3();
    for (let i = 0; i < n; i += 1) {
      p.fromBufferAttribute(pos, i);
      const a = typeof axis === 'function' ? axis(p) : axis;
      colors.set([c.r, c.g, c.b], i * 3);
      axes.set([a.x, a.y, a.z], i * 3);
      sizes.set([radius, px], i * 2);
      runs.set(run(a), i * 3);
    }
    this.parts.push({ pos: pos.array, nor: geo.attributes.normal.array, colors, axes, sizes, runs, n });
  }

  tube(pts, color, radius, px, runAt) {
    let done = 0;
    for (let i = 1; i < pts.length; i += 1) {
      const a = new Vector3(...pts[i - 1]);
      const b = new Vector3(...pts[i]);
      const len = a.distanceTo(b);
      const dir = b.clone().sub(a).normalize();
      const start = done;
      const geo = new CylinderGeometry(radius, radius, len, SIDES, 1, true);
      geo.applyQuaternion(new Quaternion().setFromUnitVectors(UP, dir));
      geo.translate(...a.clone().add(b).multiplyScalar(0.5));
      this.add(geo, color, {
        axis: (p) => (p.distanceToSquared(a) < p.distanceToSquared(b) ? a : b),
        radius,
        px,
        run: (q) => runAt(start + q.distanceTo(a)),
      });
      done += len;
      // elbows and rounded ends
      for (const [q, at] of i === 1 ? [[a, 0], [b, done]] : [[b, done]]) {
        const ball = new SphereGeometry(radius, SIDES, 6);
        ball.translate(q.x, q.y, q.z);
        this.add(ball, color, { axis: q, radius, px, run: () => runAt(at) });
      }
    }
  }

  build() {
    const total = this.parts.reduce((s, p) => s + p.n, 0);
    const join = (key, size) => {
      const out = new Float32Array(total * size);
      let at = 0;
      for (const p of this.parts) {
        out.set(p[key], at);
        at += p[key].length;
      }
      return new BufferAttribute(out, size);
    };
    const g = new BufferGeometry();
    g.setAttribute('position', join('pos', 3));
    g.setAttribute('normal', join('nor', 3));
    g.setAttribute('color', join('colors', 3));
    g.setAttribute('aAxis', join('axes', 3));
    g.setAttribute('aSize', join('sizes', 2));
    g.setAttribute('aRun', join('runs', 3));
    g.computeBoundingSphere();
    this.parts = [];
    return g;
  }
}

const YAW = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };
const PX = { cold: 2.6, hot: 2.6, sewer: 4.2, supply: 2.6, return: 2.6, power: 1.7, light: 1.7, feed: 2.4 };
const colorOf = (kind) => COLORS[kind] ?? COLORS.cable;

/** A fixture made of boxes / discs in its own frame: +z looks out of the wall. */
function fixture(b, item, pieces, half, px, run) {
  const centre = new Vector3(...item.at);
  const q = item.face === 'down' ? new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2) : new Quaternion().setFromAxisAngle(UP, YAW[item.face]);
  for (const { geo, at = [0, 0, 0], color } of pieces) {
    geo.translate(...at);
    geo.applyQuaternion(q);
    geo.translate(centre.x, centre.y, centre.z);
    b.add(geo, color, { axis: centre, radius: half, px, run: () => run });
  }
}

const plate = (w, h, d) => new BoxGeometry(w, h, d);
const disc = (r, d) => new CylinderGeometry(r, r, d, 16).rotateX(Math.PI / 2);

/** Adds one item; `far` is the layer's longest distance from its source (for the draw-in effect). */
export function addItem(b, item, far, tint = null) {
  const color = (c) => tint ?? c;
  if (item.type === 'run') {
    const flows = item.layer === 'water' || item.layer === 'heating' ? 1 : 0;
    const L = item.length;
    b.tube(item.pts, color(colorOf(item.kind)), item.radius, PX[item.kind], (s) =>
      item.inward ? [-(item.offset + L - s), (item.offset + L - s) / far, flows] : [item.offset + s, (item.offset + s) / far, flows]
    );
  } else if (item.type === 'radiator') {
    for (const br of item.branches) {
      const L = lengthOf(br.pts);
      b.tube(br.pts, color(COLORS[br.kind]), br.radius, 2.2, (s) => (br.inward ? [-(br.offset + L - s), (br.offset + L - s) / far, 1] : [br.offset + s, (br.offset + s) / far, 1]));
    }
    const at = Math.min(1, item.branches[0].offset / far);
    const [p, q] = item.pts;
    const [y0, y1] = item.heights;
    const n = Math.round(item.width / 0.08);
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.5) / n;
      const c = new Vector3(p[0] + (q[0] - p[0]) * t, (y0 + y1) / 2, p[2] + (q[2] - p[2]) * t);
      const geo = item.alongX ? plate(0.062, y1 - y0, 0.06) : plate(0.06, y1 - y0, 0.062);
      geo.translate(c.x, c.y, c.z);
      b.add(geo, color(COLORS.radiator), { axis: c, radius: 0.03, px: 0, run: () => [0, at, 0] });
    }
    for (const y of [y0 + 0.03, y1 - 0.03]) b.tube([[p[0], y, p[2]], [q[0], y, q[2]]], color(COLORS.radiator), 0.018, 0, () => [0, at, 0]);
  } else if (item.type === 'panel') {
    const [w, h] = item.size;
    const breakers = [-0.07, 0.05].flatMap((y) => [-0.09, -0.045, 0, 0.045, 0.09].map((x) => ({ geo: plate(0.032, 0.07, 0.02), at: [x, y, 0.045], color: color(COLORS.switch) })));
    fixture(b, item, [{ geo: plate(w, h, 0.07), color: color(COLORS.panel) }, { geo: plate(w + 0.03, h + 0.03, 0.03), at: [0, 0, -0.02], color: color(COLORS.cable) }, ...breakers], w / 2, 16, [0, 0, 0]);
  } else if (item.type === 'socket') {
    fixture(b, item, [{ geo: plate(0.085, 0.085, 0.024), at: [0, 0, 0.012], color: color(COLORS.socket) }, { geo: disc(0.028, 0.004), at: [0, 0, 0.026], color: color('#3a2f10') }], 0.0425, 8, [0, item.cable / far, 0]);
  } else if (item.type === 'switch') {
    fixture(b, item, [{ geo: plate(0.085, 0.085, 0.024), at: [0, 0, 0.012], color: color(COLORS.switch) }, { geo: plate(0.05, 0.062, 0.014), at: [0, 0, 0.026], color: color(COLORS.socket) }], 0.0425, 8, [0, item.cable / far, 0]);
  } else if (item.type === 'light') {
    fixture(b, item, [{ geo: disc(0.075, 0.03), at: [0, 0, 0.02], color: color(COLORS.light) }], 0.075, 9, [0, item.cable / far, 0]);
  } else {
    // dimensions: a thin line, with a cross stroke at each wall axis
    const still = () => [0, 0, 0];
    b.tube(item.pts, color('#ffffff'), item.radius, item.type === 'opening' ? 1.8 : 1.6, still);
    if (item.type !== 'size') return;
    for (const p of item.pts) {
      const k = item.side === 'depth' || item.side === 'height' ? 0 : 2;
      const [a, c] = [[...p], [...p]];
      a[k] -= 0.11;
      c[k] += 0.11;
      b.tube([a, c], color('#ffffff'), item.radius, 1.6, still);
    }
  }
}

export const farOf = (items) =>
  Math.max(0.01, ...items.map((i) => (i.type === 'run' ? i.offset + i.length : i.type === 'radiator' ? Math.max(...i.branches.map((b) => b.offset + lengthOf(b.pts))) : i.cable ?? 0)));

/** Shared by every layer: keeps thin lines visible, draws runs in from their source, moves the flow. */
export function systemMaterial(shared, own, params = {}) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, ...params });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aAxis; attribute vec2 aSize; attribute vec3 aRun;
        uniform float uPx; uniform float uGrow; uniform float uPad;
        varying vec3 vRun;`)
      .replace('#include <begin_vertex>', `
        vRun = aRun;
        float depth = max(-(modelViewMatrix * vec4(aAxis, 1.0)).z, 0.05);
        float grow = max(uGrow, (aSize.y + uPad) * 0.5 * uPx * depth / aSize.x);
        vec3 transformed = aAxis + (position - aAxis) * grow;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uFlow; uniform float uReveal; uniform float uGlow;
        varying vec3 vRun;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vRun.y > uReveal) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float wave = fract((vRun.x - uTime * 0.4) / 0.9);
        float drop = smoothstep(0.0, 0.16, wave) * (1.0 - smoothstep(0.16, 0.34, wave)) * vRun.z * uFlow;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), drop * 0.32);
        totalEmissiveRadiance += diffuseColor.rgb * (uGlow + drop * 0.25);`);
  };
  m.customProgramCacheKey = () => 'tour-systems';
  return m;
}
