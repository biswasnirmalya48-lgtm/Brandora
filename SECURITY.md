# Security Policy

Brandora is a static React site with a few small serverless functions in `api/`
that run on Vercel. It has no user accounts. Saved reading and question history
belong to an anonymous device identity issued by the server.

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

### Device identity and token lifecycle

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
- Tokens expire after 30 days by default (`DEVICE_TOKEN_TTL_DAYS`, 1–365).
  Expired, revoked, missing and invalid tokens get `401` when the database is on.
  A database failure during lookup returns `503`, not `401`.
- `PUT /api/device` rotates the token atomically. The old token remains valid for
  a short grace window (`DEVICE_TOKEN_GRACE_MINUTES`, default 15, max 1440) so
  requests already in flight do not fail. The client rotates proactively within
  7 days of expiry and handles `401` by rotating once or registering a new
  identity.
- `DELETE /api/device` revokes the device. Both current and grace tokens stop
  working immediately, and one SQL function erases the device's bookmarks and
  research history.
- If the database is off, the API stores nothing and returns empty results. The
  app then keeps bookmarks in the browser only.

### Rate limiting

- Rate limits are enforced on the server in `api/_lib/rateLimit.ts`. Requests are
  counted by the client IP address seen by the server and, when a token is
  valid, by the authenticated device. Changing a browser id or token does not
  reset the IP bucket.
- Limits: research 20 requests per minute per IP and per device; bookmarks 60 per
  minute per IP and 30 per minute per device; device registration 10 per hour per
  IP; token rotation 20 per hour per device; revocation 10 per hour per device.
  A device can save up to 60 research questions per 24 hours (counted in the
  database).
- Throttled requests get `429` with a `Retry-After` header and `Cache-Control:
  no-store`.
- With Supabase configured, counters are stored in `rate_limits` and updated by
  the atomic `check_rate_limit` SQL function, sharing one fixed window across all
  serverless instances. Only a hash prefix of the IP or device id is stored as
  the bucket key.
- Bucket rows older than one day are cleaned opportunistically; the table has RLS
  and is closed to `anon` and `authenticated`.
- If the database is disabled or the RPC fails, the server uses a per-instance
  in-memory limiter and logs `rate_limit_fallback`. That fallback is degraded and
  approximate across instances; it keeps some protection during an outage.
- The IP address is read from `x-real-ip`, then `x-vercel-forwarded-for`, then
  `x-forwarded-for`. On Vercel the edge sets these headers. Behind another proxy,
  make the proxy overwrite them; otherwise a client could spoof its IP and the
  IP limit would not hold (the per-device limit still applies).

### Input validation and request hardening

- Every API route checks the method and returns `405` with an `Allow` header for
  unsupported methods.
- Mutating routes (`POST`, `PUT`, `DELETE`) reject cross-origin requests: when an
  `Origin` header is present it must match the request `Host` /
  `x-forwarded-host`.
- Request bodies are capped at 64 KB; larger bodies get `413`.
- `question` must be a string with at least 2 characters after trimming and is
  capped at 500 characters. `mode` must be `simple` or `advanced` when present.
- Bookmark lists must have at most 200 entries. Each entry needs an id matching
  `[A-Za-z0-9._:-]{1,120}`, a title, and a same-site path starting with `/` that
  only uses safe path characters. Unsafe paths (`//host`, `..`, backslashes,
  whitespace, control characters) are dropped. Unknown kinds fall back to `brand`.
- `GET /api/research?limit=...` is clamped to 1–50.
- Histories, bookmark responses, device responses and errors are sent with
  `Cache-Control: no-store`.
- Database queries use the Supabase client with parameter binding, not string
  concatenation. Token lifecycle operations run in `SECURITY DEFINER` SQL
  functions with `search_path = public` and execute rights granted only to
  `service_role`.

### HTTP security headers

`vercel.json` adds these headers to every response:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `Content-Security-Policy: default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; style-src-elem 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; manifest-src 'self'; worker-src 'self'; upgrade-insecure-requests`

The policy allows scripts, stylesheets, fonts, images and API calls from Brandora's
own origin only. Inline scripts and inline event handlers are blocked. The
`style-src` value still permits `'unsafe-inline'` because React and Framer Motion
set `style` attributes for progress bars, font samples and image aspect ratios;
`style-src-elem 'self'` blocks inline `<style>` elements. The Vite preview server
reads these headers from `vercel.json`, so the Playwright security tests check
the production policy and fail if any page triggers a CSP violation or an inline
script runs.

### Secrets and keys

- All environment variables are server-only. The Vite build never exposes them
  to the browser bundle, and `src/` does not read `import.meta.env`. An E2E test
  scans the built bundle for server env names and fails if any appear.
- `SUPABASE_SERVICE_ROLE_KEY` and `GROQ_API_KEY` are used only inside `api/`.
- The old anonymous-key fallback is removed: the server uses only the service
  role key, and `SUPABASE_ANON_KEY` is no longer documented or passed to routes.
- `/api/status` returns feature flags, `databaseOk` and the AI model name only. It
  never returns keys or URLs.
- `supabase/migrations/0001`–`0003` enable row level security on `devices`,
  `bookmarks`, `research_queries` and `rate_limits`, and revoke access from the
  `anon` and `authenticated` roles. Only `service_role` can read or write these
  tables and run the SQL functions.
- Never commit real values. `.env` and `.env.*` are git-ignored; `.env.example`
  holds empty placeholders.
- Error logs redact fields whose names look sensitive (tokens, authorization,
  secrets, API keys, questions, titles) and scrub bearer tokens and key-like
  strings. Unhandled errors return a safe 500 with a request id, never a stack
  trace.

### AI output and prompt injection

- The archive engine always builds the verified facts, sources and links.
- The model can only rewrite the explanation from that archive context. The
  system prompt marks the reader's question as untrusted text, the question is
  sanitised and length-limited, and the rewrite is validated before use.
- The grounding validator rejects rewritten text that adds numbers, quoted
  names, URLs or prompt markers not found in the archive context. Rejected output
  falls back to the archive answer and logs a warning.
- Provider calls use a timeout (`AI_TIMEOUT_MS`, max 28 s) and limited retries
  (`AI_MAX_ATTEMPTS`, max 3) so a slow provider cannot hold a function open. An
  unavailable model also falls back to the archive answer.
- The daily research quota (60 saved questions per 24 hours per device) fails
  safe. If the database cannot verify the quota or the device token lookup fails,
  the request gets the grounded archive answer only: no AI rewrite and no save.
  A database outage therefore never grants unlimited AI usage.

### Monitoring, backup and recovery

- Every API route is wrapped with structured JSON logging and request ids.
- An optional `ERROR_REPORT_WEBHOOK_URL` receives redacted error payloads with a
  2 s timeout. Webhook failure never breaks a request.
- Schema changes are versioned in `supabase/migrations/`. Backup, restore,
  verification and rollback steps are in `docs/DATABASE.md`; incident and
  degraded-mode runbooks are in `docs/OPERATIONS.md`.

### CI security scanning

- `.github/workflows/ci.yml` runs `npm audit --omit=dev --audit-level=high` on
  production dependencies and runs gitleaks secret scanning over full history.
- `.github/workflows/codeql.yml` runs CodeQL with `security-extended` queries on
  `main`, pull requests and a weekly schedule.
- Dependabot opens grouped weekly npm updates and monthly GitHub Actions updates.
- `npm run test:coverage` enforces coverage thresholds; security tests and
  Playwright XSS/auth checks run in CI.
- Known development-only advisories in the `@vercel/node` tool chain are tracked
  through Dependabot. They are not in the production runtime dependency tree
  (`npm audit --omit=dev` reports none).

## Supported deployments

- **Vercel (supported):** static Vite build plus the `api/*` functions with
  `vercel.json`. Required server variables: `SUPABASE_URL` and
  `SUPABASE_SERVICE_ROLE_KEY` for saved reading, history and shared rate limits;
  optional `GROQ_API_KEY` (or `AI_API_KEY`) for the AI rewrite. Apply migrations
  `0001`–`0003` before deploying this code.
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
- If the database is restored from a backup, tokens issued after the backup stop
  working. The browser registers a new identity on the next sync and pushes its
  local bookmarks again.
- Browser-chosen device ids from older versions stay in the database but are no
  longer reachable through the API. Use `select public.purge_inactive_devices(180);`
  after a backup to clean up old rows.
- To revoke one device, call `DELETE /api/device` with its token or run
  `select public.revoke_device('<device_id>');`.
- Back up the database before every migration. Free Supabase projects have no
  automatic backups; see `docs/DATABASE.md` for a manual dump command.
- Rotate keys immediately if they leak (see `docs/OPERATIONS.md`).
