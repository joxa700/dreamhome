import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Box3, Group, MeshStandardMaterial, Vector3 } from 'three';
import { CUT_H, FURNITURE, MODEL_NAMES, WALL_H } from './floorplan';
import { ART, buildFurniture } from './Built';
import { artTexture, getMaterials, tourUrl } from './materials';
import { shell } from './Apartment';

/*
 * Poly Haven models (CC0, glTF + meshopt + WebP, /public/tour/models) placed
 * and resized to real metres, plus everything Built.js models itself.
 * Pieces flagged `ceiling` (pendants), the ceiling fixtures and curtain
 * tracks are shown only with the ceiling; curtains grow with the walls.
 */

export const modelUrl = (name) => tourUrl(`models/${name}.glb`);

const box = new Box3();
const size = new Vector3();
const centre = new Vector3();

function Piece({ item }) {
  const { scene } = useGLTF(modelUrl(item.m));

  const object = useMemo(() => {
    const model = scene.clone(true);
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      // Glass globes of the pendants glow at night.
      const m = o.material;
      if (m?.name?.includes('globe')) {
        o.material = getMaterials().globe;
        o.castShadow = false;
      }
    });

    // Sit on the floor, centred on (0, 0) in x/z, then resize to metres.
    model.updateMatrixWorld(true);
    box.setFromObject(model);
    box.getSize(size);
    box.getCenter(centre);
    model.position.set(-centre.x, -box.min.y, -centre.z);

    const [w, h, d] = item.size ?? [];
    const k = w ? w / size.x : h ? h / size.y : d ? d / size.z : 1; // uniform fallback
    const wrapper = new Group();
    wrapper.add(model);
    wrapper.scale.set(w ? w / size.x : k, h ? h / size.y : k, d ? d / size.z : k);
    return wrapper;
  }, [scene, item]);

  return (
    <primitive
      object={object}
      position={[item.at[0], item.y ?? 0, item.at[1]]}
      rotation={[0, ((item.rot ?? 0) * Math.PI) / 180, 0]}
    />
  );
}

function BuiltSet({ parts, shadows = true }) {
  return parts.map(({ key, material, geometry }) => (
    <mesh key={key} geometry={geometry} material={material} castShadow={shadows} receiveShadow />
  ));
}

function Artworks() {
  const items = useMemo(
    () =>
      ART.map((a) => ({
        ...a,
        material: new MeshStandardMaterial({ map: artTexture(a.seed, a.w / a.h), roughness: 0.85 }),
      })),
    []
  );
  return items.map((a) => {
    const t = (a.yaw * Math.PI) / 180;
    const off = 0.032;
    return (
      <mesh key={a.seed} position={[a.at[0] + Math.sin(t) * off, a.y, a.at[1] + Math.cos(t) * off]} rotation-y={t} material={a.material}>
        <planeGeometry args={[a.w, a.h]} />
      </mesh>
    );
  });
}

export default function Furniture() {
  const built = useMemo(() => buildFurniture(getMaterials()), []);
  const ceilingRef = useRef();
  const drapesRef = useRef();
  const floorItems = FURNITURE.filter((f) => !f.ceiling);
  const ceilingItems = FURNITURE.filter((f) => f.ceiling);

  useFrame(() => {
    if (ceilingRef.current) ceilingRef.current.visible = shell.inside && shell.grow > 0.97;
    if (drapesRef.current) {
      const low = CUT_H / WALL_H;
      drapesRef.current.scale.y = low + (1 - low) * shell.walls;
    }
  });

  return (
    <group>
      {floorItems.map((item, i) => (
        <Piece key={i} item={item} />
      ))}
      <BuiltSet parts={built.main} />
      <Artworks />
      <group ref={drapesRef} scale-y={CUT_H / WALL_H}>
        <BuiltSet parts={built.drapes} />
      </group>
      <group ref={ceilingRef} visible={false}>
        <BuiltSet parts={built.ceiling} shadows={false} />
        {ceilingItems.map((item, i) => (
          <Piece key={i} item={item} />
        ))}
      </group>
    </group>
  );
}

export function preloadFurniture() {
  MODEL_NAMES.forEach((name) => useGLTF.preload(modelUrl(name)));
}
