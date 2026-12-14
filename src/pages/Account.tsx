import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import { useAuth, type User } from "../auth/AuthProvider";
import { Tickets } from "./Tickets";

export function Account() {
  const auth = useAuth();
  if (auth.status !== "signed-in") return null; // RequireAuth guards this page.
  const { user } = auth;
  return (
    <section>
      <h1>Your account</h1>
      <dl>
        <dt>Email</dt>
        <dd>{user.email}</dd>
        <dt>Member since</dt>
        <dd>{new Date(user.createdAt).toLocaleDateString()}</dd>
      </dl>
      <NameForm user={user} onSaved={auth.setUser} />
      <Tickets user={user} onUser={auth.setUser} />
    </section>
  );
}

function NameForm({ user, onSaved }: { user: User; onSaved: (user: User) => void }) {
  const [name, setName] = useState(user.name ?? "");
  const [status, setStatus] = useState<{ saving?: boolean; message?: string }>({});

  // Show a name set elsewhere, such as one filled in from the person's ticket.
  useEffect(() => setName(user.name ?? ""), [user.name]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setStatus({ saving: true });
    try {
      const result = await api<{ user: User }>("/api/me", { method: "PATCH", body: JSON.stringify({ name }) });
      onSaved(result.user);
      setStatus({ message: "Saved." });
    } catch (error) {
      setStatus({ message: error instanceof Error ? error.message : "Saving didn't work." });
    }
  }

  return (
    <form onSubmit={save} className="stack">
      <label>
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} />
      </label>
      <div>
        <button type="submit" disabled={status.saving}>
          {status.saving ? "Saving…" : "Save"}
        </button>
        {status.message && <span className="muted"> {status.message}</span>}
      </div>
    </form>
  );
}
