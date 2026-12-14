import { db } from "./db.js";

export type User = {
  id: number;
  email: string;
  name: string | null;
  createdAt: string;
};

/** Creates the user on first sign-in, or records another sign-in. */
export async function signedInUser({ email, name }: { email: string; name: string | null }) {
  const [user] = await db().sql<User>`
    INSERT INTO users (email, name) VALUES (${email}, ${name})
    ON CONFLICT ((lower(email))) DO UPDATE
      SET last_signed_in_at = now(), name = COALESCE(users.name, EXCLUDED.name)
    RETURNING id::int AS id, email, name, created_at AS "createdAt"`;
  return user;
}

export async function userByEmail(email: string) {
  const [user] = await db().sql<User>`
    SELECT id::int AS id, email, name, created_at AS "createdAt"
    FROM users WHERE lower(email) = lower(${email})`;
  return user as User | undefined;
}

export async function updateName(email: string, name: string | null) {
  const [user] = await db().sql<User>`
    UPDATE users SET name = ${name} WHERE lower(email) = lower(${email})
    RETURNING id::int AS id, email, name, created_at AS "createdAt"`;
  return user as User | undefined;
}

/** Sets the name only if the user has none yet, for example from their ticket. */
export async function fillMissingName(email: string, name: string) {
  const [user] = await db().sql<User>`
    UPDATE users SET name = ${name} WHERE lower(email) = lower(${email}) AND name IS NULL
    RETURNING id::int AS id, email, name, created_at AS "createdAt"`;
  return user as User | undefined;
}
