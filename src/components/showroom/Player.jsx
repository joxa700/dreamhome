import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import { EYE, collide, walkPath, zoneAt } from './layout';
import { resetKeys } from './rig';

/*
 * First-person walking.
 *  Desktop: pointer lock (the page locks the canvas on "enter"), mouse to
 *  look, WASD / arrows to walk, Shift to walk faster. Esc releases the
 *  mouse (the browser does it); the page shows a "continue" card.
 *  Touch: the page's left joystick writes rig.joy; a drag anywhere else on
 *  the canvas looks around; a short tap on a product picks it.
 * Movement eases in and out; the player is a 0.32 m circle pushed out of
 * the walls, partitions, the till and every piece of furniture.
 * Focus: the nearest product box hit by the view ray within 2.5 m.
 */

const WALK = 2.0; // m/s
const RUN = 3.9;
const FOCUS_DIST = 2.5;
const TAP_DIST = 8;
const MOUSE = 0.0022;
const TOUCH = 0.0058;
const PITCH = 1.25;

const KEYMAP = {
  KeyW: 'f',
  ArrowUp: 'f',
  KeyS: 'b',
  ArrowDown: 'b',
  KeyA: 'l',
  ArrowLeft: 'l',
  KeyD: 'r',
  ArrowRight: 'r',
};

/** Ray (origin o, direction v) against a yawed box; returns the distance or Infinity. */
function rayBox(o, v, b) {
  const c = Math.cos(b.rot);
  const s = Math.sin(b.rot);
  const dx = o.x - b.x;
  const dz = o.z - b.z;
  // into the box frame
  const ox = dx * c - dz * s;
  const oz = dx * s + dz * c;
  const oy = o.y - b.cy;
  const vx = v.x * c - v.z * s;
  const vz = v.x * s + v.z * c;
  const vy = v.y;
  let t0 = 0;
  let t1 = Infinity;
  for (const [oo, vv, half] of [
    [ox, vx, b.w / 2],
    [oy, vy, b.h / 2],
    [oz, vz, b.d / 2],
  ]) {
    if (Math.abs(vv) < 1e-9) {
      if (Math.abs(oo) > half) return Infinity;
      continue;
    }
    let a = (-half - oo) / vv;
    let z = (half - oo) / vv;
    if (a > z) [a, z] = [z, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, z);
    if (t0 > t1) return Infinity;
  }
  return t0;
}

function pick(o, v, targets, maxDist) {
  let best = null;
  let bestT = maxDist;
  for (const b of targets) {
    const t = rayBox(o, v, b);
    if (t < bestT) {
      bestT = t;
      best = b.id;
    }
  }
  return best;
}

/** Shortest signed difference between two angles. */
const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export default function Player({ rig, colliders, targets, reducedMotion, onFocus, onZone, onPick, onArrive }) {
  const { camera, gl } = useThree();
  const focused = useRef(null);
  const zone = useRef(undefined);
  const flight = useRef(null);
  const tmp = useMemo(() => ({ dir: new Vector3(), pos: new Vector3(), tan: new Vector3(), p: { x: 0, z: 0 } }), []);
  const live = useRef({ targets, onPick });
  live.current = { targets, onPick };

  // keyboard
  useEffect(() => {
    const typing = (e) => e.target?.closest?.('input, textarea, select, [contenteditable]');
    const down = (e) => {
      if (!rig.enabled || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Shift') rig.keys.run = true;
      const k = KEYMAP[e.code];
      if (!k) return;
      rig.keys[k] = 1;
      e.preventDefault();
    };
    const up = (e) => {
      if (e.key === 'Shift') rig.keys.run = false;
      const k = KEYMAP[e.code];
      if (k) rig.keys[k] = 0;
    };
    const blur = () => resetKeys(rig);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [rig]);

  // mouse (pointer lock) and touch look, taps and clicks
  useEffect(() => {
    const el = gl.domElement;
    const locked = () => document.pointerLockElement === el;
    const drags = new Map();

    const mouse = (e) => {
      if (!locked() || !rig.enabled || flight.current) return;
      rig.yaw -= e.movementX * MOUSE;
      rig.pitch = MathUtils.clamp(rig.pitch - e.movementY * MOUSE, -PITCH, PITCH);
    };
    const down = (e) => {
      if (!rig.enabled) return;
      if (locked()) {
        // a click while walking inspects what is in focus
        if (e.button === 0 && focused.current) live.current.onPick(focused.current);
        return;
      }
      drags.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e) => {
      const d = drags.get(e.pointerId);
      if (!d || !rig.enabled || flight.current) return;
      rig.yaw -= (e.clientX - d.x) * TOUCH;
      rig.pitch = MathUtils.clamp(rig.pitch - (e.clientY - d.y) * TOUCH, -PITCH, PITCH);
      d.x = e.clientX;
      d.y = e.clientY;
    };
    const up = (e) => {
      const d = drags.get(e.pointerId);
      drags.delete(e.pointerId);
      if (!d || !rig.enabled) return;
      const moved = Math.hypot(e.clientX - d.x0, e.clientY - d.y0);
      if (moved > 10 || performance.now() - d.t0 > 400) return;
      // a tap: which product is under the finger?
      const r = el.getBoundingClientRect();
      tmp.dir
        .set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1, 0.5)
        .unproject(camera)
        .sub(camera.position)
        .normalize();
      const id = pick(camera.position, tmp.dir, live.current.targets, TAP_DIST);
      if (id) live.current.onPick(id);
    };
    const cancel = (e) => drags.delete(e.pointerId);

    document.addEventListener('mousemove', mouse);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    return () => {
      document.removeEventListener('mousemove', mouse);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
    };
  }, [gl, camera, rig, tmp]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);

    // a requested walk to a product (search): through the aisle, then turn to it
    if (rig.goTo) {
      const to = rig.goTo;
      rig.goTo = null;
      const pts = walkPath(rig, to).map(([x, z]) => new Vector3(x, 0, z));
      if (pts.length < 2) pts.push(pts[0].clone().add(new Vector3(0.001, 0, 0)));
      const curve = new CatmullRomCurve3(pts, false, 'centripetal', 0.3);
      const len = curve.getLength();
      flight.current = {
        curve,
        dur: reducedMotion ? 0.001 : MathUtils.clamp(len / 4.2, 0.7, 3.6),
        t: 0,
        yaw0: rig.yaw,
        pitch0: rig.pitch,
        to,
      };
      rig.vx = 0;
      rig.vz = 0;
      rig.walking = true;
    }

    const f = flight.current;
    if (f) {
      f.t = Math.min(1, f.t + dt / f.dur);
      const e = easeInOut(f.t);
      f.curve.getPointAt(e, tmp.pos);
      rig.x = tmp.pos.x;
      rig.z = tmp.pos.z;
      // look along the way, then settle on the product
      f.curve.getTangentAt(Math.min(e + 0.02, 1), tmp.tan);
      const along = Math.atan2(-tmp.tan.x, -tmp.tan.z);
      const k1 = MathUtils.smoothstep(f.t, 0, 0.25);
      const k2 = MathUtils.smoothstep(f.t, 0.6, 1);
      const mid = f.yaw0 + angleDelta(f.yaw0, along) * k1;
      rig.yaw = mid + angleDelta(mid, f.to.yaw) * k2;
      rig.pitch = MathUtils.lerp(MathUtils.lerp(f.pitch0, -0.05, k1), f.to.pitch, k2);
      if (f.t >= 1) {
        flight.current = null;
        rig.yaw = f.to.yaw;
        rig.walking = false;
        onArrive?.();
      }
    } else if (rig.enabled) {
      const K = rig.keys;
      let fwd = K.f - K.b + rig.joy.y;
      let side = K.r - K.l + rig.joy.x;
      const mag = Math.hypot(fwd, side);
      if (mag > 1) {
        fwd /= mag;
        side /= mag;
      }
      const speed = K.run ? RUN : WALK;
      const sy = Math.sin(rig.yaw);
      const cy = Math.cos(rig.yaw);
      const wx = (-sy * fwd + cy * side) * speed;
      const wz = (-cy * fwd - sy * side) * speed;
      const a = 1 - Math.exp(-dt * (mag > 0.01 ? 7 : 10));
      rig.vx += (wx - rig.vx) * a;
      rig.vz += (wz - rig.vz) * a;
      if (Math.abs(rig.vx) + Math.abs(rig.vz) > 1e-4) {
        tmp.p.x = rig.x + rig.vx * dt;
        tmp.p.z = rig.z + rig.vz * dt;
        collide(tmp.p, colliders);
        rig.x = tmp.p.x;
        rig.z = tmp.p.z;
      }
    } else {
      rig.vx = 0;
      rig.vz = 0;
    }

    camera.position.set(rig.x, EYE, rig.z);
    camera.rotation.set(rig.pitch, rig.yaw, 0, 'YXZ');
    camera.updateMatrixWorld();

    // what is in focus
    camera.getWorldDirection(tmp.dir);
    const id = f ? null : pick(camera.position, tmp.dir, targets, FOCUS_DIST);
    if (id !== focused.current) {
      focused.current = id;
      onFocus(id);
    }
    const zn = zoneAt(rig.x, rig.z);
    if (zn !== zone.current) {
      zone.current = zn;
      onZone(zn);
    }
  });

  return null;
}
