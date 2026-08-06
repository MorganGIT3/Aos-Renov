import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { FeaturePermissions, memberLogin } from "@/lib/teamMemberApi";

const MEMBER_SESSION_KEY = "member_session";

type MemberSession = {
  token: string;
  expiresAt: string;
  member: { id: string; name: string; workspaceId: string };
  permissions: FeaturePermissions;
};

interface MemberAuthContextType {
  member: MemberSession["member"] | null;
  token: string | null;
  permissions: Partial<FeaturePermissions>;
  isAuthenticated: boolean;
  login: (pin: string) => Promise<void>;
  logout: () => void;
}

const MemberAuthContext = createContext<MemberAuthContextType | undefined>(undefined);

export function MemberAuthProvider({ children }: { children: ReactNode }) {
  const [member, setMember] = useState<MemberSession["member"] | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<Partial<FeaturePermissions>>({});

  const logout = () => {
    localStorage.removeItem(MEMBER_SESSION_KEY);
    setMember(null);
    setToken(null);
    setPermissions({});
  };

  useEffect(() => {
    const raw = localStorage.getItem(MEMBER_SESSION_KEY);
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as MemberSession;
      if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
        logout();
        return;
      }

      setMember(parsed.member);
      setToken(parsed.token);
      setPermissions(parsed.permissions);

      const remainingMs = new Date(parsed.expiresAt).getTime() - Date.now();
      const timer = window.setTimeout(() => logout(), remainingMs);
      return () => window.clearTimeout(timer);
    } catch {
      logout();
    }
  }, []);

  const login = async (pin: string) => {
    const payload = await memberLogin(pin);
    localStorage.setItem(MEMBER_SESSION_KEY, JSON.stringify(payload));
    setMember(payload.member);
    setToken(payload.token);
    setPermissions(payload.permissions);
  };

  const value = useMemo(
    () => ({
      member,
      token,
      permissions,
      isAuthenticated: Boolean(member && token),
      login,
      logout,
    }),
    [member, token, permissions]
  );

  return <MemberAuthContext.Provider value={value}>{children}</MemberAuthContext.Provider>;
}

export function useMemberAuth() {
  const context = useContext(MemberAuthContext);
  if (!context) throw new Error("useMemberAuth must be used within MemberAuthProvider");
  return context;
}
