import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLADDING, CUT_H, EXT_T, ROOMS, SIZE, WALL_H, WALLS } from './floorplan';
import { getMaterials, worldUV } from './materials';

/*
 * The shell: every wall, sill, lintel, glass pane, frame and the bathroom's
 * tile cladding is an axis-aligned box. Boxes are split at CUT_H into a lower
 * and an upper set and merged per material (a handful of draw calls). In
 * "Reja" the upper set is scaled to 0, which reads as walls cut at half
 * height; in "Ichkarida" it grows back to the ceiling.
 *
 * `shell.grow` (0 → 1) is shared with Furniture.jsx, so the ceiling lamps
 * and curtains follow the walls. `shell.xray` (0 → 1) is written by
 * xray/XrayScene.jsx: the walls are see-through then and stand at full
 * height in "Reja" too. `shell.walls` is the height that results.
 */

export const shell = { grow: 0, xray: 0, walls: 0 };

const FRAME = 0.045;

export function wallBoxes() {
  const boxes = []; // { kind, x0, x1, y0, y1, z0, z1 }
  const push = (kind, w, u0, u1, y0, y1, t, offset = 0) => {
    if (u1 - u0 < 1e-3 || y1 - y0 < 1e-3) return;
    const c = w.at + offset;
    if (w.axis === 'x') boxes.push({ kind, x0: u0, x1: u1, y0, y1, z0: c - t / 2, z1: c + t / 2 });
    else boxes.push({ kind, x0: c - t / 2, x1: c + t / 2, y0, y1, z0: u0, z1: u1 });
  };

  for (const w of [...WALLS, ...CLADDING]) {
    const kind = w.kind ?? 'wall';
    const clad = kind === 'clad';
    // Exterior walls running along x reach over the corners.
    const ext = w.t === EXT_T && w.axis === 'x' ? EXT_T / 2 : 0;
    let cursor = w.from - ext;
    const openings = [...w.openings].sort((a, b) => a.from - b.from);
    for (const o of openings) {
      push(kind, w, cursor, o.from, 0, WALL_H, w.t);
      push(kind, w, o.from, o.to, 0, o.bottom, w.t);
      push(kind, w, o.from, o.to, o.top, WALL_H, w.t);
      if (o.kind === 'window' && !clad) {
        push('glass', w, o.from, o.to, o.bottom, o.top, 0.02);
        const d = w.t * 0.55;
        push('frame', w, o.from, o.to, o.bottom, o.bottom + FRAME, d);
        push('frame', w, o.from, o.to, o.top - FRAME, o.top, d);
        push('frame', w, o.from, o.from + FRAME, o.bottom, o.top, d);
        push('frame', w, o.to - FRAME, o.to, o.bottom, o.top, d);
        if (o.to - o.from > 1.5) {
          const mid = (o.from + o.to) / 2;
          push('frame', w, mid - FRAME / 2, mid + FRAME / 2, o.bottom, o.top, d);
        }
      }
      if (o.kind === 'front') push('door', w, o.from, o.to, 0, o.top, 0.06, -w.t / 2 + 0.05);
      cursor = o.to;
    }
    push(kind, w, cursor, w.to + ext, 0, WALL_H, w.t);
  }
  return boxes;
}

const UV_METRES = { wall: 'wall', clad: 'tileWall', door: 'door' };

function toGeometry(b, yBase, mats) {
  const g = new BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
  g.translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
  const key = UV_METRES[b.kind];
  if (key) worldUV(g, mats[key].userData.metres); // UVs in world metres, before the lift
  g.translate(0, -yBase, 0);
  return g;
}

function buildShell(mats) {
  const lower = {};
  const upper = {};
  const add = (set, kind, geo) => (set[kind] ??= []).push(geo);

  for (const b of wallBoxes()) {
    if (b.y0 < CUT_H) {
      add(lower, b.kind, toGeometry({ ...b, y1: Math.min(b.y1, CUT_H) }, 0, mats));
      // Dark cap where a wall is cut, so the plan reads like a drawing (hidden in "Ichkarida").
      if ((b.kind === 'wall' || b.kind === 'clad') && b.y1 > CUT_H) add(lower, 'cap', toGeometry({ ...b, kind: 'cap', y0: CUT_H, y1: CUT_H + 0.012 }, 0, mats));
    }
    if (b.y1 > CUT_H) add(upper, b.kind, toGeometry({ ...b, y0: Math.max(b.y0, CUT_H) }, CUT_H, mats));
  }
  const merge = (set) => Object.fromEntries(Object.entries(set).map(([k, list]) => [k, mergeGeometries(list)]));
  return { lower: merge(lower), upper: merge(upper) };
}

const stop = (e) => e.stopPropagation();

/*
 * Draw order (renderOrder) of the solid parts: furniture 0, walls 1, floors and
 * ceiling 2, what lies under them 3. Whatever is hidden behind something already drawn
 * costs nothing, so the big surfaces go last. The glass keeps its own place.
 */
const SHELL_ORDER = { wall: 1, clad: 1, door: 1 };
const SHELL_MATERIAL = { wall: 'wall', clad: 'tileWall', glass: 'glass', frame: 'frame', door: 'door' };

function ShellSet({ set, mats }) {
  return Object.entries(SHELL_MATERIAL).map(
    ([kind, mat]) =>
      set[kind] && (
        <mesh
          key={kind}
          geometry={set[kind]}
          material={mats[mat]}
          userData={{ xray: { glass: 'keep', frame: 'frame' }[kind] ?? 'wall' }}
          renderOrder={SHELL_ORDER[kind] ?? 0}
          castShadow={kind !== 'glass'}
          receiveShadow={kind !== 'glass'}
          onClick={kind === 'frame' ? undefined : stop}
        />
      )
  );
}

export default function Apartment({ inside, onRoomClick, onRoomHover }) {
  const mats = getMaterials();
  const geo = useMemo(() => buildShell(mats), [mats]);
  const upperRef = useRef();
  const ceilingRef = useRef();
  const capRef = useRef();
  const groundRef = useRef();
  const grow = useRef(inside ? 1 : 0);

  const floors = useMemo(
    () =>
      ROOMS.map((r) => {
        const [x1, z1, x2, z2] = r.rect;
        const mat = mats[r.floor];
        const g = new PlaneGeometry(x2 - x1, z2 - z1);
        g.rotateX(-Math.PI / 2);
        g.translate((x1 + x2) / 2, 0.001, (z1 + z2) / 2);
        worldUV(g, mat.userData.metres);
        return { room: r, geometry: g, mat };
      }),
    [mats]
  );

  const ceiling = useMemo(() => {
    const g = new PlaneGeometry(SIZE.w, SIZE.d);
    g.rotateX(Math.PI / 2);
    g.translate(SIZE.w / 2, WALL_H, SIZE.d / 2);
    worldUV(g, mats.ceiling.userData.metres);
    g.translate(0, -CUT_H, 0);
    return g;
  }, [mats]);

  useFrame((_, dt) => {
    const target = inside ? 1 : 0;
    // Walls rise a little slower than they fall, so the camera is inside first.
    const speed = inside ? 1.6 : 3.2;
    grow.current += Math.sign(target - grow.current) * Math.min(Math.abs(target - grow.current), dt * speed);
    const g = grow.current;
    const eased = g * g * (3 - 2 * g);
    shell.grow = eased;
    shell.inside = inside;
    shell.walls = Math.max(eased, shell.xray);
    if (upperRef.current) {
      upperRef.current.visible = shell.walls > 0.001;
      upperRef.current.scale.y = Math.max(shell.walls, 0.001);
    }
    if (ceilingRef.current) ceilingRef.current.visible = inside && g > 0.97;
    if (capRef.current) capRef.current.visible = g < 0.5 && shell.xray < 0.02;
    if (groundRef.current) groundRef.current.visible = g < 0.5;
  });

  const click = (room) => (e) => {
    if (e.delta > 6) return; // it was a drag
    e.stopPropagation();
    onRoomClick?.(room.id);
  };

  return (
    <group>
      {/* ground and slab: only in "Reja" — inside, the windows look out at the panorama */}
      <group ref={groundRef} userData={{ xray: 'keep' }}>
        <mesh rotation-x={-Math.PI / 2} position={[SIZE.w / 2, -0.32, SIZE.d / 2]} material={mats.ground} renderOrder={3} receiveShadow>
          <planeGeometry args={[80, 80]} />
        </mesh>
      </group>
      <mesh position={[SIZE.w / 2, -0.16, SIZE.d / 2]} material={mats.slab} renderOrder={3} receiveShadow userData={{ xray: 'keep' }}>
        <boxGeometry args={[SIZE.w + 0.6, 0.3, SIZE.d + 0.6]} />
      </mesh>

      {/* floors */}
      {floors.map((f) => (
        <mesh
          key={f.room.id}
          geometry={f.geometry}
          material={f.mat}
          renderOrder={2}
          receiveShadow
          userData={{ xray: 'keep' }}
          onClick={click(f.room)}
          onPointerOver={(e) => {
            e.stopPropagation();
            onRoomHover?.(f.room.id);
          }}
          onPointerOut={() => onRoomHover?.(null)}
        />
      ))}

      {/* lower walls (always) */}
      <group>
        <ShellSet set={geo.lower} mats={mats} />
        {geo.lower.cap && <mesh ref={capRef} geometry={geo.lower.cap} material={mats.cap} visible={!inside} userData={{ xray: 'keep' }} />}
      </group>

      {/* upper walls + ceiling (grow in "Ichkarida") */}
      <group ref={upperRef} position-y={CUT_H} scale-y={inside ? 1 : 0.001} visible={inside}>
        <ShellSet set={geo.upper} mats={mats} />
        <group ref={ceilingRef} visible={inside} userData={{ xray: 'keep' }}>
          <mesh geometry={ceiling} material={mats.ceiling} renderOrder={2} castShadow receiveShadow />
        </group>
      </group>
    </group>
  );
}
