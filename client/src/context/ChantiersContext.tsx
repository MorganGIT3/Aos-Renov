import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  AppChantier,
  AppClient,
  createChantier,
  createClient as createClientInDb,
  fetchClientsAndChantiers,
  updateChantierById,
} from "@/lib/chantiersApi";

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export interface Chantier {
  id: string;
  nom: string;
  clientId: string;
  clientName: string;
  dateDebut: string;
  duree: string;
  images: string[];
  statut: 'planifié' | 'en cours' | 'terminé';
}

interface ChantiersContextType {
  clients: Client[];
  chantiers: Chantier[];
  addClient: (client: Client) => void;
  addChantier: (chantier: Chantier) => void;
  updateChantier: (id: string, updates: Partial<Chantier>) => void;
}

const ChantiersContext = createContext<ChantiersContextType | undefined>(undefined);

export function ChantiersProvider({ children }: { children: ReactNode }) {
  const [clients, setClients] = useState<Client[]>([]);
  const [chantiers, setChantiers] = useState<Chantier[]>([]);

  useEffect(() => {
    const loadData = async () => {
      const { clients: loadedClients, chantiers: loadedChantiers } = await fetchClientsAndChantiers();
      setClients(loadedClients as AppClient[]);
      setChantiers(loadedChantiers as AppChantier[]);
    };
    loadData();
  }, []);

  const addClient = (client: Client) => {
    setClients(prev => [...prev, client]);
    void createClientInDb({
      name: client.name,
      email: client.email,
      phone: client.phone,
    });
  };

  const addChantier = (chantier: Chantier) => {
    setChantiers(prev => [...prev, chantier]);
    void createChantier({
      nom: chantier.nom,
      clientId: chantier.clientId,
      dateDebut: chantier.dateDebut,
      duree: chantier.duree,
      images: chantier.images,
      statut: chantier.statut,
    });
  };

  const updateChantier = (id: string, updates: Partial<Chantier>) => {
    setChantiers(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
    void updateChantierById(id, updates);
  };

  return (
    <ChantiersContext.Provider value={{ clients, chantiers, addClient, addChantier, updateChantier }}>
      {children}
    </ChantiersContext.Provider>
  );
}

export function useChantiers() {
  const context = useContext(ChantiersContext);
  if (context === undefined) {
    throw new Error('useChantiers must be used within a ChantiersProvider');
  }
  return context;
}

