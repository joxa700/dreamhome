// DREAMHOME — "post-to-channel" Edge Function (admin only)
//
// Puts one approved listing into the public Telegram channel. The admin page
// calls it right after an approval and from the "send to the channel" button.
//
// Authorization: Bearer <user JWT> — checked here (the gateway's verify_jwt is
// off so CORS preflight passes), and the caller's profile must be an admin's.
//
// POST { property_id, force? }
//   force  send again although an earlier try got no answer from Telegram
//          (the admin has looked at the channel first). It never re-sends a
//          listing that is known to be there.
//
// 200 { ok: true, already?: true, photo?: 'sent' | 'none' | 'refused' }
//   already  the listing was in the channel before, nothing was sent
//   photo    'refused': Telegram did not take the photo, the text went alone
// Errors { error }:
//   unauthorized, forbidden, invalid_input, not_found
//   not_public       not approved, or hidden by its owner
//   not_ready        migration 020 has not been run
//   not_configured   a secret is missing
//   busy             another request is sending this listing now
//   unsure           no answer from Telegram, now or on an earlier try
//   telegram_setup | telegram_limit | telegram_refused   not sent
//   server_error
//
// The listing is read from the database; nothing but its id comes from the
// browser. The seller's name and phone are never read.
//
// Secrets (never in the frontend or in git):
//   TELEGRAM_BOT_TOKEN (the same bot as send-lead), TELEGRAM_CHANNEL_ID, SITE_URL

import "@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";
import { postText, readFailure } from "./post.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUMNS =
  "id, title, price, listing_type, property_type, city, district, bedrooms, area_m2, floor, total_floors, status, is_hidden";
const BUCKET = "property-images";
// Three requests at most, so far below the 3 minutes of claim_channel_post.
const TELEGRAM_TIMEOUT = 20_000;
// "Unknown function / table": migration 020 has not been run.
const MISSING = ["42883", "42P01", "PGRST202", "PGRST205"];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const fail = (status: number, error: string) => json({ error }, status);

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

// --------------------------------------------------------------- Telegram

type Failure = "setup" | "limit" | "unsure" | "refused";
type Sent = { ok: true; messageId: number | null } | { ok: false; reason: Failure };

/** One Bot API call. The token is part of the URL, so errors are logged without it. */
async function telegram(token: string, method: string, body: Record<string, unknown> | FormData): Promise<Sent> {
  try {
    const form = body instanceof FormData;
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: form ? undefined : { "Content-Type": "application/json" },
      body: form ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(TELEGRAM_TIMEOUT),
    });
    const answer = await res.json().catch(() => null);
    if (res.ok) return { ok: true, messageId: answer?.result?.message_id ?? null };
    const reason = readFailure(res.status, answer?.description) as Failure;
    console.error("post-to-channel:", method, res.status, reason, answer?.description ?? "");
    return { ok: false, reason };
  } catch (err) {
    // Timeout or a broken connection: Telegram may have posted it.
    console.error("post-to-channel:", method, "no answer", err instanceof Error ? err.name : "unknown");
    return { ok: false, reason: "unsure" };
  }
}

/** The file of a photo kept in our own bucket; null for a photo from anywhere else. */
async function ownFile(url: string): Promise<Blob | null> {
  const base = `${Deno.env.get("SUPABASE_URL") ?? ""}/storage/v1/object/public/${BUCKET}/`;
  if (!url.startsWith(base)) return null;
  const { data } = await db.storage.from(BUCKET).download(decodeURIComponent(url.slice(base.length).split("?")[0]));
  return data;
}

/**
 * With the photo if Telegram takes it: first by its address, then uploaded
 * (only from our own bucket: the function does not open addresses a seller
 * could have written). Only a clear refusal leads to the next try; after
 * "unsure" another try could post the listing twice.
 */
async function send(token: string, chatId: string, text: string, photo: string | null) {
  const common = { chat_id: chatId, parse_mode: "HTML" };
  if (photo) {
    let sent = await telegram(token, "sendPhoto", { ...common, photo, caption: text });
    if (!sent.ok && sent.reason === "refused") {
      const file = await ownFile(photo).catch(() => null);
      if (file) {
        const form = new FormData();
        for (const [key, value] of Object.entries({ ...common, caption: text })) form.append(key, value);
        form.append("photo", file, "photo.webp");
        sent = await telegram(token, "sendPhoto", form);
      }
    }
    if (sent.ok || sent.reason !== "refused") return { sent, photo: "sent" };
  }
  const sent = await telegram(token, "sendMessage", { ...common, text, link_preview_options: { is_disabled: true } });
  return { sent, photo: photo ? "refused" : "none" };
}

// ---------------------------------------------------------------- database

/** Writes the result. If it cannot, the row stays 'sending' and later counts as 'unsure', never as unsent. */
async function finish(propertyId: string, patch: { status: string; error?: string; message_id?: number | null }) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { error } = await db
      .from("channel_posts")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("property_id", propertyId);
    if (!error) return;
    console.error("post-to-channel: result not saved", error.code, error.message);
  }
}

// ------------------------------------------------------------------ server

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail(405, "method_not_allowed");

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!jwt) return fail(401, "unauthorized");
  const { data: auth, error: authError } = await db.auth.getUser(jwt);
  if (authError || !auth?.user) return fail(401, "unauthorized");
  const { data: profile } = await db.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (profile?.role !== "admin") return fail(403, "forbidden");

  const body = await req.json().catch(() => null);
  const propertyId = body?.property_id;
  if (typeof propertyId !== "string" || !UUID_RE.test(propertyId)) return fail(400, "invalid_input");

  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const chatId = Deno.env.get("TELEGRAM_CHANNEL_ID")?.trim();
  const site = Deno.env.get("SITE_URL");
  if (!token || !chatId || !site) return fail(503, "not_configured");

  const { data: property, error: readError } = await db
    .from("properties")
    .select(COLUMNS)
    .eq("id", propertyId)
    .maybeSingle();
  if (readError) {
    console.error("post-to-channel: read failed", readError.code, readError.message);
    return fail(500, "server_error");
  }
  if (!property) return fail(404, "not_found");
  if (property.status !== "approved" || property.is_hidden) return fail(409, "not_public");

  const { data: images, error: imagesError } = await db
    .from("property_images")
    .select("url")
    .eq("property_id", propertyId)
    .order("sort_order")
    .limit(1);
  if (imagesError) {
    console.error("post-to-channel: photos not read", imagesError.code, imagesError.message);
    return fail(500, "server_error");
  }

  const { data: claim, error: claimError } = await db.rpc("claim_channel_post", {
    p_property: propertyId,
    p_force: body.force === true,
  });
  if (claimError) {
    console.error("post-to-channel: claim failed", claimError.code, claimError.message);
    return MISSING.includes(claimError.code) ? fail(503, "not_ready") : fail(500, "server_error");
  }
  if (claim === "sent") return json({ ok: true, already: true });
  if (claim !== "claimed") return fail(409, claim); // busy | unsure

  const { sent, photo } = await send(token, chatId, postText(property, site), images?.[0]?.url ?? null);

  if (sent.ok) {
    await finish(propertyId, { status: "sent", message_id: sent.messageId });
    return json({ ok: true, photo });
  }
  if (sent.reason === "unsure") {
    await finish(propertyId, { status: "unsure" });
    return fail(502, "unsure");
  }
  const error = `telegram_${sent.reason}`;
  await finish(propertyId, { status: "failed", error });
  return fail(502, error);
});
