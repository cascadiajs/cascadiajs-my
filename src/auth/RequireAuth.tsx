import { useEffect, type ReactNode } from "react";
import { useLocation } from "react-router";
import { signIn, useAuth } from "./AuthProvider";

/** Renders children when signed in; otherwise sends the person to sign in and back here. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const location = useLocation();
  const shouldSignIn = auth.status === "signed-out" && auth.signInConfigured;

  useEffect(() => {
    if (shouldSignIn) signIn(location.pathname + location.search);
  }, [shouldSignIn, location.pathname, location.search]);

  if (auth.status === "signed-in") return <>{children}</>;
  if (auth.status === "signed-out" && !auth.signInConfigured) {
    return <p className="notice">Sign-in isn't configured on this server yet. See AUTH0.md.</p>;
  }
  return <p className="muted">Loading…</p>;
}
