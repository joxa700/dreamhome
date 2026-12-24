// DREAMHOME — "assistant" Edge Function (logged-in users only)
//
// Authorization: Bearer <user JWT> — checked here (the gateway's verify_jwt is
// off so CORS preflight passes); no valid user → 401 { error: "unauthorized" }.
//
// POST { message, history? }
//   message  1–500 characters, in any words
//   history  up to 3 earlier turns: [{ text, plan }] — the visitor's sentence and
//            the "plan" this function answered with, so "cheaper ones" works
//
// 200 { ok, intent, help_topic?, target?, plan, unsupported,
//       property?:  { items, total, relaxed, filters, city_known, district_known, no_rate, cities },
//       furniture?: { items, total, relaxed, filters, no_rate },
//       rate, redacted, remaining, limit }
//
// How it stays honest: Gemini only turns the sentence into filters (plan.js).
// Listings, prices and counts come from the database, and the site's own
// translations word the answer. No text of the model reaches the visitor.
//
// What Gemini receives: the sentence without phone numbers, emails, links,
// document numbers and stated names (_shared/redact.js), and the public list of
// cities and districts. Never the user's id, email, profile or IP address.
//
// Secrets: GEMINI_API_KEY (required), GEMINI_MODEL and AI_DAILY_LIMIT (optional).
//
// Errors: { error: "<code>" } — invalid_input, message_long, unauthorized,
//   daily_limit (429, the user's own limit), ai_limit (503, the Gemini quota is
//   used up), ai_unavailable (503), not_ready (503, migration 018 or the key is
//   missing), server_error.

import "@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";
import { redactPersonal } from "../_shared/redact.js";
import {
  CARDS_MAX,
  compactPlan,
  HISTORY_MAX,
  MESSAGE_MAX,
  PLAN_SCHEMA,
  propertySteps,
  readPlan,
  relaxProperty,
  resolveFurniture,
  resolveProperty,
  searchFurniture,
  systemPrompt,
} from "./plan.js";

// Free tier, stable, no shutdown date (ai.google.dev pricing and deprecations
// pages, 24 December 2026). To change it: supabase secrets set GEMINI_MODEL=...
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_DAILY_LIMIT = 20;
const GEMINI_TIMEOUT_MS = 15_000;
const LOCATIONS_TTL_MS = 5 * 60_000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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

const dailyLimit = () => {
  const n = Number(Deno.env.get("AI_DAILY_LIMIT"));
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_DAILY_LIMIT;
};

/** Strip control characters, collapse spaces and trim. */
const clean = (v: unknown) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim() : "";

// -------------------------------------------------------------- database

interface Location {
  city: string;
  district: string | null;
}

// The service role skips RLS, so every query asks for approved and visible rows itself.
// deno-lint-ignore no-explicit-any
const publicProperties = (columns: string, options?: any) =>
  db.from("properties").select(columns, options).eq("status", "approved").eq("is_hidden", false);

let locationCache: { at: number; rows: Location[] } | null = null;

/** Every city and district that has a public listing. Kept for five minutes. */
async function fetchLocations(): Promise<Location[]> {
  if (locationCache && Date.now() - locationCache.at < LOCATIONS_TTL_MS) return locationCache.rows;
  const seen = new Map<string, Location>();
  // The API gives at most 1000 rows per request.
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await publicProperties("city, district").order("id").range(from, from + 999);
    if (error) throw error;
    const rows = (data ?? []) as unknown as Location[];
    for (const r of rows) if (r.city) seen.set(`${r.city}|${r.district ?? ""}`, { city: r.city, district: r.district });
    if (rows.length < 1000) break;
  }
  const rows = [...seen.values()].sort((a, b) => `${a.city}${a.district}`.localeCompare(`${b.city}${b.district}`));
  locationCache = { at: Date.now(), rows };
  return rows;
}

/** The site's own rate (migration 017), or null. */
async function fetchRate(): Promise<{ usd_uzs: number; rate_date: string } | null> {
  const { data, error } = await db.from("exchange_rate").select("usd_uzs, rate_date").maybeSingle();
  if (error || !data) return null;
  return { usd_uzs: Number(data.usd_uzs), rate_date: data.rate_date };
}

const CARD_COLUMNS =
  "id, title, price, listing_type, property_type, city, district, bedrooms, area_m2, has_3d_tour, property_images(url, sort_order)";

// deno-lint-ignore no-explicit-any
type Filters = any;

async function queryProperties(f: Filters) {
  let q = publicProperties(CARD_COLUMNS, { count: "exact" });
  if (f.city) q = q.eq("city", f.city);
  if (f.district) q = q.eq("district", f.district);
  if (f.listing_type) q = q.eq("listing_type", f.listing_type);
  if (f.property_type) q = q.eq("property_type", f.property_type);
  if (f.condition) q = q.eq("condition", f.condition);
  if (f.has_3d_tour) q = q.eq("has_3d_tour", true);
  if (f.amenities.length) q = q.contains("amenities", f.amenities);
  if (f.rooms_min !== null) q = q.gte("bedrooms", f.rooms_min);
  if (f.rooms_max !== null) q = q.lte("bedrooms", f.rooms_max);
  if (f.usd_min !== null) q = q.gte("price", f.usd_min);
  if (f.usd_max !== null) q = q.lte("price", f.usd_max);
  if (f.area_min !== null) q = q.gte("area_m2", f.area_min);
  if (f.area_max !== null) q = q.lte("area_m2", f.area_max);
  if (f.sort === "price_asc") q = q.order("price", { ascending: true });
  else if (f.sort === "price_desc") q = q.order("price", { ascending: false });
  else q = q.order("created_at", { ascending: false });
  const { data, error, count } = await q
    .order("id")
    .order("sort_order", { referencedTable: "property_images", ascending: true })
    .limit(1, { referencedTable: "property_images" })
    .limit(CARDS_MAX);
  if (error) throw error;
  // deno-lint-ignore no-explicit-any
  const items = ((data ?? []) as any[]).map(({ property_images, ...row }) => ({ ...row, image: property_images?.[0]?.url ?? null }));
  return { items, total: count ?? items.length };
}

/** Everything asked for; when nothing fits, the closest listings and what had to be given up for them. */
async function searchProperties(f: Filters) {
  // A city or a district without a single listing: no query can match it.
  if (f.city_known && f.district_known) {
    const exact = await queryProperties(f);
    if (exact.total) return { ...exact, relaxed: [] as string[] };
  }
  if (!f.city_known) return { items: [], total: 0, relaxed: [] as string[] };
  // Only steps that give up the district help when the district has no listings.
  const steps = (propertySteps(f) as string[][]).filter((s) => f.district_known || s.includes("district"));
  const found = await Promise.all(steps.map((drop) => queryProperties(relaxProperty(f, drop))));
  const i = found.findIndex((r) => r.total > 0);
  return i < 0 ? { items: [], total: 0, relaxed: [] as string[] } : { ...found[i], relaxed: steps[i] };
}

async function fetchProducts() {
  // "*": a database without migration 013 has no category and colors yet.
  const { data, error } = await db.from("furniture_products").select("*").eq("is_active", true).order("zone").order("slot");
  if (error) throw error;
  return data ?? [];
}

// ---------------------------------------------------------------- Gemini

class AiError extends Error {
  code: "ai_limit" | "ai_unavailable";
  constructor(code: "ai_limit" | "ai_unavailable") {
    super(code);
    this.code = code;
  }
}

interface Turn {
  role: "user" | "model";
  parts: { text: string }[];
}

/** The visitor's words → the raw plan. `null`: the model refused to answer. */
async function askGemini(key: string, system: string, contents: Turn[]): Promise<unknown> {
  const model = (Deno.env.get("GEMINI_MODEL") ?? "").trim() || DEFAULT_MODEL;
  const request = () =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      // In a header, not in the URL: URLs end up in logs.
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: PLAN_SCHEMA,
          maxOutputTokens: 2048,
        },
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });

  let res: Response;
  try {
    res = await request();
    // Overloaded for a moment: one more try.
    if (res.status === 500 || res.status === 503) {
      await res.body?.cancel();
      await new Promise((r) => setTimeout(r, 800));
      res = await request();
    }
  } catch (err) {
    console.error("assistant: Gemini unreachable", (err as Error).name);
    throw new AiError("ai_unavailable");
  }

  if (!res.ok) {
    // The status and Google's own reason; never the visitor's text.
    const reason = await res.json().then((b) => b?.error, () => null);
    console.error("assistant: Gemini", model, res.status, reason?.status ?? "", String(reason?.message ?? "").slice(0, 300));
    throw new AiError(res.status === 429 ? "ai_limit" : "ai_unavailable");
  }

  // deno-lint-ignore no-explicit-any
  const body: any = await res.json().catch(() => null);
  const candidate = body?.candidates?.[0];
  // Blocked by Google's safety rules: certainly not a question about homes.
  if (body?.promptFeedback?.blockReason || ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII"].includes(candidate?.finishReason)) {
    return null;
  }
  // deno-lint-ignore no-explicit-any
  const answer = (candidate?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? "").join("");
  try {
    return JSON.parse(answer);
  } catch {
    console.error("assistant: Gemini answer is not JSON", candidate?.finishReason ?? "no candidate");
    throw new AiError("ai_unavailable");
  }
}

// --------------------------------------------------------------- request

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "unauthorized" }, 401);
  const { data: auth, error: authError } = await db.auth.getUser(token);
  if (authError || !auth?.user) return json({ error: "unauthorized" }, 401);
  const userId = auth.user.id;

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 20_000) return json({ error: "message_long" }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: "invalid_input" }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "invalid_input" }, 400);

  const message = clean(body.message);
  if (!message) return json({ error: "invalid_input" }, 400);
  if (message.length > MESSAGE_MAX) return json({ error: "message_long" }, 400);

  const key = (Deno.env.get("GEMINI_API_KEY") ?? "").trim();
  if (!key) {
    console.error("assistant: GEMINI_API_KEY is not set");
    return json({ error: "not_ready" }, 503);
  }

  // The user's daily limit, counted before anything is sent to Gemini.
  const limit = dailyLimit();
  const { data: left, error: limitError } = await db.rpc("ai_take_request", { p_user: userId, p_limit: limit });
  if (limitError) {
    console.error("assistant: limit check failed", limitError.code, limitError.message);
    const missing = ["PGRST202", "42883", "42P01"].includes(limitError.code);
    return json({ error: missing ? "not_ready" : "server_error" }, missing ? 503 : 500);
  }
  if (Number(left) < 0) return json({ error: "daily_limit", limit }, 429);
  let remaining = Number(left);

  try {
    const { text, redacted } = redactPersonal(message);
    const [locations, rate] = await Promise.all([fetchLocations(), fetchRate()]);

    const contents: Turn[] = [];
    const history = Array.isArray(body.history) ? body.history.slice(-HISTORY_MAX) : [];
    for (const turn of history) {
      const said = clean(turn?.text).slice(0, MESSAGE_MAX);
      if (!said) continue;
      const earlier = redactPersonal(said).text;
      contents.push(
        { role: "user", parts: [{ text: earlier }] },
        // Rebuilt from checked fields: the browser cannot put free text into the model's mouth.
        { role: "model", parts: [{ text: JSON.stringify(compactPlan(readPlan(turn.plan, earlier))) }] },
      );
    }
    contents.push({ role: "user", parts: [{ text }] });

    const plan = readPlan(await askGemini(key, systemPrompt(locations), contents), text) as Filters;
    const answer: Record<string, unknown> = {
      ok: true,
      intent: plan.intent,
      help_topic: plan.help_topic,
      target: plan.target,
      plan: compactPlan(plan),
      unsupported: plan.unsupported ?? [],
      rate,
      redacted,
      remaining,
      limit,
    };

    if (plan.property) {
      const f = resolveProperty(plan.property, locations, rate?.usd_uzs ?? null);
      const { city_known, district_known, no_rate, ...filters } = f;
      answer.property = {
        ...(await searchProperties(f)),
        filters,
        city_known,
        district_known,
        no_rate,
        cities: [...new Set(locations.map((l) => l.city))],
      };
    }
    if (plan.furniture) {
      const { no_rate, ...filters } = resolveFurniture(plan.furniture, rate?.usd_uzs ?? null);
      const { items, relaxed } = searchFurniture(await fetchProducts(), filters);
      answer.furniture = {
        // deno-lint-ignore no-explicit-any
        items: items.slice(0, CARDS_MAX).map((p: any) => ({
          id: p.id,
          name_uz: p.name_uz,
          name_ru: p.name_ru,
          name_en: p.name_en,
          price_uzs: p.price_uzs,
          material: p.material,
          thumbnail_url: p.thumbnail_url,
        })),
        total: items.length,
        relaxed,
        filters,
        no_rate,
      };
    }
    return json(answer);
  } catch (err) {
    if (err instanceof AiError) {
      // Gemini did not answer: the question does not count.
      const { error } = await db.rpc("ai_return_request", { p_user: userId });
      if (!error) remaining += 1;
      return json({ error: err.code, remaining, limit }, 503);
    }
    console.error("assistant:", (err as Error)?.message ?? err);
    return json({ error: "server_error" }, 500);
  }
});
