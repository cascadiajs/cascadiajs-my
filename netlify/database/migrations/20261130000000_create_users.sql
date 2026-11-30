-- People who have signed in to My CascadiaJS. A row is created on first sign-in.
-- Keyed by verified email rather than Auth0 user id (as in cascadiajs-cfp), so changing
-- how people sign in never orphans their data.
CREATE TABLE public.users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL CHECK (btrim(email) <> ''),
  name text CHECK (btrim(name) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_signed_in_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX users_email_key ON public.users (lower(email));

COMMENT ON TABLE public.users IS 'My CascadiaJS accounts, one row per verified email address.';
