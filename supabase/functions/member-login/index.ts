import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { compare } from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";
import { create, getNumericDate } from "https://deno.land/x/djwt@v3.0.2/mod.ts";
import { computePinHmac, isValidPin } from "../_shared/pin.ts";

type MemberPermission = { feature: string; is_enabled: boolean };

serve(async (req: Request) => {
  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
    }

    const { pin } = await req.json();
    if (!pin || !isValidPin(pin)) {
      return new Response(JSON.stringify({ error: "PIN invalide" }), { status: 400 });
    }

    const url = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const jwtSecret = Deno.env.get("JWT_SECRET");

    if (!url || !serviceRoleKey || !jwtSecret) {
      return new Response(JSON.stringify({ error: "Server secrets are missing" }), { status: 500 });
    }

    const supabase = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const pinHmac = await computePinHmac(pin);
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();

    const { count: attemptsCount, error: attemptsError } = await supabase
      .from("team_member_pin_attempts")
      .select("id", { count: "exact", head: true })
      .eq("attempted_pin_hmac", pinHmac)
      .gte("attempted_at", fifteenMinutesAgo);

    if (attemptsError) throw attemptsError;
    if ((attemptsCount ?? 0) >= 5) {
      return new Response(JSON.stringify({ error: "Trop de tentatives, réessaie dans 15 minutes." }), { status: 429 });
    }

    const { data: member, error: memberError } = await supabase
      .from("team_members")
      .select("id, workspace_id, name, pin_hash, is_active")
      .eq("pin_hmac", pinHmac)
      .eq("is_active", true)
      .maybeSingle();

    if (memberError) throw memberError;

    await supabase.from("team_member_pin_attempts").insert({
      workspace_id: member?.workspace_id ?? null,
      attempted_pin_hmac: pinHmac,
      ip_address: req.headers.get("x-forwarded-for") ?? null,
    });

    if (!member) {
      return new Response(JSON.stringify({ error: "PIN incorrect" }), { status: 401 });
    }

    const valid = await compare(pin, member.pin_hash);
    if (!valid) {
      return new Response(JSON.stringify({ error: "PIN incorrect" }), { status: 401 });
    }

    const { data: rawPermissions, error: permissionError } = await supabase
      .from("team_member_permissions")
      .select("feature, is_enabled")
      .eq("member_id", member.id);

    if (permissionError) throw permissionError;
    const permissions = (rawPermissions ?? []) as MemberPermission[];

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(jwtSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    const token = await create(
      { alg: "HS256", typ: "JWT" },
      {
        sub: member.id,
        workspace_id: member.workspace_id,
        name: member.name,
        role: "team_member",
        exp: getNumericDate(60 * 60 * 24),
      },
      key
    );

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const { error: sessionError } = await supabase.from("team_member_sessions").insert({
      member_id: member.id,
      token,
      expires_at: expiresAt,
    });
    if (sessionError) throw sessionError;

    return new Response(
      JSON.stringify({
        token,
        expiresAt,
        member: { id: member.id, name: member.name, workspaceId: member.workspace_id },
        permissions: Object.fromEntries(permissions.map((p) => [p.feature, p.is_enabled])),
      }),
      { headers: { "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return new Response(JSON.stringify({ error: message }), { status: 500 });
  }
});
