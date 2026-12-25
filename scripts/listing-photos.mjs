/*
 * Pictures of the "Luxury Modern Apartment" listing: WebP in three widths.
 *
 *   node scripts/listing-photos.mjs [folder with 01-mehmonxona.jpg … 06-dahliz.jpg]
 *
 * The originals are renders of the 3D tour's flat and are not in git. Names and
 * widths are read by src/lib/listingRenders.js: keep them in step.
 * Needs sharp (devDependency).
 */
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { RENDER_FILES, RENDER_FOLDER, RENDER_WIDTHS } from '../src/lib/listingRenders.js';

const SRC = process.argv[2] ?? 'dreamhome-kvartira-rasmlari';
const OUT = `public${RENDER_FOLDER}`;

await mkdir(OUT, { recursive: true });
await Promise.all(
  RENDER_FILES.map(async (name) => {
    const save = async (file, width) => {
      const info = await sharp(`${SRC}/${name}.jpg`)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 80, effort: 6 })
        .toFile(`${OUT}${file}`);
      console.log(file, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
    };
    await save(`${name}.webp`, 1536);
    for (const w of RENDER_WIDTHS) await save(`${name}-${w}.webp`, w);
  })
);
