import { parseMaterials } from '../lib/furniture';

/*
 * Search and filters of the furniture catalogue. The whole catalogue is one
 * request (one active product per showroom slot), so everything here runs
 * in the browser; the catalogue page and the showroom's search share it.
 */

export const CATEGORIES = ['sofa', 'chair', 'table', 'bed', 'storage', 'lighting', 'decor'];
export const FURNITURE_SORTS = ['default', 'price_asc', 'price_desc'];

/** Colour families with the dot shown next to the name. */
export const COLOR_FAMILIES = {
  white: '#f7f5f0',
  beige: '#d8c4a0',
  brown: '#7a4f2e',
  grey: '#86837d',
  black: '#1f1d1b',
  gold: '#b8955a',
  orange: '#d0612b',
  red: '#a53a34',
  pink: '#cf8f9b',
  green: '#6f8562',
  blue: '#46688c',
};
export const COLOR_CODES = Object.keys(COLOR_FAMILIES);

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

export const EMPTY_FURNITURE_FILTERS = { q: '', category: '', minPrice: '', maxPrice: '', color: [], material: [], sort: 'default' };

const list = (v) => [...new Set(String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean))];
const price = (v) => String(v ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 10);

/** URLSearchParams → filters (unknown values are dropped). */
export function readFurnitureFilters(params) {
  const category = params.get('category');
  const sort = params.get('sort');
  return {
    q: (params.get('q') ?? '').slice(0, 80),
    category: CATEGORIES.includes(category) ? category : '',
    minPrice: price(params.get('minPrice')),
    maxPrice: price(params.get('maxPrice')),
    color: list(params.get('color')).filter((c) => COLOR_CODES.includes(c)),
    material: list(params.get('material')),
    sort: FURNITURE_SORTS.includes(sort) ? sort : 'default',
  };
}

export function furnitureSearchParams(filters) {
  const params = new URLSearchParams();
  for (const [key, empty] of Object.entries(EMPTY_FURNITURE_FILTERS)) {
    const value = Array.isArray(empty) ? filters[key].join(',') : filters[key];
    if (value && value !== empty) params.set(key, value);
  }
  return params;
}

/** How many filters are on (search and sorting are always visible, so they do not count). */
export const furnitureFilterCount = (f) =>
  (f.category ? 1 : 0) + (f.minPrice || f.maxPrice ? 1 : 0) + f.color.length + f.material.length;

// "Yong'oq", "yongʻoq" and "yong‘oq" are the same word; so are ё / е.
const normal = (s) => String(s ?? '').toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/ё/g, 'е').trim();

/** Every word of the query must appear in the product's name (any language) or in `extra`. */
export function matchesQuery(product, q, extra = []) {
  const words = normal(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = [product.name_uz, product.name_ru, product.name_en, ...extra].map(normal).join(' ');
  return words.every((w) => text.includes(w));
}

/** Within one filter any choice matches; different filters must all match. */
export function filterFurniture(products, f, extra) {
  const min = Number(f.minPrice) || 0;
  const max = Number(f.maxPrice) || Infinity;
  const out = products.filter((p) => {
    if (f.category && p.category !== f.category) return false;
    if (p.price_uzs < min || p.price_uzs > max) return false;
    if (f.color.length && !productColors(p).some((c) => f.color.includes(c))) return false;
    if (f.material.length && !parseMaterials(p.material).some((m) => f.material.includes(m))) return false;
    return matchesQuery(p, f.q, extra?.(p));
  });
  if (f.sort === 'price_asc') out.sort((a, b) => a.price_uzs - b.price_uzs);
  if (f.sort === 'price_desc') out.sort((a, b) => b.price_uzs - a.price_uzs);
  return out;
}

/** Only the options some product has, so no choice leads to an empty page by itself. */
export function furnitureOptions(products) {
  const has = (values) => new Set(products.flatMap(values));
  const categories = has((p) => (p.category ? [p.category] : []));
  const colors = has(productColors);
  return {
    categories: CATEGORIES.filter((c) => categories.has(c)),
    colors: COLOR_CODES.filter((c) => colors.has(c)),
    materials: [...has((p) => parseMaterials(p.material))],
  };
}
