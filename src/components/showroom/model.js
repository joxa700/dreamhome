import { Box3, Color, Group, Vector3 } from 'three';

/*
 * Turning a catalogue GLB into a showroom piece: a private copy (its own
 * materials, so a colour variant or the focus glow never leaks into the
 * cached original), sitting on the floor, centred, resized to the real
 * size from the catalogue, plus recolouring of one material: the one the
 * product's variant_material names (admin form), or the largest one.
 */

const box = new Box3();
const size = new Vector3();
const centre = new Vector3();

// glass, bulbs, leaves and pictures are never "the colour" of a product
const NOT_PAINTABLE = /glass|bulb|light|leaves|artwork/i;
const paintable = (m) => !(m.transparent || m.transmission > 0 || NOT_PAINTABLE.test(m.name));

/**
 * The materials of a model by name, heaviest first: [{ name, weight, paintable }].
 * weight = indices (or vertices) drawn with it. Several meshes may share
 * one material name (a split model, a cloned material): they count as one.
 */
export function materialWeights(root) {
  const byName = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const count = o.geometry.index?.count ?? o.geometry.attributes.position?.count ?? 0;
    for (const m of mats) {
      const name = m.name || '';
      const e = byName.get(name) ?? { name, weight: 0, paintable: paintable(m) };
      e.weight += count / mats.length;
      byName.set(name, e);
    }
  });
  return [...byName.values()].sort((a, b) => b.weight - a.weight);
}

/** The name a colour variant paints: `target` when the model has it, else the heaviest paintable material. */
export function variantTarget(root, target) {
  const list = materialWeights(root);
  if (target && list.some((e) => e.name === target)) return target;
  return list.find((e) => e.paintable)?.name ?? null;
}

const SIZE = 64;
const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/**
 * Average colour (linear RGB) of a texture where `meshes` actually use it:
 * sampled at their vertices' UVs, so a texture atlas shared by leather and
 * wooden legs averages the leather only. The whole image when there are no
 * UVs; white when the image cannot be read.
 */
function averageColor(texture, meshes) {
  const out = new Color(1, 1, 1);
  const img = texture?.image;
  if (!img || !(img.width > 0)) return out;
  try {
    const c = document.createElement('canvas');
    c.width = SIZE;
    c.height = SIZE;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, SIZE, SIZE);
    const d = g.getImageData(0, 0, SIZE, SIZE).data;
    const sum = [0, 0, 0];
    let n = 0;
    const add = (o) => {
      // average in linear light: a dark leather must not read lighter than it is
      sum[0] += srgbToLinear(d[o] / 255);
      sum[1] += srgbToLinear(d[o + 1] / 255);
      sum[2] += srgbToLinear(d[o + 2] / 255);
      n += 1;
    };
    const { offset, repeat, flipY } = texture;
    for (const mesh of meshes) {
      const uv = mesh.geometry.attributes.uv;
      if (!uv) continue;
      // through the index: a split model's parts share one vertex buffer
      const index = mesh.geometry.index;
      const count = index ? index.count : uv.count;
      const step = Math.max(1, Math.floor(count / 4000));
      for (let j = 0; j < count; j += step) {
        const i = index ? index.getX(j) : j;
        let u = uv.getX(i) * repeat.x + offset.x;
        let v = uv.getY(i) * repeat.y + offset.y;
        u -= Math.floor(u);
        v -= Math.floor(v);
        const x = Math.min(SIZE - 1, Math.floor(u * SIZE));
        const y = Math.min(SIZE - 1, Math.floor((flipY ? 1 - v : v) * SIZE));
        add((y * SIZE + x) * 4);
      }
    }
    if (!n) for (let o = 0; o < d.length; o += 4) add(o);
    out.setRGB(sum[0] / n, sum[1] / n, sum[2] / n); // already linear
  } catch {
    // tainted canvas (cross-origin without CORS): keep white
  }
  return out;
}

/**
 * Prepares a fresh copy of `scene` for a product of `w × d × h` metres.
 * `target`: the material name colour variants paint (null = the largest).
 * Returns { object, recolor(hex|null), setGlow(0..1), dispose() }.
 */
export function prepareModel(scene, { w, d, h }, { shadows = true, target = null } = {}) {
  const model = scene.clone(true);
  const materials = new Set();
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = shadows;
    o.receiveShadow = shadows;
    if (Array.isArray(o.material)) o.material = o.material.map((m) => m.clone());
    else o.material = o.material.clone();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => materials.add(m));
  });

  // Sit on the floor, centred on (0, 0) in x / z.
  model.updateMatrixWorld(true);
  box.setFromObject(model);
  box.getSize(size);
  box.getCenter(centre);
  model.position.set(-centre.x, -box.min.y, -centre.z);

  // Real size from the catalogue. Per axis, but never distorted by more
  // than ±20 % against the height scale (a model exported lying on its
  // side or with an odd pivot must not turn into a pancake).
  const sy = h / Math.max(size.y, 1e-4);
  const clamp = (s) => Math.min(Math.max(s, sy * 0.8), sy * 1.2);
  const wrapper = new Group();
  wrapper.add(model);
  wrapper.scale.set(clamp(w / Math.max(size.x, 1e-4)), sy, clamp(d / Math.max(size.z, 1e-4)));

  // every clone of the target material (meshes sharing it got one each)
  const targetName = variantTarget(model, target);
  const painted = targetName == null ? [] : [...materials].filter((m) => m.name === targetName && m.color);
  // the meshes drawn with the target, for the texture average under them
  const paintedMeshes = [];
  model.traverse((o) => {
    if (o.isMesh && (Array.isArray(o.material) ? o.material : [o.material]).some((m) => m.name === targetName)) paintedMeshes.push(o);
  });
  const avg = new Map(); // texture → its average colour, read once
  const base = new Map(
    painted.map((m) => {
      if (m.map && !avg.has(m.map)) avg.set(m.map, averageColor(m.map, paintedMeshes));
      return [m, { color: m.color.clone(), avg: m.map ? avg.get(m.map) : null }];
    })
  );

  const tint = new Color();
  function recolor(hex) {
    for (const m of painted) {
      const b = base.get(m);
      if (!hex) {
        m.color.copy(b.color);
        continue;
      }
      tint.set(hex); // linear
      if (b.avg) {
        // texture × colour: divide out the texture's own average so the
        // surface averages to the swatch while keeping grain and seams.
        // A near-black leather needs a strong lift to reach "cognac".
        tint.r /= Math.max(b.avg.r, 0.004);
        tint.g /= Math.max(b.avg.g, 0.004);
        tint.b /= Math.max(b.avg.b, 0.004);
        const k = Math.max(tint.r, tint.g, tint.b);
        if (k > 40) tint.multiplyScalar(40 / k);
      }
      m.color.copy(tint);
    }
  }

  const gold = new Color('#b8975a');
  const glowBase = new Map([...materials].map((m) => [m, { e: m.emissive?.clone(), i: m.emissiveIntensity ?? 1 }]));
  function setGlow(k) {
    for (const m of materials) {
      if (!m.emissive) continue;
      const b = glowBase.get(m);
      if (k <= 0.001) {
        m.emissive.copy(b.e);
        m.emissiveIntensity = b.i;
      } else {
        // a warm lift, not a neon: 5 % of the way to gold at full focus
        m.emissive.copy(b.e).multiplyScalar(b.i).lerp(gold, 0.05 * Math.min(1, k));
        m.emissiveIntensity = 1;
      }
    }
  }

  function dispose() {
    // geometries and textures belong to the cached GLB; only our clones go
    materials.forEach((m) => m.dispose());
  }

  return { object: wrapper, recolor, setGlow, dispose, hasVariantTarget: painted.length > 0 };
}
