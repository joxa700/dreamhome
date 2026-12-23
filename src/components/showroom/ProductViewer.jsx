import { Component, Suspense, useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, Line, OrbitControls, useGLTF } from '@react-three/drei';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { prepareModel } from './model';

/*
 * 360° viewer of the product modal: drag to turn, pinch / wheel to zoom.
 * The model is shown at its real catalogue size; a colour variant recolours
 * its variant material (upholstery, not legs) live; dimension lines (width, depth, height) can be
 * switched on. Lives in the showroom chunk, so it adds no three.js to the
 * page. A studio of light formers, no HDRI download; dpr ≤ 1.5.
 */

const DPR = [1, 1.5];
const GL = { antialias: true, alpha: true, toneMapping: ACESFilmicToneMapping, outputColorSpace: SRGBColorSpace };

export function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer intensity={2.2} position={[0, 4, 2]} scale={[6, 3, 1]} rotation-x={Math.PI / 2.4} />
      <Lightformer intensity={1.2} position={[-4, 1.5, 1]} scale={[3, 2, 1]} rotation-y={Math.PI / 2} />
      <Lightformer intensity={0.9} color="#f3e6cf" position={[4, 1, -1]} scale={[3, 2, 1]} rotation-y={-Math.PI / 2} />
      <Lightformer intensity={0.5} position={[0, 1, -4]} scale={[6, 2, 1]} />
    </Environment>
  );
}

function Model({ url, size, hex, target }) {
  const { scene } = useGLTF(url);
  const piece = useMemo(() => prepareModel(scene, size, { shadows: false, target }), [scene, size, target]);
  useEffect(() => () => piece.dispose(), [piece]);
  useEffect(() => piece.recolor(hex ?? null), [piece, hex]);
  return <primitive object={piece.object} />;
}

/** A measured line with end ticks and a label pill in the middle. */
function Measure({ from, to, tick, label }) {
  const mid = from.map((v, i) => (v + to[i]) / 2);
  const t1 = [from, from.map((v, i) => v + tick[i])];
  const t2 = [to, to.map((v, i) => v + tick[i])];
  return (
    <group>
      <Line points={[from, to]} color="#977a44" lineWidth={1.5} />
      <Line points={t1} color="#977a44" lineWidth={1.5} />
      <Line points={t2} color="#977a44" lineWidth={1.5} />
      <Html position={mid} center zIndexRange={[10, 0]}>
        <span className="pointer-events-none rounded-full border border-beige bg-surface/95 px-2 py-0.5 text-[0.7rem] whitespace-nowrap text-ink tabular-nums shadow-sm">
          {label}
        </span>
      </Html>
    </group>
  );
}

function Dimensions({ size, labels }) {
  const { w, d, h } = size;
  const o = 0.06 + Math.max(w, d, h) * 0.03; // offset from the piece
  const k = o * 0.6; // tick length
  return (
    <group>
      <Measure from={[-w / 2, 0, d / 2 + o]} to={[w / 2, 0, d / 2 + o]} tick={[0, 0, -k]} label={labels.w} />
      <Measure from={[w / 2 + o, 0, -d / 2]} to={[w / 2 + o, 0, d / 2]} tick={[-k, 0, 0]} label={labels.d} />
      <Measure from={[-w / 2 - o, 0, d / 2]} to={[-w / 2 - o, h, d / 2]} tick={[k, 0, 0]} label={labels.h} />
    </group>
  );
}

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * product: a furniture_products row; hex: the chosen variant colour (or
 * null for the original); dims: show the measure lines; dimLabels: { w, d, h }.
 */
export default function ProductViewer({ product, hex, dims, dimLabels, onError }) {
  const size = useMemo(
    () => ({
      w: Math.max(Number(product.width_cm) || 60, 1) / 100,
      d: Math.max(Number(product.depth_cm) || 60, 1) / 100,
      h: Math.max(Number(product.height_cm) || 80, 1) / 100,
    }),
    [product]
  );
  const span = Math.max(size.w, size.d, size.h);
  const dist = span * 2.1 + 0.4;
  const camera = useMemo(
    () => ({ position: [dist * 0.62, size.h * 0.6 + dist * 0.38, dist * 0.78], fov: 35, near: 0.01, far: 100 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [product.id]
  );

  return (
    <Canvas dpr={DPR} camera={camera} gl={GL}>
      <ambientLight intensity={0.25} />
      <directionalLight position={[3, 5, 3]} intensity={1.4} />
      <Studio />
      <Boundary onError={onError}>
        <Suspense fallback={null}>
          <Model url={product.model_url} size={size} hex={hex} target={product.variant_material ?? null} />
          {dims && <Dimensions size={size} labels={dimLabels} />}
          <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={span * 3} blur={2.4} far={size.h + 0.2} frames={6} resolution={512} />
        </Suspense>
      </Boundary>
      <OrbitControls
        makeDefault
        target={[0, size.h / 2, 0]}
        autoRotate={!dims}
        autoRotateSpeed={0.7}
        enablePan={false}
        enableDamping
        minDistance={span * 0.6}
        maxDistance={span * 5 + 1}
        maxPolarAngle={Math.PI / 2 - 0.02}
      />
    </Canvas>
  );
}
