import { createRemoteJWKSet, jwtVerify } from "jose";
import type { AuthConfig } from "./config.js";

// Checks the ID token Auth0 returns at sign-in: a JWT signed with the tenant's published
// keys. jose caches the key set and refetches it when Auth0 rotates keys.

let keySet: ReturnType<typeof createRemoteJWKSet> | undefined;
let keySetUri: string | undefined;

function keys(uri: string) {
  if (!keySet || keySetUri !== uri) {
    keySet = createRemoteJWKSet(new URL(uri));
    keySetUri = uri;
  }
  return keySet;
}

/** Verifies the ID token for this sign-in and returns the person's verified email and name. */
export async function verifyIdToken(token: string, config: AuthConfig, nonce: string) {
  const { payload } = await jwtVerify(token, keys(config.jwksUri), {
    issuer: config.issuer,
    audience: config.clientId,
    algorithms: ["RS256"],
    requiredClaims: ["iat", "exp", "sub"],
  });
  if (payload.nonce !== nonce) throw new Error("ID token nonce doesn't match the sign-in");
  const { email, name } = payload;
  if (typeof email !== "string" || !email.includes("@") || payload.email_verified !== true) {
    throw new Error("ID token has no verified email");
  }
  // Auth0 sets name to the email when it has nothing better; don't store that as a name.
  return { email, name: typeof name === "string" && name !== email ? name : null };
}
