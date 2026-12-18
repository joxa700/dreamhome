import { supabase } from './supabase';
import { sendLead } from './leads';

/*
 * "Ko'rishga yozilish" — viewing requests (migration 011).
 * Created through the send-lead Edge Function (validation, rate limit,
 * Telegram); read straight from the table, RLS decides whose rows come back.
 */

export const TIME_SLOTS = ['10:00', '12:00', '14:00', '16:00', '18:00'];
export const VIEWING_DAYS = 14;

const pad = (n) => String(n).padStart(2, '0');

/** The next 14 days starting tomorrow (Tashkent, UTC+5) → [{ value: 'YYYY-MM-DD', weekday: 0–6, day }] */
export function viewingDays() {
  const base = Date.now() + 5 * 3600_000;
  return Array.from({ length: VIEWING_DAYS }, (_, i) => {
    const d = new Date(base + (i + 1) * 86_400_000);
    return {
      value: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
      weekday: d.getUTCDay(),
      day: d.getUTCDate(),
    };
  });
}

/** { property_id, name, phone, date, time_slot, message, website } → { ok, id } */
export const sendViewing = (payload) => sendLead({ ...payload, type: 'viewing_request' });

/** Requests the current user may see; sellers/admins see the ones for their listings too. */
export async function fetchViewings() {
  const { data, error } = await supabase
    .from('viewing_requests')
    .select(
      'id, property_id, buyer_id, name, phone, date, time_slot, comment, status, created_at, ' +
        'property:properties(id, title, seller_id, city, district, status, is_hidden)'
    )
    .order('date', { ascending: false })
    .order('time_slot', { ascending: false });
  if (error) throw error;
  return data ?? [];
}
