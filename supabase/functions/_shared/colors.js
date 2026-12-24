// Colour families of the furniture. The only copy: the catalogue's filters
// (src/utils/furnitureFilters.js) and the assistant Edge Function both import
// this file. After changing it, redeploy the assistant.

export const COLOR_CODES = ['white', 'beige', 'brown', 'grey', 'black', 'gold', 'orange', 'red', 'pink', 'green', 'blue'];

/** "#8a4b26" → "brown": which family a variant's swatch belongs to. */
export function colorFamily(hex) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? '');
  if (!m) return null;
  const [r, g, b] = m.slice(1).map((v) => parseInt(v, 16) / 255);
  const max = Math.max(r, g, b);
  const chroma = max - Math.min(r, g, b);
  const light = max - chroma / 2;
  if (light < 0.1 || (light < 0.18 && chroma < 0.1)) return 'black';
  if (light > 0.87 && chroma < 0.1) return 'white';
  if (chroma < 0.07) return 'grey';
  const saturation = chroma / (1 - Math.abs(2 * light - 1));
  let hue = max === r ? ((g - b) / chroma) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  hue = (hue * 60 + 360) % 360;
  if (hue >= 330 || hue < 12) return light > 0.62 ? 'pink' : 'red';
  if (hue < 52) {
    if (light > 0.6) return 'beige';
    if (hue < 40 && saturation > 0.6 && light > 0.4) return 'orange';
    if (hue >= 36 && light > 0.4) return 'gold';
    return 'brown';
  }
  if (hue < 165) return hue < 65 && saturation > 0.5 ? 'gold' : 'green';
  return hue < 265 ? 'blue' : 'pink';
}

/** The original colours (admin form) plus the families of the variants. */
export const productColors = (p) => [
  ...new Set([...(Array.isArray(p.colors) ? p.colors : []), ...(p.variants ?? []).map((v) => colorFamily(v.hex)).filter(Boolean)]),
];
