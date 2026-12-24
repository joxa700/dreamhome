import { supabase } from './supabase';
import { isMissingSchema } from './dbErrors';
import { fetchAll } from './fetchAll';
import { locate } from '../utils/geo';
import { scatter } from '../utils/scatter';
import { PROPERTY_TYPES } from '../utils/propertyFilters';

/*
 * Public property queries. Every query explicitly asks for approved and
 * visible listings, so a logged-in seller or admin (whose RLS would also
 * allow their own pending rows) sees exactly what the public sees here.
 */

export const PAGE_SIZE = 12;

const CARD_COLUMNS =
  'id, title, price, listing_type, property_type, city, district, address, bedrooms, area_m2, has_3d_tour, created_at, property_images(url, sort_order)';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function publicProperties(columns, options) {
  return supabase.from('properties').select(columns, options).eq('status', 'approved').eq('is_hidden', false);
}

/** Only the cover image is needed on cards. */
const withCoverImage = (query) =>
  query
    .order('sort_order', { referencedTable: 'property_images', ascending: true })
    .limit(1, { referencedTable: 'property_images' });

function normalize(row) {
  const images = [...(row.property_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const { property_images: _omit, ...rest } = row;
  return { ...rest, images, image: images[0]?.url ?? null };
}

function applyFilters(query, f) {
  let q = query;
  if (f.city) q = q.eq('city', f.city);
  if (f.district) q = q.eq('district', f.district);
  if (f.listing) q = q.eq('listing_type', f.listing);
  if (f.type) q = q.eq('property_type', f.type);
  if (f.condition) q = q.eq('condition', f.condition);
  if (f.minPrice !== '' && f.minPrice != null) q = q.gte('price', Number(f.minPrice));
  if (f.maxPrice !== '' && f.maxPrice != null) q = q.lte('price', Number(f.maxPrice));
  if (f.beds) q = q.gte('bedrooms', Number(f.beds));
  if (f.minArea !== '' && f.minArea != null) q = q.gte('area_m2', Number(f.minArea));
  if (f.maxArea !== '' && f.maxArea != null) q = q.lte('area_m2', Number(f.maxArea));
  return q;
}

function applySort(query, sort) {
  const q =
    sort === 'price_asc'
      ? query.order('price', { ascending: true })
      : sort === 'price_desc'
        ? query.order('price', { ascending: false })
        : query.order('created_at', { ascending: false });
  return q.order('id', { ascending: true }); // stable order for "load more"
}

/** Catalog search: server-side filters, sort and paging. */
export async function searchProperties(filters = {}, { offset = 0, limit = PAGE_SIZE } = {}) {
  let q = publicProperties(CARD_COLUMNS, { count: 'exact' });
  q = applyFilters(q, filters);
  q = applySort(q, filters.sort);
  q = withCoverImage(q).range(offset, offset + limit - 1);

  const { data, error, count } = await q;
  // Asking past the last row (e.g. listings were removed meanwhile) → just "no more".
  if (error?.code === 'PGRST103') return { items: [], total: offset };
  if (error) throw error;
  return { items: (data ?? []).map(normalize), total: count ?? 0 };
}

const MAP_COLUMNS =
  'id, title, price, listing_type, property_type, city, district, bedrooms, area_m2, property_images(url, sort_order)';

/** Runs a query with the coordinates; without migration 019 nothing is marked, so without them. */
async function withCoordinates(columns, load) {
  try {
    return await load(`latitude, longitude, ${columns}`);
  } catch (error) {
    if (!isMissingSchema(error)) throw error;
    return load(columns);
  }
}

/*
 * Approximate points are shared out among all public listings, oldest first
 * (scatter.js), so the whole list is needed, whatever the filters are. It is
 * small, and kept for five minutes.
 */
const ROSTER_MS = 5 * 60 * 1000;
let roster = null; // { at, rows: Promise }

function fetchRoster(fresh) {
  if (fresh || !roster || Date.now() - roster.at > ROSTER_MS) {
    const rows = withCoordinates('id, city, district', (columns) =>
      fetchAll(() => publicProperties(columns).order('created_at').order('id'))
    );
    const entry = { at: Date.now(), rows };
    roster = entry;
    rows.catch(() => {
      if (roster === entry) roster = null;
    });
  }
  return roster.rows;
}

/** Adds `place` to each listing: the marked place, its own point around the centre, or null (unknown city). */
export async function withPlaces(listings) {
  const open = listings.filter((p) => ['district', 'city'].includes(locate(p)?.level));
  let points = new Map();
  if (open.length) {
    const unknownIn = (rows) => {
      const byId = new Map(rows.map((r) => [r.id, r]));
      return open.filter((p) => {
        const r = byId.get(p.id);
        return !r || r.latitude != null || r.city !== p.city || r.district !== p.district;
      });
    };
    let rows = await fetchRoster(false);
    if (unknownIn(rows).length) rows = await fetchRoster(true);
    // Still unknown: not public (an admin looks at a pending listing). It gets a free point after the others.
    const rest = unknownIn(rows);
    const restIds = new Set(rest.map((p) => p.id));
    points = scatter([...rows.filter((r) => !restIds.has(r.id)), ...rest]);
  }
  return listings.map((p) => ({ ...p, place: points.get(p.id) ?? locate(p) }));
}

/** Every listing that matches the filters, with its `place`, for the map. */
export async function fetchMapProperties(filters = {}) {
  const rows = await withCoordinates(MAP_COLUMNS, (columns) =>
    fetchAll(() => withCoverImage(applyFilters(publicProperties(columns), filters).order('id')))
  );
  return withPlaces(rows.map(normalize));
}

export async function fetchFeatured(limit = 6) {
  const { items } = await searchProperties({ sort: 'newest' }, { limit });
  return items;
}

/** { apartment: 8, house: 5, villa: 6 } */
export async function fetchTypeCounts() {
  const results = await Promise.all(
    PROPERTY_TYPES.map((type) => publicProperties('id', { count: 'exact', head: true }).eq('property_type', type))
  );
  return Object.fromEntries(
    PROPERTY_TYPES.map((type, i) => {
      if (results[i].error) throw results[i].error;
      return [type, results[i].count ?? 0];
    })
  );
}

/** [{ city, count, districts: [{ district, count }] }] — most listings first. */
export async function fetchLocations() {
  const { data, error } = await publicProperties('city, district');
  if (error) throw error;

  const cities = new Map();
  for (const { city, district } of data ?? []) {
    if (!city) continue;
    const entry = cities.get(city) ?? { city, count: 0, districts: new Map() };
    entry.count += 1;
    if (district) entry.districts.set(district, (entry.districts.get(district) ?? 0) + 1);
    cities.set(city, entry);
  }

  return [...cities.values()]
    .map((c) => ({
      city: c.city,
      count: c.count,
      districts: [...c.districts.entries()]
        .map(([district, count]) => ({ district, count }))
        .sort((a, b) => b.count - a.count || a.district.localeCompare(b.district)),
    }))
    .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
}

/** Full listing with all images, or null if missing / not public. */
export async function fetchProperty(id) {
  if (!UUID_RE.test(String(id))) return null;
  const { data, error } = await publicProperties('*, property_images(id, url, sort_order)')
    .eq('id', id)
    .order('sort_order', { referencedTable: 'property_images', ascending: true })
    .maybeSingle();
  if (error) throw error;
  return data ? normalize(data) : null;
}

/** Public seller card — never includes the phone number. */
export async function fetchSeller(sellerId) {
  const { data, error } = await supabase
    .from('public_profiles')
    .select('id, full_name, avatar_url')
    .eq('id', sellerId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Same city or same type; same city AND type ranked first. */
export async function fetchSimilar(property, limit = 3) {
  const city = String(property.city).replace(/"/g, '');
  let q = publicProperties(CARD_COLUMNS)
    .neq('id', property.id)
    .or(`city.eq."${city}",property_type.eq.${property.property_type}`)
    .order('created_at', { ascending: false })
    .limit(12);
  q = withCoverImage(q);

  const { data, error } = await q;
  if (error) throw error;

  const score = (p) => (p.city === property.city ? 2 : 0) + (p.property_type === property.property_type ? 1 : 0);
  return (data ?? [])
    .map(normalize)
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
}

/* ---------------------------------------------------------------------
 * Day 3: compare, recently viewed, favorites
 * ------------------------------------------------------------------- */

const COMPARE_COLUMNS =
  'id, title, price, listing_type, property_type, city, district, address, bedrooms, area_m2, floor, total_floors, condition, amenities, has_3d_tour, created_at, property_images(url, sort_order)';

/** Public listings by id, returned in the order of `ids`. Missing / hidden ones are left out. */
export async function fetchPropertiesByIds(ids, { full = false } = {}) {
  const list = ids.filter((id) => UUID_RE.test(String(id)));
  if (!list.length) return [];
  const q = withCoverImage(publicProperties(full ? COMPARE_COLUMNS : CARD_COLUMNS).in('id', list));
  const { data, error } = await q;
  if (error) throw error;
  const byId = new Map((data ?? []).map((row) => [row.id, normalize(row)]));
  return list.map((id) => byId.get(id)).filter(Boolean);
}

/** The current user's favorite listings (newest first), only those still public. */
export async function fetchFavoriteProperties(userId, { limit } = {}) {
  let q = supabase
    .from('favorites')
    .select(`created_at, property:properties(${CARD_COLUMNS}, status, is_hidden)`)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('sort_order', { referencedTable: 'properties.property_images', ascending: true })
    .limit(1, { referencedTable: 'properties.property_images' });
  if (limit) q = q.limit(limit);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? [])
    .map((row) => row.property)
    .filter((p) => p && p.status === 'approved' && !p.is_hidden)
    .map(normalize);
}

/* ---------------------------------------------------------------------
 * About page: live platform figures
 * ------------------------------------------------------------------- */

/** { total, cities: { Toshkent: 15, … }, tour, sale, rent } — approved, visible listings only. */
export async function fetchPlatformStats() {
  const { data, error } = await publicProperties('city, listing_type, has_3d_tour');
  if (error) throw error;
  const stats = { total: 0, cities: {}, tour: 0, sale: 0, rent: 0 };
  for (const row of data ?? []) {
    stats.total += 1;
    if (row.city) stats.cities[row.city] = (stats.cities[row.city] ?? 0) + 1;
    if (row.has_3d_tour) stats.tour += 1;
    if (row.listing_type === 'sale') stats.sale += 1;
    if (row.listing_type === 'rent') stats.rent += 1;
  }
  return stats;
}
