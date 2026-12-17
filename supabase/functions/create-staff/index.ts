// DREAMHOME — "create-staff" Edge Function (admin-only staff management)
//
// Every request must carry the caller's access token:
//   Authorization: Bearer <user JWT>
// The token is verified here (verify_jwt is off at the gateway, see
// supabase/config.jsonc) and the caller's profile must have role = 'admin'.
//
// Body: { "action": "...", ...payload }
//   list        → all users (profile + email + status)
//   create      → { full_name, email, phone, password }  → new seller
//   deactivate  → { user_id }  → ban a seller (cannot log in)
//   activate    → { user_id }  → lift the ban
//   delete      → { user_id }  → delete a seller permanently
//
// Errors are returned as { error: "<code>", message?: "..." } so the
// frontend can translate them.

import "@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9\s\-()]{7,20}$/;
const PASSWORD_MIN = 8;
const BAN_FOREVER = "876000h"; // ~100 years

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const fail = (status: number, error: string, message?: string) => json({ error, message }, status);

function serviceKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  // Newer projects may expose secret keys as JSON: { "default": "sb_secret_..." }
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    return keys.default ?? Object.values(keys)[0] ?? "";
  } catch {
    return "";
  }
}

const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey(), {
  auth: { autoRefreshToken: false, persistSession: false },
});

// ---------------------------------------------------------------------------

async function requireAdmin(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return { error: fail(401, "unauthorized") };

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return { error: fail(401, "unauthorized") };

  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profile?.role !== "admin") return { error: fail(403, "forbidden") };
  return { callerId: data.user.id };
}

async function getSellerTarget(userId: unknown, callerId: string) {
  if (typeof userId !== "string" || !userId) return { error: fail(400, "invalid_input") };
  if (userId === callerId) return { error: fail(400, "cannot_self") };

  const { data: profile } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (!profile) return { error: fail(404, "not_found") };
  if (profile.role !== "seller") return { error: fail(400, "not_seller") };
  return { userId };
}

// ---------------------------------------------------------------------------

async function listUsers() {
  const authUsers: Array<Record<string, any>> = [];
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return fail(500, "server_error", error.message);
    authUsers.push(...data.users);
    if (data.users.length < 1000) break;
  }

  const { data: profiles, error } = await admin
    .from("profiles")
    .select("id, full_name, phone, avatar_url, role, created_at");
  if (error) return fail(500, "server_error", error.message);

  const byId = new Map(authUsers.map((u) => [u.id, u]));
  const now = Date.now();

  const users = (profiles ?? [])
    .map((p) => {
      const u = byId.get(p.id);
      const bannedUntil = u?.banned_until ? new Date(u.banned_until).getTime() : 0;
      return {
        ...p,
        email: u?.email ?? null,
        last_sign_in_at: u?.last_sign_in_at ?? null,
        is_active: !(bannedUntil && bannedUntil > now),
      };
    })
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

  return json({ users });
}

async function createStaff(body: Record<string, unknown>) {
  const fullName = String(body.full_name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const phone = String(body.phone ?? "").trim();
  const password = String(body.password ?? "");

  const fields: Record<string, string> = {};
  if (fullName.length < 2) fields.full_name = "invalid";
  if (!EMAIL_RE.test(email)) fields.email = "invalid";
  if (!PHONE_RE.test(phone)) fields.phone = "invalid";
  if (password.length < PASSWORD_MIN) fields.password = "too_short";
  if (Object.keys(fields).length) return json({ error: "invalid_input", fields }, 400);

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone },
  });

  if (error) {
    const code = (error as { code?: string }).code ?? "";
    const msg = error.message?.toLowerCase() ?? "";
    if (code === "email_exists" || code === "user_already_exists" || msg.includes("already been registered")) {
      return fail(409, "email_exists");
    }
    if (code === "weak_password" || msg.includes("password")) return fail(400, "weak_password", error.message);
    if (code === "email_address_invalid") return fail(400, "invalid_input");
    return fail(500, "server_error", error.message);
  }

  const userId = data.user.id;

  // The signup trigger created a 'buyer' profile — promote it to 'seller'.
  // (upsert also covers the case where the trigger is missing.)
  const { error: profileError } = await admin
    .from("profiles")
    .upsert({ id: userId, full_name: fullName, phone, role: "seller" }, { onConflict: "id" });

  if (profileError) {
    await admin.auth.admin.deleteUser(userId); // roll back: no half-created staff
    return fail(500, "server_error", profileError.message);
  }

  return json({ user: { id: userId, email, full_name: fullName, phone, role: "seller" } }, 201);
}

async function setActive(userId: string, active: boolean) {
  const { error } = await admin.auth.admin.updateUserById(userId, {
    ban_duration: active ? "none" : BAN_FOREVER,
  });
  if (error) return fail(500, "server_error", error.message);

  // Hide a deactivated seller's listings from the public catalog.
  if (!active) {
    await admin.from("properties").update({ is_hidden: true }).eq("seller_id", userId);
  }
  return json({ ok: true });
}

async function deleteStaff(userId: string) {
  // profiles, properties, images and favorites are removed by ON DELETE CASCADE.
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return fail(500, "server_error", error.message);
  return json({ ok: true });
}

// ---------------------------------------------------------------------------

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail(405, "method_not_allowed");
  if (!serviceKey()) return fail(500, "server_error", "Service key is not available to the function.");

  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return fail(400, "invalid_input");
    }

    // Default action is "create", matching the function's name.
    const action = String(body.action ?? "create");

    switch (action) {
      case "list":
        return await listUsers();
      case "create":
        return await createStaff(body);
      case "deactivate":
      case "activate":
      case "delete": {
        const target = await getSellerTarget(body.user_id, auth.callerId!);
        if (target.error) return target.error;
        if (action === "delete") return await deleteStaff(target.userId!);
        return await setActive(target.userId!, action === "activate");
      }
      default:
        return fail(400, "unknown_action");
    }
  } catch (err) {
    console.error(err);
    return fail(500, "server_error", err instanceof Error ? err.message : String(err));
  }
});
