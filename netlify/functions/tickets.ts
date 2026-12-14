import type { Config } from "@netlify/functions";
import { handle, json, requireSignIn } from "../lib/http.js";
import { lumaConfigured } from "../lib/luma.js";
import { refreshTicketsFor, ticketsFor } from "../lib/tickets.js";

// The signed-in person's tickets, matched to their verified email.
//
//   GET /api/tickets   { tickets, configured }

export default (request: Request) =>
  handle(request, async () => {
    const email = await requireSignIn(request);
    if (request.method !== "GET") return json(405, { error: "Method not allowed" });
    if (!lumaConfigured()) return json(200, { tickets: [], configured: false });
    await refreshTicketsFor(email);
    return json(200, { tickets: await ticketsFor(email), configured: true });
  });

export const config: Config = { path: "/api/tickets" };
