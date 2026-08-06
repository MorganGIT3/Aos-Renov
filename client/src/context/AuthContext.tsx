import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabaseClient';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: any }>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signInAsGuest: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const LOCAL_AUTH_KEY = 'aos_local_auth_user';
const SUPABASE_STORAGE_PREFIX = 'sb-';

// Le projet Supabase associe a cette app n'existe plus : aucune connexion
// distante n'est possible. Mettre a false pour reactiver l'auth Supabase
// une fois un nouveau projet branche.
const AUTH_BYPASS = true;
const BYPASS_EMAIL = 'proprietaire@local.app';
const BYPASS_NAME = 'Proprietaire';

function isSupabaseUnavailableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('fetch') ||
    lower.includes('timeout')
  );
}

function createLocalUser(email: string, fullName?: string): User {
  return {
    id: 'local-dev-user',
    email,
    user_metadata: {
      full_name: fullName || email.split('@')[0],
      auth_provider: 'local',
    },
    app_metadata: { provider: 'local' },
    aud: 'authenticated',
    created_at: new Date().toISOString(),
  } as User;
}

function getStoredLocalUser(): User | null {
  try {
    const raw = localStorage.getItem(LOCAL_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { email?: string; fullName?: string };
    if (!parsed?.email) return null;
    return createLocalUser(parsed.email, parsed.fullName);
  } catch {
    return null;
  }
}

function storeLocalUser(email: string, fullName?: string) {
  localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify({ email, fullName }));
}

function clearSupabaseAuthStorage() {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(SUPABASE_STORAGE_PREFIX) && key.includes('auth-token')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore localStorage errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (AUTH_BYPASS) {
      const stored = getStoredLocalUser();
      setSession(null);
      setUser(stored ?? createLocalUser(BYPASS_EMAIL, BYPASS_NAME));
      setLoading(false);
      return;
    }

    // Récupérer la session initiale (fallback local si Supabase indisponible)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setSession(session);
        setUser(session.user);
      } else {
        const localUser = getStoredLocalUser();
        setSession(null);
        setUser(localUser);
      }
      setLoading(false);
    }).catch(() => {
      clearSupabaseAuthStorage();
      const localUser = getStoredLocalUser();
      setSession(null);
      setUser(localUser);
      setLoading(false);
    });

    // Écouter les changements d'authentification
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, fullName?: string) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (!error && data.user) {
        // Créer le profil utilisateur
        const { error: profileError } = await supabase
          .from('user_profiles')
          .insert({
            id: data.user.id,
            email: email,
            full_name: fullName,
          });

        if (profileError) {
          console.error('Error creating user profile:', profileError);
        }
      }

      return { error };
    } catch (error) {
      if (isSupabaseUnavailableError(error)) {
        const localUser = createLocalUser(email, fullName);
        storeLocalUser(email, fullName);
        setSession(null);
        setUser(localUser);
        return { error: null };
      }
      return { error };
    }
  };

  const signIn = async (email: string, password: string) => {
    if (AUTH_BYPASS) {
      const localUser = createLocalUser(email || BYPASS_EMAIL);
      storeLocalUser(email || BYPASS_EMAIL);
      setSession(null);
      setUser(localUser);
      return { error: null };
    }

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (!error) return { error: null };

      if (isSupabaseUnavailableError(error)) {
        const localUser = createLocalUser(email);
        storeLocalUser(email);
        setSession(null);
        setUser(localUser);
        return { error: null };
      }

      return { error };
    } catch (error) {
      if (isSupabaseUnavailableError(error)) {
        const localUser = createLocalUser(email);
        storeLocalUser(email);
        setSession(null);
        setUser(localUser);
        return { error: null };
      }
      return { error };
    }
  };

  const signOut = async () => {
    localStorage.removeItem(LOCAL_AUTH_KEY);
    setSession(null);
    setUser(null);
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore en mode local/offline
    }
  };

  const signInAsGuest = () => {
    const guestEmail = 'invite@local.dev';
    const guestName = 'Acces invite';
    storeLocalUser(guestEmail, guestName);
    setSession(null);
    setUser(createLocalUser(guestEmail, guestName));
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signUp, signIn, signInAsGuest, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

