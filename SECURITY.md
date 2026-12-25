# Security Policy

Brandora is a static React site with a few small server functions in `api/` that
run on Vercel. It has no user accounts. Saved reading and question history belong
to an anonymous device identity issued by the server.

## Supported versions

| Version | Supported |
| --- | --- |
| `1.0.x` (current `main` branch, live site) | Yes — security fixes are applied here |
| Older commits, forks and unmaintained deployments | No |

The package version is `1.0.0` (`package.json`). Only the latest commit on `main`
and the live deployment built from it receive security updates.

## Reporting a vulnerability

Please do not open a public issue for a security problem.

- Use GitHub private vulnerability reporting on this repository
  (**Security → Report a vulnerability**), or
- email the maintainer at <biswasnirmalya48@gmail.com> with a short description,
  the affected route or page, and steps to reproduce.

Please include only what is needed to understand and reproduce the issue. Do not
include real user data or active credentials.

What to expect:

- A reply within 5 working days.
- A fix or a mitigation plan within 30 days for confirmed issues, sooner for
  serious ones.
- Credit in the fix commit or release notes if you want it.

Please give the maintainer a reasonable time to fix the issue before you publish
details.

## Security model

### Device identity

- `POST /api/device` creates an anonymous device identity. The server generates a
  random device id (UUID) and a random 256-bit bearer token.
- Only a SHA-256 hash of the token is stored in the `devices` table. The raw token
  is returned once to the browser and kept in `localStorage`
  (`brandora.device.v2`).
- Bookmark and history requests must send `Authorization: Bearer <token>`.
  The server resolves the device id from the token hash.
- A device id sent in a query string or request body is ignored. A client-chosen
  id is never treated as proof of identity, so one browser cannot read, replace
  or delete another browser's bookmarks or history.
- If the database is off, the API stores nothing and returns empty results. The
  app then keeps bookmarks in the browser only.

### Rate limiting

- Rate limits are enforced on the server in `api/_lib/rateLimit.ts`. Requests are
  counted by the client IP address seen by the server and, when a token is
  valid, by the authenticated device. Changing a browser id or token does not
  reset the IP bucket.
- Limits: research 20 requests per minute per IP and per device; bookmarks writes
  60 per minute per IP and 30 per minute per device; device registration 10 per
  hour per IP. A device can save up to 60 research questions per 24 hours
  (counted in the database).
- Writes also get a `429` response with a `Retry-After` header.
- The in-memory limiter is per server instance. On Vercel, several instances can
  run at the same time, so the IP limit is approximate. The per-device daily
  research limit is read from the database and stays exact.
- The IP address is read from `x-real-ip`, then `x-vercel-forwarded-for`, then
  `x-forwarded-for`. On Vercel the edge sets these headers. Behind another proxy,
  make the proxy overwrite them; otherwise a client could spoof its IP and the
  IP limit would not hold (the per-device limit still applies).

### Input validation

- Every API route checks the method and returns `405` with an `Allow` header for
  unsupported methods.
- `question` must be a string with at least 2 characters after trimming and is
  capped at 500 characters. `mode` must be `simple` or `advanced` when present.
- Bookmark lists must have at most 200 entries. Each entry needs a safe id, a
  title and a same-site path that starts with `/`. Unsafe paths (`//host`, `..`,
  backslashes, whitespace) are dropped. Unknown kinds fall back to `brand`.
- `GET /api/research?limit=...` is clamped to 1–50.
- Histories and bookmark responses are sent with `Cache-Control: no-store`.

### Secrets and keys

- All environment variables are server-only. The Vite build never exposes them
  to the browser bundle, and `src/` does not read `import.meta.env`.
- `SUPABASE_SERVICE_ROLE_KEY` and `GROQ_API_KEY` are used only inside `api/`.
- `/api/status` returns feature flags and the AI model name only. It never
  returns keys or URLs.
- `supabase/schema.sql` enables row level security on `devices`, `bookmarks` and
  `research_queries`, and revokes access from the `anon` and `authenticated`
  roles. Only `service_role` can read or write these tables.
- Never commit real values. `.env` and `.env.*` are git-ignored; `.env.example`
  holds empty placeholders.

### AI output

The archive engine always builds the verified facts, sources and links. The AI
model can only rewrite the explanation from that archive context, and its output
is cleaned and length-limited before it is returned.

## Supported deployments

- **Vercel (supported):** static Vite build plus the `api/*` functions with
  `vercel.json`. Required server variables: `SUPABASE_URL` and
  `SUPABASE_SERVICE_ROLE_KEY` for saved reading and history; optional
  `GROQ_API_KEY` (or `AI_API_KEY`) for the AI rewrite. Run the latest
  `supabase/schema.sql` before deploying the code that uses it.
- **Static-only hosting (supported, reduced features):** any static host for the
  `dist/` folder. `/api` is missing, so the Researcher uses the local archive
  engine and bookmarks stay in the browser. No keys are needed.
- **Self-hosted serverless with another platform (not supported):** the API
  files target the Vercel Node function shape. A different platform needs its
  own adapter and its own rate-limiting review.
- **Deployments with the Supabase anon key:** not supported for data storage.
  The tables are closed to `anon` by row level security; use the service role
  key on the server only.

## Operational notes

- Do not place secrets in `VITE_*` variables. They are bundled into public files.
- If the database is reset, existing browser tokens stop working. The browser
  registers a new identity on the next sync and continues with an empty server
  list; local bookmarks are kept and pushed again.
- Old rows created with browser-chosen device ids stay in the database but are
  no longer reachable through the API.
- Device tokens do not expire and there is no revoke endpoint yet. A token lives
  only in the browser's `localStorage`. Clearing site data removes it, and a new
  identity is issued on the next visit.
- Rate-limit state is in memory per server instance. For strict global limits,
  move the counters to a shared store such as Redis or a Supabase table.
- Keep dependencies current and review `npm audit` output before releases.
