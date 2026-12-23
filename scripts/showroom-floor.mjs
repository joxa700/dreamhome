/*
 * Bakes the showroom's light-oak herringbone floor (public/showroom/floor).
 *
 * Source: two oak veneer scans from Poly Haven (CC0), 2K diffuse JPGs, 1 m wide,
 * grain along the image's x axis:
 *   https://polyhaven.com/a/silver_oak_veneer_01
 *   https://polyhaven.com/a/silver_oak_veneer_02
 *
 *   node scripts/showroom-floor.mjs <folder with silver_oak_veneer_0{1,2}_2k.jpg>
 *
 * Every 60 × 12 cm plank of the seamless tile (3.394 m, 160 planks) gets its own crop
 * of a scan, its own flip and a slightly different tone. Output, for 256 / 1024 / 2048 px:
 * herringbone_<size>_{color,normal,rough}.webp. The pattern (plankAt) must stay the
 * same as in src/components/showroom/floor.js, which tints the planks once more.
 */
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const SRC = process.argv[2];
if (!SRC) throw new Error('usage: node scripts/showroom-floor.mjs <folder with the scans>');
const OUT = 'public/showroom/floor';
mkdirSync(OUT, { recursive: true });

const PLANK_W = 0.12;
const N = 5; // plank length / width
const REPEAT = 20; // zigzags per tile
const TILE = REPEAT * Math.SQRT2 * PLANK_W; // metres
const RES = 4096; // supersampled, then reduced
const TONE = [212, 184, 150]; // mean plank colour, sRGB
const GRAIN = 1.35; // contrast of the scan's grain

const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const scans = await Promise.all(
  ['silver_oak_veneer_01_2k.jpg', 'silver_oak_veneer_02_2k.jpg'].map(async (f) => {
    const { data, info } = await sharp(join(SRC, f)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, w: info.width, h: info.height };
  })
);

/** One bilinear, wrapped sample; x and y in metres (a scan is 1 m wide). */
function sample(s, x, y, out) {
  const fx = mod(x, 1) * s.w;
  const fy = mod(y, 1) * s.h;
  const x0 = Math.floor(fx) % s.w;
  const y0 = Math.floor(fy) % s.h;
  const x1 = (x0 + 1) % s.w;
  const y1 = (y0 + 1) % s.h;
  const tx = fx - Math.floor(fx);
  const ty = fy - Math.floor(fy);
  for (let c = 0; c < 3; c += 1) {
    const a = s.data[(y0 * s.w + x0) * 3 + c] * (1 - tx) + s.data[(y0 * s.w + x1) * 3 + c] * tx;
    const b = s.data[(y1 * s.w + x0) * 3 + c] * (1 - tx) + s.data[(y1 * s.w + x1) * 3 + c] * tx;
    out[c] = a * (1 - ty) + b * ty;
  }
}

const planks = new Map();
const random = rng(20261223);
/** The plank with this start cell; the same one again on the other side of the tile. */
function plank(vertical, i, j) {
  // wrap the start cell by the tile's lattice: (20, 20) and (20, −20)
  const p = mod(i + j, 2 * REPEAT);
  const q = mod(i - j, 2 * REPEAT);
  const key = `${p},${q}${vertical ? 'v' : 'h'}`;
  let k = planks.get(key);
  if (k) return k;
  const scan = scans[random() < 0.65 ? 0 : 1];
  const x = random();
  const y = random();
  const mean = [0, 0, 0];
  const c = [0, 0, 0];
  for (let a = 0; a < 40; a += 1) for (let b = 0; b < 12; b += 1) {
    sample(scan, x + (a / 40) * N * PLANK_W, y + (b / 12) * PLANK_W, c);
    for (let n = 0; n < 3; n += 1) mean[n] += c[n] / 480;
  }
  const light = (random() + random() - 1) * 11;
  const warm = (random() - 0.5) * 7;
  k = {
    scan, x, y, mean,
    flipA: random() < 0.5,
    flipB: random() < 0.5,
    tone: [TONE[0] + light + warm * 0.4, TONE[1] + light, TONE[2] + light - warm],
    rough: (random() - 0.5) * 0.08,
    tiltA: (random() - 0.5) * 0.006,
    tiltB: (random() - 0.5) * 0.016,
  };
  planks.set(key, k);
  return k;
}

const color = Buffer.alloc(RES * RES * 3);
const rough = Buffer.alloc(RES * RES);
const height = new Float32Array(RES * RES); // metres
const tilt = new Float32Array(RES * RES * 2);
const px = TILE / RES;
const c = [0, 0, 0];
for (let r = 0; r < RES; r += 1) {
  const b = (RES - r - 0.5) * px; // v grows upwards
  for (let q = 0; q < RES; q += 1) {
    const a = (q + 0.5) * px;
    const X = (a + b) / Math.SQRT2 / PLANK_W;
    const Y = (a - b) / Math.SQRT2 / PLANK_W;
    const i = Math.floor(X);
    const j = Math.floor(Y);
    const k = mod(i - j, 2 * N);
    const vertical = k >= N;
    const i0 = vertical ? i : i - k;
    const j0 = vertical ? j - (2 * N - 1 - k) : j;
    const p = plank(vertical, i0, j0);
    const along = (vertical ? Y - j0 : X - i0) * PLANK_W;
    const across = (vertical ? X - i : Y - j) * PLANK_W;
    const L = N * PLANK_W;
    sample(p.scan, p.x + (p.flipA ? L - along : along), p.y + (p.flipB ? PLANK_W - across : across), c);
    // distance to the plank's edge: a hairline joint and a tiny eased edge
    const edge = Math.min(along, L - along, across, PLANK_W - across);
    const joint = clamp(edge / 0.0011, 0, 1);
    const shade = 0.5 + 0.5 * joint;
    const at = r * RES + q;
    let lum = 0;
    for (let n = 0; n < 3; n += 1) {
      const d = (c[n] - p.mean[n]) * GRAIN;
      lum += d / 3;
      color[at * 3 + n] = clamp((p.tone[n] + d) * shade, 0, 255);
    }
    rough[at] = clamp(0.58 + p.rough - lum * 0.004 + (1 - joint) * 0.25, 0, 1) * 255;
    height[at] = -0.0007 * (1 - clamp(edge / 0.0022, 0, 1)) ** 2 + lum * 0.000004;
    // each plank lies a hair off level
    const ta = p.tiltA;
    const tb = p.tiltB;
    const dX = vertical ? tb : ta;
    const dY = vertical ? ta : tb;
    tilt[at * 2] = (dX + dY) / Math.SQRT2;
    tilt[at * 2 + 1] = (dX - dY) / Math.SQRT2;
  }
}

const normal = Buffer.alloc(RES * RES * 3);
for (let r = 0; r < RES; r += 1) {
  for (let q = 0; q < RES; q += 1) {
    const at = r * RES + q;
    const du = (height[r * RES + ((q + 1) % RES)] - height[r * RES + ((q + RES - 1) % RES)]) / (2 * px);
    const dv = (height[((r + RES - 1) % RES) * RES + q] - height[((r + 1) % RES) * RES + q]) / (2 * px);
    const x = -du + tilt[at * 2];
    const y = -dv + tilt[at * 2 + 1];
    const l = Math.hypot(x, y, 1);
    normal[at * 3] = Math.round((x / l) * 127.5 + 127.5);
    normal[at * 3 + 1] = Math.round((y / l) * 127.5 + 127.5);
    normal[at * 3 + 2] = Math.round((1 / l) * 127.5 + 127.5);
  }
}

console.log(`${planks.size} planks, tile ${TILE.toFixed(4)} m`);
const rgb = { raw: { width: RES, height: RES, channels: 3 } };
const grey = { raw: { width: RES, height: RES, channels: 1 } };
const jobs = [];
for (const [size, qc, qn] of [
  [256, 70, 70],
  [1024, 80, 90],
  [2048, 76, 74],
]) {
  // relief and gloss need less detail than colour
  const small = size === 2048 ? 1024 : size;
  const save = (img, name, dim, opts) => {
    const file = join(OUT, `herringbone_${size}_${name}.webp`);
    jobs.push(img.resize(dim, dim, { kernel: 'lanczos3' }).webp({ effort: 6, ...opts }).toFile(file).then(() => console.log(file, statSync(file).size)));
  };
  save(sharp(color, rgb), 'color', size, { quality: qc, smartSubsample: true });
  if (size !== 2048) {
    save(sharp(normal, rgb), 'normal', small, { quality: qn, smartSubsample: true });
    save(sharp(rough, grey), 'rough', small, { quality: 70 });
  }
}
await Promise.all(jobs);
