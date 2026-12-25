import {
  AdditiveBlending,
  BufferAttribute,
  CanvasTexture,
  Color,
  DoubleSide,
  EquirectangularReflectionMapping,
  MeshStandardMaterial,
  RepeatWrapping,
  ShaderChunk,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
} from 'three';

/*
 * PBR materials of the tour. Texture sets (ambientCG, CC0 — see
 * public/tour/CREDITS.md) live in /public/tour/textures as
 * <set>_<size>_{color,normal,orm}.webp, size ∈ 128 | 512 | 1024.
 * orm packs ambient occlusion (R) and roughness (G) in one file.
 *
 * Progressive loading: every set is a fixed trio of Texture objects. The
 * tiny 128 px images arrive first (behind the loading screen), then the
 * 512 / 1024 px ones replace the image in place — every material that
 * uses the set sharpens at once, no material is rebuilt.
 *
 * UVs are in world metres (see worldUV), so `metres` says how much floor or
 * wall one texture covers — tiles, planks and weave keep their real size.
 */

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const tourUrl = (path) => `${BASE}/tour/${path}`;

export const TEXTURE_SETS = {
  oak: 1.0, // chevron oak parquet
  tileWarm: 1.2, // 60 × 120 cm marble-look porcelain, staggered
  tileBath: 1.2, // 60 × 60 cm grey marble
  tileWall: 1.2, // 60 × 120 cm white marble, wall cladding
  marble: 1.4, // worktops, vanity, backsplash
  plaster: 2.4, // walls and ceiling
  linen: 0.35, // upholstery, bedding, curtains (tinted per use)
  carpet: 0.7, // rugs, bath mat, towels
  walnut: 1.4,
  lightOak: 1.4,
};
const MAPS = ['color', 'normal', 'orm'];

const sets = {};
function set(name) {
  if (sets[name]) return sets[name];
  const make = (srgb) => {
    const t = new Texture();
    t.wrapS = t.wrapT = RepeatWrapping;
    if (srgb) t.colorSpace = SRGBColorSpace;
    return t;
  };
  sets[name] = { color: make(true), normal: make(false), orm: make(false) };
  return sets[name];
}

const loader = new TextureLoader();

/** One map of one set. texture.userData: `size` it shows now, `wanted` = the last one asked for, `job` = its request. */
function loadMap(name, map, size, anisotropy) {
  const tex = set(name)[map];
  const own = tex.userData;
  if (own.wanted === size) return own.job;
  own.wanted = size;
  own.job = loader.loadAsync(tourUrl(`textures/${name}_${size}_${map}.webp`)).then(
    (loaded) => {
      if (own.wanted !== size && own.size) return; // another size was picked meanwhile
      // three.js gives a texture GPU storage of a fixed size on its first upload; without
      // dispose() a bigger image does not fit into it and the old blurry one stays.
      tex.dispose();
      tex.image = loaded.image;
      tex.anisotropy = anisotropy;
      tex.needsUpdate = true;
      own.size = size;
    },
    (error) => {
      if (own.wanted === size) {
        own.wanted = own.size; // may be asked for again
        own.job = Promise.resolve();
      }
      throw error;
    }
  );
  return own.job;
}

/**
 * Load (or switch to) one texture size for every set, or only for `names`
 * (the showroom uses a few sets). Later calls win. `relief` = anisotropy of the normal and orm maps.
 */
export const loadTextureSize = (size, anisotropy = 4, names = Object.keys(TEXTURE_SETS), relief = anisotropy) =>
  Promise.all(names.flatMap((name) => MAPS.map((map) => loadMap(name, map, size, map === 'color' ? anisotropy : relief))));

/** The sharp textures of a quality level (QUALITY), within what this GPU can do. */
export function loadSharpTextures(q, gl, names) {
  const max = gl.capabilities.getMaxAnisotropy();
  return loadTextureSize(q.tex, Math.min(q.anisotropy, max), names, Math.min(q.reliefAnisotropy, max));
}

/**
 * What the first frame needs: 128 px for the sets that have nothing yet. Sets
 * that are already sharp stay, but never above `max`: after a graphics crash
 * the scene must not start with the big textures again.
 */
export function firstTextures(max, names = Object.keys(TEXTURE_SETS)) {
  const jobs = names.flatMap((name) =>
    MAPS.map((map) => {
      const { size } = set(name)[map].userData;
      if (!size) return loadMap(name, map, 128, 4);
      return size > max ? loadMap(name, map, max, 4) : null;
    })
  );
  return Promise.all(jobs);
}

/** The textures and materials here outlive a canvas: let go of its renderer when it closes. */
export function releaseMaterials() {
  Object.values(sets).forEach((s) => Object.values(s).forEach((tex) => tex.dispose()));
  if (cache) Object.values(cache).forEach((m) => m.dispose());
}

/* ------------------------------------------------------------- world UVs */

/**
 * Box-project UVs from world-space positions: the dominant normal axis picks
 * the plane (floor → x/z, walls → x/y or z/y). Geometry must already be in
 * world space (merged shell, built furniture).
 */
export function worldUV(geometry, metres) {
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    let u;
    let v;
    if (ay >= ax && ay >= az) [u, v] = [x, -z];
    else if (ax >= az) [u, v] = [z, y];
    else [u, v] = [x, y];
    uv[i * 2] = u / metres;
    uv[i * 2 + 1] = v / metres;
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  return geometry;
}

/* ------------------------------------------------------------ materials */

/*
 * Two savings that leave the picture as it is; they pay for the sharp textures on "medium":
 * - occlusion and roughness share one file: read it once per pixel, not twice;
 * - surfaces turned away from the sun (ceilings, most walls) get nothing from it: skip its five shadow samples.
 */
const AO = ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv )', 'texelRoughness');
const LIGHTS = ShaderChunk.lights_fragment_begin.replace(
  /(directLight\.color \*= \( directLight\.visible && receiveShadow)( \) \? getShadow\( directionalShadowMap)/,
  '$1 && dot( geometryNormal, directLight.direction ) > 0.0$2'
);
function lighten(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', AO).replace('#include <lights_fragment_begin>', LIGHTS);
}

export function pbr(name, { color = '#ffffff', roughness = 1, metalness = 0, normalScale = 1, aoMapIntensity = 1, ...rest } = {}) {
  const s = set(name);
  const m = new MeshStandardMaterial({
    color,
    map: s.color,
    normalMap: s.normal,
    normalScale: new Vector2(normalScale, normalScale),
    roughnessMap: s.orm,
    aoMap: s.orm,
    aoMapIntensity,
    roughness,
    metalness,
    ...rest,
  });
  m.onBeforeCompile = lighten;
  m.userData.metres = TEXTURE_SETS[name];
  return m;
}

const plain = (color, roughness, metalness = 0, extra = {}) => new MeshStandardMaterial({ color, roughness, metalness, ...extra });

/** Lamp shades and bulbs glow at night; TourCanvas drives their emissive intensity. */
export const glowMaterials = new Set();
function glow(color, emissive, base = 0.05, max = 2.4, extra = {}) {
  const m = new MeshStandardMaterial({ color, emissive: new Color(emissive), emissiveIntensity: base, roughness: 0.7, ...extra });
  m.userData.glow = { base, max };
  glowMaterials.add(m);
  return m;
}

let cache = null;

export function getMaterials() {
  if (cache) return cache;
  cache = {
    // floors
    oak: pbr('oak', { color: '#fff7ee', roughness: 1, normalScale: 0.6 }),
    tileWarm: pbr('tileWarm', { color: '#fbf6ee', roughness: 1, normalScale: 0.5 }),
    tileBath: pbr('tileBath', { color: '#f4f2ee', roughness: 1, normalScale: 0.5 }),
    tileWall: pbr('tileWall', { color: '#ffffff', roughness: 1, normalScale: 0.4 }),
    marble: pbr('marble', { color: '#ffffff', roughness: 1, normalScale: 0.3 }),
    // shell
    wall: pbr('plaster', { color: '#f3ece1', roughness: 1, normalScale: 0.35, aoMapIntensity: 0.4, emissive: new Color('#f6ede0'), emissiveIntensity: 0.06 }),
    ceiling: pbr('plaster', { color: '#f7f4ee', roughness: 1, normalScale: 0.25, aoMapIntensity: 0.3, side: DoubleSide, emissive: new Color('#fbf3e6'), emissiveIntensity: 0.34 }),
    cap: plain('#2b2926', 0.8),
    frame: plain('#2e2d2b', 0.35, 0.6),
    glass: new MeshStandardMaterial({
      color: '#000000',
      roughness: 0.03,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      envMapIntensity: 1.4,
    }),
    door: pbr('walnut', { color: '#d8c8b6', roughness: 0.9, normalScale: 0.4 }),
    skirting: plain('#ebe6dc', 0.5),
    ground: plain('#d3cfc6', 1),
    slab: plain('#cbbfa9', 0.9),
    // textiles (one weave, many tints)
    sofa: pbr('linen', { color: '#d8cbb5', roughness: 1, normalScale: 0.8 }),
    headboard: pbr('linen', { color: '#b9ab98', roughness: 1, normalScale: 0.8 }),
    bedding: pbr('linen', { color: '#f6f3ee', roughness: 1, normalScale: 0.5 }),
    throwSage: pbr('linen', { color: '#9aa58f', roughness: 1, normalScale: 0.8 }),
    throwClay: pbr('linen', { color: '#c48a6a', roughness: 1, normalScale: 0.8 }),
    pillowSand: pbr('linen', { color: '#d9c7a7', roughness: 1, normalScale: 0.8 }),
    kidsBedding: pbr('linen', { color: '#a9bccb', roughness: 1, normalScale: 0.6 }),
    curtain: pbr('linen', { color: '#f2ede4', roughness: 1, normalScale: 0.5, side: DoubleSide, transparent: true, opacity: 0.93 }),
    rug: pbr('carpet', { color: '#e3d8c6', roughness: 1, normalScale: 1 }),
    rugGrey: pbr('carpet', { color: '#bfb9b0', roughness: 1, normalScale: 1 }),
    rugKids: pbr('carpet', { color: '#d9cdb8', roughness: 1, normalScale: 1 }),
    towel: pbr('carpet', { color: '#f3efe8', roughness: 1, normalScale: 1.2 }),
    towelSage: pbr('carpet', { color: '#a7b09c', roughness: 1, normalScale: 1.2 }),
    // wood, lacquer, metal, ceramic
    walnut: pbr('walnut', { color: '#ffffff', roughness: 0.9, normalScale: 0.5 }),
    lightOak: pbr('lightOak', { color: '#ffffff', roughness: 0.9, normalScale: 0.5 }),
    lacquer: plain('#e7e1d6', 0.38),
    lacquerDark: plain('#3e4541', 0.42),
    blackMetal: plain('#1d1c1b', 0.42, 0.75),
    brass: plain('#b8955a', 0.28, 1),
    chrome: plain('#d9d9d9', 0.08, 1),
    steel: plain('#b9b8b4', 0.3, 1),
    ceramic: plain('#fbfbf9', 0.08),
    ceramicMatte: plain('#ece7df', 0.55),
    cooktop: plain('#121212', 0.12),
    screen: plain('#0b0b0c', 0.1, 0.2),
    mirror: plain('#ffffff', 0.02, 1),
    leather: plain('#5a3c28', 0.5),
    books: plain('#ffffff', 0.75, 0, { vertexColors: true }),
    // light emitters
    globe: glow('#f3eee6', '#ffd7a0', 0.06, 3.2, { roughness: 0.35 }),
    shade: glow('#f5ecdc', '#ffcf8a', 0.04, 1.6, { side: DoubleSide }),
    bulb: glow('#ffffff', '#ffe0b0', 0.3, 6),
    downlight: glow('#f4f1ea', '#ffe6c4', 0.15, 4.5),
    led: glow('#ffffff', '#ffe9cc', 0.2, 3.2),
  };
  return cache;
}

/* --------------------------------------------------- procedural pictures */

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const ART_PALETTES = [
  ['#efe6d8', '#c9825f', '#e3c9a8', '#2f3b3a', '#9aa58f'],
  ['#f2ede4', '#b8975a', '#d8ccb7', '#1f1f1f', '#a2473c'],
  ['#e9e4da', '#5c7a8a', '#c7b49a', '#e2a978', '#2b2926'],
];

/** Abstract paintings drawn on a canvas — our own, nothing to license. */
export function artTexture(seed, aspect = 0.75) {
  const w = 512;
  const h = Math.round(w / aspect);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const r = rng(seed * 7919 + 13);
  const pal = ART_PALETTES[seed % ART_PALETTES.length];
  g.fillStyle = pal[0];
  g.fillRect(0, 0, w, h);
  // soft blocks of colour
  for (let i = 0; i < 4; i += 1) {
    g.globalAlpha = 0.85;
    g.fillStyle = pal[1 + (i % (pal.length - 1))];
    g.beginPath();
    const cx = r() * w;
    const cy = r() * h;
    if (r() > 0.5) g.arc(cx, cy, w * (0.12 + r() * 0.22), 0, Math.PI * 2);
    else g.ellipse(cx, cy, w * (0.15 + r() * 0.3), h * (0.06 + r() * 0.12), r() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  // a brush line
  g.globalAlpha = 0.9;
  g.strokeStyle = pal[3];
  g.lineWidth = 6 + r() * 10;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(w * 0.1, h * (0.3 + r() * 0.4));
  g.bezierCurveTo(w * 0.4, h * r(), w * 0.6, h * r(), w * 0.9, h * (0.3 + r() * 0.4));
  g.stroke();
  // canvas grain
  g.globalAlpha = 0.06;
  for (let i = 0; i < 2500; i += 1) {
    g.fillStyle = r() > 0.5 ? '#000' : '#fff';
    g.fillRect(r() * w, r() * h, 1.5, 1.5);
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Cover colours for built book rows (vertex colours, one draw call for all books). */
export function spineColors(seed, n) {
  const r = rng(seed);
  const tones = ['#7b5e45', '#2f3b3a', '#b8975a', '#d8ccb7', '#a2473c', '#5c7a8a', '#efe6d8', '#3a3835', '#9aa58f', '#c9825f'];
  return Array.from({ length: n }, () => tones[Math.floor(r() * tones.length)]);
}

/** Night backdrop: a deep blue sky with a warm city glow and lit windows on the horizon. */
export function nightSkyTexture() {
  const w = 2048;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#060a14');
  sky.addColorStop(0.42, '#14213a');
  sky.addColorStop(0.5, '#3a3a4a');
  sky.addColorStop(0.52, '#0d0f14');
  sky.addColorStop(1, '#050608');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const r = rng(99);
  // skyline blocks with rows of lit windows
  for (let x = 0; x < w; ) {
    const bw = 10 + r() * 34;
    const bh = 6 + r() * 36 * (r() > 0.88 ? 2.4 : 1);
    g.fillStyle = r() > 0.5 ? '#0b0e15' : '#10131b';
    g.fillRect(x, h * 0.5 - bh, bw, bh + 4);
    for (let row = h * 0.5 - bh + 3; row < h * 0.5 - 2; row += 3.2) {
      for (let col = x + 2; col < x + bw - 2; col += 3) {
        if (r() > 0.22) continue;
        g.fillStyle = r() > 0.25 ? '#ffcf86' : '#d9e6ff';
        g.globalAlpha = 0.35 + r() * 0.45;
        g.fillRect(col, row, 1.3, 1.6);
      }
    }
    g.globalAlpha = 1;
    x += bw + r() * 5;
  }
  // street lights below the horizon, thinning out towards the viewer
  for (let i = 0; i < 1400; i += 1) {
    g.fillStyle = r() > 0.4 ? '#ffb85c' : '#fff0d0';
    g.globalAlpha = 0.2 + r() * 0.5;
    const y = h * 0.5 + 3 + Math.pow(r(), 3) * h * 0.1;
    g.fillRect(r() * w, y, 1.2, 1.2);
  }
  g.globalAlpha = 1;
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.mapping = EquirectangularReflectionMapping;
  return tex;
}
