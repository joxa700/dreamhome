import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Box3, Color, Group, MeshStandardMaterial, Vector3 } from 'three';
import { FURNITURE, MODEL_NAMES } from './floorplan';

/*
 * Kenney Furniture Kit (CC0, kenney.nl) — low-poly GLB models in
 * /public/tour/models. Kenney's toy colours are swapped for the DREAMHOME
 * palette by material name, and every model is resized to real-world metres.
 */

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const modelUrl = (name) => `${BASE}/tour/models/${name}.glb`;

// Kenney material name → { color, roughness, metalness }
const PALETTE = {
  carpet: ['#d4c6ae', 0.95, 0],
  carpetDarker: ['#bcab90', 0.95, 0],
  carpetBlue: ['#57534d', 0.9, 0],
  carpetWhite: ['#f5f2ec', 0.8, 0],
  wood: ['#b9915f', 0.6, 0],
  woodDark: ['#7a5a3d', 0.6, 0],
  metal: ['#c9c4ba', 0.35, 0.6],
  metalDark: ['#2f2e2c', 0.4, 0.5],
  metalMedium: ['#6d6a64', 0.4, 0.5],
  metalLight: ['#f0ede6', 0.3, 0.2],
  plant: ['#5f7b57', 0.8, 0],
  _defaultMat: ['#ece7dd', 0.6, 0],
};

const TONES = {
  sofa: { carpetBlue: ['#cdbda4', 0.95, 0], carpet: ['#cdbda4', 0.95, 0], metal: ['#2f2e2c', 0.4, 0.5], wood: ['#5e452f', 0.6, 0] },
  rug: { carpet: ['#e5dac8', 1, 0], carpetDarker: ['#cbbca3', 1, 0], wood: ['#57534d', 1, 0] },
  walnut: { wood: ['#7a5a3d', 0.55, 0], woodDark: ['#5e452f', 0.55, 0], carpet: ['#cdbda4', 0.95, 0] },
  oak: { wood: ['#c19b6c', 0.6, 0], woodDark: ['#a4815a', 0.6, 0] },
  kitchen: { wood: ['#eee8dd', 0.45, 0], woodDark: ['#3a3835', 0.4, 0], metal: ['#2f2e2c', 0.35, 0.6] },
  bed: { carpetWhite: ['#f7f4ef', 0.9, 0], carpet: ['#c9b796', 0.95, 0], wood: ['#7a5a3d', 0.6, 0], metal: ['#2f2e2c', 0.4, 0.5] },
  vanity: { carpetWhite: ['#f6f3ee', 0.25, 0], metalDark: ['#2f2e2c', 0.35, 0.6], metalLight: ['#7a5a3d', 0.55, 0] },
};

/** Lamp shades glow at night: TourCanvas animates these. */
export const glowMaterials = new Set();
const materialCache = new Map();

function materialFor(source, tone) {
  const name = source.name || '_defaultMat';
  const key = `${tone ?? ''}:${name}`;
  if (materialCache.has(key)) return materialCache.get(key);

  let mat;
  if (name === 'glass') {
    mat = new MeshStandardMaterial({ color: '#d6e4e6', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35 });
  } else if (name === 'lamp') {
    mat = new MeshStandardMaterial({ color: '#fbf1dc', roughness: 0.6, emissive: new Color('#ffcf8a'), emissiveIntensity: 0.05 });
    glowMaterials.add(mat);
  } else {
    const [color, roughness, metalness] = TONES[tone]?.[name] ?? PALETTE[name] ?? PALETTE._defaultMat;
    mat = new MeshStandardMaterial({ color, roughness, metalness });
  }
  materialCache.set(key, mat);
  return mat;
}

const box = new Box3();
const size = new Vector3();

function Piece({ item }) {
  const { scene } = useGLTF(modelUrl(item.m));

  const object = useMemo(() => {
    const model = scene.clone(true);
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material)
        ? o.material.map((m) => materialFor(m, item.tone))
        : materialFor(o.material, item.tone);
    });

    // Sit on the floor, centred on (0, 0) in x/z, then resize to metres.
    model.updateMatrixWorld(true);
    box.setFromObject(model);
    box.getSize(size);
    const centre = box.getCenter(new Vector3());
    model.position.set(-centre.x, -box.min.y, -centre.z);

    const [w, h, d] = item.size ?? [];
    const k = w ? w / size.x : h ? h / size.y : d ? d / size.z : 1; // uniform fallback
    const sx = w ? w / size.x : k;
    const sy = h ? h / size.y : k;
    const sz = d ? d / size.z : k;

    const wrapper = new Group();
    wrapper.add(model);
    wrapper.scale.set(sx, sy, sz);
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

export default function Furniture() {
  return (
    <group>
      {FURNITURE.map((item, i) => (
        <Piece key={i} item={item} />
      ))}
    </group>
  );
}

export function preloadFurniture() {
  MODEL_NAMES.forEach((name) => useGLTF.preload(modelUrl(name)));
}
