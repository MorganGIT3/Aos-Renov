import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { hash } from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";
import { computePinHmac, isValidPin } from "../_shared/pin.ts";

serve(async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing auth token" }), { status: 401 });
    }

    const { memberId, pin, workspaceId } = await req.json();
    if (!memberId || !workspaceId || !pin) {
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

    const { data: workspaceUser } = await admin
      .from("workspace_users")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("user_id", userResult.user.id)
      .in("role", ["owner", "co_owner"])
      .maybeSingle();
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
    const { error } = await admin
      .from("team_members")
      .update({
        pin_hash: pinHash,
        pin_hmac: pinHmac,
        updated_at: new Date().toISOString(),
      })
      .eq("id", memberId)
      .eq("workspace_id", workspaceId);

    if (error) throw error;
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return new Response(JSON.stringify({ error: message }), { status: 500 });
  }
});
