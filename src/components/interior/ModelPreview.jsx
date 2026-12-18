import { Component, forwardRef, memo, Suspense, useEffect, useImperativeHandle, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Bounds, Center, ContactShadows, Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { materialWeights } from '../showroom/model';

/*
 * Live preview of a furniture GLB in the admin form: drag to rotate, scroll
 * to zoom, slow auto-rotation. Lazy-loaded, so three.js stays in its own
 * chunk. The studio light is built from light formers (no HDRI download).
 * `ref.snapshot()` returns the current frame as a transparent WebP blob,
 * used as the product thumbnail. `onMaterials` gets the model's materials
 * (heaviest first) for the variant-material dropdown. Kept light for weak laptops: no shadow
 * maps, contact shadow baked once, dpr ≤ 1.5.
 */

// Stable props: R3F rebuilds the camera when its options change identity.
const DPR = [1, 1.5];
const CAMERA = { position: [2.4, 1.6, 2.8], fov: 35, near: 0.01, far: 100 };
const GL = {
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
  toneMapping: ACESFilmicToneMapping,
  outputColorSpace: SRGBColorSpace,
};

function Model({ url, onMaterials }) {
  const { scene } = useGLTF(url);
  // the material list feeds the "which material do variants paint" dropdown
  useEffect(() => {
    onMaterials?.(materialWeights(scene));
  }, [scene, onMaterials]);
  return (
    <Center top>
      <primitive object={scene} />
    </Center>
  );
}

function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer intensity={2.2} position={[0, 4, 2]} scale={[6, 3, 1]} rotation-x={Math.PI / 2.4} />
      <Lightformer intensity={1.2} position={[-4, 1.5, 1]} scale={[3, 2, 1]} rotation-y={Math.PI / 2} />
      <Lightformer intensity={0.9} color="#f3e6cf" position={[4, 1, -1]} scale={[3, 2, 1]} rotation-y={-Math.PI / 2} />
      <Lightformer intensity={0.5} position={[0, 1, -4]} scale={[6, 2, 1]} />
    </Environment>
  );
}

/** Exposes the WebGL canvas to the parent for snapshots. */
const Snapshot = forwardRef(function Snapshot(_, ref) {
  const { gl, scene, camera } = useThree();
  useImperativeHandle(
    ref,
    () => ({
    snapshot: () =>
      new Promise((resolve) => {
        gl.render(scene, camera);
        gl.domElement.toBlob((blob) => resolve(blob), 'image/webp', 0.9);
      }),
    }),
    [gl, scene, camera]
  );
  return null;
});

class ModelErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  componentDidUpdate(prev) {
    if (prev.url !== this.props.url && this.state.failed) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const ModelPreview = forwardRef(function ModelPreview({ url, onError, onLoaded, onMaterials, autoRotate = true }, ref) {
  const snapRef = useRef(null);
  useImperativeHandle(ref, () => ({ snapshot: () => snapRef.current?.snapshot() ?? Promise.resolve(null) }), []);

  // Blob URLs are cached by useGLTF: drop them when the file changes.
  useEffect(() => () => url?.startsWith('blob:') && useGLTF.clear(url), [url]);

  return (
    <Canvas dpr={DPR} camera={CAMERA} gl={GL}>
      <Snapshot ref={snapRef} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[3, 5, 3]} intensity={1.4} />
      <Studio />
      <ModelErrorBoundary url={url} onError={onError}>
        <Suspense fallback={null}>
          <Bounds fit clip observe margin={1.25}>
            <Model url={url} onMaterials={onMaterials} />
            <Loaded onLoaded={onLoaded} />
          </Bounds>
          {/* The model stays put (only the camera orbits): the shadow is drawn a few times, not every frame. */}
          <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={8} blur={2.4} far={3} frames={6} resolution={512} />
        </Suspense>
      </ModelErrorBoundary>
      <OrbitControls makeDefault autoRotate={autoRotate} autoRotateSpeed={0.8} enablePan={false} minDistance={0.2} maxDistance={20} />
    </Canvas>
  );
});

/** Rendered inside Suspense after the model resolved. */
function Loaded({ onLoaded }) {
  useEffect(() => {
    onLoaded?.();
  }, [onLoaded]);
  return null;
}

// The form re-renders on every keystroke; the scene only cares about its own props.
export default memo(ModelPreview);
