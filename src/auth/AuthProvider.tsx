import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "../api";

// Who is signed in, from GET /api/me. The session itself is an HttpOnly cookie set by
// /auth/callback, so the app never handles tokens: it asks the server, and signs in and
// out by navigating to /auth/login and posting to /auth/logout.

export type User = { id: number; email: string; name: string | null; createdAt: string };

type AuthState =
  | { status: "loading" }
  | { status: "signed-in"; user: User }
  | { status: "signed-out"; signInConfigured: boolean };

type AuthContextValue = AuthState & {
  refresh: () => Promise<void>;
  setUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  const refresh = useCallback(async () => {
    try {
      const { user } = await api<{ user: User }>("/api/me");
      setState({ status: "signed-in", user });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setState({ status: "signed-out", signInConfigured: error.body?.signInConfigured !== false });
      } else {
        console.error(error);
        setState({ status: "signed-out", signInConfigured: true });
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setUser = useCallback((user: User) => setState({ status: "signed-in", user }), []);

  return <AuthContext.Provider value={{ ...state, refresh, setUser }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}

/** Starts signing in with Auth0, coming back to returnTo (a path on this site). */
export function signIn(returnTo = window.location.pathname + window.location.search) {
  window.location.assign(`/auth/login?return=${encodeURIComponent(returnTo)}`);
}

/** Signs out of the site and Auth0. A real form POST, so the server can redirect to Auth0. */
export function SignOutButton() {
  return (
    <form method="post" action="/auth/logout">
      <button type="submit" className="link-button">
        Sign out
      </button>
    </form>
  );
}
