// Uzbek mobile numbers. The only copy of these rules: the site's forms
// (src/lib/leads.js, src/utils/validation.js) and the send-lead Edge Function
// both import this file. After changing it, redeploy send-lead.
//
// Source of the codes: Google libphonenumber metadata (operators' IR.21 and ITU
// documents), checked December 2026. Not here on purpose: 55 and 78 (VoIP and
// fixed lines) and the region codes (71 Tashkent, 66 Samarkand, ...).

export const UZ_MOBILE_CODES = [
  '20', // OQ (Beeline)
  '33', // Humans
  '50', // Ucell
  '70', // Uzmobile
  '77', // Uzmobile
  '80', // Perfectum
  '87', // Mobiuz
  '88', // Mobiuz
  '90', // Beeline
  '91', // Beeline
  '92', // Beeline
  '93', // Ucell
  '94', // Ucell
  '95', // Uzmobile
  '97', // Mobiuz
  '98', // Perfectum
  '99', // Uzmobile
];

/**
 * True when the national digits ("901234567", or just "90") start with a mobile operator's code.
 * @param {string} digits
 */
export const hasMobileCode = (digits) => UZ_MOBILE_CODES.includes(digits.slice(0, 2));

/**
 * "+998 90 123-45-67" or "90 123 45 67" → "+998901234567"; anything else → null.
 * @param {unknown} value
 * @returns {string | null}
 */
export function normalizeUzMobile(value) {
  if (typeof value !== 'string') return null;
  let digits = value.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('998')) digits = digits.slice(3);
  return digits.length === 9 && hasMobileCode(digits) ? `+998${digits}` : null;
}
