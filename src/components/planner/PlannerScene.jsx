import { Component, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Line, OrbitControls, useGLTF } from '@react-three/drei';
import { ACESFilmicToneMapping, BoxGeometry, Mesh, MeshBasicMaterial, Plane, Shape, Vector3 } from 'three';
import { Studio } from '../showroom/ProductViewer';
import { prepareModel } from '../showroom/model';
import { loadTextureSize, pbr, worldUV } from '../tour/materials';
import { baseY, ROOM_H, spec, TURN } from './plan';

/*
 * The planner's 3D room: a doll's house whose near walls disappear, the
 * furniture at its real size and the handles to move and turn it. It draws
 * the plan it is given and reports wishes ("item 3 towards x, z"); plan.js
 * decides what is allowed. Frames are drawn only when something changes.
 */

const GOLD = '#b8975a';
const RED = '#c5594c';
const FOV = 40;
const UP = new Vector3(0, 1, 0);

/* ---------------------------------------------------------------- room */

let floorMaterial = null;

function Room({ room, onEmpty }) {
  const { w, l } = room;
  const invalidate = useThree((s) => s.invalidate);
  const [textured, setTextured] = useState(Boolean(floorMaterial));
  useEffect(() => {
    if (floorMaterial) return;
    loadTextureSize(512, 4, ['oak'])
      .then(() => {
        floorMaterial ??= pbr('oak', { color: '#fff7ee', roughness: 1, normalScale: 0.5 });
        setTextured(true);
        invalidate();
      })
      .catch(() => {}); // plain floor
  }, [invalidate]);

  const floor = useMemo(() => {
    const g = new BoxGeometry(w, 0.08, l);
    g.translate(0, -0.04, 0);
    return worldUV(g, floorMaterial?.userData.metres ?? 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, l, textured]);
  useEffect(() => () => floor.dispose(), [floor]);

  const walls = [
    { key: 'n', width: w, position: [0, ROOM_H / 2, -l / 2], rot: 0 },
    { key: 's', width: w, position: [0, ROOM_H / 2, l / 2], rot: Math.PI },
    { key: 'w', width: l, position: [-w / 2, ROOM_H / 2, 0], rot: Math.PI / 2 },
    { key: 'e', width: l, position: [w / 2, ROOM_H / 2, 0], rot: -Math.PI / 2 },
  ];
  // a line every metre: something to judge distances by
  const grid = useMemo(() => {
    const pts = [];
    const y = 0.004;
    for (let x = -Math.floor(w / 2); x <= w / 2; x += 1) pts.push([x, y, -l / 2], [x, y, l / 2]);
    for (let z = -Math.floor(l / 2); z <= l / 2; z += 1) pts.push([-w / 2, y, z], [w / 2, y, z]);
    return pts;
  }, [w, l]);

  const tap = (e) => e.delta < 6 && onEmpty();
  return (
    <group>
      <mesh geometry={floor} receiveShadow onClick={tap}>
        {textured ? <primitive object={floorMaterial} attach="material" /> : <meshStandardMaterial color="#c9a77c" roughness={0.9} />}
      </mesh>
      <Line points={grid} segments color="#5b4630" lineWidth={1} transparent opacity={0.22} />
      {walls.map(({ key, width, position, rot }) => (
        // one-sided: seen from outside there is no wall
        <group key={key} position={position} rotation-y={rot}>
          <mesh receiveShadow>
            <planeGeometry args={[width, ROOM_H]} />
            <meshStandardMaterial color="#efe8dc" roughness={0.95} />
          </mesh>
          <mesh position={[0, -ROOM_H / 2 + 0.04, 0.006]}>
            <planeGeometry args={[width, 0.08]} />
            <meshStandardMaterial color="#fbf8f2" roughness={0.6} />
          </mesh>
        </group>
      ))}
      {[0.01, ROOM_H].map((y) => (
        <Line
          key={y}
          points={[
            [-w / 2, y, -l / 2],
            [w / 2, y, -l / 2],
            [w / 2, y, l / 2],
            [-w / 2, y, l / 2],
            [-w / 2, y, -l / 2],
          ]}
          color="#8d8168"
          lineWidth={1.5}
        />
      ))}
    </group>
  );
}

/* --------------------------------------------------------------- pieces */

const hitMaterial = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
const noRaycast = () => null;
/** The turning handle is drawn over everything, so it must also be grabbed before everything. */
function raycastFirst(raycaster, hits) {
  const from = hits.length;
  Mesh.prototype.raycast.call(this, raycaster, hits);
  for (let i = from; i < hits.length; i += 1) hits[i].distance = 0;
}

function Model({ product, hex }) {
  const { scene } = useGLTF(product.model_url);
  const invalidate = useThree((s) => s.invalidate);
  const piece = useMemo(() => {
    const p = prepareModel(scene, spec(product), { target: product.variant_material ?? null });
    p.object.traverse((o) => {
      o.raycast = noRaycast; // the box around it is easier to grab and far cheaper
    });
    return p;
  }, [scene, product]);
  useEffect(() => () => piece.dispose(), [piece]);
  useEffect(() => {
    piece.recolor(hex);
    invalidate();
  }, [piece, hex, invalidate]);
  return <primitive object={piece.object} />;
}

/** While the model loads, or when it cannot: a plain block of the same size. */
function Block({ w, d, h }) {
  return (
    <mesh position={[0, h / 2, 0]} castShadow receiveShadow raycast={noRaycast}>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color="#cdbfa8" roughness={0.9} transparent opacity={0.75} />
    </mesh>
  );
}

class ModelBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Follows a pointer over a horizontal plane while it is held down; the camera stands still meanwhile. */
function useFloorDrag({ onStart, onDrag, onEnd }) {
  const controls = useThree((s) => s.controls);
  const drag = useRef(null);
  const point = useMemo(() => new Vector3(), []);
  const stop = (e) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    e.stopPropagation();
    drag.current = null;
    if (controls) controls.enabled = true;
    e.target.releasePointerCapture?.(e.pointerId);
    onEnd?.();
  };
  // never leave the camera locked behind a removed item
  useEffect(
    () => () => {
      if (drag.current && controls) controls.enabled = true;
    },
    [controls]
  );
  return {
    onPointerDown: (e) => {
      if (e.button > 0 || drag.current) return;
      e.stopPropagation();
      e.target.setPointerCapture?.(e.pointerId);
      if (controls) controls.enabled = false;
      const plane = new Plane().setFromNormalAndCoplanarPoint(UP, e.point);
      drag.current = { id: e.pointerId, plane, data: onStart(e.point) };
    },
    onPointerMove: (e) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      e.stopPropagation();
      if (e.ray.intersectPlane(d.plane, point)) onDrag(point, d.data);
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onLostPointerCapture: stop,
  };
}

const Item = memo(function Item({ item, y, selected, blocked, onSelect, onMove, onTurn, onRelease }) {
  const { product, hex, x, z, rot } = item;
  const { w, d, h } = spec(product);
  const live = useRef(item);
  live.current = item;

  const move = useFloorDrag({
    onStart: (p) => {
      onSelect(item.id);
      return { dx: live.current.x - p.x, dz: live.current.z - p.z };
    },
    onDrag: (p, o) => onMove(item.id, p.x + o.dx, p.z + o.dz),
    onEnd: onRelease,
  });
  const turn = useFloorDrag({
    onStart: () => null,
    onDrag: (p) => {
      const angle = (Math.atan2(p.x - live.current.x, p.z - live.current.z) * 180) / Math.PI;
      onTurn(item.id, Math.round(angle / TURN) * TURN);
    },
    onEnd: onRelease,
  });

  const colour = blocked ? RED : GOLD;
  const big = useThree((s) => s.size.height < 520) ? 1.7 : 1; // a finger on a small screen
  const reach = d / 2 + 0.2 + 0.14 * big;
  const block = <Block w={w} d={d} h={h} />;
  return (
    <group position={[x, y, z]} rotation-y={(rot * Math.PI) / 180}>
      <ModelBoundary key={product.model_url} fallback={block}>
        <Suspense fallback={block}>
          <Model product={product} hex={hex} />
        </Suspense>
      </ModelBoundary>
      <mesh
        position={[0, h / 2, 0]}
        material={hitMaterial}
        {...move}
        onClick={(e) => e.stopPropagation()}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'grab';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      >
        <boxGeometry args={[Math.max(w, 0.18), Math.max(h, 0.18), Math.max(d, 0.18)]} />
      </mesh>
      {selected && (
        <group position-y={0.015}>
          <Line
            points={[
              [-w / 2, 0, -d / 2],
              [w / 2, 0, -d / 2],
              [w / 2, 0, d / 2],
              [-w / 2, 0, d / 2],
              [-w / 2, 0, -d / 2],
            ]}
            color={colour}
            lineWidth={3}
            depthTest={false}
            renderOrder={5}
          />
          <Line
            points={[
              [0, 0, d / 2],
              [0, 0, reach - 0.13 * big],
            ]}
            color={colour}
            lineWidth={2}
            depthTest={false}
            renderOrder={5}
          />
          <group position={[0, 0.005, reach]} scale={big}>
            <mesh rotation-x={-Math.PI / 2} renderOrder={6}>
              <circleGeometry args={[0.13, 32]} />
              <meshBasicMaterial color={colour} depthTest={false} transparent toneMapped={false} />
            </mesh>
            <TurnArrow />
            <mesh rotation-x={-Math.PI / 2} position-y={0.01} material={hitMaterial} raycast={raycastFirst} {...turn} onClick={(e) => e.stopPropagation()}>
              <circleGeometry args={[0.28, 24]} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
});

/** Two arrowheads on the turning handle. */
const arrows = [-1, 1].map((k) => {
  const s = new Shape();
  s.moveTo(0.095 * k, 0);
  s.lineTo(0.03 * k, 0.05);
  s.lineTo(0.03 * k, -0.05);
  s.closePath();
  return s;
});
function TurnArrow() {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.002} renderOrder={7} raycast={noRaycast}>
      <shapeGeometry args={[arrows]} />
      <meshBasicMaterial color="#ffffff" depthTest={false} transparent toneMapped={false} side={2} />
    </mesh>
  );
}

/* --------------------------------------------------------------- camera */

/** Shows the whole room again whenever its size, the window's shape or the chosen view changes. */
function Framing({ room, view }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls);
  const aspect = useThree((s) => Math.round((s.size.width / Math.max(s.size.height, 1)) * 10) / 10);
  const invalidate = useThree((s) => s.invalidate);
  const low = useThree((s) => s.size.height < 520); // a phone: the card of the chosen piece takes the bottom
  useEffect(() => {
    if (!controls) return;
    const { w, l } = room;
    const from = view.name === 'top' ? new Vector3(0, 1, 0.002) : new Vector3(0.42, 0.62, 0.71);
    from.normalize();
    controls.target.set(0, view.name === 'top' ? 0 : ROOM_H * 0.35, 0);
    // The nearest distance from which all eight corners of the room are in the picture.
    const corner = new Vector3();
    const seen = (dist) => {
      camera.position.copy(controls.target).addScaledVector(from, dist);
      camera.lookAt(controls.target);
      camera.updateMatrixWorld();
      for (const x of [-w / 2, w / 2])
        for (const y of [0, ROOM_H])
          for (const z of [-l / 2, l / 2]) {
            corner.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
            if (corner.z > -0.2) return false;
            corner.applyMatrix4(camera.projectionMatrix);
            if (Math.abs(corner.x) > 0.95 || corner.y > (low ? 0.86 : 0.92) || corner.y < (low ? -0.7 : -0.74)) return false;
          }
      return true;
    };
    let near = 1;
    let far = 60;
    for (let i = 0; i < 24; i += 1) {
      const mid = (near + far) / 2;
      if (seen(mid)) far = mid;
      else near = mid;
    }
    seen(far);
    controls.update();
    invalidate();
  }, [camera, controls, room, view, aspect, low, invalidate]);
  return null;
}

function Sun({ room }) {
  const r = Math.hypot(room.w, room.l) / 2 + 0.5;
  return (
    <directionalLight
      key={r}
      position={[room.w * 0.35 + 1, 7, room.l * 0.4 + 2]}
      intensity={1.9}
      color="#fff3e0"
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
      shadow-radius={4}
    >
      <orthographicCamera attach="shadow-camera" args={[-r, r, r, -r, 0.5, 24]} />
    </directionalLight>
  );
}

/**
 * room { w, l }, items, selectedId, blocked (the last wish was refused),
 * view { name: '3d' | 'top' } — a new object frames the room again.
 */
export default function PlannerScene({ room, items, selectedId, blocked, view, label, onSelect, onMove, onTurn, onRelease }) {
  const empty = useCallback(() => onSelect(null), [onSelect]);
  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    []
  );
  return (
    <Canvas
      aria-label={label}
      role="img"
      frameloop="demand"
      shadows="percentage"
      dpr={[1, 1.5]}
      camera={{ fov: FOV, near: 0.1, far: 120, position: [4, 6, 8] }}
      gl={{ antialias: true, alpha: true, toneMapping: ACESFilmicToneMapping }}
      onPointerMissed={(e) => e.type === 'click' && empty()}
      style={{ touchAction: 'none' }}
    >
      <ambientLight intensity={0.55} />
      <Sun room={room} />
      <Studio />
      <Room room={room} onEmpty={empty} />
      {items.map((item) => (
        <Item
          key={item.id}
          item={item}
          y={baseY(item, items)}
          selected={item.id === selectedId}
          blocked={blocked && item.id === selectedId}
          onSelect={onSelect}
          onMove={onMove}
          onTurn={onTurn}
          onRelease={onRelease}
        />
      ))}
      <OrbitControls makeDefault enableDamping dampingFactor={0.12} maxPolarAngle={Math.PI / 2 - 0.06} minDistance={1.5} maxDistance={60} />
      <Framing room={room} view={view} />
    </Canvas>
  );
}
