import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CUT_H, EXT_T, ROOMS, SIZE, WALL_H, WALLS, roomCenter } from './floorplan';
import { getMaterials } from './materials';

/*
 * The shell: every wall, sill, lintel, glass pane and frame is an
 * axis-aligned box. Boxes are split at CUT_H into a lower and an upper set
 * and merged per material (a handful of draw calls). In "Reja" the upper set
 * is scaled to 0, which reads as walls cut at half height; in "Ichkarida" it
 * grows back to the ceiling.
 */

const FRAME = 0.045;

function wallBoxes() {
  const boxes = []; // { kind, x0, x1, y0, y1, z0, z1 }
  const push = (kind, w, u0, u1, y0, y1, t, offset = 0) => {
    if (u1 - u0 < 1e-3 || y1 - y0 < 1e-3) return;
    const c = w.at + offset;
    if (w.axis === 'x') boxes.push({ kind, x0: u0, x1: u1, y0, y1, z0: c - t / 2, z1: c + t / 2 });
    else boxes.push({ kind, x0: c - t / 2, x1: c + t / 2, y0, y1, z0: u0, z1: u1 });
  };

  for (const w of WALLS) {
    // Exterior walls running along x reach over the corners.
    const ext = w.t === EXT_T && w.axis === 'x' ? EXT_T / 2 : 0;
    let cursor = w.from - ext;
    const openings = [...w.openings].sort((a, b) => a.from - b.from);
    for (const o of openings) {
      push('wall', w, cursor, o.from, 0, WALL_H, w.t);
      push('wall', w, o.from, o.to, 0, o.bottom, w.t);
      push('wall', w, o.from, o.to, o.top, WALL_H, w.t);
      if (o.kind === 'window') {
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
    push('wall', w, cursor, w.to + ext, 0, WALL_H, w.t);
  }
  return boxes;
}

function toGeometry(b, yBase) {
  const g = new BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
  g.translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2 - yBase, (b.z0 + b.z1) / 2);
  return g;
}

function buildShell() {
  const lower = {};
  const upper = {};
  const add = (set, kind, geo) => (set[kind] ??= []).push(geo);

  for (const b of wallBoxes()) {
    if (b.y0 < CUT_H) {
      const part = { ...b, y1: Math.min(b.y1, CUT_H) };
      add(lower, b.kind, toGeometry(part, 0));
      // Dark cap where a wall is cut, so the plan reads like a drawing.
      if (b.kind === 'wall' && b.y1 > CUT_H) add(lower, 'cap', toGeometry({ ...b, y0: CUT_H, y1: CUT_H + 0.012 }, 0));
      // (caps are hidden in "Ichkarida", see capRef)
    }
    if (b.y1 > CUT_H) add(upper, b.kind, toGeometry({ ...b, y0: Math.max(b.y0, CUT_H) }, CUT_H));
  }
  const merge = (set) => Object.fromEntries(Object.entries(set).map(([k, list]) => [k, mergeGeometries(list)]));
  return { lower: merge(lower), upper: merge(upper) };
}

const stop = (e) => e.stopPropagation();

export default function Apartment({ inside, onRoomClick, onRoomHover }) {
  const mats = getMaterials();
  const shell = useMemo(buildShell, []);
  const upperRef = useRef();
  const ceilingRef = useRef();
  const capRef = useRef();
  const grow = useRef(inside ? 1 : 0);

  const floors = useMemo(
    () =>
      ROOMS.map((r) => {
        const [x1, z1, x2, z2] = r.rect;
        return { room: r, w: x2 - x1, d: z2 - z1, cx: (x1 + x2) / 2, cz: (z1 + z2) / 2, mat: mats.floor(r.floor, x2 - x1, z2 - z1) };
      }),
    [mats]
  );

  useFrame((_, dt) => {
    const target = inside ? 1 : 0;
    // Walls rise a little slower than they fall, so the camera is inside first.
    const speed = inside ? 1.6 : 3.2;
    grow.current += Math.sign(target - grow.current) * Math.min(Math.abs(target - grow.current), dt * speed);
    const g = grow.current;
    const eased = g * g * (3 - 2 * g);
    if (upperRef.current) {
      upperRef.current.visible = g > 0.01;
      upperRef.current.scale.y = Math.max(eased, 0.001);
    }
    if (ceilingRef.current) ceilingRef.current.visible = inside && g > 0.97;
    if (capRef.current) capRef.current.visible = g < 0.5;
  });

  const click = (room) => (e) => {
    if (e.delta > 6) return; // it was a drag
    e.stopPropagation();
    onRoomClick?.(room.id);
  };

  return (
    <group>
      {/* ground and slab */}
      <mesh rotation-x={-Math.PI / 2} position={[SIZE.w / 2, -0.32, SIZE.d / 2]} material={mats.ground}>
        <planeGeometry args={[80, 80]} />
      </mesh>
      <mesh position={[SIZE.w / 2, -0.16, SIZE.d / 2]} material={mats.slab}>
        <boxGeometry args={[SIZE.w + 0.6, 0.3, SIZE.d + 0.6]} />
      </mesh>

      {/* floors */}
      {floors.map((f) => (
        <mesh
          key={f.room.id}
          rotation-x={-Math.PI / 2}
          position={[f.cx, 0.001, f.cz]}
          material={f.mat}
          onClick={click(f.room)}
          onPointerOver={(e) => {
            e.stopPropagation();
            onRoomHover?.(f.room.id);
          }}
          onPointerOut={() => onRoomHover?.(null)}
        >
          <planeGeometry args={[f.w, f.d]} />
        </mesh>
      ))}

      {/* lower walls (always) */}
      <group>
        {shell.lower.wall && <mesh geometry={shell.lower.wall} material={mats.wall} onClick={stop} />}
        {shell.lower.cap && <mesh ref={capRef} geometry={shell.lower.cap} material={mats.cap} visible={!inside} />}
        {shell.lower.glass && <mesh geometry={shell.lower.glass} material={mats.glass} onClick={stop} />}
        {shell.lower.frame && <mesh geometry={shell.lower.frame} material={mats.frame} />}
        {shell.lower.door && <mesh geometry={shell.lower.door} material={mats.door} onClick={stop} />}
      </group>

      {/* upper walls + ceiling (grow in "Ichkarida") */}
      <group ref={upperRef} position-y={CUT_H} scale-y={inside ? 1 : 0.001} visible={inside}>
        {shell.upper.wall && <mesh geometry={shell.upper.wall} material={mats.wall} onClick={stop} />}
        {shell.upper.glass && <mesh geometry={shell.upper.glass} material={mats.glass} onClick={stop} />}
        {shell.upper.frame && <mesh geometry={shell.upper.frame} material={mats.frame} />}
        {shell.upper.door && <mesh geometry={shell.upper.door} material={mats.door} onClick={stop} />}
        <group ref={ceilingRef} visible={inside}>
          <mesh rotation-x={Math.PI / 2} position={[SIZE.w / 2, WALL_H - CUT_H, SIZE.d / 2]} material={mats.ceiling}>
            <planeGeometry args={[SIZE.w, SIZE.d]} />
          </mesh>
          {ROOMS.map((r) => {
            const [cx, cz] = roomCenter(r);
            return (
              <mesh key={r.id} position={[cx, WALL_H - CUT_H - 0.015, cz]} material={mats.lightDisc}>
                <cylinderGeometry args={[r.id === 'hall' ? 0.14 : 0.24, r.id === 'hall' ? 0.14 : 0.24, 0.025, 32]} />
              </mesh>
            );
          })}
        </group>
      </group>

      {/* kitchen island worktop */}
      <mesh position={[9.0, 0.915, 2.72]} material={mats.stoneTop}>
        <boxGeometry args={[1.95, 0.04, 0.95]} />
      </mesh>
    </group>
  );
}
