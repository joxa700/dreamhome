// DREAMHOME — "send-lead" Edge Function (public, no login needed)
//
// POST { type, name, phone, message?, property_id?, website? }
//   type         'property_inquiry' | 'contact' | 'sell_request'
//   phone        Uzbek mobile number, +998 and 9 digits (spaces/dashes are fine)
//   message      up to 1000 characters
//   property_id  required for 'property_inquiry' (an approved, visible listing)
//   website      honeypot: real people never fill it in
//
// 1. validates the input and rate-limits (3 leads per phone per 10 minutes),
// 2. inserts the lead with the service role (browsers cannot insert, see
//    migration 005),
// 3. sends a Telegram message to the team chat. If Telegram fails the lead is
//    still saved and the visitor still gets { ok: true }.
//
// Secrets (Dashboard → Edge Functions → Secrets, or `supabase secrets set`):
//   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, SITE_URL
// SUPABASE_URL and the service key are provided by the platform.
//
// Errors: { error: "<code>", fields?: { name?: "...", ... } } — the frontend
// translates the code.

import "@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TYPES = ["property_inquiry", "contact", "sell_request"] as const;
type LeadType = (typeof TYPES)[number];

const NAME_MIN = 2;
const NAME_MAX = 80;
const MESSAGE_MAX = 1000;
const RATE_LIMIT = 3;
const RATE_WINDOW_MIN = 10;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function serviceKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    return keys.default ?? Object.values(keys)[0] ?? "";
  } catch {
    return "";
  }
}

const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey(), {
  auth: { autoRefreshToken: false, persistSession: false },
});

// --------------------------------------------------------------- helpers

/** Strip control characters (keep line breaks) and trim. */
const clean = (v: unknown) =>
  typeof v === "string" ? v.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "").trim() : "";

/** "+998 90 123-45-67" → "+998901234567"; anything else → null. */
function normalizePhone(v: unknown): string | null {
  if (typeof v !== "string") return null;
  let digits = v.replace(/\D/g, "");
  if (digits.length === 9) digits = "998" + digits;
  return /^998\d{9}$/.test(digits) ? "+" + digits : null;
}

const prettyPhone = (p: string) =>
  `${p.slice(0, 4)} ${p.slice(4, 6)} ${p.slice(6, 9)} ${p.slice(9, 11)} ${p.slice(11)}`;

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const TYPE_LABELS: Record<LeadType, string> = {
  property_inquiry: "🏠 Uy bo'yicha so'rov",
  contact: "✉️ Umumiy murojaat",
  sell_request: "💼 Mulk sotish arizasi",
};

interface Property {
  id: string;
  title: string;
  price: number;
  listing_type: "sale" | "rent";
  city: string | null;
  district: string | null;
}

function telegramText(lead: {
  type: LeadType;
  name: string;
  phone: string;
  message: string;
  created_at: string;
}, property: Property | null): string {
  const lines: string[] = [`<b>${TYPE_LABELS[lead.type]}</b>`, ""];

  if (property) {
    const site = (Deno.env.get("SITE_URL") ?? "").replace(/\/+$/, "");
    const title = escapeHtml(property.title);
    lines.push(
      site
        ? `<b>E'lon:</b> <a href="${escapeHtml(`${site}/properties/${property.id}`)}">${title}</a>`
        : `<b>E'lon:</b> ${title}`,
    );
    const price = usd.format(Number(property.price) || 0);
    lines.push(`<b>Narx:</b> ${property.listing_type === "rent" ? `${price} / oy` : price}`);
    const place = [property.district, property.city].filter(Boolean).join(", ");
    if (place) lines.push(`<b>Hudud:</b> ${escapeHtml(place)}`);
    lines.push("");
  }

  lines.push(`<b>Ism:</b> ${escapeHtml(lead.name)}`);
  // A bare +998… number becomes a tappable phone link in Telegram.
  lines.push(`<b>Telefon:</b> ${lead.phone}  (${prettyPhone(lead.phone)})`);
  if (lead.message) {
    lines.push("", "<b>Xabar:</b>", escapeHtml(lead.message));
  }

  const time = new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(lead.created_at));
  lines.push("", `🕒 ${time} (Toshkent)`);

  return lines.join("\n");
}

async function notifyTelegram(text: string): Promise<boolean> {
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const chatId = Deno.env.get("TELEGRAM_CHAT_ID");
  if (!token || !chatId) {
    console.warn("send-lead: TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set, skipping notification");
    return false;
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      // Never log the token: only the status and Telegram's description.
      const body = await res.json().catch(() => ({}));
      console.error("send-lead: telegram error", res.status, body?.description ?? "");
      return false;
    }
    return true;
  } catch (err) {
    console.error("send-lead: telegram request failed", err instanceof Error ? err.name : "unknown");
    return false;
  }
}

// ------------------------------------------------------------------ handler

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_input" }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "invalid_input" }, 400);

  // Honeypot: pretend everything went well, store nothing.
  if (clean(body.website)) return json({ ok: true });

  const type = body.type as LeadType;
  const name = clean(body.name).replace(/\s+/g, " ");
  const phone = normalizePhone(body.phone);
  const message = clean(body.message);
  const propertyId = typeof body.property_id === "string" ? body.property_id.trim() : "";

  const fields: Record<string, string> = {};
  if (!TYPES.includes(type)) return json({ error: "invalid_input" }, 400);
  if (name.length < NAME_MIN) fields.name = "name_short";
  else if (name.length > NAME_MAX) fields.name = "name_long";
  if (!phone) fields.phone = "phone_invalid";
  if (message.length > MESSAGE_MAX) fields.message = "message_long";
  if (type === "property_inquiry" && !UUID_RE.test(propertyId)) return json({ error: "invalid_input" }, 400);
  if (Object.keys(fields).length) return json({ error: "invalid_input", fields }, 400);

  // The listing must be public right now.
  let property: Property | null = null;
  if (type === "property_inquiry") {
    const { data, error } = await db
      .from("properties")
      .select("id, title, price, listing_type, city, district, status, is_hidden")
      .eq("id", propertyId)
      .maybeSingle();
    if (error) {
      console.error("send-lead: property lookup failed", error.message);
      return json({ error: "server_error" }, 500);
    }
    if (!data || data.status !== "approved" || data.is_hidden) return json({ error: "property_unavailable" }, 404);
    property = data as Property;
  }

  // Spam protection: at most 3 leads per phone in 10 minutes.
  const since = new Date(Date.now() - RATE_WINDOW_MIN * 60_000).toISOString();
  const { count, error: countError } = await db
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("phone", phone)
    .gte("created_at", since);
  if (countError) {
    console.error("send-lead: rate check failed", countError.message);
    return json({ error: "server_error" }, 500);
  }
  if ((count ?? 0) >= RATE_LIMIT) return json({ error: "rate_limited" }, 429);

  const { data: lead, error: insertError } = await db
    .from("leads")
    .insert({
      type,
      name,
      phone,
      message: message || null,
      property_id: property?.id ?? null,
      property_title: property?.title ?? null,
    })
    .select("id, type, name, phone, message, created_at")
    .single();
  if (insertError || !lead) {
    console.error("send-lead: insert failed", insertError?.message);
    return json({ error: "server_error" }, 500);
  }

  // The lead is saved: a Telegram failure never turns into an error for the visitor.
  const notified = await notifyTelegram(
    telegramText({ ...lead, message: lead.message ?? "" } as Parameters<typeof telegramText>[0], property),
  );

  return json({ ok: true, id: lead.id, notified });
});
