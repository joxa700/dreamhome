import { lazy, Suspense, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useThemeSwitching } from '../../lib/inkWipe';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, OrbitControls, PerformanceMonitor, useProgress } from '@react-three/drei';
import {
  ACESFilmicToneMapping,
  CatmullRomCurve3,
  Color,
  EquirectangularReflectionMapping,
  Euler,
  MathUtils,
  PCFShadowMap,
  Quaternion,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import Apartment, { shell } from './Apartment';
import Furniture, { preloadFurniture } from './Furniture';
import { firstTextures, getMaterials, glowMaterials, loadSharpTextures, nightSkyTexture, releaseMaterials } from './materials';
import GraphicsGuard from './GraphicsGuard';
import { HDR_URL, cityUrl, prepareHdr } from './sky';
import { QUALITY } from './quality';
import { TourLoader } from './TourLoader';
import { CENTER, CUT_H, EYE_H, ROOMS, doorPath, doorsOf, roomArea, roomById, roomCenter } from './floorplan';

/*
 * The 3D tour scene. Lazy-loaded: three.js, the post-processing and everything
 * in this folder live in their own chunk and never reach the main bundle.
 *
 * Look: PBR textures, an HDRI for light and reflections, a sun with soft
 * shadows through the windows, contact shadows, ACES Filmic tone mapping,
 * N8AO + bloom + vignette + SMAA (Effects.jsx). Quality levels: quality.js.
 *
 * Modes: "plan" (dollhouse, OrbitControls) and "inside" (eye level, drag to
 * look around, floor markers to walk between rooms). Camera moves are
 * Catmull-Rom flights; walking between rooms goes through the doorways.
 */

preloadFurniture();

const Effects = lazy(() => import('./Effects'));
const XrayScene = lazy(() => import('./xray/XrayScene'));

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
      if (!cur) {
        // the scene starts inside: it was rebuilt after a graphics crash
        camera.position.copy(dest.pos);
        camera.quaternion.copy(q1);
        camera.fov = insideFov(aspect);
        camera.updateProjectionMatrix();
        arrive();
      } else if (cur.mode === 'plan') {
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
  sky: new Color('#eef3f8'),
  ground: new Color('#cbb79a'),
  sun: new Color('#fff1de'),
  land: new Color('#d3cfc6'),
};
const NIGHT = {
  bg: new Color('#12151c'),
  sky: new Color('#41506d'),
  ground: new Color('#1d1a17'),
  sun: new Color('#9fb3d9'),
  land: new Color('#23252b'),
};

/* The HDRI's brightest side faces the big living-room windows … */
const SKY_ROTATION = 2.2;
/* … and so does the best part of the city panorama. */
const CITY_ROTATION = 2.2;
// Sun from the north-west, ~35° high: it falls through the living-room windows.
const SUN_DIR = new Vector3(-0.55, 0.68, -0.85).normalize();
const SUN_TARGET = new Vector3(...CENTER);

/**
 * Ceiling lights, one per room: off (and out of the shader) by day, the main
 * light at night. Lamps and pendants add their glow through emissive
 * materials and bloom. Intensities in candela.
 */
const LAMPS = [
  { pos: [2.6, 2.55, 2.4], cd: 10 },
  { pos: [5.6, 1.75, 2.2], cd: 6 },
  { pos: [9.1, 2.55, 2.0], cd: 10 },
  { pos: [7.6, 2.55, 5.8], cd: 5 },
  { pos: [2.0, 2.55, 7.6], cd: 9 },
  { pos: [6.1, 2.55, 8.3], cd: 8 },
  { pos: [10.1, 2.55, 8.3], cd: 7 },
];

function Lights({ night, ready, quality }) {
  const { scene, gl } = useThree();
  const mats = getMaterials();
  const q = QUALITY[quality];
  const hemi = useRef();
  const sun = useRef();
  const lamps = useRef([]);
  const k = useRef(night ? 1 : 0);
  const [env, setEnv] = useState(null);
  const [sky, setSky] = useState(null);
  const nightSky = useMemo(nightSkyTexture, []);
  const bg = useMemo(() => new Color(DAY.bg), []);

  // Progressive: the HDRI and the window panorama load after the flat is on screen.
  useEffect(() => {
    if (!ready) return undefined;
    let alive = true;
    new HDRLoader().load(HDR_URL, (tex) => {
      if (!alive) return tex.dispose();
      tex.mapping = EquirectangularReflectionMapping;
      setEnv(prepareHdr(tex));
    });
    return () => {
      alive = false;
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return undefined;
    let alive = true;
    new TextureLoader().load(cityUrl(q.sky), (tex) => {
      if (!alive) return tex.dispose();
      tex.mapping = EquirectangularReflectionMapping;
      tex.colorSpace = SRGBColorSpace;
      setSky((old) => {
        old?.dispose();
        return tex;
      });
    });
    return () => {
      alive = false;
    };
  }, [ready, q.sky]);

  useEffect(() => {
    if (!env) return undefined;
    scene.environment = env;
    scene.environmentRotation.set(0, SKY_ROTATION, 0);
    return () => {
      if (scene.environment === env) scene.environment = null;
    };
  }, [env, scene]);

  // Shadow quality follows the setting.
  useEffect(() => {
    const s = sun.current?.shadow;
    if (!s) return;
    s.camera.updateProjectionMatrix(); // the shadow-camera-* props alone do not
    s.mapSize.set(q.shadowMap, q.shadowMap);
    s.radius = q.shadowRadius;
    s.map?.dispose();
    s.map = null;
    gl.shadowMap.needsUpdate = true;
  }, [q.shadowMap, q.shadowRadius, gl]);

  // The sun's target must live in the scene, or the shadow camera stays at the origin.
  useEffect(() => {
    const target = sun.current?.target;
    if (!target) return undefined;
    target.position.copy(SUN_TARGET);
    scene.add(target);
    target.updateMatrixWorld();
    return () => scene.remove(target);
  }, [scene]);

  // The flat is static: render the shadow map only while walls move or things load.
  const shadowFrames = useRef(60);
  const lastGrow = useRef(-1);
  const lastXray = useRef(0);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  useEffect(() => {
    shadowFrames.current = 60;
  }, [ready, quality]);

  useFrame((_, dt) => {
    const target = night ? 1 : 0;
    k.current += Math.sign(target - k.current) * Math.min(Math.abs(target - k.current), dt * 1.4);
    const n = k.current;
    const inside = shell.grow;
    const xray = shell.xray;
    if (xray === 0 && lastXray.current > 0) shadowFrames.current = 2; // the walls are back to their own height
    lastXray.current = xray;
    if (shadowFrames.current > 0 || Math.abs(inside - lastGrow.current) > 1e-4) {
      gl.shadowMap.needsUpdate = true;
      shadowFrames.current = Math.max(0, shadowFrames.current - 1);
      lastGrow.current = inside;
    }

    // Background: studio colour in "Reja", the panorama through the windows inside.
    if (inside > 0.5 && sky) {
      const tex = n < 0.5 ? sky : nightSky;
      if (scene.background !== tex) scene.background = tex;
      scene.backgroundRotation.set(0, CITY_ROTATION, 0);
      scene.backgroundIntensity = n < 0.5 ? MathUtils.lerp(1.15, 0, n * 2) : MathUtils.lerp(0, 1.4, n * 2 - 1);
    } else {
      bg.lerpColors(DAY.bg, NIGHT.bg, n);
      if (scene.background !== bg) scene.background = bg;
      scene.backgroundIntensity = 1;
    }

    const envDay = MathUtils.lerp(1.0, 0.6, inside);
    scene.environmentIntensity = MathUtils.lerp(env ? envDay : envDay * 0.8, 0.045, n);
    if (hemi.current) {
      hemi.current.intensity = MathUtils.lerp(MathUtils.lerp(0.6, 0.35, inside), 0.12, n);
      hemi.current.color.lerpColors(DAY.sky, NIGHT.sky, n);
      hemi.current.groundColor.lerpColors(DAY.ground, NIGHT.ground, n);
    }
    if (sun.current) {
      // Glass walls cast no shadow, and without shadows the sun would burn the floors out.
      sun.current.intensity = MathUtils.lerp(4.2, 0.25, n) * (1 - 0.6 * xray);
      sun.current.shadow.intensity = 1 - xray;
      sun.current.color.lerpColors(DAY.sun, NIGHT.sun, n);
    }
    lamps.current.forEach((l) => {
      if (!l) return;
      l.intensity = MathUtils.lerp(0, l.userData.max, n);
      l.visible = n > 0.001; // by day they leave the shaders entirely
    });
    glowMaterials.forEach((m) => (m.emissiveIntensity = MathUtils.lerp(m.userData.glow.base, m.userData.glow.max, n)));
    mats.ground.color.lerpColors(DAY.land, NIGHT.land, n);
    // Fake bounce light: real ceilings are lit by the floor; three.js has no GI.
    mats.ceiling.emissiveIntensity = MathUtils.lerp(0.34, 0.05, n);
    mats.wall.emissiveIntensity = MathUtils.lerp(0.06, 0.012, n);
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={[DAY.sky, DAY.ground, 0.5]} />
      <directionalLight
        ref={sun}
        position={SUN_TARGET.clone().addScaledVector(SUN_DIR, 22).toArray()}
        intensity={3.2}
        castShadow
        shadow-mapSize={[q.shadowMap, q.shadowMap]}
        shadow-radius={q.shadowRadius}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={2}
        shadow-camera-far={45}
      />
      {LAMPS.map((p, i) => (
        <pointLight
          key={i}
          ref={(el) => {
            lamps.current[i] = el;
            if (el) el.userData.max = p.cd;
          }}
          position={p.pos}
          color="#ffd6a0"
          intensity={0}
          visible={false}
          distance={8}
          decay={2}
        />
      ))}
      {/* Until the HDRI arrives: a soft studio environment, rendered once. */}
      {!env && (
        <Environment resolution={64} frames={1}>
          <Lightformer intensity={2} position={[0, 5, -6]} scale={[10, 4, 1]} color="#fff6e8" />
          <Lightformer intensity={0.8} position={[6, 3, 4]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} color="#f2e6d2" />
          <Lightformer intensity={0.5} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} color="#e9edf2" />
        </Environment>
      )}
    </>
  );
}

/* --------------------------------------------------------- labels, spots */

function PlanLabels({ visible, roomLabel, onEnter }) {
  // Html re-attaches its label when the canvas connects its events, and the first one got lost on the way: wait for that.
  const connected = useThree((state) => Boolean(state.events.connected));
  if (!connected) return null;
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
  const connected = useThree((state) => Boolean(state.events.connected)); // as in PlanLabels: the scene may start inside
  if (!connected) return null;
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

/** Suspends until the 128 px texture pass is in: the flat never shows untextured. */
function PreviewTextures({ job }) {
  use(job);
  return null;
}

/** After the first frame: swap in the 512 / 1024 px textures for the chosen quality. */
function TextureUpgrade({ ready, quality }) {
  const { gl } = useThree();
  useEffect(() => {
    if (!ready) return;
    loadSharpTextures(QUALITY[quality], gl).catch(() => {}); // the preview stays
  }, [ready, quality, gl]);
  return null;
}

function Ready({ onReady }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(onReady));
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return null;
}

/** Overlay with the real loading progress of models and first textures. */
function Progress({ ready, title }) {
  const progress = useProgress((s) => s.progress);
  return <TourLoader visible={!ready} progress={ready ? 100 : progress} title={title} stage="models" />;
}

/* ---------------------------------------------------------------- scene */

/** `xray`: { on, layers, selected, onSelect, unit } — the "Texnik ko'rinish" mode, see xray/. */
export default function TourCanvas({ mode, room, night, quality, reducedMotion, roomLabel, goLabel, onEnterRoom, onReady, onSlow, onLost, onStall, title, xray }) {
  const themeSwitching = useThemeSwitching();
  const [flying, setFlying] = useState(false);
  const [ready, setReady] = useState(false);
  const handleReady = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);
  const q = QUALITY[quality];
  const [dpr, setDpr] = useState(q.dpr);
  const inside = mode === 'inside';
  const [preview] = useState(() => firstTextures(q.tex));
  useEffect(() => releaseMaterials, []);
  // The technical view loads on first use and leaves the scene once it has faded out.
  const flat = useRef();
  const dimLabels = useRef();
  const [xrayMounted, setXrayMounted] = useState(false);
  useEffect(() => {
    if (xray.on && ready) setXrayMounted(true);
  }, [xray.on, ready]);
  const xrayGone = useCallback(() => setXrayMounted(false), []);

  useEffect(() => setDpr(q.dpr), [q.dpr]);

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
      frameloop={themeSwitching ? 'never' : 'always'}
      dpr={[1, dpr]}
      shadows={{ type: PCFShadowMap }}
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, stencil: false }}
      camera={{ fov: PLAN_FOV, near: 0.05, far: 200, position: [6, 18, 18] }}
      style={{ touchAction: 'none' }}
    >
      {/* Steady drop under ~26 fps: first full-res pixels go, then the page may switch to "medium". */}
      <PerformanceMonitor
        bounds={() => [26, 1000]}
        flipflops={3}
        onDecline={() => {
          if (!ready) return;
          if (dpr > 1) setDpr(1);
          else onSlow?.();
        }}
      />
      <GraphicsGuard ready={ready} onLost={onLost} onStall={onStall} />
      <Lights night={night} ready={ready} quality={quality} />
      <CameraRig mode={mode} room={room} reducedMotion={reducedMotion} onFlight={setFlying} />

      <Suspense fallback={null}>
        <PreviewTextures job={preview} />
        <group ref={flat}>
          <Apartment inside={inside} onRoomClick={onRoomClick} onRoomHover={setCursor} />
          <Furniture />
        </group>
        <ContactShadows position={[6, 0.004, 5]} scale={[12.6, 10.6]} resolution={q.tex} blur={2.2} far={1.2} opacity={0.5} color="#2e241a" frames={1} />
        <Ready onReady={handleReady} />
      </Suspense>
      <TextureUpgrade ready={ready} quality={quality} />

      <PlanLabels visible={!inside && !flying} roomLabel={roomLabel} onEnter={onEnterRoom} />
      {inside && !flying && <Hotspots room={room} goLabel={goLabel} onGo={onEnterRoom} />}
      {ready && (
        <Suspense fallback={null}>
          <Effects quality={quality} />
        </Suspense>
      )}
      {xrayMounted && (
        <Suspense fallback={null}>
          <XrayScene
            {...xray}
            flat={flat}
            labels={dimLabels}
            inside={inside}
            room={room}
            night={night}
            flying={flying}
            reducedMotion={reducedMotion}
            onGone={xrayGone}
          />
        </Suspense>
      )}
    </Canvas>
    <div ref={dimLabels} className="tour-dims" aria-hidden />
    <Progress ready={ready} title={title} />
    </>
  );
}
