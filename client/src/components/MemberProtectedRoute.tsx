import { ReactNode } from "react";
import { Redirect } from "wouter";
import { useMemberAuth } from "@/context/MemberAuthContext";

export function MemberProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useMemberAuth();
  if (!isAuthenticated) {
    return <Redirect to="/team-members-login" />;
  }
  return <>{children}</>;
}
