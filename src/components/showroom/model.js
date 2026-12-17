import { Box3, Color, Group, Vector3 } from 'three';

/*
 * Turning a catalogue GLB into a showroom piece: a private copy (its own
 * materials, so a colour variant or the focus glow never leaks into the
 * cached original), sitting on the floor, centred, resized to the real
 * size from the catalogue, plus recolouring of its "main" material.
 */

const box = new Box3();
const size = new Vector3();
const centre = new Vector3();

/** The material that covers the most geometry: the one a colour variant changes. */
function mainMaterial(root) {
  const weight = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const count = o.geometry.index?.count ?? o.geometry.attributes.position?.count ?? 0;
    for (const m of mats) {
      // glass, bulbs and leaves are never "the colour" of a product
      if (m.transparent || m.transmission > 0 || /glass|bulb|light|leaves|artwork/i.test(m.name)) continue;
      weight.set(m, (weight.get(m) ?? 0) + count / mats.length);
    }
  });
  let best = null;
  let max = -1;
  for (const [m, w] of weight) if (w > max) [best, max] = [m, w];
  return best;
}

/** Average colour of a texture, linear RGB (a tiny canvas read; white when unreadable). */
function averageColor(texture) {
  const out = new Color(1, 1, 1);
  const img = texture?.image;
  if (!img || !(img.width > 0)) return out;
  try {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data;
    let r = 0;
    let gr = 0;
    let b = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i];
      gr += d[i + 1];
      b += d[i + 2];
    }
    const n = d.length / 4;
    out.setRGB(r / n / 255, gr / n / 255, b / n / 255, 'srgb'); // converted to linear
  } catch {
    // tainted canvas (cross-origin without CORS): keep white
  }
  return out;
}

/**
 * Prepares a fresh copy of `scene` for a product of `w × d × h` metres.
 * Returns { object, recolor(hex|null), setGlow(0..1), dispose() }.
 */
export function prepareModel(scene, { w, d, h }, { shadows = true } = {}) {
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

  const main = mainMaterial(model);
  const base = main
    ? { color: main.color.clone(), avg: averageColor(main.map), hasMap: Boolean(main.map) }
    : null;

  const tint = new Color();
  function recolor(hex) {
    if (!main) return;
    if (!hex) {
      main.color.copy(base.color);
      return;
    }
    tint.set(hex); // linear
    if (base.hasMap) {
      // texture × colour: divide out the texture's own average so the
      // surface averages to the swatch while keeping grain and seams
      tint.r /= Math.max(base.avg.r, 0.04);
      tint.g /= Math.max(base.avg.g, 0.04);
      tint.b /= Math.max(base.avg.b, 0.04);
      const k = Math.max(tint.r, tint.g, tint.b);
      if (k > 3) tint.multiplyScalar(3 / k);
    }
    main.color.copy(tint);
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

  return { object: wrapper, recolor, setGlow, dispose, hasVariantTarget: Boolean(main) };
}
