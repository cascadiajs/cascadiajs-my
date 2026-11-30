import { getDatabase } from "@netlify/database";

// Netlify Database (managed Postgres). Netlify provisions it because @netlify/database is
// installed, applies netlify/database/migrations on deploy, and gives each deploy preview
// its own branch. Locally, `netlify dev` runs a local Postgres; apply migrations to it with
// `netlify database migrations apply`.

let database: ReturnType<typeof getDatabase> | undefined;

/** The database client, created on first use so a missing connection fails the request, not the import. */
export function db() {
  database ??= getDatabase();
  return database;
}
