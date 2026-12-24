import { CITY_PLACES, locate, roundCoord, TASHKENT_CENTRES } from './geo';

/*
 * Listings without a marked place would all sit on the centre of their
 * district. Here each one gets its own point around that centre instead.
 *
 * The points of a city are one honeycomb grid, so two listings are never
 * closer than SPACING - 2 × JITTER, also when they belong to neighbouring
 * districts. The listing's id picks the point; if an older listing already
 * has it, the next free one is taken. So the answer depends on every listing
 * of the city, never on the filters: always pass the whole list.
 */
const SPACING = 400; // metres between grid points
const JITTER = 45; // a small shift, so that the grid does not show
const HOME = 96; // grid points an id chooses from: about 2 km around the centre
const REACH = 9000; // metres; far points are used only when a district is full

const LAT_M = 111_200; // metres in a degree of latitude
const lngMetres = (lat) => LAT_M * Math.cos((lat * Math.PI) / 180);

/** FNV-1a: the same id gives the same number in every browser. */
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  // Mixed once more: ids that differ in one character must not land side by side.
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Grid points around a centre, best first. Points that are closer to another district's centre count as twice as far. */
const cache = new Map();
function pointsAround(place) {
  const key = `${place.lat},${place.lng},${place.level}`;
  if (cache.has(key)) return cache.get(key);

  const [lat0, lng0] = CITY_PLACES[place.city].at;
  const toXY = ([lat, lng]) => [(lng - lng0) * lngMetres(lat0), (lat - lat0) * LAT_M];
  const [cx, cy] = toXY([place.lat, place.lng]);
  const others =
    place.level === 'district' ? TASHKENT_CENTRES.map(toXY).filter(([x, y]) => Math.hypot(x - cx, y - cy) > 1) : [];

  const rowHeight = (SPACING * Math.sqrt(3)) / 2;
  const points = [];
  for (let row = Math.ceil((cy - REACH) / rowHeight); row * rowHeight <= cy + REACH; row += 1) {
    const shift = row % 2 ? SPACING / 2 : 0;
    for (let col = Math.ceil((cx - REACH - shift) / SPACING); col * SPACING + shift <= cx + REACH; col += 1) {
      const x = col * SPACING + shift;
      const y = row * rowHeight;
      const far = Math.hypot(x - cx, y - cy);
      if (far > REACH) continue;
      const foreign = others.some(([ox, oy]) => Math.hypot(x - ox, y - oy) < far);
      points.push({ id: `${row}:${col}`, x, y, score: foreign ? far * 2 : far });
    }
  }
  points.sort((a, b) => a.score - b.score || a.y - b.y || a.x - b.x);
  cache.set(key, points);
  return points;
}

/**
 * listings: every public listing, oldest first → Map of id → locate() result,
 * moved to the listing's own point. Marked places and unknown cities are left out.
 */
export function scatter(listings) {
  const taken = new Set();
  const result = new Map();
  for (const listing of listings) {
    const place = locate(listing);
    if (!place || place.level === 'exact') continue;
    const points = pointsAround(place);
    const h = hash(String(listing.id));
    const free = (p) => !taken.has(`${place.city}:${p.id}`);
    let point = null;
    for (let i = 0; i < HOME && !point; i += 1) {
      const p = points[(h + i) % HOME];
      if (free(p)) point = p;
    }
    point ??= points.find(free) ?? points[h % HOME];
    taken.add(`${place.city}:${point.id}`);

    const angle = ((h >>> 8) % 360) * (Math.PI / 180);
    const [lat0, lng0] = CITY_PLACES[place.city].at;
    result.set(listing.id, {
      ...place,
      lat: roundCoord(lat0 + (point.y + JITTER * Math.sin(angle)) / LAT_M),
      lng: roundCoord(lng0 + (point.x + JITTER * Math.cos(angle)) / lngMetres(lat0)),
    });
  }
  return result;
}
