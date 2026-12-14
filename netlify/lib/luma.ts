// Luma's public API (https://docs.luma.com/reference), with LUMA_API_KEY. The key belongs to
// a Luma calendar and can read that calendar's events and guests.

const BASE = "https://public-api.luma.com/public/v1";

export type LumaTicket = {
  api_id: string;
  name: string;
  event_ticket_type_id: string;
  checked_in_at: string | null;
};

export type LumaGuest = {
  api_id: string;
  email: string;
  user_email: string | null;
  name: string | null;
  approval_status: string;
  registered_at: string | null;
  checked_in_at: string | null;
  check_in_qr_code: string | null;
  event_tickets: LumaTicket[] | null;
};

export type LumaEvent = {
  api_id: string;
  name: string;
  start_at: string | null;
  end_at: string | null;
  timezone: string | null;
  url: string | null;
};

export class LumaNotFound extends Error {}

function apiKey() {
  const key = process.env.LUMA_API_KEY?.trim();
  if (!key) throw new Error("LUMA_API_KEY is not set");
  return key;
}

/** The Luma events whose tickets the site shows, from LUMA_EVENT_IDS (comma-separated). */
export const lumaEventIds = () =>
  (process.env.LUMA_EVENT_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

export const lumaConfigured = () => Boolean(process.env.LUMA_API_KEY?.trim() && lumaEventIds().length);

async function get<T>(path: string, params: Record<string, string>, timeoutMs = 10000): Promise<T> {
  const url = new URL(`${BASE}${path}`);
  url.search = new URLSearchParams(params).toString();
  const response = await fetch(url, {
    headers: { "x-luma-api-key": apiKey(), accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (response.status === 404) throw new LumaNotFound(`${path} not found`);
  if (!response.ok) throw new Error(`Luma ${path} failed: HTTP ${response.status}`);
  return (await response.json()) as T;
}

export async function getEvent(eventId: string) {
  const { event } = await get<{ event: LumaEvent }>("/event/get", { api_id: eventId });
  return event;
}

/** The guest registered with this email for the event, or undefined. */
export async function getGuestByEmail(eventId: string, email: string, timeoutMs?: number) {
  try {
    const { guest } = await get<{ guest: LumaGuest }>("/event/get-guest", { event_api_id: eventId, email }, timeoutMs);
    return guest;
  } catch (error) {
    if (error instanceof LumaNotFound) return undefined;
    throw error;
  }
}

/** Every guest of the event, following Luma's pagination. */
export async function listGuests(eventId: string) {
  const guests: LumaGuest[] = [];
  let cursor: string | undefined;
  do {
    const page = await get<{ entries: (LumaGuest & { guest?: LumaGuest })[]; has_more: boolean; next_cursor?: string }>(
      "/event/get-guests",
      { event_api_id: eventId, pagination_limit: "100", ...(cursor ? { pagination_cursor: cursor } : {}) },
    );
    // Entries carry the guest's fields directly, and again under `guest`.
    guests.push(...page.entries.map((entry) => entry.guest ?? entry));
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return guests;
}
