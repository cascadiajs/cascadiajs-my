import { createHash, randomBytes } from "node:crypto";
import type { Config } from "@netlify/functions";
import { authConfig, safeReturnPath } from "../lib/auth/config.js";
import {
  clearSessionCookie,
  clearSignInCookie,
  pendingSignIn,
  sameOrigin,
  sessionCookie,
  signInCookie,
} from "../lib/auth/session.js";
import { verifyIdToken } from "../lib/auth/tokens.js";
import { signedInUser } from "../lib/users.js";

// Sign-in with Auth0 (authorization code flow with PKCE). The SPA links to /auth/login and
// posts a form to /auth/logout; it never sees Auth0 tokens.
//
//   GET  /auth/login?return=/path  start signing in: redirects to Auth0
//   GET  /auth/callback            where Auth0 sends the person back: sets the session cookie
//   POST /auth/logout              sign out of the site and of Auth0

const random = () => randomBytes(32).toString("base64url");

function redirect(location: string, cookies: string[] = [], status = 302) {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  for (const value of cookies) headers.append("Set-Cookie", value);
  return new Response(null, { status, headers });
}

/** Back to a page in the SPA, with ?error=signin when signing in failed. */
function backTo(origin: string, path: string, error?: string) {
  const url = new URL(path, origin);
  if (error) url.searchParams.set("error", error);
  return url.toString();
}

async function login(request: Request, url: URL) {
  const config = authConfig(url.origin);
  const signIn = {
    state: random(),
    nonce: random(),
    verifier: random(),
    returnTo: safeReturnPath(url.searchParams.get("return"), url.origin),
  };
  const authorize = new URL(config.authorizeUrl);
  authorize.search = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    redirect_uri: config.callbackUrl,
    scope: "openid email profile",
    state: signIn.state,
    nonce: signIn.nonce,
    code_challenge: createHash("sha256").update(signIn.verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  return redirect(authorize.toString(), [await signInCookie(request, signIn)]);
}

async function callback(request: Request, url: URL) {
  const signIn = await pendingSignIn(request);
  const page = signIn?.returnTo ?? "/";
  const clear = [clearSignInCookie(request)];
  try {
    const config = authConfig(url.origin);
    // The person cancelled, or Auth0 refused: logged, and they can try again.
    if (url.searchParams.has("error")) {
      console.warn("Sign-in failed at Auth0:", url.searchParams.get("error"), url.searchParams.get("error_description"));
      return redirect(backTo(url.origin, page, "signin"), clear);
    }
    const code = url.searchParams.get("code");
    if (!signIn || !code || url.searchParams.get("state") !== signIn.state) {
      console.warn("Sign-in callback without a matching sign-in");
      return redirect(backTo(url.origin, page, "signin"), clear);
    }

    const response = await fetch(config.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: config.callbackUrl,
        code_verifier: signIn.verifier,
      }),
      signal: AbortSignal.timeout(10000),
    });
    const tokens = (await response.json().catch(() => ({}))) as { id_token?: string; error?: string };
    if (!response.ok || !tokens.id_token) {
      console.error("Sign-in token exchange failed", response.status, tokens.error);
      return redirect(backTo(url.origin, page, "signin"), clear);
    }
    const identity = await verifyIdToken(tokens.id_token, config, signIn.nonce);
    await signedInUser(identity);
    return redirect(backTo(url.origin, page), [...clear, await sessionCookie(request, identity.email)]);
  } catch (error) {
    console.error("GET /auth/callback failed", error);
    return redirect(backTo(url.origin, page, "signin"), clear);
  }
}

function logout(request: Request, url: URL) {
  const config = authConfig(url.origin);
  // Also ends the Auth0 session, so the next sign-in asks again.
  const auth0 = new URL(config.logoutUrl);
  auth0.search = new URLSearchParams({ client_id: config.clientId, returnTo: config.signedOutUrl }).toString();
  return redirect(auth0.toString(), [clearSessionCookie(request)], 303);
}

export default async (request: Request) => {
  const url = new URL(request.url);
  const endpoint = `${request.method} ${url.pathname.replace(/\/+$/, "")}`;
  try {
    switch (endpoint) {
      case "GET /auth/login":
        return await login(request, url);
      case "GET /auth/callback":
        return await callback(request, url);
      case "POST /auth/logout":
        if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
        return logout(request, url);
      default:
        return new Response("Not found", { status: 404 });
    }
  } catch (error) {
    // Usually missing configuration: the SPA shows a sign-in error and the log says what's missing.
    console.error(`${endpoint} failed`, error);
    return redirect(backTo(url.origin, "/", "signin"), [clearSessionCookie(request)], 303);
  }
};

export const config: Config = { path: ["/auth/login", "/auth/callback", "/auth/logout"] };
