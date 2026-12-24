/*
 * Where a listing goes on the map. A listing with a marked place
 * (properties.latitude / longitude, migration 019) is shown exactly there;
 * the others belong to the centre of their district or city, get a point
 * around it (scatter.js) and are always labelled as approximate.
 *
 * Centres: OpenStreetMap (© OpenStreetMap contributors, ODbL), 2026-12-24.
 */

/** Everything the site lists is in Uzbekistan. The same box is in migration 019: it also catches swapped coordinates. */
export const COORD_LIMITS = { latitude: [37, 46], longitude: [55, 74] };

/** Six decimals (~10 cm), like the database column. */
export const roundCoord = (value) => Math.round(Number(value) * 1e6) / 1e6;

/** City as stored in properties.city → centre and the other ways people write it. */
export const CITY_PLACES = {
  Toshkent: { at: [41.31234, 69.27871], names: ['ташкент', 'tashkent'] },
  Samarqand: { at: [39.655, 66.9757], names: ['самарканд', 'samarkand'] },
  Buxoro: { at: [39.77598, 64.41515], names: ['бухара', 'bukhara'] },
  Andijon: { at: [40.78335, 72.35067], names: ['андижан', 'andijan'] },
  Namangan: { at: [40.99965, 71.67262], names: ['наманган'] },
  "Farg'ona": { at: [40.37649, 71.79132], names: ['фергана', 'fergana', 'fargona'] },
  Navoiy: { at: [40.10346, 65.37342], names: ['навои', 'navoi'] },
  Qarshi: { at: [38.84056, 65.80046], names: ['карши', 'karshi'] },
  Termiz: { at: [37.24425, 67.28315], names: ['термез', 'termez'] },
  Urganch: { at: [41.55697, 60.6327], names: ['ургенч', 'urgench'] },
  Nukus: { at: [42.46002, 59.61766], names: ['нукус'] },
  Jizzax: { at: [40.13318, 67.82341], names: ['джизак', 'jizzakh'] },
  Guliston: { at: [40.49598, 68.77587], names: ['гулистан', 'gulistan'] },
};

const TASHKENT_DISTRICTS = [
  { at: [41.35149, 69.29897], names: ['yunusobod', 'yunusabad', 'юнусабад', 'юнусобод'] },
  { at: [41.28473, 69.21522], names: ['chilonzor', 'chilanzar', 'чиланзар', 'чилонзор'] },
  { at: [41.33314, 69.34989], names: ['mirzoulugbek', 'мирзоулугбек', 'мирзоулуғбек'] },
  { at: [41.28456, 69.25298], names: ['yakkasaroy', 'yakkasaray', 'яккасарай', 'яккасарой'] },
  { at: [41.2827, 69.29325], names: ['mirobod', 'mirabad', 'мирабад', 'миробод'] },
  { at: [41.32385, 69.20342], names: ['shayxontohur', 'shayxontoxur', 'shayhontohur', 'shaykhantakhur', 'шайхантахур', 'шайхантаур', 'шайхонтохур'] },
  { at: [41.36215, 69.2266], names: ['olmazor', 'almazar', 'алмазар', 'олмазор'] },
  { at: [41.30436, 69.16031], names: ['uchtepa', 'учтепа', 'учтепин'] },
  { at: [41.24645, 69.2369], names: ['sergeli', 'сергели'] },
  { at: [41.28821, 69.33087], names: ['yashnobod', 'yashnabad', 'яшнабад', 'яшнобод'] },
  { at: [41.22811, 69.32057], names: ['bektemir', 'бектемир'] },
  { at: [41.18886, 69.21524], names: ['yangihayot', 'янгихает'] },
];

export const TASHKENT_CENTRES = TASHKENT_DISTRICTS.map((d) => d.at);

/** "Mirzo-Ulug‘bek tumani" → "mirzoulugbektumani": case, apostrophes, hyphens and spaces never matter. */
const fold = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/ё/g, 'е')
    // \p{Lm}: the Uzbek ʻ counts as a letter.
    .replace(/[^\p{L}\p{N}]|\p{Lm}/gu, '');

const CITIES_BY_NAME = new Map(
  Object.entries(CITY_PLACES).flatMap(([city, { names }]) => [fold(city), ...names].map((name) => [name, city]))
);
const cityOf = (value) =>
  CITIES_BY_NAME.get(fold(value)) ?? CITIES_BY_NAME.get(fold(value).replace(/^город|(shahri|shahar|city)$/g, ''));

/** A district name may be followed by "tumani", "ский район" or a block number. */
const districtOf = (value) => {
  const name = fold(value);
  return TASHKENT_DISTRICTS.find((d) => d.names.some((n) => name.startsWith(n)));
};

/**
 * → { lat, lng, level: 'exact' | 'district' | 'city', city }, or null when the place is not
 * marked and the city is not one we know the centre of.
 */
export function locate({ latitude, longitude, city, district }) {
  if (latitude != null && longitude != null && latitude !== '' && longitude !== '')
    return { lat: Number(latitude), lng: Number(longitude), level: 'exact' };
  const known = cityOf(city);
  if (!known) return null;
  const inDistrict = known === 'Toshkent' && districtOf(district);
  const [lat, lng] = inDistrict ? inDistrict.at : CITY_PLACES[known].at;
  return { lat, lng, level: inDistrict ? 'district' : 'city', city: known };
}
