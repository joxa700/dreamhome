// "$125,000" for every language — USD reads most naturally in this form.
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const DATE_LOCALES = { uz: 'uz-Latn-UZ', ru: 'ru-RU', en: 'en-GB' };

export const formatUsd = (value) => usd.format(Number(value) || 0);

/** "$125,000" for sale, "$800/oy" (/мес, /mo) for rent. */
export function formatPrice(price, listingType, t) {
  const amount = formatUsd(price);
  return listingType === 'rent' ? t('property.perMonth', { price: amount }) : amount;
}

export function formatArea(value) {
  const n = Number(value);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function formatDate(value, lng) {
  return new Intl.DateTimeFormat(DATE_LOCALES[lng] ?? 'en-GB', { dateStyle: 'long' }).format(new Date(value));
}

/** Date and time, e.g. "17 dekabr 2026, 14:05". */
export function formatDateTime(value, lng) {
  return new Intl.DateTimeFormat(DATE_LOCALES[lng] ?? 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value)
  );
}

/** "Yunusobod, Toshkent" */
export const placeLabel = (p) => [p.district, p.city].filter(Boolean).join(', ');
