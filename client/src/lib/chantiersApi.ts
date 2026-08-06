import { supabase } from "@/lib/supabaseClient";
import { ensureWorkspace } from "@/lib/workspace";

export interface AppClient {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export interface AppChantier {
  id: string;
  nom: string;
  clientId: string;
  clientName: string;
  dateDebut: string;
  duree: string;
  images: string[];
  statut: "planifié" | "en cours" | "terminé";
}

export async function fetchClientsAndChantiers(): Promise<{ clients: AppClient[]; chantiers: AppChantier[] }> {
  const workspaceId = await ensureWorkspace();
  if (!workspaceId) return { clients: [], chantiers: [] };

  const [{ data: clientsData, error: clientsError }, { data: chantiersData, error: chantiersError }] = await Promise.all([
    supabase.from("clients").select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: true }),
    supabase.from("chantiers").select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: false }),
  ]);

  if (clientsError) console.error("fetch clients", clientsError);
  if (chantiersError) console.error("fetch chantiers", chantiersError);

  const clients = (clientsData ?? []).map((c: any) => ({
    id: c.id,
    name: c.name,
    email: c.email ?? "",
    phone: c.phone ?? "",
  })) as AppClient[];

  const clientById = new Map(clients.map((c) => [c.id, c]));
  const chantiers = (chantiersData ?? []).map((c: any) => ({
    id: c.id,
    nom: c.nom,
    clientId: c.client_id ?? "",
    clientName: clientById.get(c.client_id)?.name ?? "Client inconnu",
    dateDebut: c.date_debut,
    duree: c.duree,
    images: Array.isArray(c.images) ? c.images : [],
    statut: c.statut,
  })) as AppChantier[];

  return { clients, chantiers };
}

export async function createClient(client: Omit<AppClient, "id">): Promise<AppClient | null> {
  const workspaceId = await ensureWorkspace();
  if (!workspaceId) return null;
  const { data, error } = await supabase
    .from("clients")
    .insert({
      workspace_id: workspaceId,
      name: client.name,
      email: client.email,
      phone: client.phone,
    })
    .select("*")
    .single();
  if (error || !data) {
    console.error("createClient", error);
    return null;
  }
  return { id: data.id, name: data.name, email: data.email ?? "", phone: data.phone ?? "" };
}

export async function createChantier(chantier: Omit<AppChantier, "id" | "clientName">): Promise<AppChantier | null> {
  const workspaceId = await ensureWorkspace();
  if (!workspaceId) return null;

  const { data: client } = await supabase.from("clients").select("id,name").eq("id", chantier.clientId).maybeSingle();

  const { data, error } = await supabase
    .from("chantiers")
    .insert({
      workspace_id: workspaceId,
      nom: chantier.nom,
      client_id: chantier.clientId,
      date_debut: chantier.dateDebut,
      duree: chantier.duree,
      images: chantier.images,
      statut: chantier.statut,
    })
    .select("*")
    .single();
  if (error || !data) {
    console.error("createChantier", error);
    return null;
  }

  return {
    id: data.id,
    nom: data.nom,
    clientId: data.client_id,
    clientName: client?.name ?? "Client inconnu",
    dateDebut: data.date_debut,
    duree: data.duree,
    images: Array.isArray(data.images) ? data.images : [],
    statut: data.statut,
  };
}

export async function updateChantierById(id: string, updates: Partial<AppChantier>): Promise<void> {
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (updates.nom !== undefined) payload.nom = updates.nom;
  if (updates.clientId !== undefined) payload.client_id = updates.clientId;
  if (updates.dateDebut !== undefined) payload.date_debut = updates.dateDebut;
  if (updates.duree !== undefined) payload.duree = updates.duree;
  if (updates.images !== undefined) payload.images = updates.images;
  if (updates.statut !== undefined) payload.statut = updates.statut;

  const { error } = await supabase.from("chantiers").update(payload).eq("id", id);
  if (error) {
    throw error;
  }
}

export async function fetchAssignedChantiers(memberId: string): Promise<AppChantier[]> {
  const { data, error } = await supabase
    .from("team_member_assignments")
    .select("chantiers(*)")
    .eq("member_id", memberId);
  if (error) return [];

  const chantierRows = (data ?? [])
    .map((row: any) => row.chantiers)
    .filter(Boolean);

  return chantierRows.map((c: any) => ({
    id: c.id,
    nom: c.nom,
    clientId: c.client_id ?? "",
    clientName: "Client",
    dateDebut: c.date_debut,
    duree: c.duree,
    images: Array.isArray(c.images) ? c.images : [],
    statut: c.statut,
  }));
}

export async function addChantierNote(memberId: string, chantierId: string, note: string): Promise<void> {
  const { error } = await supabase
    .from("team_member_chantier_notes")
    .insert({ member_id: memberId, chantier_id: chantierId, note });
  if (error) throw error;
}

export async function fetchChantierNotes(chantierId: string): Promise<{ id: string; note: string; created_at: string }[]> {
  const { data, error } = await supabase
    .from("team_member_chantier_notes")
    .select("id,note,created_at")
    .eq("chantier_id", chantierId)
    .order("created_at", { ascending: false });
  if (error) return [];
  return data ?? [];
}
