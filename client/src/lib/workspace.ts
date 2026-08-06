import { supabase } from "@/lib/supabaseClient";

export async function getCurrentUserId(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function getCurrentWorkspaceId(): Promise<string | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;

  const { data, error } = await supabase
    .from("workspace_users")
    .select("workspace_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("Error getting workspace", error);
    return null;
  }
  return data?.workspace_id ?? null;
}

export async function ensureWorkspace(): Promise<string | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;

  const existing = await getCurrentWorkspaceId();
  if (existing) return existing;

  const { data: workspace, error: workspaceError } = await supabase
    .from("workspaces")
    .insert({ name: "Mon espace" })
    .select("id")
    .single();
  if (workspaceError || !workspace) {
    console.error("Error creating workspace", workspaceError);
    return null;
  }

  const { error: linkError } = await supabase.from("workspace_users").insert({
    workspace_id: workspace.id,
    user_id: userId,
    role: "owner",
  });
  if (linkError) {
    console.error("Error linking owner to workspace", linkError);
    return null;
  }

  return workspace.id;
}
