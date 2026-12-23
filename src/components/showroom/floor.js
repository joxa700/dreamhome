import { Color, MeshStandardMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader, Vector2 } from 'three';
import { HALL } from './layout';

/*
 * The showroom floor: light-oak herringbone (60 × 12 cm planks, the zigzags run
 * along the aisle) with two thin brushed-gold lines set into it at the aisle's edges.
 *
 * The planks are one baked, seamless 3.39 m tile (scripts/showroom-floor.mjs,
 * CC0 oak — public/CREDITS.md), so mipmaps and anisotropy keep the distance
 * calm. The shader adds what a tile cannot have: every plank of the hall gets its
 * own slight tone (the repeat disappears), fading out before planks get
 * smaller than a pixel. The gold lines are drawn here too, with their exact
 * pixel coverage, so they neither flicker nor cost a draw call.
 *
 * UVs come from worldUV(geometry, FLOOR_TILE): u = x, v = −z, in tiles.
 */

const PLANK_W = 0.12;
const PLANK_N = 5; // length / width
const REPEAT = 20; // zigzags per tile
export const FLOOR_TILE = REPEAT * Math.SQRT2 * PLANK_W; // metres

const INLAY_Z = 2; // the lines run this far from the hall's middle: z = 8 and z = 12
const INLAY_W = 0.016;

const url = (size, map) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/showroom/floor/herringbone_${size}_${map}.webp`;

const texture = (colorSpace) => {
  const t = new Texture();
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = colorSpace;
  return t;
};
const maps = { color: texture(SRGBColorSpace), normal: texture(NoColorSpace), rough: texture(NoColorSpace) };

const loader = new TextureLoader();
let wanted = 0;

/** Loads one texture size (256 | 1024 | 2048) into the floor's maps; later calls win. */
export function loadFloor(size, anisotropy) {
  if (wanted === size) return Promise.resolve();
  wanted = size;
  // relief and gloss stop at 1024 px
  const files = Object.keys(maps).map((map) => loader.loadAsync(url(map === 'color' ? size : Math.min(size, 1024), map)));
  return Promise.all(files).then((list) => {
    if (wanted !== size) return;
    Object.values(maps).forEach((tex, i) => {
      tex.dispose(); // another size needs new storage on the GPU
      tex.image = list[i].image;
      tex.anisotropy = anisotropy;
      tex.needsUpdate = true;
    });
  });
}

const f = (n) => n.toFixed(6);
const gold = new Color('#b98a45');

const PARS = /* glsl */ `
float floorHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float floorNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 t = fract(p);
  t = t * t * (3.0 - 2.0 * t);
  return mix(mix(floorHash(i), floorHash(i + vec2(1.0, 0.0)), t.x), mix(floorHash(i + vec2(0.0, 1.0)), floorHash(i + vec2(1.0, 1.0)), t.x), t.y);
}
#include <common>`;

const PLANKS = /* glsl */ `
#include <map_fragment>
vec2 floorPos = vMapUv * ${f(FLOOR_TILE)};
float floorInlay;
{
  // which plank this is (the same pattern as in scripts/showroom-floor.mjs)
  vec2 cell = floor(vec2(floorPos.x + floorPos.y, floorPos.x - floorPos.y) / ${f(Math.SQRT2 * PLANK_W)});
  float k = mod(cell.x - cell.y + 0.5, ${f(2 * PLANK_N)}) - 0.5;
  bool upright = k > ${f(PLANK_N - 0.5)};
  vec2 start = upright ? cell - vec2(0.0, ${f(2 * PLANK_N - 1)} - k) : cell - vec2(k, 0.0);
  float id = floorHash(start + (upright ? 317.0 : 59.0));

  vec2 fw = fwidth(floorPos);
  float near = 1.0 - smoothstep(0.03, 0.12, max(fw.x, fw.y));
  diffuseColor.rgb *= 1.0 + (id - 0.5) * 0.13 * near + (floorNoise(floorPos * 0.55) - 0.5) * 0.07;

  // the gold lines: how much of this pixel they cover
  float d = abs(abs(floorPos.y + ${f(HALL.d / 2)}) - ${f(INLAY_Z)});
  float w = max(fw.y, 1e-5);
  float halfW = ${f(INLAY_W / 2)};
  floorInlay = clamp((min(d + 0.5 * w, halfW) - max(d - 0.5 * w, -halfW)) / w, 0.0, 1.0);
  float seam = clamp((min(d + 0.5 * w, halfW + 0.0015) - max(d - 0.5 * w, -halfW - 0.0015)) / w, 0.0, 1.0) - floorInlay;
  diffuseColor.rgb *= 1.0 - 0.6 * seam;
  // brushed along the line
  float brush = floorHash(vec2(floor(d * 1600.0), floor(floorPos.x * 9.0))) - 0.5;
  brush *= 1.0 - smoothstep(0.0004, 0.0016, w);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${f(gold.r)}, ${f(gold.g)}, ${f(gold.b)}) * (1.0 + 0.22 * brush), floorInlay);
}`;

let material = null;
export function floorMaterial() {
  if (material) return material;
  material = new MeshStandardMaterial({
    color: '#d8cec1', // the scan is paler than oiled oak under the hall's sun and spots
    map: maps.color,
    normalMap: maps.normal,
    normalScale: new Vector2(1, 1),
    roughnessMap: maps.rough,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.8,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', PARS)
      .replace('#include <map_fragment>', PLANKS)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.42, floorInlay);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = floorInlay;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, floorInlay));');
  };
  material.customProgramCacheKey = () => 'showroom-floor';
  return material;
}
