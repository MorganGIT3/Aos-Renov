import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMemberAuth } from "@/context/MemberAuthContext";
import { addChantierNote, AppChantier, fetchAssignedChantiers } from "@/lib/chantiersApi";

export default function TeamMemberDashboard() {
  const { member, logout } = useMemberAuth();
  const [chantiers, setChantiers] = useState<AppChantier[]>([]);
  const [noteByChantier, setNoteByChantier] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!member) return;
      setLoading(true);
      const data = await fetchAssignedChantiers(member.id);
      setChantiers(data);
      setLoading(false);
    };
    load();
  }, [member]);

  const todayTasks = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return chantiers.filter((c) => c.dateDebut <= today).map((c) => `Suivi chantier: ${c.nom}`);
  }, [chantiers]);

  const submitNote = async (chantierId: string) => {
    const note = noteByChantier[chantierId]?.trim();
    if (!member || !note) return;
    await addChantierNote(member.id, chantierId, note);
    setNoteByChantier((prev) => ({ ...prev, [chantierId]: "" }));
  };

  return (
    <div className="min-h-screen p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl text-white font-semibold">Dashboard membre</h1>
          <p className="text-white/70">{member ? `Connecté: ${member.name}` : "Chargement..."}</p>
        </div>
        <Button onClick={logout} variant="outline" className="border-white/20 text-white">
          Déconnexion
        </Button>
      </div>

      <Card className="bg-black/20 backdrop-blur-xl border-white/10 text-white">
        <CardHeader><CardTitle>Mes chantiers assignés</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {loading ? <p>Chargement...</p> : null}
          {!loading && chantiers.length === 0 ? <p className="text-white/70">Aucun chantier assigné.</p> : null}
          {chantiers.map((c) => (
            <div key={c.id} className="p-3 rounded border border-white/10 space-y-2">
              <div className="flex justify-between">
                <strong>{c.nom}</strong>
                <span className="text-sm text-white/70">{c.statut}</span>
              </div>
              <p className="text-sm text-white/70">Début: {c.dateDebut} | Durée: {c.duree}</p>
              <div className="flex gap-2">
                <Input
                  value={noteByChantier[c.id] ?? ""}
                  onChange={(e) => setNoteByChantier((prev) => ({ ...prev, [c.id]: e.target.value }))}
                  placeholder="Ajouter une note de suivi"
                  className="bg-black/20 border-white/10 text-white"
                />
                <Button onClick={() => submitNote(c.id)}>Enregistrer</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="bg-black/20 backdrop-blur-xl border-white/10 text-white">
        <CardHeader><CardTitle>Planning personnel</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {chantiers.map((c) => (
            <div key={`${c.id}-planning`} className="text-sm text-white/80">
              {c.dateDebut}: {c.nom}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="bg-black/20 backdrop-blur-xl border-white/10 text-white">
        <CardHeader><CardTitle>Tâches du jour</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {todayTasks.length === 0 ? <p className="text-white/70">Aucune tâche pour aujourd'hui.</p> : null}
          {todayTasks.map((task, index) => (
            <div key={index} className="text-sm">{task}</div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
