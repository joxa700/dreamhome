/*
 * The city seen through the windows of the 3D tour, by day.
 *
 *   node scripts/tour-sky.mjs [portland_landing_pad.jpg]
 *
 * Source: Poly Haven "Portland Landing Pad" (CC0), the tonemapped 8K JPG;
 * downloaded when no file is given. The flat has windows on all four sides,
 * so the panorama needs buildings in every direction. This one has them,
 * except for a half-built tower with a crane and the yellow helipad lines:
 *   1. the crane and the bare frame become sky (blended from both sides),
 *   2. an office block from the opposite side of the same photo stands there,
 *   3. the yellow lines become asphalt from the same row.
 * Writes public/tour/env/city_4k.webp and city_2k.webp. Needs sharp (devDependency).
 */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const URL_8K = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/portland_landing_pad.jpg';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/tour/env');
const W = 4096;
const H = 2048;

let input = process.argv[2];
if (!input) {
  const res = await fetch(URL_8K, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`${URL_8K}: ${res.status}`);
  input = Buffer.from(await res.arrayBuffer());
}
const src = await sharp(input).resize(W, H).removeAlpha().raw().toBuffer();
const out = Buffer.from(src);

const at = (x, y) => (y * W + (((x % W) + W) % W)) * 3;
const lum = (b, i) => 0.3 * b[i] + 0.59 * b[i + 1] + 0.11 * b[i + 2];
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rowMean = (y, x0, x1) => {
  const s = [0, 0, 0];
  for (let x = x0; x < x1; x += 1) for (let c = 0; c < 3; c += 1) s[c] += src[at(x, y) + c];
  return s.map((v) => v / (x1 - x0));
};

/** First row of a building in a column: where the smooth sky ends. */
function skyline(x, from, to) {
  for (let y = from; y < to; y += 1) {
    const sky = lum(src, at(x, y - 14));
    if (Math.abs(lum(src, at(x, y)) - sky) > 16 && Math.abs(lum(src, at(x, y + 3)) - sky) > 16) return y;
  }
  return to;
}

/* 1. Sky over the crane and the frame: each row blends its left and right neighbours. */
const HOLE = { x0: 1690, x1: 2552, y0: 230, y1: 1010 };
for (let y = HOLE.y0; y < HOLE.y1; y += 1) {
  const L = rowMean(Math.min(y, 985), HOLE.x0 - 24, HOLE.x0);
  const R = rowMean(Math.min(y, 985), HOLE.x1 - 6, HOLE.x1 + 6);
  const fade = smooth(HOLE.y0, HOLE.y0 + 60, y);
  for (let x = HOLE.x0; x < HOLE.x1; x += 1) {
    const t = smooth(HOLE.x0, HOLE.x1, x);
    // Only the frame's columns lose their skyline; the river on the left stays.
    if (y > 960 && x < 1898) continue;
    const keep = Math.max(1 - fade, 1 - smooth(HOLE.x0, HOLE.x0 + 40, x), smooth(HOLE.x1 - 14, HOLE.x1, x));
    const i = at(x, y);
    const grain = (((x * 7919 + y * 104729) % 17) - 8) * 0.12;
    for (let c = 0; c < 3; c += 1) out[i + c] = src[i + c] * keep + (L[c] + (R[c] - L[c]) * t + grain) * (1 - keep);
  }
}

/* The far bank and the river go on behind the new building. */
const SHORE = { y0: 960, y1: 1139 };
const shore = (x, from) => {
  for (let y = SHORE.y0; y < SHORE.y1; y += 1) {
    const k = smooth(SHORE.y0, SHORE.y0 + 40, y);
    for (let c = 0; c < 3; c += 1) out[at(x, y) + c] = out[at(x, y) + c] * (1 - k) + src[at(from, y) + c] * k;
  }
};
for (let x = 1890; x < 1960; x += 1) shore(x, 1780 - x + 1890 > 1720 ? 1890 - (x - 1890) : 1720);
for (let x = 2430; x < 2530; x += 1) shore(x, 1800 + (x - 2430));

/* 2. The office block, lifted from x = 546…1078 of the same photo. */
const BLOCK = { from: 546, to: 1078, at: 1925 };
const GAIN = 1.08; // the sun is on this side
for (let x = BLOCK.from; x < BLOCK.to; x += 1) {
  const top = skyline(x, 560, 1080);
  const tx = BLOCK.at + x - BLOCK.from;
  for (let y = top; y < SHORE.y1; y += 1) {
    const k = clamp01((y - top + 1) / 2);
    const i = at(tx, y);
    for (let c = 0; c < 3; c += 1) out[i + c] = out[i + c] * (1 - k) + Math.min(255, src[at(x, y) + c] * GAIN) * k;
  }
}

/* 3. Yellow lines → asphalt of the same row. */
const GROUND = 1137;
const isYellow = (b, i) => b[i] - b[i + 2] > 26 && b[i] > 70;
const mask = new Uint8Array(W * H);
for (let y = GROUND; y < H; y += 1)
  for (let x = 0; x < W; x += 1)
    if (isYellow(src, at(x, y))) {
      const r = 5;
      for (let yy = Math.max(GROUND, y - 3); yy <= Math.min(H - 1, y + 3); yy += 1) for (let dx = -r; dx <= r; dx += 1) mask[yy * W + ((x + dx + W) % W)] = 1;
    }
let asphalt = [62, 62, 64];
for (let y = GROUND; y < H; y += 1) {
  const s = [0, 0, 0];
  let n = 0;
  for (let x = 0; x < W; x += 1)
    if (!mask[y * W + x]) {
      for (let c = 0; c < 3; c += 1) s[c] += src[at(x, y) + c];
      n += 1;
    }
  if (n > W * 0.1) asphalt = s.map((v) => v / n);
  const deep = smooth(1500, 1650, y); // straight down nobody looks: plain asphalt
  for (let x = 0; x < W; x += 1) {
    const i = at(x, y);
    if (mask[y * W + x]) {
      let from = -1;
      for (let d = 260; d < W && from < 0; d += 131) if (!mask[y * W + ((x + d) % W)]) from = at(x + d, y);
      for (let c = 0; c < 3; c += 1) out[i + c] = from < 0 ? asphalt[c] : src[from + c] * 0.5 + asphalt[c] * 0.5;
    }
    if (deep) for (let c = 0; c < 3; c += 1) out[i + c] = out[i + c] * (1 - deep) + asphalt[c] * deep;
  }
}

const raw = { raw: { width: W, height: H, channels: 3 } };
await Promise.all([
  sharp(out, raw).webp({ quality: 80, effort: 5 }).toFile(path.join(OUT, 'city_4k.webp')),
  sharp(out, raw).resize(W / 2).webp({ quality: 78, effort: 5 }).toFile(path.join(OUT, 'city_2k.webp')),
]);
console.log('public/tour/env/city_4k.webp, city_2k.webp');
