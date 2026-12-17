import { supabase } from './supabase';

/*
 * Client for the admin-only "create-staff" Edge Function.
 * The service role key lives ONLY in the function's environment; the
 * browser just sends the logged-in admin's access token.
 */

const FUNCTION_NAME = 'create-staff';

export class StaffApiError extends Error {
  constructor(code, { fields = null, message = '' } = {}) {
    super(message || code);
    this.code = code;
    this.fields = fields;
  }
}

export async function staffAction(action, payload = {}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new StaffApiError('unauthorized');

  const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, {
    body: { action, ...payload },
    headers: { Authorization: `Bearer ${session.access_token}` },
  });

  if (!error) return data;

  // FunctionsHttpError: the function answered with a non-2xx status.
  const response = error.context;
  let body = null;
  if (response && typeof response.json === 'function') {
    try {
      body = await response.json();
    } catch {
      body = null;
    }
  }
  if (body?.error) throw new StaffApiError(body.error, { fields: body.fields, message: body.message });

  // Not deployed / unreachable (404 from the gateway, network or CORS failure).
  if (response?.status === 404 || error.name === 'FunctionsFetchError' || error.name === 'FunctionsRelayError') {
    throw new StaffApiError('function_unavailable', { message: error.message });
  }
  throw new StaffApiError('generic', { message: error.message });
}

const ERROR_KEYS = {
  email_exists: 'admin.users.errors.emailExists',
  forbidden: 'admin.users.errors.forbidden',
  unauthorized: 'admin.users.errors.unauthorized',
  invalid_input: 'admin.users.errors.invalidInput',
  weak_password: 'admin.users.errors.weakPassword',
  not_seller: 'admin.users.errors.notSeller',
  not_found: 'admin.users.errors.notFound',
  cannot_self: 'admin.users.errors.cannotSelf',
  function_unavailable: 'admin.users.errors.functionUnavailable',
};

export const staffErrorKey = (err) => ERROR_KEYS[err?.code] || 'admin.users.errors.generic';

/** Server field codes → validation i18n keys. */
export const SERVER_FIELD_ERRORS = {
  full_name: 'validation.nameShort',
  email: 'validation.email',
  phone: 'validation.phone',
  password: { key: 'validation.passwordMin', params: { count: 8 } },
};

/** Strong random password: always has lower, upper, digit and symbol. */
export function generatePassword(length = 12) {
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const symbols = '!@#$%&*?';
  const all = lower + upper + digits + symbols;

  const rand = (n) => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % n;
  };
  const pick = (set) => set[rand(set.length)];

  const chars = [pick(lower), pick(upper), pick(digits), pick(symbols)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
