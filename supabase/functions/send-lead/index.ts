// DREAMHOME — "send-lead" Edge Function (logged-in users only, migration 009)
//
// Authorization: Bearer <user JWT> — checked here (the gateway's verify_jwt is
// off so CORS preflight passes); no valid user → 401 { error: "unauthorized" }.
//
// POST { type, name, phone, message?, property_id?, address?, items?, website? }
//   type         'property_inquiry' | 'contact' | 'sell_request' | 'furniture_order' | 'furnishing_estimate'
//   phone        Uzbek mobile number, +998 and 9 digits (spaces/dashes are fine);
//                the operator codes are listed in ../_shared/phone.js
//   message      up to 1000 characters (the comment of an order)
//   property_id  required for 'property_inquiry' and 'furnishing_estimate' (an approved, visible listing)
//   address      required for 'furniture_order': delivery address, 5–300 characters
//   items        required for 'furniture_order' and 'furnishing_estimate':
//                [{ product_id, variant: hex | null, qty: 1–10 }],
//                1–20 lines. Prices sent by the browser are ignored: every price
//                is read again from furniture_products and the total is computed here.
//                A line may also be a bundle (migration 015): { bundle_id, qty: 1–10 },
//                up to 5 of them. Its products and its discount are read from the
//                database; a price or a percent in the request is ignored.
//   package      'furnishing_estimate' only: 'economy' | 'comfort' | 'premium', which
//   edited       package it started from and whether the visitor changed it (labels only)
//   website      honeypot: real people never fill it in
//
// POST { type: 'viewing_request', property_id, name, phone, date: 'YYYY-MM-DD',
//        time_slot: '10:00'|'12:00'|'14:00'|'16:00'|'18:00', message?, website? }
//   date must be today … +14 days (Tashkent). Stored in viewing_requests
//   (migration 011) with buyer_id = the caller; 3 per buyer per 10 minutes.
//
// 1. validates the input and rate-limits (3 leads per phone per 10 minutes),
// 2. inserts the lead with the service role (browsers cannot insert, see
//    migration 005),
// 3. sends a Telegram message to the team chat. If Telegram fails the lead is
//    still saved and the visitor still gets { ok: true }.
// An order answers { ok, id, items, total_uzs, created_at } — the receipt the
// showroom prints is the server's, not the cart's. It is saved with the caller's
// user_id (migration 012), which is how "Mening buyurtmalarim" finds it.
// An estimate (migration 017) is priced the same way; the home price comes from the
// listing and the USD rate from exchange_rate. It answers { ok, id, items, total_uzs,
// estimate, created_at }, or 503 { error: "not_ready" } until 017 has been run.
//
// Secrets (Dashboard → Edge Functions → Secrets, or `supabase secrets set`):
//   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, SITE_URL
// SUPABASE_URL and the service key are provided by the platform.
//
// Errors: { error: "<code>", fields?: { name?: "...", ... } } — the frontend
// translates the code.

import "@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";
import { estimateTotals } from "../_shared/estimate.js";
import { normalizeUzMobile } from "../_shared/phone.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TYPES = ["property_inquiry", "contact", "sell_request", "furniture_order", "furnishing_estimate"] as const;
type LeadType = (typeof TYPES)[number];

const NAME_MIN = 2;
const NAME_MAX = 80;
const MESSAGE_MAX = 1000;
const ADDRESS_MIN = 5;
const ADDRESS_MAX = 300;
const ORDER_LINES_MAX = 20;
const BUNDLES_MAX = 5;
const ORDER_ITEMS_MAX = 50; // products after bundles are unpacked (leads_order_has_items)
const QTY_MAX = 10;
const HEX_RE = /^#[0-9a-f]{6}$/i;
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

const prettyPhone = (p: string) =>
  `${p.slice(0, 4)} ${p.slice(4, 6)} ${p.slice(6, 9)} ${p.slice(9, 11)} ${p.slice(11)}`;

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** 37470000 → "37 470 000 so'm" (plain spaces: Telegram keeps them). */
const uzs = (v: number) => `${String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} so'm`;

/** 12650 → "12 650 so'm", 12047.5 → "12 047,50 so'm": a rate keeps its tiyin. */
const rateUzs = (v: number) => {
  const whole = Math.trunc(v);
  const tiyin = Math.round((v - whole) * 100);
  return tiyin ? uzs(whole).replace(" so'm", `,${String(tiyin).padStart(2, "0")} so'm`) : uzs(whole);
};

const TYPE_LABELS: Record<LeadType, string> = {
  property_inquiry: "🏠 Uy bo'yicha so'rov",
  contact: "✉️ Umumiy murojaat",
  sell_request: "💼 Mulk sotish arizasi",
  furniture_order: "🛋 Yangi buyurtma",
  furnishing_estimate: "🧾 Jihozlash smetasi",
};

const PACKAGE_LABELS: Record<string, string> = { economy: "Tejamkor", comfort: "Qulay", premium: "Premium" };

/** What leads.estimate keeps (migration 017). */
interface Estimate {
  package: string | null;
  edited: boolean;
  listing_type: "sale" | "rent";
  home_usd: number;
  list_total_uzs: number; // furniture before the bundle discounts
  discount_uzs: number;
  usd_uzs: number | null; // null: no admin has entered a rate yet
  rate_date: string | null;
  total_uzs: number | null; // home + furniture; null for a rental or without a rate
  total_usd: number | null;
}

interface OrderItem {
  product_id: string;
  name: string; // Uzbek, for the team (Telegram, admin)
  name_ru: string;
  name_en: string;
  variant: string | null;
  variant_ru: string | null;
  variant_en: string | null;
  variant_hex: string | null;
  qty: number;
  price: number; // one unit, so'm — from furniture_products, less the bundle's discount
  // only for a product bought in a bundle:
  bundle_id?: string;
  bundle?: string; // Uzbek
  bundle_ru?: string;
  bundle_en?: string;
  discount_percent?: number;
  list_price?: number; // one unit before the discount
}

/** One unit after the bundle's discount, whole so'm. */
const discounted = (price: number, percent: number) => Math.round((price * (100 - percent)) / 100);

interface Variant {
  name_uz?: string;
  name_ru?: string;
  name_en?: string;
  hex?: string;
}

type OrderCheck =
  | {
      ok: true;
      lines: { product_id: string; variant: string | null; qty: number }[];
      bundles: { bundle_id: string; qty: number }[];
    }
  | { ok: false };

/** Shape of the cart: 1–20 products (id, variant hex or null, qty 1–10) and up to 5 bundles (id, qty). Same lines merge. */
function parseItems(v: unknown): OrderCheck {
  if (!Array.isArray(v) || v.length < 1 || v.length > ORDER_LINES_MAX + BUNDLES_MAX) return { ok: false };
  const merged = new Map<string, { product_id: string; variant: string | null; qty: number }>();
  const bundles = new Map<string, number>();
  for (const raw of v) {
    if (!raw || typeof raw !== "object") return { ok: false };
    const r = raw as Record<string, unknown>;
    if (r.bundle_id != null) {
      const id = typeof r.bundle_id === "string" ? r.bundle_id.trim().toLowerCase() : "";
      const n = (bundles.get(id) ?? 0) + Number(r.qty);
      if (!UUID_RE.test(id) || r.product_id != null || typeof r.qty !== "number" || !Number.isInteger(r.qty)) return { ok: false };
      if (r.qty < 1 || n > QTY_MAX) return { ok: false };
      bundles.set(id, n);
      continue;
    }
    const id = typeof r.product_id === "string" ? r.product_id.trim() : "";
    const variant = r.variant == null || r.variant === "" ? null : typeof r.variant === "string" ? r.variant.toLowerCase() : "?";
    const qty = r.qty;
    if (!UUID_RE.test(id)) return { ok: false };
    if (variant !== null && !HEX_RE.test(variant)) return { ok: false };
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > QTY_MAX) return { ok: false };
    const key = `${id}|${variant ?? ""}`;
    const prev = merged.get(key);
    if (prev) {
      prev.qty += qty;
      if (prev.qty > QTY_MAX) return { ok: false };
    } else merged.set(key, { product_id: id, variant, qty });
  }
  if (merged.size > ORDER_LINES_MAX || bundles.size > BUNDLES_MAX) return { ok: false };
  return { ok: true, lines: [...merged.values()], bundles: [...bundles].map(([bundle_id, qty]) => ({ bundle_id, qty })) };
}

interface BundleRow {
  id: string;
  name_uz: string;
  name_ru: string;
  name_en: string;
  discount_percent: number;
  is_active: boolean;
  items: { product_id: string; qty: number; sort_order: number }[];
}

interface SavedLead {
  id: string;
  type: LeadType;
  name: string;
  phone: string;
  message: string | null;
  created_at: string;
  items?: OrderItem[] | null;
  total_uzs?: number | null;
  address?: string | null;
  estimate?: Estimate | null;
}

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
  address?: string | null;
  items?: OrderItem[] | null;
  total_uzs?: number | null;
  estimate?: Estimate | null;
  created_at: string;
}, property: Property | null): string {
  const lines: string[] = [`<b>${TYPE_LABELS[lead.type]}</b>`, ""];

  const est = lead.estimate;
  if (est) {
    const label = est.package ? PACKAGE_LABELS[est.package] : "—";
    lines.push(`<b>Paket:</b> ${label}${est.edited ? " (mijoz o'zgartirgan)" : ""}`, "");
  }

  if (lead.items?.length) {
    lead.items.forEach((it, i) => {
      const variant = it.variant ? ` — ${escapeHtml(it.variant)}` : "";
      if (it.bundle_id && it.bundle_id !== lead.items![i - 1]?.bundle_id) {
        lines.push(`🎁 <b>${escapeHtml(it.bundle ?? "Komplekt")}</b> (−${it.discount_percent}%)`);
      }
      lines.push(`${i + 1}. <b>${escapeHtml(it.name)}</b>${variant}`);
      lines.push(`    ${it.qty} × ${uzs(it.price)} = ${uzs(it.price * it.qty)}`);
    });
    if (est && est.discount_uzs > 0) {
      lines.push("", `Chegirmasiz: ${uzs(est.list_total_uzs)}`, `Komplekt chegirmasi: −${uzs(est.discount_uzs)}`);
    }
    lines.push("", `<b>${est ? "Jihozlar jami" : "Jami"}:</b> ${uzs(Number(lead.total_uzs) || 0)}`, "");
  }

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
    if (est) {
      if (est.listing_type === "rent") lines.push("Ijara haqi va jihozlar qo'shilmagan: ijara har oy, jihozlar bir marta to'lanadi.");
      else if (est.total_uzs != null) {
        lines.push(`<b>Taxminiy jami (uy + jihozlar):</b> ≈ ${uzs(est.total_uzs)} (≈ ${usd.format(est.total_usd ?? 0)})`);
        lines.push(`Kurs: 1 USD = ${rateUzs(est.usd_uzs ?? 0)}, ${est.rate_date?.split("-").reverse().join(".")}`);
      } else lines.push("Dollar kursi kiritilmagan, umumiy jami hisoblanmadi.");
    }
    lines.push("");
  }

  lines.push(`<b>Ism:</b> ${escapeHtml(lead.name)}`);
  // A bare +998… number becomes a tappable phone link in Telegram.
  lines.push(`<b>Telefon:</b> ${lead.phone}  (${prettyPhone(lead.phone)})`);
  if (lead.address) lines.push(`<b>Manzil:</b> ${escapeHtml(lead.address)}`);
  if (lead.message) {
    lines.push("", lead.type === "furniture_order" ? "<b>Izoh:</b>" : "<b>Xabar:</b>", escapeHtml(lead.message));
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

// ------------------------------------------------------- viewing requests

const SLOTS = ["10:00", "12:00", "14:00", "16:00", "18:00"];
const VIEWING_DAYS = 14;

/** Today in Tashkent (UTC+5, no DST) as YYYY-MM-DD, plus `add` days. */
const tashkentDate = (add = 0) => new Date(Date.now() + 5 * 3600_000 + add * 86_400_000).toISOString().slice(0, 10);

async function handleViewing(body: Record<string, unknown>, buyerId: string) {
  const name = clean(body.name).replace(/\s+/g, " ");
  const phone = normalizeUzMobile(body.phone);
  const comment = clean(body.message);
  const propertyId = typeof body.property_id === "string" ? body.property_id.trim() : "";
  const date = typeof body.date === "string" ? body.date : "";
  const slot = typeof body.time_slot === "string" ? body.time_slot : "";

  const fields: Record<string, string> = {};
  if (name.length < NAME_MIN) fields.name = "name_short";
  else if (name.length > NAME_MAX) fields.name = "name_long";
  if (!phone) fields.phone = "phone_invalid";
  if (comment.length > MESSAGE_MAX) fields.message = "message_long";
  if (!UUID_RE.test(propertyId) || !SLOTS.includes(slot)) return json({ error: "invalid_input" }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < tashkentDate() || date > tashkentDate(VIEWING_DAYS)) {
    return json({ error: "invalid_input", fields: { date: "date_invalid" } }, 400);
  }
  if (Object.keys(fields).length) return json({ error: "invalid_input", fields }, 400);

  const { data: property, error: propError } = await db
    .from("properties")
    .select("id, title, price, listing_type, city, district, status, is_hidden")
    .eq("id", propertyId)
    .maybeSingle();
  if (propError) {
    console.error("send-lead: property lookup failed", propError.message);
    return json({ error: "server_error" }, 500);
  }
  if (!property || property.status !== "approved" || property.is_hidden) return json({ error: "property_unavailable" }, 404);

  const since = new Date(Date.now() - RATE_WINDOW_MIN * 60_000).toISOString();
  const { count, error: countError } = await db
    .from("viewing_requests")
    .select("id", { count: "exact", head: true })
    .eq("buyer_id", buyerId)
    .gte("created_at", since);
  if (countError) {
    console.error("send-lead: viewing rate check failed", countError.message);
    return json({ error: "server_error" }, 500);
  }
  if ((count ?? 0) >= RATE_LIMIT) return json({ error: "rate_limited" }, 429);

  const { data: row, error: insertError } = await db
    .from("viewing_requests")
    .insert({ property_id: property.id, buyer_id: buyerId, name, phone, date, time_slot: slot, comment: comment || null })
    .select("id")
    .single();
  if (insertError || !row) {
    console.error("send-lead: viewing insert failed", insertError?.message);
    return json({ error: "server_error" }, 500);
  }

  const site = (Deno.env.get("SITE_URL") ?? "").replace(/\/+$/, "");
  const title = escapeHtml(property.title);
  const lines = [
    "<b>📅 Ko'rishga yozilish</b>",
    "",
    site ? `<b>E'lon:</b> <a href="${escapeHtml(`${site}/properties/${property.id}`)}">${title}</a>` : `<b>E'lon:</b> ${title}`,
    `<b>Sana va vaqt:</b> ${date.split("-").reverse().join(".")}, ${slot}`,
    "",
    `<b>Ism:</b> ${escapeHtml(name)}`,
    `<b>Telefon:</b> ${phone}  (${prettyPhone(phone!)})`,
  ];
  if (comment) lines.push("", "<b>Izoh:</b>", escapeHtml(comment));
  const notified = await notifyTelegram(lines.join("\n"));
  return json({ ok: true, id: row.id, notified });
}

// ------------------------------------------------------------------ handler

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  // The whole site requires login: a lead of any type needs a real user.
  // The anon / publishable key is not a user token, so getUser rejects it.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "unauthorized" }, 401);
  const { data: auth, error: authError } = await db.auth.getUser(token);
  if (authError || !auth?.user) return json({ error: "unauthorized" }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_input" }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "invalid_input" }, 400);

  // Honeypot: pretend everything went well, store nothing.
  if (clean(body.website)) return json({ ok: true });

  if (body.type === "viewing_request") return handleViewing(body, auth.user.id);

  const type = body.type as LeadType;
  const name = clean(body.name).replace(/\s+/g, " ");
  const phone = normalizeUzMobile(body.phone);
  const message = clean(body.message);
  const propertyId = typeof body.property_id === "string" ? body.property_id.trim() : "";
  const isOrder = type === "furniture_order";
  const isEstimate = type === "furnishing_estimate";
  const aboutProperty = type === "property_inquiry" || isEstimate;
  const address = isOrder ? clean(body.address).replace(/\s+/g, " ") : "";

  const fields: Record<string, string> = {};
  if (!TYPES.includes(type)) return json({ error: "invalid_input" }, 400);
  if (name.length < NAME_MIN) fields.name = "name_short";
  else if (name.length > NAME_MAX) fields.name = "name_long";
  if (!phone) fields.phone = "phone_invalid";
  if (message.length > MESSAGE_MAX) fields.message = "message_long";
  if (isOrder && address.length < ADDRESS_MIN) fields.address = "address_short";
  else if (isOrder && address.length > ADDRESS_MAX) fields.address = "address_long";
  if (aboutProperty && !UUID_RE.test(propertyId)) return json({ error: "invalid_input" }, 400);
  const cart = isOrder || isEstimate ? parseItems(body.items) : null;
  if (cart && !cart.ok) return json({ error: "invalid_input", fields: { items: "items_invalid" } }, 400);
  if (Object.keys(fields).length) return json({ error: "invalid_input", fields }, 400);

  // An order or an estimate: every product active, every variant one of the product's,
  // and every price read again from the catalogue.
  let priced: { items: OrderItem[]; total: number } | null = null;
  if (cart?.ok) {
    // Bundles first: what is in them and how much they take off, from the database.
    const bundles = new Map<string, BundleRow>();
    if (cart.bundles.length) {
      const wanted = cart.bundles.map((b) => b.bundle_id);
      const { data, error } = await db
        .from("furniture_bundles")
        .select("id, name_uz, name_ru, name_en, discount_percent, is_active, items:furniture_bundle_items(product_id, qty, sort_order)")
        .in("id", wanted);
      // The tables are missing until migration 015: no bundle can be sold yet.
      if (error && !["42P01", "PGRST200", "PGRST205"].includes(error.code)) {
        console.error("send-lead: bundle lookup failed", error.message);
        return json({ error: "server_error" }, 500);
      }
      for (const b of (data ?? []) as BundleRow[]) if (b.is_active && b.items.length > 1) bundles.set(b.id, b);
      const gone = wanted.filter((id) => !bundles.has(id));
      if (gone.length) return json({ error: "bundle_unavailable", bundles: gone }, 409);
    }

    const ids = [...new Set([...cart.lines.map((l) => l.product_id), ...[...bundles.values()].flatMap((b) => b.items.map((i) => i.product_id))])];
    const { data, error } = await db
      .from("furniture_products")
      .select("id, name_uz, name_ru, name_en, price_uzs, variants, is_active")
      .in("id", ids);
    if (error) {
      console.error("send-lead: product lookup failed", error.message);
      return json({ error: "server_error" }, 500);
    }
    const byId = new Map((data ?? []).map((p) => [p.id as string, p]));
    const unavailable: string[] = [];
    const items: OrderItem[] = [];
    for (const line of cart.lines) {
      const p = byId.get(line.product_id);
      const price = Number(p?.price_uzs);
      if (!p || !p.is_active || !(price > 0)) {
        unavailable.push(line.product_id);
        continue;
      }
      let variant: Variant | null = null;
      if (line.variant) {
        const list: Variant[] = Array.isArray(p.variants) ? p.variants : [];
        variant = list.find((v) => typeof v?.hex === "string" && v.hex.toLowerCase() === line.variant) ?? null;
        if (!variant) {
          unavailable.push(line.product_id);
          continue;
        }
      }
      items.push({
        product_id: p.id,
        name: String(p.name_uz),
        name_ru: String(p.name_ru),
        name_en: String(p.name_en),
        variant: variant ? String(variant.name_uz ?? variant.hex) : null,
        variant_ru: variant?.name_ru ?? null,
        variant_en: variant?.name_en ?? null,
        variant_hex: variant ? String(variant.hex).toLowerCase() : null,
        qty: line.qty,
        price,
      });
    }
    if (unavailable.length) return json({ error: "product_unavailable", products: [...new Set(unavailable)] }, 409);

    for (const line of cart.bundles) {
      const b = bundles.get(line.bundle_id)!;
      for (const part of [...b.items].sort((x, y) => x.sort_order - y.sort_order)) {
        const p = byId.get(part.product_id);
        const price = Number(p?.price_uzs);
        // One piece is off sale: the bundle is not what was promised.
        if (!p || !p.is_active || !(price > 0)) return json({ error: "bundle_unavailable", bundles: [b.id] }, 409);
        items.push({
          product_id: p.id,
          name: String(p.name_uz),
          name_ru: String(p.name_ru),
          name_en: String(p.name_en),
          variant: null,
          variant_ru: null,
          variant_en: null,
          variant_hex: null,
          qty: part.qty * line.qty,
          price: discounted(price, b.discount_percent),
          bundle_id: b.id,
          bundle: b.name_uz,
          bundle_ru: b.name_ru,
          bundle_en: b.name_en,
          discount_percent: b.discount_percent,
          list_price: price,
        });
      }
    }
    if (items.length > ORDER_ITEMS_MAX) return json({ error: "invalid_input", fields: { items: "items_invalid" } }, 400);
    priced = { items, total: items.reduce((s, it) => s + it.price * it.qty, 0) };
  }

  // The listing must be public right now.
  let property: Property | null = null;
  if (aboutProperty) {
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

  // The home price and the rate are read here too, never taken from the browser.
  let estimate: Estimate | null = null;
  if (isEstimate && priced && property) {
    const { data: rate, error } = await db.from("exchange_rate").select("usd_uzs, rate_date").maybeSingle();
    if (error) {
      if (["42P01", "PGRST205"].includes(error.code)) {
        console.warn("send-lead: exchange_rate is missing, run migration 017");
        return json({ error: "not_ready" }, 503);
      }
      console.error("send-lead: rate lookup failed", error.message);
      return json({ error: "server_error" }, 500);
    }
    const listTotal = priced.items.reduce((s, it) => s + (it.list_price ?? it.price) * it.qty, 0);
    const homeUsd = Number(property.price) || 0;
    const usdUzs = rate ? Number(rate.usd_uzs) : null;
    const sums = estimateTotals({ homeUsd, listingType: property.listing_type, furnitureUzs: priced.total, rate: usdUzs });
    estimate = {
      package: typeof body.package === "string" && Object.hasOwn(PACKAGE_LABELS, body.package) ? body.package : null,
      edited: body.edited === true,
      listing_type: property.listing_type,
      home_usd: homeUsd,
      list_total_uzs: listTotal,
      discount_uzs: listTotal - priced.total,
      usd_uzs: usdUzs,
      rate_date: rate?.rate_date ?? null,
      total_uzs: sums.total_uzs,
      total_usd: sums.total_usd,
    };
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

  const row = {
    type,
    name,
    phone,
    message: message || null,
    property_id: property?.id ?? null,
    property_title: property?.title ?? null,
    // (only priced leads touch the columns of migrations 006 / 008 / 017)
    ...(priced ? { items: priced.items, total_uzs: priced.total } : {}),
    ...(isOrder ? { address } : {}),
    ...(estimate ? { estimate } : {}),
  };
  const columns = ["id, type, name, phone, message, created_at"];
  if (priced) columns.push("items, total_uzs");
  if (isOrder) columns.push("address");
  if (estimate) columns.push("estimate");
  const insertLead = (values: Record<string, unknown>) =>
    db
      .from("leads")
      .insert(values)
      .select<string, SavedLead>(columns.join(", "))
      .single();
  // An order belongs to the caller (the JWT decides, not the body). Before
  // migration 012 the column does not exist: the order is still accepted.
  let { data: lead, error: insertError } = await insertLead(isOrder ? { ...row, user_id: auth.user.id } : row);
  if (isOrder && insertError && ["PGRST204", "42703"].includes(insertError.code)) {
    console.warn("send-lead: leads.user_id is missing, run migration 012");
    ({ data: lead, error: insertError } = await insertLead(row));
  }
  if (insertError || !lead) {
    console.error("send-lead: insert failed", insertError?.message);
    return json({ error: "server_error" }, 500);
  }

  // The lead is saved: a Telegram failure never turns into an error for the visitor.
  const notified = await notifyTelegram(
    telegramText({ ...lead, message: lead.message ?? "" }, property),
  );

  if (priced) {
    return json({
      ok: true,
      id: lead.id,
      notified,
      items: lead.items,
      total_uzs: lead.total_uzs,
      ...(estimate ? { estimate } : {}),
      created_at: lead.created_at,
    });
  }
  return json({ ok: true, id: lead.id, notified });
});
