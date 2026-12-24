/**
 * Home page hero slides: downloads the originals from Pexels, crops them for desktop (16:9)
 * and phones (3:5) and writes WebP files to public/home/hero/. Credits: public/CREDITS.md.
 *
 *   node scripts/hero-images.mjs [folder with <id>.jpg originals]
 *
 * Files are cached for 30 days (vercel.json): give a replaced photo a new name here and in src/lib/heroSlides.js.
 */
import { mkdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import sharp from 'sharp';

const OUT = 'public/home/hero';
const WIDE = { ratio: 16 / 9, widths: [1440, 1920, 2560] };
const TALL = { ratio: 3 / 5, widths: [640, 828] };

// x / y: where the crop sits in the spare space of the original, 0 = left/top, 1 = right/bottom.
const SLIDES = [
  { name: 'tashkent', id: 38057064, wide: { x: 0, y: 0.5 }, tall: { x: 0.75, y: 0.5 } },
  { name: 'building', id: 27307397, wide: { x: 0.5, y: 0.5 }, tall: { x: 0.87, y: 0.5 } },
  { name: 'living', id: 7214166, wide: { x: 0.5, y: 0.7 }, tall: { x: 0.4, y: 0.5 } },
  { name: 'kitchen', id: 8134987, wide: { x: 0.5, y: 0.6 }, tall: { x: 0.62, y: 0.5 } },
];

async function original(id) {
  const local = process.argv[2] && `${process.argv[2]}/${id}.jpg`;
  if (local && existsSync(local)) return readFile(local);
  const res = await fetch(`https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg`);
  if (!res.ok) throw new Error(`${id}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function crop(input, { ratio, widths }, { x, y }, name) {
  const { width: W, height: H } = await sharp(input).metadata();
  const width = Math.round(Math.min(W, H * ratio));
  const height = Math.round(Math.min(H, W / ratio));
  const box = { left: Math.round((W - width) * x), top: Math.round((H - height) * y), width, height };
  for (const w of widths) {
    const info = await sharp(input)
      .extract(box)
      .resize(w)
      .webp({ quality: 64, effort: 6 })
      .toFile(`${OUT}/${name}-${w}.webp`);
    console.log(`${name}-${w}.webp`, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
  }
}

await mkdir(OUT, { recursive: true });
await Promise.all(
  SLIDES.map(async ({ name, id, wide, tall }) => {
    const input = await original(id);
    await crop(input, WIDE, wide, name);
    await crop(input, TALL, tall, `${name}-tall`);
  })
);
