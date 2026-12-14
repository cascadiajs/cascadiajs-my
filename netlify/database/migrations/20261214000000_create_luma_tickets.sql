-- Luma events and the guests (ticket holders) registered for them, copied from Luma by
-- netlify/functions/sync-tickets.ts (every 15 minutes) and refreshed for the signed-in
-- person by GET /api/tickets. Luma is the source of truth: each sync overwrites these rows.
--
-- Tickets aren't linked to users by a foreign key. They're matched by verified email when
-- read (see netlify/lib/tickets.ts), so a ticket bought before someone first signs in, or
-- transferred to a new email in Luma, shows up for the right person without a backfill.

CREATE TABLE public.luma_events (
  api_id text PRIMARY KEY,
  name text NOT NULL,
  start_at timestamptz,
  end_at timestamptz,
  timezone text,
  url text,
  synced_at timestamptz NOT NULL DEFAULT now()
);

-- One row per Luma guest. Today every guest holds one ticket; ticket_count records more.
CREATE TABLE public.luma_guests (
  api_id text PRIMARY KEY,
  event_api_id text NOT NULL,
  -- The email the guest registered with, and their Luma account's email. Either can match.
  email text NOT NULL,
  user_email text,
  name text,
  approval_status text NOT NULL,
  ticket_name text,
  ticket_type_id text,
  ticket_count integer NOT NULL DEFAULT 0,
  registered_at timestamptz,
  checked_in_at timestamptz,
  -- Effectively the ticket itself: only ever returned to the verified owner.
  check_in_qr_code text,
  synced_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX luma_guests_email_idx ON public.luma_guests (lower(email));
CREATE INDEX luma_guests_user_email_idx ON public.luma_guests (lower(user_email));
CREATE INDEX luma_guests_event_idx ON public.luma_guests (event_api_id);
