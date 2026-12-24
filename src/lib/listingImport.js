import i18n, { LANGUAGES } from '../i18n';
import { AMENITY_ICONS } from '../components/property/amenities';
import { CITIES, EMPTY_FORM, validateDetails } from '../utils/listingRules';
import { CITY_PLACES } from '../utils/geo';
import { CONDITIONS, LISTING_TYPES, PROPERTY_TYPES } from '../utils/propertyFilters';
import { fetchAll } from './fetchAll';
import { toRow, writeListings } from './listings';
import { supabase } from './supabase';

/*
 * Excel import of listings (Admin → Listings → Import).
 *
 * file → readRows() → checkRows() → preview → insertRows()
 *
 * The .xlsx libraries are imported inside the functions that need them, so
 * they load only when a template is downloaded or a file is picked.
 */

export const MAX_ROWS = 500;
export const MAX_FILE_MB = 5;
const PLACE_MAX = 100; // city and district

/** One spreadsheet column per form field. `label` is a listingForm.fields key, `decimals` how many are stored. */
export const COLUMNS = [
  { key: 'title', label: 'title', required: true, width: 46 },
  { key: 'listing_type', label: 'listing', required: true, width: 16, options: LISTING_TYPES, labels: 'property.listing' },
  { key: 'property_type', label: 'type', required: true, width: 18, options: PROPERTY_TYPES, labels: 'property.types' },
  { key: 'price', label: 'price', required: true, width: 14, number: true, decimals: 2 },
  { key: 'city', label: 'city', required: true, width: 16 },
  { key: 'district', label: 'district', width: 18 },
  { key: 'address', label: 'address', width: 36 },
  { key: 'latitude', label: 'latitude', width: 14, number: true, decimals: 6 },
  { key: 'longitude', label: 'longitude', width: 14, number: true, decimals: 6 },
  { key: 'bedrooms', label: 'bedrooms', required: true, width: 20, number: true },
  { key: 'area_m2', label: 'areaM2', required: true, width: 16, number: true, decimals: 2 },
  { key: 'floor', label: 'floor', width: 10, number: true },
  { key: 'total_floors', label: 'totalFloors', width: 22, number: true },
  { key: 'condition', label: 'condition', required: true, width: 20, options: CONDITIONS, labels: 'property.condition' },
  { key: 'amenities', label: 'amenities', width: 36, options: Object.keys(AMENITY_ICONS), labels: 'amenities', many: true },
  { key: 'has_3d_tour', label: 'tour', width: 26, options: ['yes', 'no'], labels: 'listingForm' },
  { key: 'description', label: 'description', width: 60, multiline: true },
];

export const columnLabel = (t, key) => t(`listingForm.fields.${COLUMNS.find((c) => c.key === key).label}`);
export const optionLabels = (t, key) => {
  const { options, labels } = COLUMNS.find((c) => c.key === key);
  return options.map((o) => t(`${labels}.${o}`)).join(', ');
};

/* ------------------------------------------------------------ matching */

/** Case, apostrophe style, repeated spaces, "²" and the template's "*" never matter. */
const norm = (v) =>
  String(v ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‘’ʻʼ`´]/g, "'")
    .replace(/ё/g, 'е')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** A header or a value may be written in any of the site's languages, or as the database code. */
const inEveryLanguage = (key) => LANGUAGES.map((lng) => norm(i18n.getFixedT(lng)(key)));

const HEADERS = new Map(
  COLUMNS.flatMap((c) => [norm(c.key), ...inEveryLanguage(`listingForm.fields.${c.label}`)].map((name) => [name, c.key]))
);
const OPTIONS = Object.fromEntries(
  COLUMNS.filter((c) => c.options).map((c) => [
    c.key,
    new Map(c.options.flatMap((o) => [norm(o), ...inEveryLanguage(`${c.labels}.${o}`)].map((name) => [name, o]))),
  ])
);
for (const [name, option] of [['true', 'yes'], ['1', 'yes'], ['false', 'no'], ['0', 'no']]) OPTIONS.has_3d_tour.set(name, option);

// The catalog filters by the exact city name, so "ташкент" must become "Toshkent".
const CITY_NAMES = new Map(
  Object.entries(CITY_PLACES).flatMap(([city, { names }]) => [norm(city), ...names].map((name) => [name, city]))
);

const EXAMPLE_TITLES = new Set(inEveryLanguage('listingImport.example.title'));

/* ------------------------------------------------------------ template */

/** Builds and downloads the template in the current language. */
export async function downloadTemplate(t) {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const example = {
    title: t('listingImport.example.title'),
    listing_type: t('property.listing.sale'),
    property_type: t('property.types.apartment'),
    price: 125000,
    city: 'Toshkent',
    district: 'Yunusobod',
    address: t('listingImport.example.address'),
    latitude: 41.3665,
    longitude: 69.2885,
    bedrooms: 3,
    area_m2: 85.5,
    floor: 4,
    total_floors: 9,
    condition: t('property.condition.renovated'),
    amenities: ['parking', 'elevator', 'balcony'].map((a) => t(`amenities.${a}`)).join(', '),
    has_3d_tour: t('listingForm.no'),
    description: t('listingImport.example.description'),
  };
  const head = (value) => ({ value, fontWeight: 'bold', backgroundColor: '#E8DFD0', wrap: true, alignVertical: 'center' });
  const cell = (value) => ({ value, wrap: true, alignVertical: 'top' });
  const name = (c) => t(`listingForm.fields.${c.label}`) + (c.required ? ' *' : '');

  const allowed = (c) => {
    if (c.key === 'city') return t('listingImport.notes.city', { list: CITIES.join(', ') });
    if (c.options) return (c.many ? `${t('listingImport.notes.many')} ` : '') + optionLabels(t, c.key);
    return t(`listingImport.notes.${c.key}`);
  };
  const rules = ['required', 'languages', 'example', 'numbers', 'photos', 'status'];

  await writeExcelFile([
    {
      sheet: t('listingImport.sheets.listings'),
      data: [COLUMNS.map((c) => head(name(c))), COLUMNS.map((c) => cell(example[c.key]))],
      columns: COLUMNS.map((c) => ({ width: c.width })),
      stickyRowsCount: 1,
    },
    {
      sheet: t('listingImport.sheets.notes'),
      data: [
        ['column', 'isRequired', 'allowed', 'sample'].map((k) => head(t(`listingImport.notes.${k}`))),
        ...COLUMNS.map((c) => [
          cell(t(`listingForm.fields.${c.label}`)),
          cell(t(c.required ? 'listingForm.yes' : 'listingForm.no')),
          cell(allowed(c)),
          cell(String(example[c.key])),
        ]),
        [null],
        ...rules.map((k) => [{ ...cell(t(`listingImport.rules.${k}`, { max: MAX_ROWS })), columnSpan: 4 }, null, null, null]),
      ],
      columns: [{ width: 26 }, { width: 12 }, { width: 70 }, { width: 46 }],
      stickyRowsCount: 1,
    },
  ]).toFile(t('listingImport.fileName'));
}

/* ---------------------------------------------------------------- file */

/** A problem with the whole file: `code` is a listingImport.fileErrors key. */
export class ImportFileError extends Error {
  constructor(code, params = {}) {
    super(code);
    this.code = code;
    this.params = params;
  }
}

/** First sheet of an .xlsx file as rows of cells (string, number, boolean, Date or null). */
export async function readRows(file) {
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new ImportFileError('tooLarge', { mb: MAX_FILE_MB });
  const { readSheet } = await import('read-excel-file/browser');
  try {
    return await readSheet(file);
  } catch (err) {
    // Password-protected files use the same container as the old .xls format.
    throw new ImportFileError(err?.code === 'XLS_FILE_NOT_SUPPORTED' ? 'xls' : 'notXlsx');
  }
}

/* --------------------------------------------------------------- cells */

const isBlank = (v) => v == null || (typeof v === 'string' && !v.trim());

function readText(value, multiline) {
  const text = String(value)
    .replace(/\r\n?/g, '\n')
    // Postgres rejects NUL; the other control characters are never wanted.
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .replace(/\p{Surrogate}/gu, ''); // half of an emoji cannot be stored
  return (multiline ? text : text.replace(/\s+/g, ' ')).trim();
}

/**
 * Number → form string, or null. "125 000" and "85,5" are read; "125,000" could
 * mean two things, so it is not. A coordinate has no thousands: "41,311" is fine there.
 */
function readNumber(value, decimals) {
  let n = value;
  if (typeof n === 'string') {
    const s = n.replace(/[\s$]/g, '');
    if (!(decimals > 2 ? /^-?\d+([.,]\d+)?$/ : /^-?\d+([.,]\d{1,2})?$/).test(s)) return null;
    n = Number(s.replace(',', '.'));
  }
  if (typeof n !== 'number' || !Number.isFinite(n)) return null;
  // Check the value that will be stored.
  return String(decimals ? Math.round(n * 10 ** decimals) / 10 ** decimals : n);
}

/** One cell → { value } in the form's shape, or { issue }. */
function readCell(column, raw) {
  const { key, options, many, number, multiline } = column;
  // Excel turns "3/9" or "12-5" into a date.
  if (raw instanceof Date) return { issue: { key: 'listingImport.issues.date' } };
  if (number) {
    const value = readNumber(raw, column.decimals);
    return value == null ? { issue: { key: 'listingImport.issues.number', value: String(raw) } } : { value };
  }
  if (options) {
    const parts = many ? String(raw).split(/[,;\n]/).filter((s) => s.trim()) : [raw];
    const codes = parts.map((s) => OPTIONS[key].get(norm(s)));
    const unknown = parts.filter((_, i) => !codes[i]).map((s) => String(s).trim());
    if (unknown.length) return { issue: { key: 'listingImport.issues.option', value: unknown.join(', ') } };
    if (many) return { value: [...new Set(codes)] };
    return { value: key === 'has_3d_tour' ? codes[0] === 'yes' : codes[0] };
  }
  const text = readText(raw, multiline);
  return { value: key === 'city' ? (CITY_NAMES.get(norm(text)) ?? text) : text };
}

/* ---------------------------------------------------------- duplicates */

const plain = (v) => norm(v).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const num = (v) => (v === '' || v == null ? '' : Number(v));

/**
 * Finds a listing that looks the same: either the same address with the same
 * type, rooms, area and floor, or the same title, city, area and floor (unless
 * both have an address and the addresses differ).
 */
class Lookup {
  map = new Map();

  keys(p) {
    const address = plain(p.address);
    const base = [p.listing_type, p.property_type, plain(p.city), num(p.area_m2), num(p.floor)];
    return {
      address,
      byAddress: address && JSON.stringify(['a', ...base, address, num(p.bedrooms)]),
      byTitle: JSON.stringify(['t', ...base, plain(p.title)]),
    };
  }

  find(p) {
    const { address, byAddress, byTitle } = this.keys(p);
    return (
      (byAddress && this.map.get(byAddress)?.[0]?.ref) ||
      this.map.get(byTitle)?.find((x) => !x.address || !address || x.address === address)?.ref ||
      null
    );
  }

  add(p, ref) {
    const { address, byAddress, byTitle } = this.keys(p);
    for (const key of [byAddress, byTitle]) {
      if (!key) continue;
      if (!this.map.has(key)) this.map.set(key, []);
      this.map.get(key).push({ address, ref });
    }
  }
}

/** Every listing in the database (an admin reads them all), for the duplicate check. */
export const fetchExisting = () =>
  fetchAll(() =>
    supabase
      .from('properties')
      .select('id, title, listing_type, property_type, city, address, bedrooms, area_m2, floor')
      .order('id')
  );

/* ---------------------------------------------------------------- rows */

/**
 * cells: rows of readRows(); existing: fetchExisting().
 * → { rows: [{ n, id, status: 'ok' | 'error' | 'example', form, issues, duplicate, unknownCity }], ignored: [header] }
 *   n          row number as Excel shows it
 *   issues     [{ field, key, value? }]
 *   duplicate  { title } (in the database) | { row } (earlier in the file) | null
 */
export function checkRows(cells, existing) {
  const headerIndex = cells.findIndex((row) => row.some((c) => !isBlank(c)));
  if (headerIndex === -1) throw new ImportFileError('empty');

  const columns = new Map(); // key → cell index
  const ignored = [];
  cells[headerIndex].forEach((cell, i) => {
    if (isBlank(cell)) return;
    const key = HEADERS.get(norm(cell));
    if (key && !columns.has(key)) columns.set(key, i);
    else ignored.push(String(cell).trim());
  });
  const missing = COLUMNS.filter((c) => c.required && !columns.has(c.key)).map((c) => c.key);
  if (missing.length) throw new ImportFileError('missingColumns', { missing });

  const used = [...columns.values()];
  const filled = cells
    .map((row, i) => ({ row, n: i + 1 }))
    .slice(headerIndex + 1)
    .filter(({ row }) => used.some((i) => !isBlank(row[i])));
  const isExample = (row) => EXAMPLE_TITLES.has(norm(row[columns.get('title')]));
  const count = filled.filter(({ row }) => !isExample(row)).length;
  if (!count) throw new ImportFileError('empty');
  if (count > MAX_ROWS) throw new ImportFileError('tooManyRows', { count, max: MAX_ROWS });

  const inDatabase = new Lookup();
  existing.forEach((p) => inDatabase.add(p, { title: p.title }));
  const inFile = new Lookup();
  const cities = new Set([...CITIES, ...existing.map((p) => p.city)]);

  const rows = filled.map(({ row, n }) => {
    const form = { ...EMPTY_FORM, listing_type: '', property_type: '' };
    const found = {};
    for (const column of COLUMNS) {
      const raw = row[columns.get(column.key)];
      if (isBlank(raw)) continue;
      const { value, issue } = readCell(column, raw);
      if (issue) found[column.key] = issue;
      else form[column.key] = value;
    }
    for (const [field, key] of Object.entries(validateDetails(form))) found[field] ??= { key };
    for (const field of ['city', 'district'])
      if (form[field].length > PLACE_MAX) found[field] ??= { key: 'listingForm.errors.tooLong' };

    const issues = COLUMNS.filter((c) => found[c.key]).map((c) => ({ field: c.key, ...found[c.key] }));
    const status = isExample(row) ? 'example' : issues.length ? 'error' : 'ok';
    const ok = status === 'ok';
    const duplicate = ok ? (inDatabase.find(form) ?? inFile.find(form)) : null;
    if (ok) inFile.add(form, { row: n });
    return {
      n,
      id: crypto.randomUUID(),
      status,
      form,
      issues: status === 'example' ? [] : issues,
      duplicate,
      unknownCity: ok && !cities.has(form.city),
    };
  });
  return { rows, ignored };
}

/**
 * Adds the rows in one statement: all of them or none. They belong to the
 * admin who imports them (RLS: insert only as yourself) and get the default
 * status 'pending', so nothing reaches the catalog without approval.
 * → { placeLost }: see writeListings().
 */
export async function insertRows(rows, userId) {
  const { error, placeLost } = await writeListings(
    rows.map((r) => ({ ...toRow(r.form), id: r.id, seller_id: userId })),
    (values) => supabase.from('properties').insert(values)
  );
  // The ids are ours: if they are already there, an earlier try succeeded and only its answer was lost.
  if (error && !(error.code === '23505' && /properties_pkey/.test(error.message))) throw error;
  return { placeLost };
}
