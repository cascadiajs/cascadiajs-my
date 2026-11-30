import { Link, Route, Routes } from "react-router";
import { SignOutButton, useAuth } from "./auth/AuthProvider";
import { RequireAuth } from "./auth/RequireAuth";
import { Account } from "./pages/Account";
import { Home } from "./pages/Home";
import { NotFound } from "./pages/NotFound";

export function App() {
  const auth = useAuth();
  return (
    <>
      <header className="site-header">
        <Link to="/" className="brand">
          My CascadiaJS
        </Link>
        {auth.status === "signed-in" && (
          <nav>
            <Link to="/account">{auth.user.name ?? auth.user.email}</Link>
            <SignOutButton />
          </nav>
        )}
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/account"
            element={
              <RequireAuth>
                <Account />
              </RequireAuth>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}
