/*
 * Catalog filters live in the URL so results are shareable and the back
 * button works:  /properties?city=Toshkent&listing=sale&type=villa&minPrice=100000
 */

export const LISTING_TYPES = ['sale', 'rent'];
export const PROPERTY_TYPES = ['apartment', 'house', 'villa'];
export const CONDITIONS = ['new', 'renovated', 'needs_repair'];
export const SORTS = ['newest', 'price_asc', 'price_desc'];
export const BEDROOM_OPTIONS = [1, 2, 3, 4, 5];

export const EMPTY_FILTERS = {
  city: '',
  district: '',
  listing: '',
  type: '',
  minPrice: '',
  maxPrice: '',
  beds: '',
  minArea: '',
  maxArea: '',
  condition: '',
  sort: 'newest',
};

const NUMERIC = ['minPrice', 'maxPrice', 'minArea', 'maxArea', 'beds'];

const clean = {
  listing: (v) => (LISTING_TYPES.includes(v) ? v : ''),
  type: (v) => (PROPERTY_TYPES.includes(v) ? v : ''),
  condition: (v) => (CONDITIONS.includes(v) ? v : ''),
  sort: (v) => (SORTS.includes(v) ? v : 'newest'),
};

const toNumberString = (v) => {
  const n = Number(String(v).replace(/[^\d.]/g, ''));
  return v !== '' && v != null && Number.isFinite(n) && n >= 0 ? String(n) : '';
};

/** URLSearchParams → filters object (invalid values are dropped). */
export function readFilters(searchParams) {
  const f = { ...EMPTY_FILTERS };
  for (const key of Object.keys(EMPTY_FILTERS)) {
    const raw = (searchParams.get(key) ?? '').trim();
    if (NUMERIC.includes(key)) f[key] = toNumberString(raw);
    else if (clean[key]) f[key] = clean[key](raw);
    else f[key] = raw;
  }
  if (!f.city) f.district = '';
  return f;
}

/** filters object → URLSearchParams (only non-default values). */
export function toSearchParams(filters) {
  const params = new URLSearchParams();
  for (const [key, def] of Object.entries(EMPTY_FILTERS)) {
    const value = filters[key];
    if (value !== '' && value != null && value !== def) params.set(key, String(value));
  }
  return params;
}

export function activeFilterCount(filters) {
  return Object.keys(EMPTY_FILTERS).filter((k) => k !== 'sort' && filters[k] !== '').length;
}
