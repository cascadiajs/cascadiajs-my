import { db } from "./db.js";
import { getEvent, getGuestByEmail, listGuests, lumaEventIds, type LumaEvent, type LumaGuest } from "./luma.js";

// The Luma tickets copied into the database, matched to people by verified email.

export type Ticket = {
  id: string;
  eventId: string;
  eventName: string;
  eventStartAt: string | null;
  eventEndAt: string | null;
  eventTimezone: string | null;
  eventUrl: string | null;
  attendeeName: string | null;
  ticketName: string | null;
  ticketCount: number;
  registeredAt: string | null;
  checkedInAt: string | null;
  checkInQrCode: string | null;
};

const lower = (value: string | null | undefined) => value?.trim().toLowerCase() || null;

async function saveEvent(event: LumaEvent) {
  await db().sql`
    INSERT INTO luma_events (api_id, name, start_at, end_at, timezone, url, synced_at)
    VALUES (${event.api_id}, ${event.name}, ${event.start_at}, ${event.end_at}, ${event.timezone}, ${event.url}, now())
    ON CONFLICT (api_id) DO UPDATE SET
      name = EXCLUDED.name, start_at = EXCLUDED.start_at, end_at = EXCLUDED.end_at,
      timezone = EXCLUDED.timezone, url = EXCLUDED.url, synced_at = now()`;
}

function guestRow(eventId: string, guest: LumaGuest) {
  const tickets = guest.event_tickets ?? [];
  return [
    guest.api_id,
    eventId,
    lower(guest.email) ?? "",
    lower(guest.user_email),
    guest.name,
    guest.approval_status,
    tickets[0]?.name ?? null,
    tickets[0]?.event_ticket_type_id ?? null,
    tickets.length,
    guest.registered_at,
    guest.checked_in_at,
    guest.check_in_qr_code,
  ];
}

const UPSERT_GUEST = `
  INSERT INTO luma_guests (api_id, event_api_id, email, user_email, name, approval_status, ticket_name,
    ticket_type_id, ticket_count, registered_at, checked_in_at, check_in_qr_code, synced_at)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now())
  ON CONFLICT (api_id) DO UPDATE SET
    event_api_id = EXCLUDED.event_api_id, email = EXCLUDED.email, user_email = EXCLUDED.user_email,
    name = EXCLUDED.name, approval_status = EXCLUDED.approval_status, ticket_name = EXCLUDED.ticket_name,
    ticket_type_id = EXCLUDED.ticket_type_id, ticket_count = EXCLUDED.ticket_count,
    registered_at = EXCLUDED.registered_at, checked_in_at = EXCLUDED.checked_in_at,
    check_in_qr_code = EXCLUDED.check_in_qr_code, synced_at = now()`;

/**
 * Copies an event and all its guests from Luma. Guests that are no longer in Luma (deleted)
 * are removed, in the same transaction, so a partial sync never drops rows.
 */
export async function syncEvent(eventId: string) {
  const [event, guests] = await Promise.all([getEvent(eventId), listGuests(eventId)]);
  await saveEvent(event);
  const client = await db().pool.connect();
  try {
    await client.query("BEGIN");
    for (const guest of guests) await client.query(UPSERT_GUEST, guestRow(eventId, guest));
    const removed = await client.query(
      "DELETE FROM luma_guests WHERE event_api_id = $1 AND NOT (api_id = ANY($2::text[]))",
      [eventId, guests.map((guest) => guest.api_id)],
    );
    await client.query("COMMIT");
    return { event: event.name, guests: guests.length, removed: removed.rowCount ?? 0 };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Looks this email up in Luma for each event, so a ticket bought minutes ago shows up
 * before the next full sync. Best effort: if Luma is slow or down, the stored copy is used.
 */
export async function refreshTicketsFor(email: string) {
  await Promise.all(
    lumaEventIds().map(async (eventId) => {
      try {
        const [known] = await db().sql<{ one: number }>`SELECT 1 AS one FROM luma_events WHERE api_id = ${eventId}`;
        if (!known) await saveEvent(await getEvent(eventId));
        const guest = await getGuestByEmail(eventId, email, 5000);
        // Not found by registration email: leave rows alone. A ticket matched through the
        // Luma account email (user_email) is kept up to date by the full sync instead.
        if (guest) await db().pool.query(UPSERT_GUEST, guestRow(eventId, guest));
      } catch (error) {
        console.warn(`Refreshing Luma tickets for event ${eventId} failed`, error);
      }
    }),
  );
}

/** The approved tickets for the configured events held by this email. */
export async function ticketsFor(email: string) {
  return db().sql<Ticket>`
    SELECT g.api_id AS id, g.event_api_id AS "eventId", e.name AS "eventName",
      e.start_at AS "eventStartAt", e.end_at AS "eventEndAt", e.timezone AS "eventTimezone",
      e.url AS "eventUrl", g.name AS "attendeeName", g.ticket_name AS "ticketName",
      g.ticket_count AS "ticketCount", g.registered_at AS "registeredAt",
      g.checked_in_at AS "checkedInAt", g.check_in_qr_code AS "checkInQrCode"
    FROM luma_guests g JOIN luma_events e ON e.api_id = g.event_api_id
    WHERE g.event_api_id = ANY(${lumaEventIds()}::text[])
      AND g.approval_status = 'approved'
      AND (lower(g.email) = lower(${email}) OR lower(g.user_email) = lower(${email}))
    ORDER BY e.start_at, g.registered_at`;
}
