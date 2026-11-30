// Sign-in uses the Auth0 "website" application (a Regular Web Application) with the
// authorization code flow and PKCE. The client secret and tokens stay on the server: the
// browser only ever holds an HttpOnly session cookie (session.ts). Same approach as
// cascadiajs-cfp's website sign-in. Setup steps are in AUTH0.md.

const VARIABLES = ["AUTH0_DOMAIN", "AUTH0_CLIENT_ID", "AUTH0_CLIENT_SECRET", "SESSION_SECRET"] as const;

/** Whether every variable sign-in needs is set. */
export const signInConfigured = () => VARIABLES.every((name) => process.env[name]?.trim());

/** The Auth0 tenant's base URL, from AUTH0_DOMAIN (a bare domain, or a full URL). */
function auth0Base() {
  const domain = process.env.AUTH0_DOMAIN!.trim();
  return /^https?:\/\//.test(domain) ? domain.replace(/\/+$/, "") : `https://${domain}`;
}

export function authConfig(origin: string) {
  const missing = VARIABLES.filter((name) => !process.env[name]?.trim());
  if (missing.length) throw new Error(`Sign-in needs ${missing.join(", ")}`);
  const base = auth0Base();
  return {
    /** Auth0 issuers end with a slash. */
    issuer: `${base}/`,
    jwksUri: `${base}/.well-known/jwks.json`,
    authorizeUrl: `${base}/authorize`,
    tokenUrl: `${base}/oauth/token`,
    logoutUrl: `${base}/v2/logout`,
    clientId: process.env.AUTH0_CLIENT_ID!.trim(),
    clientSecret: process.env.AUTH0_CLIENT_SECRET!.trim(),
    /** Must be in the application's Allowed Callback URLs. */
    callbackUrl: `${origin}/auth/callback`,
    /** Where sign-out returns to. Must be in the application's Allowed Logout URLs. */
    signedOutUrl: `${origin}/`,
  };
}

export type AuthConfig = ReturnType<typeof authConfig>;

/**
 * A same-site path to return to after signing in, from an untrusted ?return= value.
 * Anything that isn't a plain path on this site becomes "/", so it can't redirect elsewhere.
 */
export function safeReturnPath(value: string | null | undefined, origin: string) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || url.pathname.startsWith("/auth/")) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}
