import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY;

export const isSupabaseConfigured =
  Boolean(supabaseUrl) && Boolean(supabaseKey) && supabaseKey !== 'PUBLISHABLE_KEY_SHU_YERGA';

if (!isSupabaseConfigured) {
  console.warn(
    '[DREAMHOME] Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_KEY in .env and restart the dev server.'
  );
}

/*
 * "Remember me" support.
 * When the flag is '0' the session is kept in sessionStorage (cleared when
 * the browser is closed); otherwise it is kept in localStorage.
 */
const REMEMBER_KEY = 'dh_remember';

const authStorage = {
  getItem(key) {
    return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
  },
  setItem(key, value) {
    if (window.localStorage.getItem(REMEMBER_KEY) === '0') {
      window.sessionStorage.setItem(key, value);
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
      window.sessionStorage.removeItem(key);
    }
  },
  removeItem(key) {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  },
};

export function setRememberMe(remember) {
  window.localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0');
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseKey || 'placeholder-key',
  {
    auth: {
      storage: authStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  }
);
