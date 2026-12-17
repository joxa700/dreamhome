import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, OrbitControls, PerformanceMonitor, useProgress } from '@react-three/drei';
import { CatmullRomCurve3, Color, Euler, MathUtils, NeutralToneMapping, Quaternion, Vector3 } from 'three';
import Apartment from './Apartment';
import Furniture, { glowMaterials, preloadFurniture } from './Furniture';
import { getMaterials } from './materials';
import { TourLoader } from './TourLoader';
import { CENTER, CUT_H, EYE_H, ROOMS, doorPath, doorsOf, roomArea, roomById, roomCenter } from './floorplan';

/*
 * The 3D tour scene. Lazy-loaded: three.js and everything in this folder live
 * in their own chunk and never reach the main bundle.
 *
 * Modes: "plan" (dollhouse, OrbitControls) and "inside" (eye level, drag to
 * look around, floor markers to walk between rooms). Camera moves are
 * Catmull-Rom flights; walking between rooms goes through the doorways.
 */

preloadFurniture();

const CENTER_V = new Vector3(...CENTER);
const PLAN_DIR = new Vector3(0, 0.84, 0.55).normalize();
const PLAN_FOV = 42;
const insideFov = (aspect) => (aspect < 0.8 ? 74 : 62);

const smooth = (a, b, x) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function planDistance(aspect) {
  const t = Math.tan(MathUtils.degToRad(PLAN_FOV / 2));
  return MathUtils.clamp(Math.max(7.2 / t, 7.4 / (t * aspect)), 14, 42);
}
const planPosition = (aspect) => CENTER_V.clone().addScaledVector(PLAN_DIR, planDistance(aspect));

/** yaw / pitch for a camera at `from` looking at `to` (Euler order YXZ). */
function aim(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}
const euler = new Euler(0, 0, 0, 'YXZ');
const quatFrom = (yaw, pitch, out = new Quaternion()) => out.setFromEuler(euler.set(pitch, yaw, 0, 'YXZ'));

function roomPose(id) {
  const r = roomById[id];
  const pos = new Vector3(r.view.pos[0], EYE_H, r.view.pos[1]);
  return { pos, ...aim(pos, new Vector3(...r.view.look)) };
}

/* ------------------------------------------------------------------ rig */

function CameraRig({ mode, room, reducedMotion, onFlight }) {
  const { camera, gl, size } = useThree();
  const controls = useRef();
  const flight = useRef(null);
  const at = useRef(null);
  const look = useRef({ yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0 });
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const tmpQ = useMemo(() => new Quaternion(), []);
  const tangent = useMemo(() => new Vector3(), []);
  const aspect = size.width / Math.max(size.height, 1);

  // Where to go when mode / room change.
  useEffect(() => {
    const cur = at.current;
    const fly = (points, q1, fov1, { walk = false, done } = {}) => {
      const pts = points.filter((p, i) => i === 0 || p.distanceTo(points[i - 1]) > 0.05);
      if (pts.length < 2) pts.push(pts[0].clone());
      const curve = new CatmullRomCurve3(pts, false, 'centripetal');
      const len = curve.getLength();
      const dur = reducedMotion ? 0.001 : MathUtils.clamp(len / (walk ? 1.9 : 6), 1.1, walk ? 3.4 : 2.6);
      if (controls.current) controls.current.enabled = false;
      flight.current = { curve, dur, t: 0, q0: camera.quaternion.clone(), q1, fov0: camera.fov, fov1, walk, done };
      onFlight(true);
    };

    if (mode === 'plan') {
      if (cur?.mode === 'plan') return;
      const pos = planPosition(aspect);
      const q1 = new Quaternion();
      const { yaw, pitch } = aim(pos, CENTER_V);
      quatFrom(yaw, pitch, q1);
      const enable = () => {
        if (!controls.current) return;
        controls.current.target.copy(CENTER_V);
        controls.current.enabled = true;
        controls.current.update();
      };
      if (!cur) {
        camera.position.copy(pos);
        camera.quaternion.copy(q1);
        camera.fov = PLAN_FOV;
        camera.updateProjectionMatrix();
        enable();
      } else {
        const p0 = camera.position.clone();
        const lift = new Vector3(p0.x, Math.max(p0.y, 5.5), p0.z);
        fly([p0, lift, pos], q1, PLAN_FOV, { done: enable });
      }
    } else {
      if (cur?.mode === 'inside' && cur.room === room) return;
      const dest = roomPose(room);
      const q1 = quatFrom(dest.yaw, dest.pitch);
      const arrive = () => Object.assign(look.current, { yaw: dest.yaw, pitch: dest.pitch, targetYaw: dest.yaw, targetPitch: dest.pitch });
      const p0 = camera.position.clone();
      if (!cur || cur.mode === 'plan') {
        const above = new Vector3(dest.pos.x, Math.max(4.2, Math.min(p0.y, 7)), dest.pos.z + 1.2);
        fly([p0, above, dest.pos], q1, insideFov(aspect), { done: arrive });
      } else {
        const pts = [p0];
        for (const d of doorPath(cur.room, room)) {
          pts.push(new Vector3(d.spots[d.from][0], EYE_H, d.spots[d.from][1]));
          pts.push(new Vector3(d.at[0], EYE_H, d.at[1]));
          pts.push(new Vector3(d.spots[d.to][0], EYE_H, d.spots[d.to][1]));
        }
        pts.push(dest.pos);
        fly(pts, q1, insideFov(aspect), { walk: true, done: arrive });
      }
    }
    at.current = { mode, room };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, room]);

  // Drag (mouse + touch), pinch / wheel zoom and arrow keys in "Ichkarida".
  useEffect(() => {
    const el = gl.domElement;
    const pointers = new Map();
    let pinch = 0;
    const L = look.current;
    const active = () => modeRef.current === 'inside' && !flight.current;
    const setFov = (fov) => {
      camera.fov = MathUtils.clamp(fov, 40, 85);
      camera.updateProjectionMatrix();
    };

    const down = (e) => {
      if (!active()) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (e) => {
      const p = pointers.get(e.pointerId);
      if (!p || !active()) return;
      if (pointers.size === 1) {
        const k = 0.0045 * (camera.fov / 62);
        L.targetYaw += (e.clientX - p.x) * k;
        L.targetPitch = MathUtils.clamp(L.targetPitch + (e.clientY - p.y) * k, -0.75, 0.6);
      }
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) setFov(camera.fov - (dist - pinch) * 0.08);
        pinch = dist;
      }
    };
    const up = (e) => {
      pointers.delete(e.pointerId);
      pinch = 0;
    };
    const wheel = (e) => {
      if (!active()) return;
      e.preventDefault();
      setFov(camera.fov + e.deltaY * 0.03);
    };
    const key = (e) => {
      if (!active() || e.target.closest?.('input, textarea')) return;
      const step = 0.12;
      if (e.key === 'ArrowLeft') L.targetYaw += step;
      else if (e.key === 'ArrowRight') L.targetYaw -= step;
      else if (e.key === 'ArrowUp') L.targetPitch = Math.min(L.targetPitch + step, 0.6);
      else if (e.key === 'ArrowDown') L.targetPitch = Math.max(L.targetPitch - step, -0.75);
      else return;
      e.preventDefault();
    };

    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', key);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', key);
    };
  }, [gl, camera]);

  useFrame((_, dt) => {
    const f = flight.current;
    if (f) {
      f.t = Math.min(1, f.t + dt / f.dur);
      const e = easeInOut(f.t);
      f.curve.getPointAt(e, camera.position);
      if (f.walk) {
        // Look where you walk, then turn to the room's best view.
        f.curve.getTangentAt(Math.min(e + 0.02, 1), tangent);
        quatFrom(Math.atan2(-tangent.x, -tangent.z), -0.05, tmpQ);
        camera.quaternion.copy(f.q0).slerp(tmpQ, smooth(0, 0.25, f.t)).slerp(f.q1, smooth(0.65, 1, f.t));
      } else {
        camera.quaternion.slerpQuaternions(f.q0, f.q1, e);
      }
      camera.fov = MathUtils.lerp(f.fov0, f.fov1, e);
      camera.updateProjectionMatrix();
      if (f.t >= 1) {
        flight.current = null;
        f.done?.();
        onFlight(false);
      }
      return;
    }
    if (modeRef.current === 'inside') {
      const L = look.current;
      const k = 1 - Math.exp(-dt * 9);
      L.yaw += (L.targetYaw - L.yaw) * k;
      L.pitch += (L.targetPitch - L.pitch) * k;
      quatFrom(L.yaw, L.pitch, camera.quaternion);
    }
  });

  return (
    <OrbitControls
      ref={controls}
      enabled={false}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.6}
      minDistance={7}
      maxDistance={planDistance(aspect) * 1.35}
      minPolarAngle={0.12}
      maxPolarAngle={1.18}
    />
  );
}

/* --------------------------------------------------------------- lights */

const DAY = {
  bg: new Color('#e6e0d5'),
  sky: new Color('#fffaf0'),
  ground: new Color('#d8ccb7'),
  sun: new Color('#fff1dc'),
  land: new Color('#d3cfc6'),
};
const NIGHT = {
  bg: new Color('#12151c'),
  sky: new Color('#41506d'),
  ground: new Color('#1d1a17'),
  sun: new Color('#9fb3d9'),
  land: new Color('#23252b'),
};

function Lights({ night }) {
  const { scene } = useThree();
  const mats = getMaterials();
  const hemi = useRef();
  const ambient = useRef();
  const sun = useRef();
  const lamps = useRef([]);
  const k = useRef(night ? 1 : 0);

  useFrame((_, dt) => {
    const target = night ? 1 : 0;
    k.current += Math.sign(target - k.current) * Math.min(Math.abs(target - k.current), dt * 1.4);
    const n = k.current;
    if (scene.background?.isColor) scene.background.lerpColors(DAY.bg, NIGHT.bg, n);
    scene.environmentIntensity = MathUtils.lerp(0.9, 0.12, n);
    if (ambient.current) ambient.current.intensity = MathUtils.lerp(0.75, 0.06, n);
    if (hemi.current) {
      hemi.current.intensity = MathUtils.lerp(1.9, 0.2, n);
      hemi.current.color.lerpColors(DAY.sky, NIGHT.sky, n);
      hemi.current.groundColor.lerpColors(DAY.ground, NIGHT.ground, n);
    }
    if (sun.current) {
      sun.current.intensity = MathUtils.lerp(2.3, 0.18, n);
      sun.current.color.lerpColors(DAY.sun, NIGHT.sun, n);
    }
    lamps.current.forEach((l) => l && (l.intensity = MathUtils.lerp(0, l.userData.max, n)));
    glowMaterials.forEach((m) => (m.emissiveIntensity = MathUtils.lerp(0.05, 2.4, n)));
    mats.lightDisc.emissiveIntensity = MathUtils.lerp(0.25, 3.2, n);
    mats.glass.emissiveIntensity = n * 0.8;
    mats.ground.color.lerpColors(DAY.land, NIGHT.land, n);
  });

  const points = [
    ...ROOMS.map((r) => {
      const [x, z] = roomCenter(r);
      return { key: r.id, pos: [x, 2.45, z], max: r.id === 'hall' ? 4 : r.id === 'living' ? 11 : 8 };
    }),
    { key: 'floorLamp', pos: [4.25, 1.55, 0.75], max: 2.5 },
  ];

  return (
    <>
      <color attach="background" args={[night ? NIGHT.bg : DAY.bg]} />
      <hemisphereLight ref={hemi} args={[DAY.sky, DAY.ground, 1.9]} />
      <ambientLight ref={ambient} color="#fff8ee" intensity={0.75} />
      {/* points at the origin: light falls from the north-west, through the big windows */}
      <directionalLight ref={sun} position={[-4, 14, -9]} intensity={2.3} />
      {points.map((p, i) => (
        <pointLight
          key={p.key}
          ref={(el) => {
            lamps.current[i] = el;
            if (el) el.userData.max = p.max;
          }}
          position={p.pos}
          color="#ffd9a6"
          intensity={0}
          distance={9}
          decay={2}
        />
      ))}
      <Environment resolution={64} frames={1}>
        <Lightformer intensity={2} position={[0, 5, -6]} scale={[10, 4, 1]} color="#fff6e8" />
        <Lightformer intensity={0.8} position={[6, 3, 4]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} color="#f2e6d2" />
        <Lightformer intensity={0.5} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} color="#e9edf2" />
      </Environment>
    </>
  );
}

/* --------------------------------------------------------- labels, spots */

function PlanLabels({ visible, roomLabel, onEnter }) {
  return ROOMS.map((r) => {
    const [x, z] = roomCenter(r);
    return (
      <Html key={r.id} position={[x, CUT_H + 0.25, z]} center zIndexRange={[20, 0]}>
        <button
          type="button"
          tabIndex={visible ? 0 : -1}
          aria-hidden={!visible}
          onClick={() => onEnter(r.id)}
          className={`tour-label ${visible ? '' : 'is-hidden'}`}
        >
          <span className="tour-label__name">{roomLabel(r.id)}</span>
          <span className="tour-label__area">{roomArea(r)} m²</span>
        </button>
      </Html>
    );
  });
}

/** A floor marker; its label shows when it is near (≤ 3.2 m) or hovered, so far ones never pile up. */
function Hotspot({ position, label, near, onGo }) {
  const ring = useRef();
  const [hover, setHover] = useState(false);
  useFrame(({ clock }) => {
    if (!ring.current) return;
    const s = 1 + Math.sin(clock.elapsedTime * 2.6) * 0.06 + (hover ? 0.18 : 0);
    ring.current.scale.setScalar(s);
  });
  const go = (e) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    onGo();
  };
  return (
    <group position={[position[0], 0.02, position[1]]}>
      <group ref={ring}>
        <mesh rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.2, 0.27, 48]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.95} depthWrite={false} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={-0.002}>
          <circleGeometry args={[0.2, 48]} />
          <meshBasicMaterial color="#b8975a" transparent opacity={hover ? 0.7 : 0.45} depthWrite={false} />
        </mesh>
      </group>
      {/* generous invisible hit area for fingers */}
      <mesh
        rotation-x={-Math.PI / 2}
        onClick={go}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = '';
        }}
      >
        <circleGeometry args={[0.5, 24]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Html position={[0, 0.32, 0]} center zIndexRange={[20, 0]}>
        <button
          type="button"
          onClick={onGo}
          tabIndex={0}
          onFocus={() => setHover(true)}
          onBlur={() => setHover(false)}
          className={`tour-spot ${near || hover ? '' : 'is-hidden'}`}
        >
          {label}
        </button>
      </Html>
    </group>
  );
}

function Hotspots({ room, goLabel, onGo }) {
  const [vx, vz] = roomById[room].view.pos;
  return doorsOf(room).map((d) => (
    <Hotspot
      key={`${room}-${d.to}`}
      position={d.spot}
      near={Math.hypot(d.spot[0] - vx, d.spot[1] - vz) <= 3.2}
      label={goLabel(d.to)}
      onGo={() => onGo(d.to)}
    />
  ));
}

/* -------------------------------------------------------------- loading */

function Ready({ onReady }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(onReady));
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return null;
}

/** Overlay with the real loading progress of the GLB models. */
function Progress({ ready, title }) {
  const progress = useProgress((s) => s.progress);
  return <TourLoader visible={!ready} progress={ready ? 100 : progress} title={title} stage="models" />;
}

/* ---------------------------------------------------------------- scene */

export default function TourCanvas({ mode, room, night, reducedMotion, roomLabel, goLabel, onEnterRoom, onReady, title }) {
  const [flying, setFlying] = useState(false);
  const [ready, setReady] = useState(false);
  const handleReady = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);
  const [dpr, setDpr] = useState(1.5);
  const inside = mode === 'inside';

  const setCursor = (id) => {
    document.body.style.cursor = id && (!inside || id !== room) ? 'pointer' : '';
  };

  useEffect(() => () => void (document.body.style.cursor = ''), []);

  const onRoomClick = (id) => {
    if (flying) return;
    if (!inside) onEnterRoom(id);
    else if (id !== room && doorsOf(room).some((d) => d.to === id)) onEnterRoom(id);
  };

  return (
    <>
    <Canvas
      dpr={[1, dpr]}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping }}
      camera={{ fov: PLAN_FOV, near: 0.05, far: 200, position: [6, 18, 18] }}
      style={{ touchAction: 'none' }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      <Lights night={night} />
      <CameraRig mode={mode} room={room} reducedMotion={reducedMotion} onFlight={setFlying} />

      <Apartment inside={inside} onRoomClick={onRoomClick} onRoomHover={setCursor} />

      <Suspense fallback={null}>
        <Furniture />
        <ContactShadows position={[6, 0.006, 5]} scale={[12.6, 10.6]} resolution={1024} blur={2.4} far={1.4} opacity={0.55} color="#3b2f22" frames={1} />
        <Ready onReady={handleReady} />
      </Suspense>

      <PlanLabels visible={!inside && !flying} roomLabel={roomLabel} onEnter={onEnterRoom} />
      {inside && !flying && <Hotspots room={room} goLabel={goLabel} onGo={onEnterRoom} />}
    </Canvas>
    <Progress ready={ready} title={title} />
    </>
  );
}
