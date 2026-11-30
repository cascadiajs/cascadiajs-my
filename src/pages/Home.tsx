import { Link, useSearchParams } from "react-router";
import { signIn, useAuth } from "../auth/AuthProvider";

export function Home() {
  const auth = useAuth();
  const [params] = useSearchParams();

  return (
    <section>
      <h1>My CascadiaJS</h1>
      <p>Your CascadiaJS account: tickets, talks and everything else in one place.</p>
      {params.get("error") === "signin" && (
        <p className="notice">Signing in didn't work. Please try again.</p>
      )}
      {auth.status === "signed-in" ? (
        <p>
          Welcome back, {auth.user.name ?? auth.user.email}. <Link to="/account">Go to your account →</Link>
        </p>
      ) : auth.status === "signed-out" ? (
        auth.signInConfigured ? (
          <button onClick={() => signIn("/account")}>Sign in</button>
        ) : (
          <p className="notice">Sign-in isn't configured on this server yet. See AUTH0.md.</p>
        )
      ) : null}
    </section>
  );
}
