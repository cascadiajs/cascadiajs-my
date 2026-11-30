import type { Config } from "@netlify/functions";
import { signInConfigured } from "../lib/auth/config.js";
import { clearSessionCookie } from "../lib/auth/session.js";
import { handle, HttpError, json, requireSignIn } from "../lib/http.js";
import { updateName, userByEmail } from "../lib/users.js";

// The signed-in person's account, for the SPA.
//
//   GET   /api/me   { user } when signed in; 401 { error, signInConfigured } when not
//   PATCH /api/me   { name } updates the display name

export default (request: Request) =>
  handle(request, async () => {
    if (!signInConfigured()) {
      return json(401, { error: "Sign-in isn't configured on this server.", signInConfigured: false });
    }
    let email: string;
    try {
      email = await requireSignIn(request);
    } catch (error) {
      if (error instanceof HttpError && error.status === 401) {
        return json(401, { error: error.message, signInConfigured: true });
      }
      throw error;
    }

    if (request.method === "GET") {
      const user = await userByEmail(email);
      if (!user) {
        // A valid cookie for an account that no longer exists: sign the browser out.
        const response = json(401, { error: "You're signed out.", signInConfigured: true });
        response.headers.append("Set-Cookie", clearSessionCookie(request));
        return response;
      }
      return json(200, { user });
    }

    if (request.method === "PATCH") {
      const body = (await request.json().catch(() => undefined)) as { name?: unknown } | undefined;
      const name = typeof body?.name === "string" ? body.name.trim() : undefined;
      if (name === undefined || name.length > 200) throw new HttpError(400, "Send a name of at most 200 characters.");
      const user = await updateName(email, name || null);
      if (!user) throw new HttpError(401, "You're signed out.");
      return json(200, { user });
    }

    return json(405, { error: "Method not allowed" });
  });

export const config: Config = { path: "/api/me" };
