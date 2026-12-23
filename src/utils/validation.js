// Validators return an i18n key (or { key, params }) — never raw text.
import { normalizeUzMobile } from '../../supabase/functions/_shared/phone.js';

export const PASSWORD_MIN = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(value) {
  if (!value.trim()) return 'validation.required';
  if (!EMAIL_RE.test(value.trim())) return 'validation.email';
  return null;
}

export function validateLoginPassword(value) {
  return value ? null : 'validation.required';
}

export function validateNewPassword(value) {
  if (!value) return 'validation.required';
  if (value.length < PASSWORD_MIN) return { key: 'validation.passwordMin', params: { count: PASSWORD_MIN } };
  if (!/[A-Za-zА-Яа-яЁё]/.test(value) || !/\d/.test(value)) return 'validation.passwordWeak';
  return null;
}

export function validateConfirm(password, confirm) {
  if (!confirm) return 'validation.required';
  if (password !== confirm) return 'validation.passwordMatch';
  return null;
}

export function validateFullName(value) {
  if (!value.trim()) return 'validation.required';
  if (value.trim().length < 2) return 'validation.nameShort';
  return null;
}

/** An Uzbek mobile number: "+998 90 123 45 67" or its 9 national digits. */
export function validatePhone(value) {
  if (!value.trim()) return 'validation.required';
  if (normalizeUzMobile(value)) return null;
  // Nine digits are there, so it is the operator's code that is wrong.
  return /^(998)?\d{9}$/.test(value.replace(/\D/g, '')) ? 'validation.phoneCode' : 'validation.phoneUz';
}

/** Remove empty entries; returns {} when the form is valid. */
export function compactErrors(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v));
}

/** Translate a validator result. */
export function tError(t, err) {
  if (!err) return '';
  return typeof err === 'string' ? t(err) : t(err.key, err.params);
}

/** Map a Supabase / network error to an i18n key. */
export function authErrorKey(error) {
  if (!error) return 'errors.generic';
  const code = error.code || '';
  const msg = (error.message || '').toLowerCase();

  if (code === 'config') return 'errors.config';
  if (code === 'google_disabled') return 'errors.googleDisabled';
  if (code === 'otp_expired' || code === 'otp_invalid' || msg.includes('token has expired or is invalid'))
    return 'errors.codeInvalid';
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) return 'errors.invalidCredentials';
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) return 'errors.emailNotConfirmed';
  if (code === 'user_already_exists' || code === 'email_exists' || msg.includes('already registered'))
    return 'errors.userExists';
  if (code === 'same_password' || msg.includes('different from the old')) return 'errors.samePassword';
  if (code === 'weak_password' || msg.includes('password should')) return 'errors.weakPassword';
  if (code.startsWith('over_') || error.status === 429 || msg.includes('rate limit')) return 'errors.rateLimit';
  if (code === 'session_not_found' || msg.includes('auth session missing')) return 'errors.sessionMissing';
  if (msg.includes('failed to fetch') || msg.includes('network')) return 'errors.network';
  return 'errors.generic';
}
