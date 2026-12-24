// Takes personal data out of a text before it goes to an outside AI service
// (the assistant Edge Function). Pure JS, so it can be tested in Node.
//
// Prices must survive: "100 000 000 so'm" is nine digits, just like a phone
// number. Prices are written in groups of three and end in 000; phone numbers
// are not. When in doubt the digits are removed.

import { hasMobileCode } from './phone.js';

const EMAIL = /[^\s@<>(),;:"]+@[^\s@<>(),;:"]+/g;
const HANDLE = /(^|[^\p{L}\p{N}_])@[A-Za-z0-9_]{3,}/gu;
const LINK = /(?:https?:\/\/|www\.|t\.me\/|wa\.me\/|instagram\.com\/)\S+/gi;
// Passport / ID card: AA1234567
const PASSPORT = /(?<![\p{L}\p{N}])[A-Za-zА-Яа-я]{2}\s?\d{7}(?!\d)/gu;
// "mening ismim Aziz Karimov", "меня зовут Азиз", "my name is Aziz"
const NAME =
  /(?<!\p{L})((?:[Ii]smim|[Ff]amiliyam|[Мм]еня зовут|[Мм]о[ёе] имя|[Мм]оя фамилия|[Mm]y name is|[Ии]смим)[\s:,-]+)\p{L}[\p{L}'‘’ʻʼ-]*(?:\s+\p{Lu}[\p{L}'‘’ʻʼ-]+)?/gu;
// Digits with the separators people put into phone and card numbers.
const NUMBER_RUN = /\+?\(?\d(?:[\s\u00a0().–—-]{0,3}\d){6,}/g;
// A city number without its code: 123-45-67
const SHORT_PHONE = /(?<!\d)\d{3}-\d{2}-\d{2}(?!\d)/g;

/** ["80", "000", "000"]: how prices are written. */
const inThrees = (groups) => groups.slice(1).every((g) => g.length === 3);

/** True for "80 000 000", "1.250.000", "50000-80000"; false for phone-like digits. */
function looksLikePrice(run) {
  const digits = run.replace(/\D/g, '');
  if (run.startsWith('+') || run.includes(')')) return false;
  if (digits.length === 12 && digits.startsWith('998') && hasMobileCode(digits.slice(3))) return false;
  if (!digits.endsWith('000')) return false;
  const groups = run.split(/\D+/).filter(Boolean);
  // One unbroken number: 901234000 is a phone, 900000000 is a price.
  if (groups.length === 1) return digits.length !== 9 || !hasMobileCode(digits) || digits.endsWith('00000');
  if (groups.every((g) => g.endsWith('000')) || inThrees(groups)) return true;
  // "50 000 - 80 000": two prices, each in groups of three.
  const ends = run.split(/[\s\u00a0]*[-–—][\s\u00a0]*/);
  return ends.length === 2 && ends.every((e) => inThrees(e.split(/\D+/).filter(Boolean)));
}

/**
 * @param {unknown} value
 * @returns {{ text: string, redacted: boolean }}
 */
export function redactPersonal(value) {
  const source = typeof value === 'string' ? value : '';
  const text = source
    .replace(LINK, '[link]')
    .replace(EMAIL, '[email]')
    .replace(HANDLE, '$1[contact]')
    .replace(PASSPORT, '[id]')
    .replace(NUMBER_RUN, (run) => {
      const digits = run.replace(/\D/g, '');
      // Below nine digits only a leading "+" makes it a phone number.
      if (digits.length < 9 && !run.startsWith('+')) return run;
      return looksLikePrice(run) ? run : '[phone]';
    })
    .replace(SHORT_PHONE, '[phone]')
    .replace(NAME, '$1[name]');
  return { text, redacted: text !== source };
}
