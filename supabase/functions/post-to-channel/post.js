// The text of a channel post and what a Telegram answer means.
// Pure JS, no network, so it can be tested in Node.

import { redactPersonal } from '../_shared/redact.js';

const LISTING = { sale: 'Sotuv', rent: 'Ijara' };
const TYPE = { apartment: 'Kvartira', house: 'Hovli uy', villa: 'Villa' };

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Text a seller typed, for a public channel: phone numbers, emails, links and
 * @names are taken out (with a "Tel:" in front of them), so nobody can be
 * reached past the site.
 */
export function publicText(value) {
  return redactPersonal(String(value ?? '').replace(/\s+/g, ' '))
    .text.replace(/(?:(?<!\p{L})(?:tel|telefon|phone|тел|телефон)[.:\s]*)?\[(?:phone|email|link|contact|id|name)\]/giu, '')
    .replace(/\s+([,.!])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.:;|–—-]+|[\s,:;|–—-]+$/g, '');
}

const number = (v) => String(Math.round(Number(v) * 10) / 10);

/** The post in Uzbek, Telegram HTML. The seller is not in `p` at all. */
export function postText(p, siteUrl) {
  const place = [p.district, p.city].map(publicText).filter(Boolean).join(', ');
  const floor =
    p.floor != null && p.total_floors != null
      ? `${p.floor}/${p.total_floors}-qavat`
      : p.floor != null
        ? `${p.floor}-qavat`
        : p.total_floors != null
          ? `${p.total_floors} qavatli`
          : '';
  const kind = [LISTING[p.listing_type], TYPE[p.property_type]].filter(Boolean).join(' · ');
  const price = usd.format(Number(p.price) || 0);
  const url = `${siteUrl.replace(/\/+$/, '')}/properties/${p.id}`;

  const facts = [
    `💰 <b>${p.listing_type === 'rent' ? `${price}/oy` : price}</b>`,
    place && `📍 ${escapeHtml(place)}`,
    p.bedrooms != null && `🚪 ${p.bedrooms} xona`,
    p.area_m2 != null && `📐 ${number(p.area_m2)} m²`,
    floor && `🏢 ${floor}`,
  ].filter(Boolean);

  return [
    `<b>${escapeHtml(publicText(p.title) || kind)}</b>`,
    kind,
    '',
    ...facts,
    '',
    `🔗 <a href="${escapeHtml(url)}">Saytda batafsil ko'rish</a>`,
  ].join('\n');
}

/**
 * What a refused request means:
 *   setup   the bot token, the channel id or the bot's rights are wrong
 *   limit   too many messages, wait
 *   unsure  Telegram broke while handling it: the post may exist
 *   refused this message is not accepted (a bad photo, for example)
 */
export function readFailure(status, description = '') {
  if (status >= 500) return 'unsure';
  if (status === 429) return 'limit';
  if ([401, 403, 404].includes(status)) return 'setup';
  if (/chat not found|chat_id|not enough rights|administrator|CHAT_WRITE_FORBIDDEN|have no rights/i.test(description)) return 'setup';
  return 'refused';
}
