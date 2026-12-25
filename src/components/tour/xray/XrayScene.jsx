import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BackSide, Color, MathUtils, Vector3 } from 'three';
import { shell } from '../Apartment';
import { COLORS, ITEMS, LAYERS, itemById, metres } from './model';
import { Builder, addItem, farOf, systemMaterial } from './geometry';
import { createGhosts } from './ghosts';

/*
 * "Texnik ko'rinish": the flat fades to glass, the pipes, cables and
 * dimensions of systems.json appear. A chunk of its own, mounted only while
 * the mode is on (or fading out). `flat` is the group with the shell and
 * the furniture; `labels` the DOM layer that holds the dimension texts.
 */

const FADE = 1.5; // 1 / seconds
const byLayer = Object.fromEntries(LAYERS.map((l) => [l, ITEMS.filter((i) => i.layer === l)]));
const far = Object.fromEntries(LAYERS.map((l) => [l, farOf(byLayer[l])]));
/** Haze over the panorama: through glass walls the city would drown the pipes. */
const VEIL = { day: new Color('#d9d6cf'), night: new Color('#0c0f15'), opacity: 0.78 };
const ease = (t) => t * t * (3 - 2 * t);
const towards = (v, target, step) => v + Math.sign(target - v) * Math.min(Math.abs(target - v), step);

const geometries = {}; // built once per layer, on first use
function layerGeometry(layer) {
  if (!geometries[layer]) {
    const b = new Builder();
    for (const item of byLayer[layer]) addItem(b, item, far[layer]);
    geometries[layer] = b.build();
  }
  return geometries[layer];
}

const ownUniforms = (extra = {}) => ({ uReveal: { value: 0 }, uGrow: { value: 1 }, uPad: { value: 0 }, uGlow: { value: 0.3 }, ...extra });

/* --------------------------------------------------------------- picking */

const v0 = new Vector3();
const v1 = new Vector3();
const onRay = new Vector3();
const onRun = new Vector3();

/** The run or fixture nearest to the pointer, measured in screen pixels so that thin pipes are easy to hit. */
function nearest(raycaster, layers, room, pxAt, reach) {
  let best = null;
  for (const item of ITEMS) {
    if (!layers[item.layer]) continue;
    const pts = item.pts ?? [item.at, item.at];
    for (let i = 1; i < pts.length; i += 1) {
      v0.set(...pts[i - 1]);
      v1.set(...pts[i]);
      let gap;
      if (item.pts) gap = Math.sqrt(raycaster.ray.distanceSqToSegment(v0, v1, onRay, onRun));
      else {
        raycaster.ray.closestPointToPoint(v0, onRay);
        onRun.copy(v0);
        gap = onRay.distanceTo(v0);
      }
      const depth = onRay.distanceTo(raycaster.ray.origin);
      if (depth < 0.15) continue;
      const size = item.type === 'panel' ? 0.17 : item.type === 'radiator' ? item.radius : (item.radius ?? 0.05);
      const px = Math.max(0, gap - size) / (pxAt * depth);
      if (px > reach) continue;
      // Fixtures win over the cable they sit on; inside, the visitor's own room wins.
      const score = px + depth * 0.2 - (item.pts ? 0 : 4) + (room && !item.rooms.includes(room) ? reach * 0.7 : 0);
      if (!best || score < best.score) best = { score, item, point: onRun.clone() };
    }
  }
  return best;
}

function Picker({ layers, room, onSelect }) {
  const { camera, size } = useThree();
  const live = useRef();
  live.current = { layers, room, camera, height: size.height };
  const reach = useMemo(() => (window.matchMedia?.('(pointer: coarse)').matches ? 18 : 9), []);
  const raycast = useMemo(
    () =>
      function pick(raycaster, hits) {
        const s = live.current;
        const pxAt = (2 * Math.tan(MathUtils.degToRad(s.camera.fov / 2))) / s.height;
        const hit = nearest(raycaster, s.layers, s.room, pxAt, reach);
        // Reported as the closest hit: walls and floors in front do not swallow the click.
        if (hit) hits.push({ distance: 0.001, point: hit.point, object: this, itemId: hit.item.id });
      },
    [reach]
  );
  const cursor = (on) => (document.body.style.cursor = on ? 'pointer' : '');
  useEffect(() => () => cursor(false), []);
  return (
    <mesh
      raycast={raycast}
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        onSelect(e.itemId);
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        cursor(true);
      }}
      onPointerOut={() => cursor(false)}
    >
      <boxGeometry args={[0.001, 0.001, 0.001]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  );
}

/* ---------------------------------------------------------------- labels */

const between = (a, b, t) => new Vector3(...a.map((v, k) => v + (b[k] - v) * t));

// Places a label may take, best first: the top or bottom edge of a door or
// window, the middle of a line or further along it.
const LABELLED = byLayer.dims
  .map((item) => {
    const p = item.pts;
    const spots = item.type === 'opening' ? [between(p[1], p[2], 0.5), between(p[3], p[4], 0.5)] : [0.5, 0.3, 0.7, 0.16, 0.84].map((t) => between(p[0], p[1], t));
    return { item, spots, now: 0 };
  })
  .sort((a, b) => a.item.rank - b.item.rank);
// Every ceiling is the same height: from above, one line says it.
const inPlan = (item) => item.side !== 'height' || item.rooms[0] === 'living';

const labelText = (item, unit) =>
  item.type === 'opening' ? `${metres(item.width)} × ${metres(item.height)}` : `${item.side === 'height' ? '↕ ' : ''}${metres(item.length)} ${unit}`;

/** Moves the DOM labels with the camera and hides the ones that would overlap a more important one. */
function useLabels(labels, { visible, inside, room, unit }) {
  const { camera, size } = useThree();
  const last = useRef({ key: '', at: 0, shown: new Set() });
  const p = useMemo(() => new Vector3(), []);
  useEffect(() => {
    const root = labels.current;
    root.replaceChildren(
      ...LABELLED.map(({ item }) => {
        const el = document.createElement('span');
        el.id = item.id;
        el.className = item.type === 'opening' ? 'tour-dim tour-dim--opening' : 'tour-dim';
        el.textContent = labelText(item, unit);
        return el;
      })
    );
    return () => root.replaceChildren();
  }, [labels, unit]);
  useEffect(() => {
    last.current.key = '';
  }, [visible, inside, room, size, unit]);

  useFrame(({ clock }) => {
    const root = labels.current;
    if (!root) return;
    const show = visible && shell.xray > 0.6;
    root.style.opacity = show ? 1 : 0;
    if (!show) return;
    const key = camera.matrixWorldInverse.elements.map((v) => v.toFixed(4)).join() + camera.fov;
    const settled = clock.elapsedTime - last.current.at > 0.2;
    if (key === last.current.key && last.current.settled) return;
    const onScreen = (spot) => {
      p.copy(spot).project(camera);
      if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return null;
      return { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height };
    };
    const candidates = LABELLED.filter(({ item }) => (inside ? item.rooms.includes(room) : inPlan(item)));
    if (settled || key === last.current.key) {
      // Overlaps are sorted out a few times a second: reading sizes is the costly part.
      const taken = [...document.querySelectorAll(inside ? '.tour-panel' : '.tour-panel, .tour-label:not(.is-hidden)')].map((el) => el.getBoundingClientRect());
      const shown = new Set();
      for (const l of candidates) {
        const el = root.children.namedItem(l.item.id);
        const w = el.offsetWidth / 2 + 2;
        const h = el.offsetHeight / 2 + 1;
        // The current place first, so labels do not hop around while the camera turns.
        for (const i of [l.now, ...l.spots.keys()]) {
          const s = onScreen(l.spots[i]);
          if (!s) continue;
          const box = { left: s.x - w, right: s.x + w, top: s.y - h, bottom: s.y + h };
          if (box.left < 0 || box.right > size.width) continue;
          if (taken.some((t) => t.left < box.right && t.right > box.left && t.top < box.bottom && t.bottom > box.top)) continue;
          taken.push(box);
          shown.add(l.item.id);
          l.now = i;
          break;
        }
      }
      last.current.shown = shown;
      last.current.at = clock.elapsedTime;
      last.current.settled = key === last.current.key;
    } else last.current.settled = false;
    last.current.key = key;
    const at = new Map(candidates.map((l) => [l.item.id, onScreen(l.spots[l.now])]));
    for (const el of root.children) {
      const l = at.get(el.id);
      const on = l && last.current.shown.has(el.id);
      el.style.opacity = on ? 1 : 0;
      if (l) el.style.transform = `translate3d(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  });
}

/* ----------------------------------------------------------------- scene */

/*
 * On small screens the panel covers the lower part of the plan: slide the
 * picture up so the flat sits in the free space above it. A view offset, not a
 * camera move, so OrbitControls and the flights know nothing about it.
 */
const TOP_BAR = 116; // px, back button and the switches beside it
const SIDE_PANEL = 276; // px, its right edge
function useLift(panel, active) {
  const { camera, size } = useThree();
  const height = useRef(0);
  const now = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const el = panel?.current;
    if (!el) return undefined;
    const watch = new ResizeObserver(() => (height.current = el.offsetHeight));
    watch.observe(el);
    return () => {
      watch.disconnect();
      camera.clearViewOffset();
    };
  }, [panel, camera]);
  return (step, k) => {
    // Free space is what lies between the top bar and the panel; on a small laptop, to the right of the side panel.
    const wide = size.width >= 1024 && size.height >= 640;
    const want = {
      x: !active ? 0 : wide ? -MathUtils.clamp((1440 - size.width) / 3, 0, SIDE_PANEL / 2) : size.width >= 640 && size.height < 640 ? -60 : 0,
      y: active && !wide ? Math.max(0, (height.current - Math.min(TOP_BAR, size.height * 0.15)) / 2) : 0,
    };
    for (const a of ['x', 'y']) now.current[a] = Math.abs(want[a] - now.current[a]) < 0.5 ? want[a] : MathUtils.lerp(now.current[a], want[a], step);
    const { x, y } = now.current;
    if (k > 0 && (x || y)) camera.setViewOffset(size.width, size.height, x * k, y * k, size.width, size.height);
    else if (camera.view?.enabled) camera.clearViewOffset();
  };
}

export default function XrayScene({ on, flat, labels, layers, selected, onSelect, unit, inside, room, night, flying, reducedMotion, panel, onGone }) {
  const { gl, scene, camera, size } = useThree();
  const [warm, setWarm] = useState(false);
  const ghosts = useRef(null);
  const x = useRef(0);
  const reveal = useRef(Object.fromEntries(LAYERS.map((l) => [l, 0])));
  const meshes = useRef({});
  const mark = useRef();
  const veil = useRef();

  const shared = useMemo(() => ({ uPx: { value: 0.001 }, uTime: { value: 0 }, uFlow: { value: reducedMotion ? 0 : 1 } }), [reducedMotion]);
  const own = useMemo(() => Object.fromEntries(LAYERS.map((l) => [l, ownUniforms()])), []);
  const materials = useMemo(() => Object.fromEntries(LAYERS.map((l) => [l, systemMaterial(shared, own[l])])), [shared, own]);

  // Layers are built when first shown.
  const [built, setBuilt] = useState(() => LAYERS.filter((l) => layers[l]));
  useEffect(() => {
    setBuilt((b) => (LAYERS.some((l) => layers[l] && !b.includes(l)) ? LAYERS.filter((l) => layers[l] || b.includes(l)) : b));
  }, [layers]);

  useEffect(() => {
    let alive = true;
    const g = createGhosts(flat.current);
    ghosts.current = g;
    g.warm(gl, scene, camera, [{ geometry: layerGeometry(built[0] ?? 'dims'), material: materials[built[0] ?? 'dims'] }])
      .catch(() => {}) // the first frame compiles instead
      .then(() => alive && setWarm(true));
    return () => {
      alive = false;
      g.dispose();
      ghosts.current = null;
      shell.xray = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);

  // The chosen element, drawn thicker on top of itself.
  const markOwn = useMemo(() => ownUniforms({ uReveal: { value: 2 }, uGrow: { value: 1.35 }, uPad: { value: 5 }, uGlow: { value: 0.8 } }), []);
  const markMaterial = useMemo(
    () => systemMaterial({ ...shared, uFlow: { value: 0 } }, markOwn, { transparent: true, opacity: 0.5, depthWrite: false }),
    [shared, markOwn]
  );
  const markGeometry = useMemo(() => {
    if (!selected || !itemById[selected]) return null;
    const b = new Builder();
    addItem(b, itemById[selected], 1e6, '#ffd257');
    return b.build();
  }, [selected]);
  useEffect(() => () => markGeometry?.dispose(), [markGeometry]);
  useEffect(() => () => markMaterial.dispose(), [markMaterial]);

  useEffect(() => {
    materials.dims.color.set(night ? COLORS.dimsNight : COLORS.dims);
  }, [night, materials]);

  const lift = useLift(panel, on && !inside);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const target = on && warm ? 1 : 0;
    const jump = reducedMotion ? 1 : 0;
    x.current = towards(x.current, target, jump || dt * FADE);
    const k = ease(x.current);
    shell.xray = k;
    lift(jump || 1 - Math.exp(-7 * dt), k);
    if (ghosts.current) {
      ghosts.current.wear(k > 0);
      if (k > 0) ghosts.current.update(k);
    }
    shared.uPx.value = (2 * Math.tan(MathUtils.degToRad(camera.fov / 2))) / size.height;
    if (!reducedMotion) shared.uTime.value += dt;
    for (const l of LAYERS) {
      const want = on && warm && layers[l] && x.current > 0.35 ? 1 : 0;
      reveal.current[l] = towards(reveal.current[l], want, jump || dt * (want ? 1.1 : 3));
      own[l].uReveal.value = reveal.current[l] * 1.001;
      own[l].uGlow.value = l === 'dims' ? (night ? 0.7 : 0) : night ? 0.7 : 0.18;
      if (meshes.current[l]) meshes.current[l].visible = reveal.current[l] > 0.001;
    }
    if (veil.current) {
      veil.current.visible = k * shell.grow > 0.01;
      veil.current.material.opacity = VEIL.opacity * k * shell.grow;
      veil.current.material.color.lerp(night ? VEIL.night : VEIL.day, jump || Math.min(1, dt * 4));
    }
    if (mark.current) mark.current.visible = k > 0.5 && reveal.current[itemById[selected].layer] > 0.9;
    if (!on && x.current === 0) onGone();
  });

  useLabels(labels, { visible: on && layers.dims && !flying, inside, room, unit });

  return (
    <>
      <mesh ref={veil} position={[6, 1.4, 5]} renderOrder={-10} visible={false} raycast={() => null}>
        <sphereGeometry args={[60, 24, 12]} />
        <meshBasicMaterial color={night ? VEIL.night : VEIL.day} side={BackSide} transparent opacity={0} depthWrite={false} fog={false} />
      </mesh>
      {built.map((l) => (
        <mesh key={l} ref={(m) => void (meshes.current[l] = m)} geometry={layerGeometry(l)} material={materials[l]} frustumCulled={false} visible={false} dispose={null} raycast={() => null} />
      ))}
      {markGeometry && <mesh ref={mark} geometry={markGeometry} material={markMaterial} frustumCulled={false} renderOrder={5} visible={false} raycast={() => null} />}
      {on && warm && !flying && <Picker layers={layers} room={inside ? room : null} onSelect={onSelect} />}
    </>
  );
}
