// Generates public/og-image.png (1200x630) for link previews. Run: node scripts/og-image.mjs
// Deps (devDependencies): sharp, opentype.js. Text is converted to paths, so no system fonts are needed.
import sharp from 'sharp';
import opentype from 'opentype.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = 1200, H = 630;
const GOLD = '#b8975a';

// Background: hero photo, blurred and darkened, over charcoal
const photo = await sharp(path.join(root, 'public/brand/hero-poster.webp'))
  .resize(W, H, { fit: 'cover' }).blur(14).modulate({ brightness: 0.42 }).png().toBuffer();

// Logo (ivory version) scaled to 640px wide
const logoW = 640;
const logo = await sharp(path.join(root, 'public/brand/logo-light.svg'), { density: 300 })
  .resize({ width: logoW }).png().toBuffer();
const logoH = (await sharp(logo).metadata()).height;

// Tagline as outlined paths, centered
const font = opentype.parse(readFileSync(path.join(root, 'scripts/fonts/PlayfairDisplay.ttf')).buffer.slice(0));
const text = "Toshkent, Samarqand va Buxorodagi uylar";
const size = 38;
const tw = font.getAdvanceWidth(text, size);
const textPath = font.getPath(text, (W - tw) / 2, 0, size).toPathData(2);

const logoTop = 196;
const lineY = logoTop + logoH + 44;
const textY = lineY + 74;

const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="v" cx="50%" cy="50%" r="75%">
      <stop offset="0" stop-color="#0B0B0D" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#0B0B0D" stop-opacity="0.9"/>
    </radialGradient>
    <linearGradient id="g" x1="0" x2="1">
      <stop offset="0" stop-color="${GOLD}" stop-opacity="0"/>
      <stop offset="0.5" stop-color="${GOLD}"/>
      <stop offset="1" stop-color="${GOLD}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#v)"/>
  <rect x="${(W - 220) / 2}" y="${lineY}" width="220" height="2" fill="url(#g)"/>
  <path transform="translate(0 ${textY})" d="${textPath}" fill="#e8dfd0"/>
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" fill="none" stroke="${GOLD}" stroke-opacity="0.35" stroke-width="1.5"/>
</svg>`);

await sharp({ create: { width: W, height: H, channels: 3, background: '#0B0B0D' } })
  .composite([
    { input: photo },
    { input: overlay },
    { input: logo, left: Math.round((W - logoW) / 2), top: logoTop },
  ])
  .png({ compressionLevel: 9 })
  .toFile(path.join(root, 'public/og-image.png'));

console.log('public/og-image.png', W + 'x' + H);
