import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { hash } from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";
import { computePinHmac, isValidPin } from "../_shared/pin.ts";

const features = [
  "dashboard",
  "estimation",
  "quotes",
  "ai-visualization",
  "prospects",
  "projects",
  "clients",
  "planning",
  "crm",
  "team",
];

serve(async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing auth token" }), { status: 401 });
    }

    const { name, role, email, phone, pin, workspaceId } = await req.json();
    if (!name || !workspaceId || !pin) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400 });
    }
    if (!isValidPin(pin)) {
      return new Response(JSON.stringify({ error: "PIN invalide" }), { status: 400 });
    }

    const url = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Server secrets are missing" }), { status: 500 });
    }

    const admin = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: userResult } = await userClient.auth.getUser();
    if (!userResult.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const { data: workspaceUser, error: workspaceError } = await admin
      .from("workspace_users")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("user_id", userResult.user.id)
      .in("role", ["owner", "co_owner"])
      .maybeSingle();

    if (workspaceError) throw workspaceError;
    if (!workspaceUser) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }

    const pinHmac = await computePinHmac(pin);
    const { data: pinUniqueResult, error: pinUniqueError } = await admin.rpc("check_pin_unique", { p_hmac: pinHmac });
    if (pinUniqueError) throw pinUniqueError;
    if (!pinUniqueResult) {
      return new Response(JSON.stringify({ error: "Ce PIN est déjà utilisé" }), { status: 409 });
    }

    const pinHash = await hash(pin);
    const { data: member, error: createError } = await admin
      .from("team_members")
      .insert({
        workspace_id: workspaceId,
        name,
        role: role ?? "Ouvrier",
        email: email ?? null,
        phone: phone ?? null,
        pin_hash: pinHash,
        pin_hmac: pinHmac,
      })
      .select("id, workspace_id, name, role, email, phone, is_active, created_at, updated_at")
      .single();

    if (createError) throw createError;

    const permissionRows = features.map((feature) => ({
      member_id: member.id,
      feature,
      is_enabled: false,
    }));
    const { error: permissionInsertError } = await admin.from("team_member_permissions").insert(permissionRows);
    if (permissionInsertError) throw permissionInsertError;

    return new Response(JSON.stringify({ member }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return new Response(JSON.stringify({ error: message }), { status: 500 });
  }
});
