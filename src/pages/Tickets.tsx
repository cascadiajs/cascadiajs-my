import { toDataURL } from "qrcode";
import { useEffect, useState } from "react";
import { api } from "../api";
import type { User } from "../auth/AuthProvider";

// The signed-in person's CascadiaJS tickets, from GET /api/tickets: Luma tickets registered
// to the same email they signed in with.

type Ticket = {
  id: string;
  eventName: string;
  eventStartAt: string | null;
  eventEndAt: string | null;
  eventTimezone: string | null;
  eventUrl: string | null;
  attendeeName: string | null;
  ticketName: string | null;
  ticketCount: number;
  checkedInAt: string | null;
  checkInQrCode: string | null;
};

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "loaded"; tickets: Ticket[]; configured: boolean };

export function Tickets({ user: account, onUser }: { user: User; onUser: (user: User) => void }) {
  const { email } = account;
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let current = true;
    api<{ tickets: Ticket[]; configured: boolean; user?: User }>("/api/tickets")
      .then(({ user, ...result }) => {
        if (!current) return;
        setState({ status: "loaded", ...result });
        // The server may have filled in the account's name from the ticket.
        if (user && user.name !== account.name) onUser(user);
      })
      .catch((error: Error) => current && setState({ status: "error", message: error.message }));
    return () => {
      current = false;
    };
    // Load once per page view; onUser changing doesn't need a new request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="tickets">
      <h2>Your tickets</h2>
      {state.status === "loading" && <p className="muted">Looking up your tickets…</p>}
      {state.status === "error" && <p className="notice">Your tickets couldn't be loaded. {state.message}</p>}
      {state.status === "loaded" && !state.configured && (
        <p className="muted">Ticket lookup isn't set up on this server yet.</p>
      )}
      {state.status === "loaded" && state.configured && state.tickets.length === 0 && (
        <div className="notice">
          <p>
            We didn't find a ticket for <strong>{email}</strong>.
          </p>
          <p className="muted">
            If you bought one with a different email address, sign out and sign in with the email your ticket was sent
            to. Tickets bought in the last few minutes can take a moment to appear.
          </p>
        </div>
      )}
      {state.status === "loaded" && state.tickets.map((ticket) => <TicketCard key={ticket.id} ticket={ticket} />)}
    </section>
  );
}

function eventDates(ticket: Ticket) {
  if (!ticket.eventStartAt) return null;
  const format = new Intl.DateTimeFormat(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: ticket.eventTimezone ?? undefined,
  });
  return ticket.eventEndAt
    ? format.formatRange(new Date(ticket.eventStartAt), new Date(ticket.eventEndAt))
    : format.format(new Date(ticket.eventStartAt));
}

function TicketCard({ ticket }: { ticket: Ticket }) {
  const [qr, setQr] = useState<string>();

  useEffect(() => {
    if (!ticket.checkInQrCode) return;
    toDataURL(ticket.checkInQrCode, { margin: 1, width: 360 })
      .then(setQr)
      .catch((error) => console.error("Drawing the check-in code failed", error));
  }, [ticket.checkInQrCode]);

  return (
    <article className="ticket">
      <div className="ticket-details">
        <h3>{ticket.eventName}</h3>
        <p className="muted">{eventDates(ticket)}</p>
        <dl>
          <dt>Ticket</dt>
          <dd>
            {ticket.ticketName ?? "Registered"}
            {ticket.ticketCount > 1 && ` × ${ticket.ticketCount}`}
          </dd>
          {ticket.attendeeName && (
            <>
              <dt>Attendee</dt>
              <dd>{ticket.attendeeName}</dd>
            </>
          )}
          <dt>Check-in</dt>
          <dd>{ticket.checkedInAt ? `Checked in ${new Date(ticket.checkedInAt).toLocaleString()}` : "Not checked in yet"}</dd>
        </dl>
        {ticket.eventUrl && (
          <a href={ticket.eventUrl} target="_blank" rel="noreferrer">
            Event page on Luma →
          </a>
        )}
      </div>
      {qr && <img className="ticket-qr" src={qr} alt="Check-in code: show this at registration" />}
    </article>
  );
}
