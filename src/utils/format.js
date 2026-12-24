// "$125,000" for every language — USD reads most naturally in this form.
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const DATE_LOCALES = { ru: 'ru-RU', en: 'en-GB' };

export const formatUsd = (value) => usd.format(Number(value) || 0);

/** 12490000 → "12 490 000" (no-break spaces, the way prices in so'm are written). */
export const groupDigits = (value) =>
  String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');

/** "12 490 000 so'm" · "12 490 000 сум" · "12 490 000 UZS" */
export const formatUzs = (value, t) => t('interior.price', { amount: groupDigits(value) });

/** An exchange rate keeps its tiyin: 12650 → "12 650", 12047.5 → "12 047,50" ("12 047.50" in English). */
export function formatRate(value, lng) {
  const [whole, tiyin] = (Number(value) || 0).toFixed(2).split('.');
  return groupDigits(whole) + (tiyin === '00' ? '' : (lng === 'en' ? '.' : ',') + tiyin);
}

/** "2026-12-24" as a local day (new Date() alone would read it as UTC midnight). */
export const formatDay = (day, lng) => formatDate(`${day}T00:00:00`, lng);

/** "$125,000" for sale, "$800/oy" (/мес, /mo) for rent. */
export function formatPrice(price, listingType, t) {
  const amount = formatUsd(price);
  return listingType === 'rent' ? t('property.perMonth', { price: amount }) : amount;
}

export function formatArea(value) {
  const n = Number(value);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

// Browsers ship little or no Uzbek CLDR data (Chrome prints "2026 M12 16"),
// so Uzbek dates are built by hand in the form people write them: "16-dekabr, 2026".
const UZ_MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr',
];
const pad = (n) => String(n).padStart(2, '0');
const uzDate = (d) => `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}, ${d.getFullYear()}`;

/** "16-dekabr, 2026" · "16 декабря 2026 г." · "16 December 2026" */
export function formatDate(value, lng) {
  const d = new Date(value);
  if (lng === 'uz') return uzDate(d);
  return new Intl.DateTimeFormat(DATE_LOCALES[lng] ?? 'en-GB', { dateStyle: 'long' }).format(d);
}

/** "16-dekabr, 2026, 14:05" · "16 дек. 2026 г., 14:05" · "16 Dec 2026, 14:05" */
export function formatDateTime(value, lng) {
  const d = new Date(value);
  if (lng === 'uz') return `${uzDate(d)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return new Intl.DateTimeFormat(DATE_LOCALES[lng] ?? 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(d);
}

/** "Yunusobod, Toshkent" */
export const placeLabel = (p) => [p.district, p.city].filter(Boolean).join(', ');
