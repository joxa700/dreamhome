import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, MeshStandardMaterial, Object3D, Quaternion, SRGBColorSpace, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getMaterials, pbr, worldUV } from '../tour/materials';
import {
  CLERESTORY,
  DOOR,
  HALL,
  PARTITION_H,
  PARTITION_T,
  PARTITIONS,
  SIDE_WINDOW,
  TILL,
  WALL_T,
  ZONE_IDS,
  ZONES,
} from './layout';

/*
 * The showroom hall: microcement floor, white plaster walls, a clerestory
 * band of glass along the north and south walls and full-height glass at
 * both ends of the aisle, black track lights, low partitions between the
 * vignettes, rugs, accent walls, hanging zone signs and the smart-till
 * counter by the door. Static boxes are merged per material into a handful
 * of draw calls; UVs are in world metres (worldUV), so textures keep their
 * real scale.
 */

const { w: W, d: D, h: H } = HALL;
const T = WALL_T;

/** Hall materials; shared texture sets come from the tour (materials.js). */
let cache = null;
export function hallMaterials() {
  if (cache) return cache;
  const tour = getMaterials();
  cache = {
    floor: pbr('plaster', { color: '#a8a39a', roughness: 0.5, normalScale: 0.15, aoMapIntensity: 0.5, envMapIntensity: 1.1 }),
    wall: pbr('plaster', {
      color: '#f5f2ec',
      roughness: 1,
      normalScale: 0.3,
      aoMapIntensity: 0.4,
      emissive: new Color('#f7f1e6'),
      emissiveIntensity: 0.05,
    }),
    ceiling: pbr('plaster', {
      color: '#f8f6f2',
      roughness: 1,
      normalScale: 0.2,
      aoMapIntensity: 0.3,
      side: DoubleSide,
      emissive: new Color('#fbf5ea'),
      emissiveIntensity: 0.42,
    }),
    partition: tour.lacquer,
    cap: pbr('lightOak', { color: '#ffffff', roughness: 0.85, normalScale: 0.4 }),
    stage: pbr('walnut', { color: '#f2e6da', roughness: 0.85, normalScale: 0.5 }),
    frame: tour.frame,
    glass: tour.glass,
    track: tour.blackMetal,
    lens: new MeshStandardMaterial({ color: '#fff7ea', emissive: new Color('#ffe6c2'), emissiveIntensity: 2.2, roughness: 0.4 }),
    plinth: new MeshStandardMaterial({ color: '#f1ede6', roughness: 0.42 }),
    plinthEmpty: new MeshStandardMaterial({ color: '#ebe5da', roughness: 0.6 }),
    brass: tour.brass,
    screen: tour.screen,
    accents: Object.fromEntries(
      ZONE_IDS.map((id) => [id, pbr('plaster', { color: ZONES[id].accent, roughness: 1, normalScale: 0.4, aoMapIntensity: 0.4 })])
    ),
    rugs: Object.fromEntries(
      ZONE_IDS.filter((id) => ZONES[id].rug.color).map((id) => [
        id,
        pbr('carpet', { color: ZONES[id].rug.color, roughness: 1, normalScale: 1 }),
      ])
    ),
  };
  return cache;
}

/** An axis-aligned (or yawed) box as world-space geometry. */
function box(x0, x1, y0, y1, z0, z1, rotY = 0) {
  const g = new BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  if (rotY) g.rotateY(rotY);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
const merge = (list, metres) => {
  const g = mergeGeometries(list, false);
  list.forEach((p) => p.dispose());
  return metres ? worldUV(g, metres) : g;
};

/* ------------------------------------------------------------- the shell */

function shellGeometry() {
  const [b0, b1] = CLERESTORY;
  const wall = [];
  // north wall: solid below the band, steel-framed glass band, a lintel above
  wall.push(box(-T, W + T, 0, b0, -T, 0), box(-T, W + T, b1, H, -T, 0));
  // south wall: the same band, and the door opening below it
  wall.push(box(-T, DOOR.x0, 0, b0, D, D + T), box(DOOR.x1, W + T, 0, b0, D, D + T));
  wall.push(box(DOOR.x0, DOOR.x1, DOOR.h, b0, D, D + T), box(-T, W + T, b1, H, D, D + T));
  // west / east walls with full-height glass at the aisle ends
  for (const [x0, x1] of [
    [-T, 0],
    [W, W + T],
  ]) {
    wall.push(box(x0, x1, 0, H, 0, SIDE_WINDOW.z0), box(x0, x1, 0, H, SIDE_WINDOW.z1, D));
    wall.push(box(x0, x1, b1, H, SIDE_WINDOW.z0, SIDE_WINDOW.z1), box(x0, x1, 0, 0.06, SIDE_WINDOW.z0, SIDE_WINDOW.z1));
  }

  // black steel window frames
  const frame = [];
  for (const z of [-T / 2, D + T / 2]) {
    frame.push(box(0, W, b0 - 0.05, b0, z - 0.06, z + 0.06), box(0, W, b1, b1 + 0.05, z - 0.06, z + 0.06));
    for (let x = 0; x <= W + 1e-6; x += 1.5) frame.push(box(x - 0.03, x + 0.03, b0, b1, z - 0.05, z + 0.05));
  }
  for (const x of [-T / 2, W + T / 2]) {
    const zm = (SIDE_WINDOW.z0 + SIDE_WINDOW.z1) / 2;
    for (const z of [SIDE_WINDOW.z0, zm, SIDE_WINDOW.z1]) frame.push(box(x - 0.05, x + 0.05, 0.06, b1, z - 0.04, z + 0.04));
    frame.push(box(x - 0.06, x + 0.06, 2.6, 2.66, SIDE_WINDOW.z0, SIDE_WINDOW.z1));
  }
  // the entrance: a steel frame with a glass double door
  const dz = D + T / 2;
  frame.push(box(DOOR.x0 - 0.06, DOOR.x0, 0, DOOR.h, dz - 0.08, dz + 0.08), box(DOOR.x1, DOOR.x1 + 0.06, 0, DOOR.h, dz - 0.08, dz + 0.08));
  frame.push(box(DOOR.x0, DOOR.x1, DOOR.h - 0.06, DOOR.h, dz - 0.08, dz + 0.08));
  const mid = (DOOR.x0 + DOOR.x1) / 2;
  frame.push(box(mid - 0.03, mid + 0.03, 0, DOOR.h, dz - 0.05, dz + 0.05));
  // door pulls
  frame.push(box(mid - 0.16, mid - 0.13, 0.8, 1.6, dz - 0.12, dz - 0.06), box(mid + 0.13, mid + 0.16, 0.8, 1.6, dz - 0.12, dz - 0.06));

  // glass panes
  const glass = [];
  for (const z of [-T / 2, D + T / 2]) glass.push(box(0, W, b0, b1, z - 0.005, z + 0.005));
  for (const x of [-T / 2, W + T / 2]) glass.push(box(x - 0.005, x + 0.005, 0.06, b1, SIDE_WINDOW.z0, SIDE_WINDOW.z1));
  glass.push(box(DOOR.x0, DOOR.x1, 0, DOOR.h - 0.06, dz - 0.005, dz + 0.005));

  // low partitions with an oak cap
  const part = [];
  const cap = [];
  for (const p of PARTITIONS) {
    part.push(box(p.x - PARTITION_T / 2, p.x + PARTITION_T / 2, 0, PARTITION_H, p.z0, p.z1));
    cap.push(box(p.x - PARTITION_T / 2 - 0.02, p.x + PARTITION_T / 2 + 0.02, PARTITION_H, PARTITION_H + 0.04, p.z0, p.z1));
  }
  // the till: a lacquered counter with an oak top
  part.push(box(-TILL.w / 2, TILL.w / 2, 0, TILL.h - 0.04, -TILL.d / 2, TILL.d / 2, 0));
  cap.push(box(-TILL.w / 2 - 0.03, TILL.w / 2 + 0.03, TILL.h - 0.04, TILL.h, -TILL.d / 2 - 0.03, TILL.d / 2 + 0.03, 0));
  const tillParts = [part.pop(), cap.pop()];
  for (const g of tillParts) {
    g.rotateY(TILL.rot);
    g.translate(TILL.x, 0, TILL.z);
  }
  part.push(tillParts[0]);
  cap.push(tillParts[1]);

  return {
    floor: worldUV(box(0, W, -0.1, 0, 0, D), 3),
    ceiling: worldUV(box(-T, W + T, H, H + 0.12, -T, D + T), 2.4),
    wall: merge(wall, 2.4),
    frame: merge(frame),
    glass: merge(glass),
    partition: merge(part),
    cap: merge(cap, 1.4),
  };
}

/** Accent walls behind each vignette, the rugs and the decor stage. */
function zoneGeometry() {
  const accents = {};
  const rugs = {};
  let stage = null;
  for (const id of ZONE_IDS) {
    const zn = ZONES[id];
    const z0 = zn.f > 0 ? 0 : D - 0.04;
    accents[id] = worldUV(box(zn.x0 + 0.6, zn.x1 - 0.6, 0.12, 2.55, Math.min(z0, z0 + 0.04), Math.max(z0, z0 + 0.04)), 2.4);
    const r = zn.rug;
    if (r.stage) stage = worldUV(box(r.x - r.w / 2, r.x + r.w / 2, 0, 0.08, r.z - r.d / 2, r.z + r.d / 2), 1.4);
    else rugs[id] = worldUV(box(r.x - r.w / 2, r.x + r.w / 2, 0, 0.012, r.z - r.d / 2, r.z + r.d / 2), 0.7);
  }
  return { accents, rugs, stage };
}

/* ----------------------------------------------------------- track lights */

const RAILS = [4.2, 10, 15.8];
const CANS = [];
for (const z of RAILS) for (let x = 1.5; x < W; x += 2.25) CANS.push([x, z]);

const DOWN = new Vector3(0, -1, 0);

/** Track cans; each one turns to the nearest product (or the island) within reach. `aims`: [[x, y, z]]. */
function TrackLights({ aims = [] }) {
  const mats = hallMaterials();
  const cans = useRef();
  const lenses = useRef();
  const geo = useMemo(
    () => ({
      rails: merge(RAILS.map((z) => box(0.6, W - 0.6, H - 0.06, H - 0.02, z - 0.025, z + 0.025))),
      can: new CylinderGeometry(0.05, 0.05, 0.16, 16).translate(0, -0.08, 0),
      lens: new CylinderGeometry(0.042, 0.042, 0.004, 16).translate(0, -0.162, 0),
    }),
    []
  );
  useLayoutEffect(() => {
    const o = new Object3D();
    const dir = new Vector3();
    const q = new Quaternion();
    CANS.forEach(([x, z], i) => {
      o.position.set(x, H - 0.06, z);
      let best = null;
      let bestD = 4.5;
      for (const a of aims) {
        const d = Math.hypot(a[0] - x, a[2] - z);
        if (d < bestD) [best, bestD] = [a, d];
      }
      if (best) {
        dir.set(best[0] - x, best[1] - (H - 0.06), best[2] - z).normalize();
        o.quaternion.copy(q.setFromUnitVectors(DOWN, dir));
      } else {
        // nothing near: aim alternately a little towards the zones on either side of the rail
        o.rotation.set((i % 2 ? 1 : -1) * 0.35, 0, 0);
      }
      o.updateMatrix();
      cans.current.setMatrixAt(i, o.matrix);
      lenses.current.setMatrixAt(i, o.matrix);
    });
    cans.current.instanceMatrix.needsUpdate = true;
    lenses.current.instanceMatrix.needsUpdate = true;
  }, [aims]);
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);
  return (
    <>
      <mesh geometry={geo.rails} material={mats.track} />
      <instancedMesh ref={cans} args={[geo.can, mats.track, CANS.length]} />
      <instancedMesh ref={lenses} args={[geo.lens, mats.lens, CANS.length]} />
    </>
  );
}

/** One warm spot per vignette: the "track light" that actually lights it (no shadow map). */
function ZoneSpot({ zone }) {
  const target = useMemo(() => {
    const o = new Object3D();
    o.position.set(zone.rug.x, 0, zone.rug.z);
    o.updateMatrixWorld();
    return o;
  }, [zone]);
  return (
    <spotLight
      position={[zone.rug.x, H - 0.25, zone.rug.z + zone.f * 2.2]}
      target={target}
      color="#ffd8ad"
      intensity={25}
      distance={12}
      decay={2}
      angle={0.75}
      penumbra={0.85}
    />
  );
}

/* ---------------------------------------------------------- canvas labels */

const SERIF = '"Playfair Display", Georgia, serif';
const SANS = 'Inter, system-ui, sans-serif';

function drawLabel(canvas, { eyebrow, title, align = 'center' }) {
  const g = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  g.clearRect(0, 0, w, h);
  g.textAlign = align;
  g.textBaseline = 'middle';
  const x = align === 'center' ? w / 2 : 40;
  if (eyebrow) {
    g.fillStyle = '#977a44';
    g.font = `500 ${Math.round(h * 0.13)}px ${SANS}`;
    g.fillText(eyebrow, x, h * 0.3);
  }
  g.fillStyle = '#1f1f1f';
  let size = Math.round(h * (eyebrow ? 0.34 : 0.42));
  g.font = `500 ${size}px ${SERIF}`;
  while (g.measureText(title).width > w * 0.88 && size > 12) {
    size -= 2;
    g.font = `500 ${size}px ${SERIF}`;
  }
  g.fillText(title, x, eyebrow ? h * 0.64 : h / 2);
}

/** A canvas texture with an eyebrow and a serif title; redrawn when fonts arrive. */
export function useLabelTexture(eyebrow, title, width = 1024, height = 280) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [width, height]);
  useEffect(() => {
    let alive = true;
    const draw = () => {
      if (!alive) return;
      drawLabel(tex.image, { eyebrow, title });
      tex.needsUpdate = true;
    };
    draw();
    document.fonts?.ready.then(draw);
    document.fonts?.load(`500 64px ${SERIF}`).then(draw, () => {});
    return () => {
      alive = false;
    };
  }, [tex, eyebrow, title]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** A plaque hanging on two steel cables over the zone's open side. */
function ZoneSign({ zone, eyebrow, title }) {
  const mats = hallMaterials();
  const tex = useLabelTexture(eyebrow, title);
  const { sign } = zone;
  const y = 3.05;
  return (
    <group position={[sign.x, y, sign.z]} rotation-y={sign.rot}>
      <mesh material={mats.plinth} castShadow>
        <boxGeometry args={[2.1, 0.58, 0.04]} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position-z={0.021 * s} rotation-y={s > 0 ? 0 : Math.PI}>
          <planeGeometry args={[2.06, 0.563]} />
          <meshBasicMaterial map={tex} transparent toneMapped={false} />
        </mesh>
      ))}
      {[-0.85, 0.85].map((x) => (
        <mesh key={x} position={[x, (H - y) / 2 + 0.14, 0]} material={mats.track}>
          <cylinderGeometry args={[0.004, 0.004, H - y - 0.29, 6]} />
        </mesh>
      ))}
    </group>
  );
}

/** The phase-3 smart till: a counter, a dark screen and a "coming soon" card. */
function Till({ title, soon }) {
  const mats = hallMaterials();
  const tex = useLabelTexture(soon, title, 768, 300);
  return (
    <group position={[TILL.x, 0, TILL.z]} rotation-y={TILL.rot}>
      {/* the screen, leaning back on a brass stand */}
      <group position={[0.35, TILL.h, -0.1]} rotation-x={-0.35}>
        <mesh position-y={0.2} material={mats.screen} castShadow>
          <boxGeometry args={[0.46, 0.32, 0.02]} />
        </mesh>
        <mesh position={[0, 0.2, 0.011]}>
          <planeGeometry args={[0.42, 0.28]} />
          <meshBasicMaterial color="#20262a" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.02, -0.03]} material={mats.brass}>
          <boxGeometry args={[0.06, 0.08, 0.06]} />
        </mesh>
      </group>
      {/* the card */}
      <group position={[-0.4, TILL.h + 0.17, 0]}>
        <mesh material={mats.plinth} castShadow>
          <boxGeometry args={[0.72, 0.3, 0.02]} />
        </mesh>
        <mesh position-z={0.011}>
          <planeGeometry args={[0.7, 0.273]} />
          <meshBasicMaterial map={tex} transparent toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ hall */

export default function Hall({ zoneTitles, brand, tillTitle, tillSoon, aims }) {
  const mats = hallMaterials();
  const shell = useMemo(shellGeometry, []);
  const zones = useMemo(zoneGeometry, []);
  useEffect(
    () => () => {
      Object.values(shell).forEach((g) => g.dispose());
      Object.values(zones.accents).forEach((g) => g.dispose());
      Object.values(zones.rugs).forEach((g) => g.dispose());
      zones.stage?.dispose();
    },
    [shell, zones]
  );

  return (
    <>
      <mesh geometry={shell.floor} material={mats.floor} receiveShadow />
      <mesh geometry={shell.ceiling} material={mats.ceiling} castShadow />
      <mesh geometry={shell.wall} material={mats.wall} castShadow receiveShadow />
      <mesh geometry={shell.frame} material={mats.frame} castShadow />
      <mesh geometry={shell.glass} material={mats.glass} renderOrder={2} />
      <mesh geometry={shell.partition} material={mats.partition} castShadow receiveShadow />
      <mesh geometry={shell.cap} material={mats.cap} castShadow receiveShadow />

      {ZONE_IDS.map((id) => (
        <mesh key={`a-${id}`} geometry={zones.accents[id]} material={mats.accents[id]} receiveShadow />
      ))}
      {Object.entries(zones.rugs).map(([id, g]) => (
        <mesh key={`r-${id}`} geometry={g} material={mats.rugs[id]} receiveShadow />
      ))}
      {zones.stage && <mesh geometry={zones.stage} material={mats.stage} receiveShadow castShadow />}

      <TrackLights aims={aims} />
      {ZONE_IDS.map((id) => (
        <ZoneSpot key={id} zone={ZONES[id]} />
      ))}
      {ZONE_IDS.map((id) => (
        <ZoneSign key={id} zone={ZONES[id]} eyebrow={brand} title={zoneTitles[id]} />
      ))}
      <Till title={tillTitle} soon={tillSoon} />
    </>
  );
}
