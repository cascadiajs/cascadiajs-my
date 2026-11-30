import { sameOrigin, sessionEmail } from "./auth/session.js";

/** An expected failure with an HTTP status and a message safe to show to callers. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The signed-in person's email; throws 401 when signed out and 403 for cross-site requests. */
export async function requireSignIn(request: Request) {
  if (!sameOrigin(request)) throw new HttpError(403, "Cross-site requests aren't allowed.");
  const email = await sessionEmail(request);
  if (!email) throw new HttpError(401, "You're signed out.");
  return email;
}

/** Runs an API handler, turning HttpErrors into JSON errors and anything else into a logged 500. */
export async function handle(request: Request, handler: () => Promise<Response>) {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof HttpError) return json(error.status, { error: error.message });
    console.error(`${request.method} ${new URL(request.url).pathname} failed`, error);
    return json(500, { error: "Something went wrong. Try again." });
  }
}
