/**
 * Home page hero photos, in order. Files: public/home/hero/ (scripts/hero-images.mjs), credits: public/CREDITS.md.
 * index.html preloads the first one with the same sizes and srcset: change both together.
 */
const file = (name) => `/home/hero/${name}.webp`;
const srcSet = (name, widths) => widths.map((w) => `${file(`${name}-${w}`)} ${w}w`).join(', ');

/** Phones get their own upright crop. */
export const PHONE_MEDIA = '(max-width: 639px)';
// The hero has a fixed height, so on a narrow screen the photo is wider than the viewport.
export const PHONE_SIZES = 'max(100vw, 26rem)';
export const WIDE_SIZES = 'max(100vw, 82rem)';

/** `scrim`: how dark the overlay is (index.css), by how bright the photo is behind the text. */
export const HERO_SLIDES = [
  { key: 'tashkent', scrim: 'soft' },
  { key: 'building', scrim: 'strong' },
  { key: 'living', scrim: 'strong' },
  { key: 'kitchen', scrim: 'soft' },
].map((s) => ({
  ...s,
  src: file(`${s.key}-1920`),
  wide: srcSet(s.key, [1440, 1920, 2560]),
  tall: srcSet(`${s.key}-tall`, [640, 828]),
}));
