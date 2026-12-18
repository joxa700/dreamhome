/*
 * The whole site requires login (migration 009). A guest is sent to
 * /login?next=<where they were going>, and comes back there after logging in.
 */

export const AUTH_PATHS = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email'];

/** Only same-site paths: "/x?y#z" — never "//evil.com", "/\evil.com" or an auth page. */
export function safeNext(raw) {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return null;
  const path = raw.split(/[?#]/)[0];
  if (AUTH_PATHS.includes(path)) return null;
  return raw;
}

/** "/login?next=%2Fproperties%3Fcity%3Dtashkent" for the current location. */
export function loginUrl(location) {
  const next = safeNext(location.pathname + location.search + location.hash);
  return next ? `/login?next=${encodeURIComponent(next)}` : '/login';
}

/** The ?next= of the current auth page, if it is safe. */
export const nextFrom = (location) => safeNext(new URLSearchParams(location.search).get('next'));

/** The sign-up code screen for `email`: /verify-email?email=…&next=… (the address survives reloads and new tabs). */
export function verifyEmailUrl(email, location) {
  const params = new URLSearchParams({ email: email.trim() });
  const next = nextFrom(location);
  if (next) params.set('next', next);
  return `/verify-email?${params}`;
}

/** Keeps ?next= when moving between login, register and forgot-password. */
export function withNext(path, location) {
  const next = nextFrom(location);
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}
