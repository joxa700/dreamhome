import { lazy, Suspense, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { ACESFilmicToneMapping, Color, EquirectangularReflectionMapping, PCFShadowMap, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import Hall from './Hall';
import Products, { disposeModels } from './Products';
import Player from './Player';
import Kiosk from './Kiosk';
import Dressing, { DressingModels, disposeDressing } from './Dressing';
import { loadFloor } from './floor';
import { HALL, KIOSK_ID, KIOSK_TARGET, SPAWN, STATIC_COLLIDERS, ZONE_IDS, ZONES } from './layout';
import { DRESSING_COLLIDERS, STAND_SIZE, aimPoints, featurePlacement, standPlace } from './dressingPlan';
import { firstTextures, loadSharpTextures, releaseMaterials } from '../tour/materials';
import GraphicsGuard from '../tour/GraphicsGuard';
import { HDR_URL, prepareHdr, skyUrl } from '../tour/sky';
import { QUALITY } from '../tour/quality';
import { useThemeSwitching } from '../../lib/inkWipe';

/*
 * The DREAMHOME Interior showroom scene. Lazy-loaded with three.js; the
 * page (pages/Interior.jsx) owns every overlay.
 *
 * Loading: the hall shows once its 128 px textures are in; then zones load
 * their models one after another, nearest to the entrance first. The page
 * may let the visitor in after the first zone; the rest stream in while
 * they walk. HDRI, the window panorama, sharp textures and post-processing
 * arrive after the hall is on screen.
 */

const Effects = lazy(() => import('../tour/Effects'));

// Only the texture sets the hall and its dressing use.
const SETS = ['plaster', 'carpet', 'lightOak', 'walnut', 'linen'];
let floor = null;
const previewTextures = (max) => Promise.all([firstTextures(max, SETS), (floor ??= loadFloor(256, 4))]);

// Zones in loading order: nearest to the entrance first.
const ZONE_ORDER = [...ZONE_IDS].sort(
  (a, b) => Math.hypot(ZONES[a].cx - SPAWN.x, ZONES[a].sign.z - SPAWN.z) - Math.hypot(ZONES[b].cx - SPAWN.x, ZONES[b].sign.z - SPAWN.z)
);

const SKY_ROTATION = 0.6;
const SUN_DIR = new Vector3(-0.62, 0.62, -0.48).normalize();
const SUN_TARGET = new Vector3(HALL.w / 2, 0, HALL.d / 2);
const BG = new Color('#e9e5dd');

/* ---------------------------------------------------------------- light */

function Lights({ ready, quality, shadowDirty }) {
  const { scene, gl } = useThree();
  const q = QUALITY[quality];
  const sun = useRef();
  const [env, setEnv] = useState(null);

  useEffect(() => {
    scene.background = BG;
  }, [scene]);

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

  // the city panorama through the windows
  useEffect(() => {
    if (!ready) return undefined;
    let alive = true;
    let current = null;
    new TextureLoader().load(skyUrl(q.sky), (tex) => {
      if (!alive) return tex.dispose();
      tex.mapping = EquirectangularReflectionMapping;
      tex.colorSpace = SRGBColorSpace;
      current = tex;
      const old = scene.background;
      scene.background = tex;
      scene.backgroundRotation.set(0, SKY_ROTATION, 0);
      scene.backgroundIntensity = 1.1;
      if (old?.isTexture) old.dispose();
    });
    return () => {
      alive = false;
      if (current && scene.background === current) {
        scene.background = BG;
        current.dispose();
      }
    };
  }, [ready, q.sky, scene]);

  useEffect(() => {
    if (!env) return undefined;
    scene.environment = env;
    scene.environmentRotation.set(0, SKY_ROTATION, 0);
    scene.environmentIntensity = 0.65;
    return () => {
      if (scene.environment === env) scene.environment = null;
      env.dispose();
    };
  }, [env, scene]);

  useEffect(() => {
    const s = sun.current?.shadow;
    if (!s) return;
    s.camera.updateProjectionMatrix();
    s.mapSize.set(q.shadowMap, q.shadowMap);
    s.radius = q.shadowRadius;
    s.map?.dispose();
    s.map = null;
    shadowDirty.current = 4;
  }, [q.shadowMap, q.shadowRadius, shadowDirty]);

  useEffect(() => {
    const target = sun.current?.target;
    if (!target) return undefined;
    target.position.copy(SUN_TARGET);
    scene.add(target);
    target.updateMatrixWorld();
    return () => scene.remove(target);
  }, [scene]);

  // The hall is static: the shadow map renders only when something changed.
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  useFrame(() => {
    if (shadowDirty.current > 0) {
      gl.shadowMap.needsUpdate = true;
      shadowDirty.current -= 1;
    }
  });

  return (
    <>
      <hemisphereLight args={['#eef1f4', '#b9ab95', 0.4]} />
      <directionalLight
        ref={sun}
        position={SUN_TARGET.clone().addScaledVector(SUN_DIR, 30).toArray()}
        intensity={3.6}
        color="#fff0dc"
        castShadow
        shadow-mapSize={[q.shadowMap, q.shadowMap]}
        shadow-radius={q.shadowRadius}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-camera-near={5}
        shadow-camera-far={60}
      />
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

/* -------------------------------------------------------------- loading */

function PreviewTextures({ job }) {
  use(job);
  return null;
}

function TextureUpgrade({ ready, quality }) {
  const { gl } = useThree();
  useEffect(() => {
    if (!ready) return;
    const q = QUALITY[quality];
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    loadSharpTextures(q, gl, SETS).catch(() => {}); // the preview stays
    // the floor is seen at a grazing angle: it needs twice the anisotropy
    loadFloor(q.tex * 2, Math.min(q.anisotropy * 2, maxAniso));
  }, [ready, quality, gl]);
  return null;
}

function HallReady({ onReady }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(onReady));
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return null;
}

/** Hands the canvas element to the page (pointer lock lives there). */
function CanvasHandle({ onCanvas }) {
  const { gl } = useThree();
  useEffect(() => {
    onCanvas?.(gl.domElement);
    return () => onCanvas?.(null);
  }, [gl, onCanvas]);
  return null;
}

/* ---------------------------------------------------------------- scene */

/**
 * items: buildItems(products) — every slot with its product and placement. labels: { zones, brand,
 * empty, tagline, newCollection, reception, stands: { [productId]: { name, price } } }.
 * kioskLabels: { eyebrow, title, line, hint, count } — the kiosk's screen; the kiosk is a focus target too (id KIOSK_ID);
 * `printing` runs its receipt. onProgress(0…100, { loaded, total }) and onReady (the
 * hall and the nearest zone are on screen) drive the page's loading UI.
 */
export default function ShowroomCanvas({
  items,
  rig,
  quality,
  paused,
  reducedMotion,
  labels,
  kioskLabels,
  variants,
  focusedId,
  printing,
  onFocus,
  onZone,
  onPick,
  onArrive,
  onProgress,
  onReady,
  onSlow,
  onLost,
  onStall,
  onCanvas,
}) {
  const themeSwitching = useThemeSwitching();
  const q = QUALITY[quality];
  const [preview] = useState(() => previewTextures(q.tex));
  const coarse = useMemo(() => window.matchMedia?.('(pointer: coarse)').matches ?? false, []);
  const maxDpr = coarse ? Math.min(q.dpr, 1.25) : q.dpr;
  const [dpr, setDpr] = useState(maxDpr);
  useEffect(() => setDpr(maxDpr), [maxDpr]);

  const [hallReady, setHallReady] = useState(false);
  const [zonesOn, setZonesOn] = useState(0); // how many zones of ZONE_ORDER may load
  const [settled, setSettled] = useState(() => new Set());
  const shadowDirty = useRef(60);

  // Leaving the showroom frees the GLBs (geometry, textures) and their cache.
  useEffect(
    () => () => {
      disposeModels();
      disposeDressing();
      releaseMaterials();
    },
    []
  );

  // The centre island shows the first living-room product once more, facing the door.
  const feature = useMemo(() => {
    const first = items.find((i) => i.zone === 'living' && i.product);
    return first ? { key: `feature:${first.product.id}`, zone: 'living', slot: 0, product: first.product, place: featurePlacement(first.product) } : null;
  }, [items]);
  const shown = useMemo(() => (feature ? [...items, feature] : items), [items, feature]);

  // a price stand by every product (the featured one included)
  const stands = useMemo(
    () =>
      shown
        .filter((i) => i.product && labels.stands?.[i.product.id])
        .map((i) => ({ id: i.product.id, ...labels.stands[i.product.id], place: i.place, key: `${i.zone}:${i.slot}` })),
    [shown, labels.stands]
  );

  const colliders = useMemo(
    () => [
      ...STATIC_COLLIDERS,
      ...DRESSING_COLLIDERS,
      ...items.map((i) => i.place.collider).filter(Boolean),
      ...stands.map((s) => {
        const p = standPlace(s.place, s.key);
        return { x: p.x, z: p.z, rot: p.yaw, w: STAND_SIZE, d: STAND_SIZE };
      }),
    ],
    [items, stands]
  );
  const aims = useMemo(() => aimPoints(items), [items]);
  const targets = useMemo(
    () =>
      shown
        .filter((i) => i.product)
        .map(({ product, place: p }) => {
          const y0 = p.hang ? p.y : p.base;
          const y1 = p.y + p.h;
          const w = Math.max(p.w, p.plinth?.size ?? 0);
          const d = Math.max(p.d, p.plinth?.size ?? 0);
          return { id: product.id, x: p.x, z: p.z, rot: p.rot, w, d, h: y1 - y0, cy: (y0 + y1) / 2 };
        })
        .concat(KIOSK_TARGET),
    [shown]
  );

  const zoneProducts = useMemo(() => {
    const m = Object.fromEntries(ZONE_IDS.map((z) => [z, []]));
    items.forEach((i) => i.product && m[i.zone].push(i.product.id));
    return m;
  }, [items]);
  const total = items.filter((i) => i.product).length;

  const activeZones = useMemo(() => new Set(ZONE_ORDER.slice(0, zonesOn)), [zonesOn]);

  const onSettled = useCallback((id) => {
    shadowDirty.current = Math.max(shadowDirty.current, 3);
    setSettled((s) => (s.has(id) ? s : new Set(s).add(id)));
  }, []);

  // Open the next zone once every model of the open ones has settled.
  useEffect(() => {
    if (!hallReady) return;
    if (zonesOn >= ZONE_ORDER.length) return;
    const open = ZONE_ORDER.slice(0, zonesOn);
    if (open.every((z) => zoneProducts[z].every((id) => settled.has(id)))) setZonesOn((n) => n + 1);
  }, [hallReady, zonesOn, settled, zoneProducts]);

  // Progress: the hall counts as one step, each model as one more.
  const done = (hallReady ? 1 : 0) + settled.size;
  const firstZoneDone = hallReady && zonesOn >= 1 && zoneProducts[ZONE_ORDER[0]].every((id) => settled.has(id));
  const live = useRef({ onProgress, onReady });
  live.current = { onProgress, onReady };
  useEffect(() => {
    live.current.onProgress?.((done / (1 + total)) * 100, { loaded: settled.size, total });
  }, [done, total, settled.size]);
  useEffect(() => {
    if (firstZoneDone) live.current.onReady?.();
  }, [firstZoneDone]);

  const handleHallReady = useCallback(() => setHallReady(true), []);
  const onDressingLoaded = useCallback(() => {
    shadowDirty.current = Math.max(shadowDirty.current, 3);
  }, []);
  const dressLabels = useMemo(
    () => ({ brand: labels.brand, tagline: labels.tagline, newCollection: labels.newCollection, reception: labels.reception, zones: labels.zones }),
    [labels.brand, labels.tagline, labels.newCollection, labels.reception, labels.zones]
  );

  return (
    <Canvas
      frameloop={paused || themeSwitching ? 'never' : 'always'}
      dpr={[1, dpr]}
      shadows={{ type: PCFShadowMap }}
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, stencil: false }}
      camera={{ fov: coarse ? 72 : 66, near: 0.05, far: 200, position: [SPAWN.x, 1.65, SPAWN.z] }}
      style={{ touchAction: 'none' }}
    >
      <CanvasHandle onCanvas={onCanvas} />
      <PerformanceMonitor
        bounds={() => [30, 1000]}
        flipflops={3}
        onDecline={() => {
          if (!hallReady) return;
          if (dpr > 1) setDpr(1);
          else onSlow?.();
        }}
      />
      <GraphicsGuard ready={hallReady} onLost={onLost} onStall={onStall} />
      <Lights ready={hallReady} quality={quality} shadowDirty={shadowDirty} />
      <Player
        rig={rig}
        colliders={colliders}
        targets={targets}
        reducedMotion={reducedMotion}
        onFocus={onFocus}
        onZone={onZone}
        onPick={onPick}
        onArrive={onArrive}
      />

      <Suspense fallback={null}>
        <PreviewTextures job={preview} />
        <Hall zoneTitles={labels.zones} brand={labels.brand} aims={aims} />
        <Kiosk labels={kioskLabels} focused={focusedId === KIOSK_ID} printing={printing} />
        <Dressing labels={dressLabels} stands={stands} />
        <HallReady onReady={handleHallReady} />
      </Suspense>
      {firstZoneDone && (
        <Suspense fallback={null}>
          <DressingModels onLoaded={onDressingLoaded} />
        </Suspense>
      )}
      {hallReady && (
        <Products
          items={shown}
          activeZones={activeZones}
          focusedId={focusedId}
          variants={variants}
          emptyLabel={labels.empty}
          onSettled={onSettled}
        />
      )}
      <TextureUpgrade ready={hallReady} quality={quality} />
      {hallReady && (
        <Suspense fallback={null}>
          <Effects quality={quality} />
        </Suspense>
      )}
    </Canvas>
  );
}
