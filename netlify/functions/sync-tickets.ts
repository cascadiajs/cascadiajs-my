import type { Config } from "@netlify/functions";
import { lumaConfigured, lumaEventIds } from "../lib/luma.js";
import { syncEvent } from "../lib/tickets.js";

// Copies every guest of each LUMA_EVENT_IDS event from Luma, every 15 minutes. This catches
// refunds, cancellations, transfers and check-ins that the per-person refresh in
// /api/tickets doesn't. Scheduled functions run on the published production deploy only;
// run it by hand with `netlify functions:invoke sync-tickets` while `netlify dev` runs.

export default async () => {
  if (!lumaConfigured()) {
    console.warn("sync-tickets skipped: LUMA_API_KEY or LUMA_EVENT_IDS isn't set");
    return;
  }
  for (const eventId of lumaEventIds()) {
    try {
      console.log("sync-tickets", eventId, await syncEvent(eventId));
    } catch (error) {
      console.error(`sync-tickets failed for ${eventId}`, error);
    }
  }
};

export const config: Config = { schedule: "*/15 * * * *" };
