# My CascadiaJS

The logged-in CascadiaJS app: a React single-page app on Netlify, with Auth0 sign-in and Netlify Database.

## Stack

- **Vite + React + TypeScript** (`src/`), routed in the browser with React Router.
- **Netlify Functions** (`netlify/functions/`) for sign-in and the `/api` endpoints.
- **Auth0**, signed in on the server with the authorization code flow and PKCE. The browser only holds an HttpOnly session cookie, never tokens, and `/api` requests send that cookie automatically. Setup steps are in [AUTH0.md](AUTH0.md).
- **Netlify Database** (managed Postgres, `@netlify/database`). Migrations in `netlify/database/migrations/` are applied on every deploy, and each deploy preview gets its own database branch.

Patterns follow [cascadiajs-cfp](https://github.com/cascadiajs/cascadiajs-cfp).

## Layout

```text
src/
  main.tsx, App.tsx          app shell and routes
  auth/AuthProvider.tsx      who is signed in (GET /api/me), signIn(), <SignOutButton>
  auth/RequireAuth.tsx       guards a route: signs in and comes back
  api.ts                     fetch wrapper for /api
  pages/                     Home (public), Account (signed in), NotFound
netlify/
  functions/auth.ts          GET /auth/login, GET /auth/callback, POST /auth/logout
  functions/me.ts            GET /api/me, PATCH /api/me
  functions/tickets.ts       GET /api/tickets: the signed-in person's Luma tickets
  functions/sync-tickets.ts  copies every Luma guest, every 15 minutes (scheduled)
  lib/luma.ts, lib/tickets.ts  Luma API client; ticket storage and matching
  lib/auth/                  Auth0 config, session cookies, ID-token checks
  lib/db.ts, lib/users.ts    database client and queries
  lib/http.ts                JSON responses, requireSignIn(), error handling
  database/migrations/       SQL migrations, applied on deploy
vite.config.ts               also writes dist/_redirects (SPA fallback)
```

## Develop

Requires Node 22.12 or later.

```bash
npm install
cp .env.example .env.local   # then fill in the Auth0 values (AUTH0.md)
npm run dev                  # netlify dev: http://localhost:8888
```

`npm run dev` runs `netlify dev`. It serves Vite, the functions and a local Postgres together on port 8888, which is the port Auth0's callback URL expects. Migrations aren't applied automatically on your machine, so apply them once at the start and again whenever you add one:

```bash
npx netlify database migrations apply
```

`npm run build` type-checks the app and the functions, then builds the SPA into `dist/`. CI runs the same command.

## Tickets (Luma)

Attendees see their CascadiaJS ticket on the account page. Tickets are matched to people by **verified email**: the email they sign in with must be the one their Luma ticket is registered to (the guest's registration email or their Luma account email, ignoring case).

- `sync-tickets` copies every guest of each `LUMA_EVENT_IDS` event into `luma_guests` every 15 minutes, which catches refunds, transfers and check-ins. Scheduled functions only run on the published production deploy; locally, run `npx netlify functions:invoke sync-tickets --port 8888` while `npm run dev` runs.
- `GET /api/tickets` first looks the signed-in email up in Luma, so a ticket bought minutes ago appears immediately, then returns the approved tickets from the database.
- The check-in code (`check_in_qr_code`) is effectively the ticket, so it's only ever returned to its verified owner.

Set `LUMA_API_KEY` (secret) and `LUMA_EVENT_IDS` in Netlify for this to work.

## Add an API endpoint

Create `netlify/functions/<name>.ts` that uses `requireSignIn` and `handle` from `netlify/lib/http.ts`, and give it `export const config = { path: "/api/<name>" }`. Call it from the app with `api()` from `src/api.ts`.

## Change the database

Add a new migration. Don't edit or delete one that has been applied: deploys fail when an applied migration changes.

```bash
npx netlify database migrations new -d "add tickets"
```

Write the SQL, apply it locally, and commit the new file. Netlify applies it before the next deploy goes live. A failed migration fails the deploy, and in production it blocks publishing.

## Deploy

Link the repository to a Netlify site on a credit-based plan, which Netlify Database requires. The first deploy provisions the database. Set the Auth0 environment variables first (AUTH0.md).

Deploy previews run on a branch of the production database, so they can contain real user data. Preview links are public, so be careful who you share them with.
