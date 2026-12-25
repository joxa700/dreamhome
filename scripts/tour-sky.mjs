/*
 * The city seen through the windows of the 3D tour, by day.
 *
 *   node scripts/tour-sky.mjs [urban_city_highsky.exr]
 *
 * Source: "Urban City Highsky" by Free Poly (CC0), a 360° HDR photo taken from
 * the air at the height of an upper floor, with buildings on every side: the
 * flat has windows on all four. The EXR is downloaded from BlenderKit when no
 * file is given. Here it is toned (the sky is far brighter than the streets),
 * resized, and the company signs on three buildings are covered with the facade
 * next to them.
 * Writes public/tour/env/city_4k.webp and city_2k.webp. Needs sharp (devDependency).
 */
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import { FloatType } from 'three';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';

const ASSET = 'https://www.blenderkit.com/api/v1/assets/8a5564a3-a9b1-4310-9010-33b263ca497b/';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/tour/env');
const EXPOSURE = 0.42;
const SHOULDER = 0.55; // up to here linear, above it the sky and clouds are compressed instead of clipped
const LIFT = 0.88; // < 1 opens the shadows between the buildings

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res;
}

async function download() {
  const asset = await (await get(ASSET)).json();
  if (asset.license !== 'cc_zero') throw new Error(`The licence has changed: ${asset.license}`);
  const file = asset.files.find((f) => f.fileType === 'resolution_4K');
  const { filePath } = await (await get(`${file.downloadUrl}?scene_uuid=${randomUUID()}`)).json();
  return Buffer.from(await (await get(filePath)).arrayBuffer());
}

const input = process.argv[2] ? await readFile(process.argv[2]) : await download();
const loader = new EXRLoader();
loader.setDataType(FloatType);
const { width, height, data } = loader.parse(input.buffer.slice(input.byteOffset, input.byteOffset + input.length));
const channels = data.length / width / height;

const tone = (linear) => {
  const x = linear * EXPOSURE;
  const room = 1 - SHOULDER;
  const v = x < SHOULDER ? Math.max(0, x) : SHOULDER + room * (1 - Math.exp(-(x - SHOULDER) / room));
  return (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) ** LIFT * 255;
};

const out = Buffer.alloc(width * height * 3);
for (let y = 0; y < height; y += 1) {
  for (let x = 0; x < width; x += 1) {
    const from = ((height - 1 - y) * width + x) * channels; // EXRLoader gives the bottom row first
    const to = (y * width + x) * 3;
    for (let c = 0; c < 3; c += 1) out[to + c] = tone(data[from + c]);
  }
}

const W = 4096;
const H = 2048;
const photo = await sharp(out, { raw: { width, height, channels: 3 } }).resize(W, H, { fit: 'fill' }).raw().toBuffer();

/* Signs, in pixels of the 4096 × 2048 picture: a box and where its cover is taken from. */
const SIGNS = [
  { x: 362, y: 1006, w: 113, h: 23, dx: 0, dy: 45 },
  { x: 2266, y: 936, w: 62, h: 14, dx: 0, dy: 34 },
  { x: 3916, y: 916, w: 66, h: 32, dx: 0, dy: 34 },
];
const FEATHER = 2;
const clean = Buffer.from(photo);
for (const { x, y, w, h, dx, dy } of SIGNS) {
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const k = Math.min(1, (Math.min(i, j, w - 1 - i, h - 1 - j) + 1) / (FEATHER + 1));
      const to = ((y + j) * W + x + i) * 3;
      const from = ((y + j + dy) * W + x + i + dx) * 3;
      for (let c = 0; c < 3; c += 1) clean[to + c] = photo[to + c] * (1 - k) + photo[from + c] * k;
    }
  }
}

const raw = { raw: { width: W, height: H, channels: 3 } };
const write = async (name, w, quality) => {
  const info = await sharp(clean, raw).resize(w, w / 2, { fit: 'fill' }).webp({ quality, effort: 5 }).toFile(path.join(OUT, name));
  console.log(name, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
};
await Promise.all([write('city_4k.webp', 4096, 72), write('city_2k.webp', 2048, 74)]);
