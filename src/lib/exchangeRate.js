import { supabase } from './supabase';
import { isMissingSchema } from './dbErrors';

/*
 * The site's one USD → so'm rate (exchange_rate, migration 017). An admin
 * enters it together with its date; there is no built-in number to fall back
 * to, so without a rate nothing is converted anywhere.
 */

export const RATE_MIN = 1000;
export const RATE_MAX = 1_000_000;

/** → { ready, rate: { usd_uzs, rate_date } | null }; `ready` is false until 017 has been run. */
export async function fetchExchangeRate() {
  const { data, error } = await supabase.from('exchange_rate').select('usd_uzs, rate_date').maybeSingle();
  if (isMissingSchema(error)) return { ready: false, rate: null };
  if (error) throw error;
  return { ready: true, rate: data ? { usd_uzs: Number(data.usd_uzs), rate_date: data.rate_date } : null };
}

/** Admin only (RLS). */
export async function saveExchangeRate({ usd_uzs, rate_date }) {
  const { data, error } = await supabase
    .from('exchange_rate')
    .upsert({ id: true, usd_uzs, rate_date })
    .select('usd_uzs, rate_date')
    .single();
  if (error) throw error;
  return { usd_uzs: Number(data.usd_uzs), rate_date: data.rate_date };
}

/** Today in Tashkent as YYYY-MM-DD (UTC+5, no daylight saving). */
export const tashkentToday = () => new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
