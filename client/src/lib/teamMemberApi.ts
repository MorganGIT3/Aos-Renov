import { supabase } from "@/lib/supabaseClient";
import { ensureWorkspace, getCurrentWorkspaceId } from "@/lib/workspace";

export const FEATURE_KEYS = [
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
] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];
export type FeaturePermissions = Record<FeatureKey, boolean>;

export interface TeamMemberSecure {
  id: string;
  workspace_id: string;
  name: string;
  role: string;
  email: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TeamMemberAssignment {
  chantier_id: string;
}

export async function fetchTeamMembersSecure(): Promise<TeamMemberSecure[]> {
  const workspaceId = await ensureWorkspace();
  if (!workspaceId) return [];

  const { data, error } = await supabase
    .from("team_members")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("fetchTeamMembersSecure", error);
    return [];
  }
  return (data ?? []) as TeamMemberSecure[];
}

export async function createTeamMemberSecure(input: {
  name: string;
  role: string;
  email: string;
  phone: string;
  pin: string;
}): Promise<TeamMemberSecure | null> {
  const workspaceId = await ensureWorkspace();
  const { data: sessionData } = await supabase.auth.getSession();
  if (!workspaceId || !sessionData.session) return null;

  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-member`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${sessionData.session.access_token}`,
    },
    body: JSON.stringify({ ...input, workspaceId }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error ?? "Erreur lors de la création du membre");
  }
  const payload = await response.json();
  return payload.member as TeamMemberSecure;
}

export async function updateMemberPin(memberId: string, pin: string): Promise<void> {
  const workspaceId = await getCurrentWorkspaceId();
  const { data: sessionData } = await supabase.auth.getSession();
  if (!workspaceId || !sessionData.session) throw new Error("Not authenticated");

  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/update-member-pin`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${sessionData.session.access_token}`,
    },
    body: JSON.stringify({ memberId, pin, workspaceId }),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error ?? "Erreur lors de la mise à jour du PIN");
  }
}

export async function updateTeamMemberSecure(
  memberId: string,
  updates: Partial<Pick<TeamMemberSecure, "name" | "role" | "email" | "phone" | "is_active">>
): Promise<void> {
  const workspaceId = await getCurrentWorkspaceId();
  if (!workspaceId) throw new Error("Workspace missing");

  const { error } = await supabase
    .from("team_members")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", memberId)
    .eq("workspace_id", workspaceId);
  if (error) throw error;
}

export async function deleteTeamMemberSecure(memberId: string): Promise<void> {
  const workspaceId = await getCurrentWorkspaceId();
  if (!workspaceId) throw new Error("Workspace missing");

  const { error } = await supabase
    .from("team_members")
    .delete()
    .eq("id", memberId)
    .eq("workspace_id", workspaceId);
  if (error) throw error;
}

export async function fetchMemberPermissions(memberId: string): Promise<FeaturePermissions> {
  const initial = Object.fromEntries(FEATURE_KEYS.map((key) => [key, false])) as FeaturePermissions;
  const { data, error } = await supabase
    .from("team_member_permissions")
    .select("feature, is_enabled")
    .eq("member_id", memberId);
  if (error) return initial;

  const result = { ...initial };
  (data ?? []).forEach((row: { feature: FeatureKey; is_enabled: boolean }) => {
    result[row.feature] = row.is_enabled;
  });
  return result;
}

export async function setMemberPermission(memberId: string, feature: FeatureKey, enabled: boolean): Promise<void> {
  const { error } = await supabase.from("team_member_permissions").upsert(
    { member_id: memberId, feature, is_enabled: enabled },
    { onConflict: "member_id,feature" }
  );
  if (error) throw error;
}

export async function fetchMemberAssignments(memberId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("team_member_assignments")
    .select("chantier_id")
    .eq("member_id", memberId);
  if (error) return [];
  return ((data ?? []) as TeamMemberAssignment[]).map((x) => x.chantier_id);
}

export async function setMemberAssignments(memberId: string, chantierIds: string[]): Promise<void> {
  const { error: deleteError } = await supabase.from("team_member_assignments").delete().eq("member_id", memberId);
  if (deleteError) throw deleteError;

  if (chantierIds.length === 0) return;
  const rows = chantierIds.map((chantierId) => ({ member_id: memberId, chantier_id: chantierId }));
  const { error } = await supabase.from("team_member_assignments").insert(rows);
  if (error) throw error;
}

export async function addCoOwnerByEmail(email: string): Promise<void> {
  const workspaceId = await getCurrentWorkspaceId();
  if (!workspaceId) throw new Error("Workspace missing");

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  if (profileError || !profile) throw new Error("Utilisateur introuvable");

  const { error } = await supabase.from("workspace_users").upsert(
    {
      workspace_id: workspaceId,
      user_id: profile.id,
      role: "co_owner",
    },
    { onConflict: "workspace_id,user_id" }
  );
  if (error) throw error;
}

export async function memberLogin(pin: string) {
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/member-login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error ?? "Connexion impossible");
  }
  return payload as {
    token: string;
    expiresAt: string;
    member: { id: string; name: string; workspaceId: string };
    permissions: FeaturePermissions;
  };
}
