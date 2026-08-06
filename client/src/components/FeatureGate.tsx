import { ReactNode } from "react";
import { Redirect } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { useMemberAuth } from "@/context/MemberAuthContext";
import { FeatureKey } from "@/lib/teamMemberApi";

export function FeatureGate({ feature, children }: { feature: FeatureKey; children: ReactNode }) {
  const { user } = useAuth();
  const { isAuthenticated, permissions } = useMemberAuth();

  if (user) return <>{children}</>;
  if (isAuthenticated && permissions[feature]) return <>{children}</>;

  return <Redirect to="/team-members-dash" />;
}
