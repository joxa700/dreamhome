import { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, useGLTF } from '@react-three/drei';
import { HALL } from './layout';
import { hallMaterials, useLabelTexture } from './Hall';
import { prepareModel } from './model';

/*
 * The products on their slots. Each piece is a private copy of its GLB at
 * real size (model.js). Zones load one after another, nearest first
 * (ShowroomCanvas passes `active`); a piece reports `onSettled` once it is
 * on screen or has failed, which drives the loading progress.
 *
 * Focus: the piece the visitor looks at gets a warm emissive lift and a
 * soft gold ring on the floor, both eased in useFrame — no outline pass.
 */

class PieceBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail?.();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Settled({ onSettled }) {
  useEffect(() => {
    onSettled();
  }, [onSettled]);
  return null;
}

/** Floor ring under the focused piece. */
function FocusRing({ place, focus }) {
  const ref = useRef();
  const r = Math.max(place.w, place.d, place.plinth?.size ?? 0) * 0.62 + 0.18;
  useFrame(() => {
    if (!ref.current) return;
    const k = focus.current;
    ref.current.material.opacity = 0.5 * k;
    ref.current.visible = k > 0.01;
    ref.current.scale.setScalar(0.94 + 0.06 * k);
  });
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2} position-y={place.base + 0.016} visible={false} renderOrder={1}>
      <ringGeometry args={[r, r + 0.035, 72]} />
      <meshBasicMaterial color="#b8975a" transparent opacity={0} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

const loaded = new Map(); // url → gltf scene, for disposeModels()

/** Frees every GLB the showroom loaded and drops it from the useGLTF cache. */
export function disposeModels() {
  for (const [url, scene] of loaded) {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
        m.dispose();
      }
    });
    useGLTF.clear(url);
  }
  loaded.clear();
}

function Model({ url, place, variant, target, focus, shadows }) {
  const { scene } = useGLTF(url);
  loaded.set(url, scene);
  const piece = useMemo(() => prepareModel(scene, place, { shadows, target }), [scene, place, shadows, target]);
  useEffect(() => () => piece.dispose(), [piece]);
  useEffect(() => piece.recolor(variant?.hex ?? null), [piece, variant]);
  const last = useRef(0);
  useFrame(() => {
    const k = focus.current;
    if (Math.abs(k - last.current) < 0.004) return;
    last.current = k;
    piece.setGlow(k);
  });
  return <primitive object={piece.object} />;
}

/** Shown when a GLB cannot load: a neutral volume of the real size. */
function Fallback({ place }) {
  const mats = hallMaterials();
  return (
    <mesh position-y={place.h / 2} material={mats.plinthEmpty} castShadow>
      <boxGeometry args={[place.w, place.h, place.d]} />
    </mesh>
  );
}

function Piece({ product, place, variant, focused, active, onSettled }) {
  const mats = hallMaterials();
  const focus = useRef(0);
  const settled = useRef(false);
  const settle = useMemo(
    () => () => {
      if (settled.current) return;
      settled.current = true;
      onSettled(product.id);
    },
    [onSettled, product.id]
  );
  useFrame((_, dt) => {
    const target = focused ? 1 : 0;
    focus.current += (target - focus.current) * (1 - Math.exp(-dt * 10));
  });

  return (
    <group position={[place.x, 0, place.z]} rotation-y={place.rot}>
      {place.plinth && (
        <mesh position-y={place.base + place.plinth.h / 2} material={mats.plinth} castShadow receiveShadow>
          <boxGeometry args={[place.plinth.size, place.plinth.h, place.plinth.size]} />
        </mesh>
      )}
      {place.hang && (
        <mesh position-y={(place.y + place.h + HALL.h) / 2} material={mats.track}>
          <cylinderGeometry args={[0.006, 0.006, HALL.h - place.y - place.h, 6]} />
        </mesh>
      )}
      <FocusRing place={place} focus={focus} />
      {active && (
        <group position-y={place.y}>
          <PieceBoundary fallback={<Fallback place={place} />} onFail={settle}>
            <Suspense fallback={null}>
              <Model
                url={product.model_url}
                place={place}
                variant={variant}
                target={product.variant_material ?? null}
                focus={focus}
                shadows
              />
              {!place.hang && (
                <ContactShadows
                  position-y={0.004}
                  scale={place.plinth ? place.plinth.size : Math.max(place.w, place.d) + 0.9}
                  resolution={256}
                  blur={2.4}
                  far={Math.max(place.h, 0.4)}
                  opacity={0.55}
                  color="#2e241a"
                  frames={1}
                />
              )}
              <Settled onSettled={settle} />
            </Suspense>
          </PieceBoundary>
        </group>
      )}
    </group>
  );
}

/** A free slot: a low round plinth with a gold ring and a small "Empty spot" card. */
function EmptySlot({ place, label }) {
  const mats = hallMaterials();
  const tex = useLabelTexture('', label, 512, 160);
  return (
    <group position={[place.x, place.base, place.z]} rotation-y={place.rot}>
      <mesh position-y={0.09} material={mats.plinthEmpty} castShadow receiveShadow>
        <cylinderGeometry args={[0.34, 0.37, 0.18, 48]} />
      </mesh>
      <mesh position-y={0.182} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.26, 0.275, 64]} />
        <meshBasicMaterial color="#b8975a" toneMapped={false} />
      </mesh>
      <group position={[0, 0.46, 0.08]} rotation-x={-0.35}>
        <mesh material={mats.plinth} castShadow>
          <boxGeometry args={[0.6, 0.19, 0.014]} />
        </mesh>
        <mesh position-z={0.008}>
          <planeGeometry args={[0.58, 0.181]} />
          <meshBasicMaterial map={tex} transparent toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[0, 0.3, 0.06]} material={mats.brass}>
        <cylinderGeometry args={[0.008, 0.008, 0.26, 8]} />
      </mesh>
    </group>
  );
}

/**
 * items: [{ key, product|null, place }], activeZones: Set of zone ids whose
 * models may load, variants: { [productId]: variant }.
 */
export default function Products({ items, activeZones, focusedId, variants, emptyLabel, onSettled }) {
  return items.map(({ key, zone, product, place }) =>
    product ? (
      <Piece
        key={key}
        product={product}
        place={place}
        variant={variants[product.id]}
        focused={focusedId === product.id}
        active={activeZones.has(zone)}
        onSettled={onSettled}
      />
    ) : (
      <EmptySlot key={key} place={place} label={emptyLabel} />
    )
  );
}
