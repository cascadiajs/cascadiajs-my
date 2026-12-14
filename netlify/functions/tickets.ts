import type { Config } from "@netlify/functions";
import { handle, json, requireSignIn } from "../lib/http.js";
import { lumaConfigured } from "../lib/luma.js";
import { refreshTicketsFor, ticketsFor } from "../lib/tickets.js";
import { fillMissingName, userByEmail } from "../lib/users.js";

// The signed-in person's tickets, matched to their verified email.
//
//   GET /api/tickets   { tickets, configured, user }
//
// Passwordless email sign-in doesn't give us a name, but a Luma ticket usually has one. If
// the account has no name yet, it's set from the first ticket that has one. The current user
// is always returned, so the page shows the name even if another request filled it in.
// A name the person set themselves is never replaced.

export default (request: Request) =>
  handle(request, async () => {
    const email = await requireSignIn(request);
    if (request.method !== "GET") return json(405, { error: "Method not allowed" });
    if (!lumaConfigured()) return json(200, { tickets: [], configured: false });
    await refreshTicketsFor(email);
    const tickets = await ticketsFor(email);
    const ticketName = tickets.map((ticket) => ticket.attendeeName?.trim()).find(Boolean);
    const user = (ticketName && (await fillMissingName(email, ticketName))) || (await userByEmail(email));
    return json(200, { tickets, configured: true, user });
  });

export const config: Config = { path: "/api/tickets" };
