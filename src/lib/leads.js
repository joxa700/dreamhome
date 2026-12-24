import { hasMobileCode, normalizeUzMobile } from '../../supabase/functions/_shared/phone.js';
import { isMissingSchema } from './dbErrors';
import { supabase } from './supabase';

/*
 * Leads (zayavkalar).
 * Visitors send them through the public "send-lead" Edge Function (it
 * validates, rate-limits, stores and notifies Telegram). Sellers and admins
 * read them straight from the table; RLS decides whose rows come back.
 */

export const ESTIMATE_TYPE = 'furnishing_estimate';
export const LEAD_TYPES = ['property_inquiry', 'contact', 'sell_request', ESTIMATE_TYPE];
// Furniture orders are leads too (migration 006) but have their own admin page.
export const ORDER_TYPE = 'furniture_order';
export const LEAD_STATUSES = ['new', 'contacted', 'closed'];
export const MESSAGE_MAX = 1000;

const FUNCTION_NAME = 'send-lead';

export class LeadError extends Error {
  constructor(code, fields = null) {
    super(code);
    this.code = code;
    this.fields = fields;
  }
}

/** { type, name, phone, message, property_id?, website } → { ok, id } */
export async function sendLead(payload) {
  const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, { body: payload });
  if (!error) return data;

  const response = error.context;
  let body = null;
  if (response && typeof response.json === 'function') {
    try {
      body = await response.json();
    } catch {
      body = null;
    }
  }
  if (body?.error) {
    const err = new LeadError(body.error, body.fields ?? null);
    err.products = Array.isArray(body.products) ? body.products : [];
    err.bundles = Array.isArray(body.bundles) ? body.bundles : [];
    throw err;
  }
  if (response?.status === 404 || error.name === 'FunctionsFetchError' || error.name === 'FunctionsRelayError') {
    throw new LeadError('network');
  }
  throw new LeadError('generic');
}

/**
 * A furniture order from the showroom cart. Only ids, variants and
 * quantities go out: the function prices everything itself.
 * → { ok, id, items: [{ product_id, name, variant, variant_hex, qty, price }], total_uzs, created_at }
 */
export function sendOrder({ name, phone, address, message, lines, website }) {
  return sendLead({
    type: ORDER_TYPE,
    name,
    phone,
    address,
    message,
    website,
    // A send-lead without bundles refuses a line with no product_id, so it never drops one silently.
    items: lines.map((l) => (l.bundle_id ? { bundle_id: l.bundle_id, qty: l.qty } : { product_id: l.product_id, variant: l.variant?.hex ?? null, qty: l.qty })),
  });
}

/**
 * A furnishing estimate of a listing (lib/estimate.js). Ids and quantities only,
 * like an order: send-lead reads the prices, discounts, home price and rate itself.
 * → { ok, id, items, total_uzs, estimate, created_at }
 */
export async function sendEstimate({ lines, packageCode, edited, ...form }) {
  try {
    return await sendLead({
      ...form,
      type: ESTIMATE_TYPE,
      package: packageCode,
      edited,
      items: lines.map((l) => (l.bundle ? { bundle_id: l.bundle.id, qty: l.qty } : { product_id: l.product.id, variant: null, qty: l.qty })),
    });
  } catch (err) {
    // A send-lead deployed before migration 017 does not know the type.
    if (err.code === 'invalid_input' && !err.fields) throw new LeadError('not_ready');
    if (err.code === 'product_unavailable' || err.code === 'bundle_unavailable') throw new LeadError('estimate_changed');
    throw err;
  }
}

export const ADDRESS_MIN = 5;
export const ADDRESS_MAX = 300;

const ERROR_KEYS = {
  rate_limited: 'leads.errors.rateLimited',
  unauthorized: 'leads.errors.unauthorized',
  property_unavailable: 'leads.errors.propertyUnavailable',
  product_unavailable: 'interior.checkout.errors.unavailable',
  bundle_unavailable: 'interior.checkout.errors.bundleUnavailable',
  estimate_changed: 'estimate.errors.changed',
  not_ready: 'estimate.errors.notReady',
  invalid_input: 'leads.errors.invalidInput',
  network: 'leads.errors.network',
};
export const leadErrorKey = (code) => ERROR_KEYS[code] ?? 'leads.errors.generic';

const FIELD_KEYS = {
  name_short: 'validation.nameShort',
  name_long: 'leads.errors.nameLong',
  phone_invalid: 'validation.phoneUz',
  message_long: 'leads.errors.messageLong',
  address_short: 'interior.checkout.errors.addressShort',
  address_long: 'interior.checkout.errors.addressLong',
  items_invalid: 'interior.checkout.errors.items',
  date_invalid: 'viewings.errors.date',
};
export const leadFieldKey = (code) => FIELD_KEYS[code] ?? 'leads.errors.invalidInput';

/* --------------------------------------------------------------- phone */

/**
 * Keeps the 9 national digits of whatever was typed or pasted. "998" is dropped
 * only where it is the country code: 99 8xx xx xx is also a real Uzmobile number.
 */
export function phoneDigits(value) {
  const text = String(value ?? '').trim();
  let d = text.replace(/\D/g, '');
  if (d.startsWith('998') && (/^(\+|998\s)/.test(text) || d.length > 9)) d = d.slice(3);
  // The country code typed once more after the field's own "+998 ".
  if (d.length > 9 && d.startsWith('998') && hasMobileCode(d.slice(3))) d = d.slice(3);
  return d.slice(0, 9);
}

/** "901234567" → "+998 90 123 45 67" (partial input is formatted as typed). */
export function formatUzPhone(value) {
  const d = phoneDigits(value);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return ['+998', ...parts].join(' ');
}

/** "+998901234567" for the API, or null while incomplete or not a mobile number. */
export const phoneE164 = (value) => normalizeUzMobile(phoneDigits(value));

/* ---------------------------------------------------- dashboard side */

const LEAD_COLUMNS =
  'id, type, status, name, phone, message, property_id, property_title, created_at, updated_at, ' +
  'property:properties(id, title, price, listing_type, city, district, status, is_hidden, property_images(url, sort_order))';

export async function fetchLeads() {
  const read = (columns) =>
    supabase.from('leads').select(columns).neq('type', ORDER_TYPE).order('created_at', { ascending: false });
  let { data, error } = await read(`${LEAD_COLUMNS}, items, total_uzs, estimate`);
  // Before migration 017 there are no estimates to show.
  if (isMissingSchema(error)) ({ data, error } = await read(LEAD_COLUMNS));
  if (error) throw error;
  return (data ?? []).map((lead) => {
    const images = [...(lead.property?.property_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
    return { ...lead, image: images[0]?.url ?? null };
  });
}

export async function updateLeadStatus(id, status) {
  const { data, error } = await supabase
    .from('leads')
    .update({ status })
    .eq('id', id)
    .select('id, status, updated_at')
    .single();
  if (error) throw error;
  return data;
}

export async function fetchNewLeadsCount() {
  const { count, error } = await supabase
    .from('leads')
    .select('id', { count: 'exact', head: true })
    .neq('type', ORDER_TYPE)
    .eq('status', 'new');
  if (error) throw error;
  return count ?? 0;
}

/* Lets the sidebar badge refresh after a status change. */
const listeners = new Set();
export const onLeadsChange = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const notifyLeadsChange = () => listeners.forEach((fn) => fn());
