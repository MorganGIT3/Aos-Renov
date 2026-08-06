import { useEffect, useState } from "react";
import { PageWrapper } from "@/components/PageWrapper";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Plus, User, Mail, Phone, Trash2, Building, Edit2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useChantiers } from "@/context/ChantiersContext";
import { supabase } from "@/lib/supabaseClient";
import {
  addCoOwnerByEmail,
  FEATURE_KEYS,
  FeaturePermissions,
  fetchMemberAssignments,
  fetchMemberPermissions,
  fetchTeamMembersSecure,
  TeamMemberSecure,
  createTeamMemberSecure,
  deleteTeamMemberSecure,
  setMemberAssignments,
  setMemberPermission,
  updateMemberPin,
  updateTeamMemberSecure,
} from "@/lib/teamMemberApi";

export default function TeamPage() {
  const { user } = useAuth();
  const { chantiers } = useChantiers();
  const [members, setMembers] = useState<TeamMemberSecure[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [coOwnerEmail, setCoOwnerEmail] = useState("");
  const [editingMember, setEditingMember] = useState<TeamMemberSecure | null>(null);
  const [newPin, setNewPin] = useState("");
  const [memberPermissions, setMemberPermissions] = useState<FeaturePermissions | null>(null);
  const [memberAssignments, setMemberAssignmentsState] = useState<string[]>([]);
  const [newMember, setNewMember] = useState({
    name: "",
    role: "",
    email: "",
    phone: "",
    pin: "",
  });

  const loadMembers = async () => {
    setLoading(true);
    const data = await fetchTeamMembersSecure();
    setMembers(data);
    setLoading(false);
  };

  useEffect(() => {
    loadMembers();
  }, []);

  const handleAddMember = async () => {
    if (!newMember.name || !newMember.role || !/^\d{4}$/.test(newMember.pin)) {
      alert("Le membre doit avoir un nom, un rôle et un PIN 4 chiffres.");
      return;
    }
    await createTeamMemberSecure(newMember);
    setNewMember({ name: "", role: "", email: "", phone: "", pin: "" });
    setIsDialogOpen(false);
    await loadMembers();
  };

  const handleEditMember = async (member: TeamMemberSecure) => {
    setEditingMember(member);
    setNewPin("");
    const [permissions, assignments] = await Promise.all([
      fetchMemberPermissions(member.id),
      fetchMemberAssignments(member.id),
    ]);
    setMemberPermissions(permissions);
    setMemberAssignmentsState(assignments);
    setIsEditDialogOpen(true);
  };

  const handleUpdateMember = async () => {
    if (!editingMember) return;
    await updateTeamMemberSecure(editingMember.id, {
      name: editingMember.name,
      role: editingMember.role,
      email: editingMember.email,
      phone: editingMember.phone,
      is_active: editingMember.is_active,
    });
    if (newPin) await updateMemberPin(editingMember.id, newPin);
    await setMemberAssignments(editingMember.id, memberAssignments);
    if (memberPermissions) {
      await Promise.all(FEATURE_KEYS.map((feature) => setMemberPermission(editingMember.id, feature, memberPermissions[feature])));
    }
    setIsEditDialogOpen(false);
    setEditingMember(null);
    await loadMembers();
  };

  const handleDeleteMember = async (id: string) => {
    if (!deletePassword || !user?.email) {
      alert("Ré-authentification obligatoire");
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email: user.email, password: deletePassword });
    if (error) {
      alert("Mot de passe incorrect");
      return;
    }
    await deleteTeamMemberSecure(id);
    setDeletePassword("");
    await loadMembers();
  };

  const togglePermission = (feature: keyof FeaturePermissions) => {
    setMemberPermissions((prev) => (prev ? { ...prev, [feature]: !prev[feature] } : prev));
  };

  const toggleAssignment = (chantierId: string) => {
    setMemberAssignmentsState((prev) => prev.includes(chantierId) ? prev.filter((id) => id !== chantierId) : [...prev, chantierId]);
  };

  return (
    <PageWrapper>
      <header className="bg-black/20 backdrop-blur-xl border-b border-white/10 px-6 py-4 rounded-tl-3xl ml-20">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Gestion de l'Equipe</h1>
            <p className="text-sm text-white/70">PIN 4 chiffres, permissions, assignation et co-patron</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-white/20 backdrop-blur-md text-white border border-white/10 hover:bg-white/30">
                <Plus className="h-4 w-4 mr-2" />
                Ajouter un membre
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-black/20 backdrop-blur-xl border border-white/10 text-white rounded-2xl">
              <DialogHeader><DialogTitle>Créer un membre</DialogTitle></DialogHeader>
              <div className="grid gap-3 py-3">
                <Label>Nom complet</Label>
                <Input value={newMember.name} onChange={(e) => setNewMember((p) => ({ ...p, name: e.target.value }))} className="bg-black/20 border-white/10 text-white" />
                <Label>Rôle</Label>
                <Select value={newMember.role} onValueChange={(value) => setNewMember((p) => ({ ...p, role: value }))}>
                  <SelectTrigger className="bg-black/20 border-white/10 text-white"><SelectValue placeholder="Selectionner un role" /></SelectTrigger>
                  <SelectContent className="bg-black/30 border-white/10 text-white">
                    <SelectItem value="Chef de chantier">Chef de chantier</SelectItem>
                    <SelectItem value="Ouvrier">Ouvrier</SelectItem>
                    <SelectItem value="Commercial">Commercial</SelectItem>
                    <SelectItem value="Assistant">Assistant</SelectItem>
                  </SelectContent>
                </Select>
                <Label>Email</Label>
                <Input value={newMember.email} onChange={(e) => setNewMember((p) => ({ ...p, email: e.target.value }))} className="bg-black/20 border-white/10 text-white" />
                <Label>Téléphone</Label>
                <Input value={newMember.phone} onChange={(e) => setNewMember((p) => ({ ...p, phone: e.target.value }))} className="bg-black/20 border-white/10 text-white" />
                <Label>PIN 4 chiffres</Label>
                <Input value={newMember.pin} onChange={(e) => setNewMember((p) => ({ ...p, pin: e.target.value.replace(/\D/g, "").slice(0, 4) }))} className="bg-black/20 border-white/10 text-white font-mono" maxLength={4} />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)} className="text-white border-white/20">Annuler</Button>
                <Button onClick={handleAddMember}>Créer</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      <main className="flex-1 p-6 space-y-6 ml-20">
        <Card className="bg-black/20 backdrop-blur-xl border border-white/10 text-white">
          <CardHeader><CardTitle>Ajouter un co-patron</CardTitle></CardHeader>
          <CardContent className="flex gap-2">
            <Input value={coOwnerEmail} onChange={(e) => setCoOwnerEmail(e.target.value)} placeholder="email@domaine.com" className="bg-black/20 border-white/10 text-white" />
            <Button onClick={() => addCoOwnerByEmail(coOwnerEmail)}>Ajouter</Button>
          </CardContent>
        </Card>

        <Card className="bg-black/20 backdrop-blur-xl border border-white/10 text-white">
          <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-5 w-5 text-white/70" />Membres</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {loading ? <p className="text-white/70">Chargement...</p> : null}
            {!loading && members.length === 0 ? <p className="text-white/70">Aucun membre</p> : null}
            {members.map((member) => (
              <div key={member.id} className="flex items-center justify-between p-4 bg-black/20 border border-white/10 rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center"><User className="h-6 w-6 text-white/70" /></div>
                  <div>
                    <p className="font-medium text-white">{member.name}</p>
                    <p className="text-sm text-white/70">{member.role}</p>
                    <div className="flex gap-3 text-xs text-white/60">
                      <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" />{member.email || "N/A"}</span>
                      <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{member.phone || "N/A"}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={member.is_active ? "bg-green-500/20 text-green-300" : "bg-gray-500/20 text-gray-300"}>{member.is_active ? "Actif" : "Inactif"}</Badge>
                  <Button variant="ghost" size="sm" onClick={() => handleEditMember(member)} className="text-white/70"><Edit2 className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="sm" onClick={() => handleDeleteMember(member.id)} className="text-white/70"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-black/20 backdrop-blur-xl border border-white/10 text-white">
          <CardHeader><CardTitle className="flex items-center gap-2"><Building className="h-5 w-5 text-white/70" />Suppression membre (ré-auth)</CardTitle></CardHeader>
          <CardContent><Input type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} placeholder="Mot de passe patron" className="bg-black/20 border-white/10 text-white" /></CardContent>
        </Card>
      </main>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="bg-black/20 backdrop-blur-xl border border-white/10 text-white rounded-2xl">
          <DialogHeader><DialogTitle>Modifier membre</DialogTitle></DialogHeader>
          {editingMember ? (
            <div className="grid gap-3 py-3">
              <Label>Nom complet</Label>
              <Input value={editingMember.name} onChange={(e) => setEditingMember((p) => (p ? { ...p, name: e.target.value } : p))} className="bg-black/20 border-white/10 text-white" />
              <Label>Rôle</Label>
              <Input value={editingMember.role} onChange={(e) => setEditingMember((p) => (p ? { ...p, role: e.target.value } : p))} className="bg-black/20 border-white/10 text-white" />
              <Label>Email</Label>
              <Input value={editingMember.email ?? ""} onChange={(e) => setEditingMember((p) => (p ? { ...p, email: e.target.value } : p))} className="bg-black/20 border-white/10 text-white" />
              <Label>Téléphone</Label>
              <Input value={editingMember.phone ?? ""} onChange={(e) => setEditingMember((p) => (p ? { ...p, phone: e.target.value } : p))} className="bg-black/20 border-white/10 text-white" />
              <Label>Nouveau PIN (optionnel)</Label>
              <Input value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))} className="bg-black/20 border-white/10 text-white font-mono" maxLength={4} />
              <Label>Assignations chantiers</Label>
              <div className="grid grid-cols-2 gap-2 max-h-36 overflow-auto">
                {chantiers.map((chantier) => (
                  <label key={chantier.id} className="text-sm flex gap-2 items-center">
                    <input type="checkbox" checked={memberAssignments.includes(chantier.id)} onChange={() => toggleAssignment(chantier.id)} />
                    {chantier.nom}
                  </label>
                ))}
              </div>
              <Label>Permissions</Label>
              <div className="grid grid-cols-2 gap-2 max-h-40 overflow-auto">
                {FEATURE_KEYS.map((feature) => (
                  <label key={feature} className="text-sm flex gap-2 items-center">
                    <input type="checkbox" checked={Boolean(memberPermissions?.[feature])} onChange={() => togglePermission(feature)} />
                    {feature}
                  </label>
                ))}
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)} className="text-white border-white/20">Annuler</Button>
            <Button onClick={handleUpdateMember}>Enregistrer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageWrapper>
  );
}
