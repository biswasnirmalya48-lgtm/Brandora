# <img src="public/favicon.svg" alt="Brandora logo" height="30" align="absmiddle"> randora — A Living Museum of Global Business History

Brandora is a small, fast museum on the web. It tells the story of companies that rose, fell or changed the world — through brand journeys, founders, products, a timeline, case studies and the lessons behind them.

It is built with **React, TypeScript and Vite**, with **Vercel Functions** for AI research answers and **Supabase** for saved reading and question history. No account is needed: the server gives each browser an anonymous device identity (a random id and a secret token) that it keeps in `localStorage`. Tokens expire, rotate automatically and can be revoked.

**Live site:** <https://brandora-kappa-one.vercel.app>

---

## What you can do

- **Explore brands** — nine full brand journeys: Apple, Ford, Coca-Cola, Kodak, Nokia, Toyota, Sony, Blockbuster and Starbucks. Each page has the founding story, key events, products, founders, rise and fall notes and lessons.
- **Timeline** — 144 events across all brands, filterable by year, industry and country. Important moments are marked.
- **Founders** — 58 founder profiles linked to their brands and products.
- **Case studies** — 7 long-form stories with structured lessons (for example Apple's near-death experience and Ford's five-dollar day).
- **Objects** — 14 everyday objects that changed the world: Model T, Brownie camera, Coca-Cola contour bottle, Apple II, Corolla, Trinitron, Walkman, Blockbuster membership card, PlayStation, Prius, iMac, Nokia 3310 and iPhone.
- **Image archive** — 56 historical photos, each linked to the brand, founder or story that uses it.
- **Researcher** — ask a question about a company, founder, product or decision. The answer is built from the local archive first. If a Groq key is set, an AI model rewrites the explanation using only those archive records. Every answer keeps verified facts, dates, sources and links from the archive; rewrite text that adds unsupported facts is rejected.
- **Daily discovery** — a new brand, founder or object to explore each day.
- **Saved reading** — bookmark any page. Bookmarks live in `localStorage` and sync to Supabase for the same browser device when the database is on. Sync uses a server-issued device token, so another browser cannot read or change your list.
- **Reading settings** — text size, paper/dark reading modes and easy-read spacing.
- **Full-text search** — one search box over brands, founders, stories, events and objects.

## Archive at a glance

| Brands | Founders | Events | Stories | Objects | Images | Lessons |
| --- | --- | --- | --- | --- | --- | --- |
| 9 | 58 | 144 | 7 | 14 | 56 | 4 |

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, React Router 7, Framer Motion |
| Styling | Plain CSS (`src/styles/`), Cormorant Garamond + Inter via Fontsource |
| Backend | Vercel Functions (`api/`), Node runtime, 30 s max duration |
| AI | Groq API (`openai/gpt-oss-120b` in production), archive-first answers with grounded AI rewrite, timeouts and retries |
| Database | Supabase Postgres (`devices`, `bookmarks`, `research_queries`, `rate_limits` tables plus SQL functions), versioned migrations in `supabase/migrations/` |
| Data & content | Typed TypeScript data files in `src/data/`, historical photos in `public/images/` |
| Tooling | TypeScript 7, `@vercel/node`, small Node scripts for finding and fetching open images |
| Testing | Vitest (unit, API and security tests, coverage thresholds), AI evaluation dataset, Playwright (journeys, accessibility with axe, performance budgets, client security), GitHub Actions CI |
| Deploy target | Vercel (Vite preset, SPA rewrites and `/api` functions in `vercel.json`) |

## Project structure

```
api/                   Vercel Functions
  _lib/ai.ts           Groq client, prompt-injection guard, grounding validator, retries
  _lib/auth.ts         device identity, token expiry, rotation, revocation
  _lib/db.ts           Supabase service-role client, token lifecycle, rate-limit RPCs, timeouts
  _lib/http.ts         HTTP helpers, body size cap, same-origin check, bearer token and IP readers
  _lib/observability.ts  structured JSON logs, redaction, request ids, error webhook
  _lib/rateLimit.ts    distributed rate limits with in-memory fallback
  _lib/resilience.ts   timeouts, retry and sleep helpers
  device.ts            POST / PUT / DELETE /api/device
  bookmarks.ts         GET / POST / DELETE bookmarks
  research.ts          GET history, POST a question
  status.ts            GET server feature flags
tests/                 Vitest unit, API, security and evaluation tests
e2e/                   Playwright journeys, accessibility, performance and security tests
evals/                 AI evaluation question set
docs/                  DATABASE.md (migrations, backup, restore) and OPERATIONS.md
supabase/
  migrations/          Versioned, idempotent SQL migrations 0001 → 0003
  schema.sql           Full schema (concatenation of the migrations)
src/
  components/          Header, Footer, cards, search, timeline, reveal, modal...
  data/                brands, founders, stories, objects, lessons, images
  lib/                 archive search, researcher engine, cloud sync, settings
  pages/               Home, Explore, Brand, Founders, Founder, Stories, Story,
                       Timeline, Objects, Archive, Researcher, Discover,
                       Bookmarks, About, NotFound
  styles/              CSS for the museum look
public/images/         56 archive photos
scripts/               image discovery and fetch helpers
```

## API

All routes return JSON. Unsupported methods return `405` with an `Allow` header. Mutating requests must be same-origin and are capped at 64 KB (larger bodies get `413`). Unexpected errors return a safe JSON message with a `requestId` and never include stack traces.

| Route | Method | What it does |
| --- | --- | --- |
| `/api/status` | GET | Tells the browser if AI and the database are on (plus `databaseOk`). Never returns keys. |
| `/api/device` | POST | Creates a new anonymous device identity. Returns `201 { deviceId, token, expiresAt }` once. Rate limited per IP. `503` when the database is off. |
| `/api/device` | PUT | Rotates the token for the bearer token's device. Returns `200 { deviceId, token, expiresAt }`. The old token stays valid for a short grace window. |
| `/api/device` | DELETE | Revokes the bearer token's device and erases its bookmarks and saved questions. Returns `200 { ok, revoked }`. |
| `/api/research` | POST | Body `{ question, mode }`. `mode` is `simple` or `advanced`. Builds an archive answer, optionally rewrites it with Groq (then validates grounding), and saves it for the bearer token's device when the database is on. A missing token gives an answer without saving. |
| `/api/research?limit=12` | GET | Recent questions for the bearer token's device. `limit` is clamped to 1–50. |
| `/api/bookmarks` | GET | Saved items for the bearer token's device. |
| `/api/bookmarks` | POST | Body `{ bookmarks }`. Replaces the bookmark list for the bearer token's device. At most 200 items. |
| `/api/bookmarks` | DELETE | Clears the bookmark list for the bearer token's device. Returns `{ ok, cleared, database }`. |

### Device identity and token lifecycle

- The browser never chooses a device id. `POST /api/device` returns a server-generated UUID and a random 256-bit token. The server stores only the SHA-256 hash of the token in the `devices` table.
- The browser keeps `{ deviceId, token, expiresAt }` in `localStorage` under `brandora.device.v2`. The old `brandora.device.v1` id is removed on first use.
- Tokens expire after 30 days by default (`DEVICE_TOKEN_TTL_DAYS`). `expiresAt` is returned to the client.
- The client rotates the token with `PUT /api/device` when it is within 7 days of expiry. During rotation the old token stays valid for 15 minutes by default (`DEVICE_TOKEN_GRACE_MINUTES`) so in-flight requests do not fail.
- On `401`, the client tries one rotation, then registers a new identity and pushes the local bookmarks again.
- `DELETE /api/device` revokes the device: both tokens stop working and its bookmarks and research history are erased in one database function.
- Requests to `/api/bookmarks` and the `GET` side of `/api/research` must send `Authorization: Bearer <token>`. Expired, revoked, missing and invalid tokens return `401` when the database is on; a database failure returns `503`.
- A `deviceId` in a query string or body is ignored. Identity comes only from the token, so one browser cannot read, replace or delete another browser's data.

### Rate limiting

- Rate limits are enforced on the server in `api/_lib/rateLimit.ts`. Requests are counted by the client IP address and, when a token is valid, by the authenticated device.
- With Supabase configured, the counters live in the `rate_limits` table and are updated atomically by the `check_rate_limit` SQL function, so every serverless instance shares the same window. Bucket keys store only a SHA-256 prefix, not plain IP addresses.
- Limits: research 20 requests per minute per IP and per device; bookmarks 60 per minute per IP and 30 per minute per device; device registration 10 per hour per IP; token rotation 20 per hour per device; revocation 10 per hour per device. A device can save up to 60 research questions per 24 hours (database count). If the database cannot verify that quota, the request fails safe to an archive-only answer with no AI rewrite and no save.
- Throttled requests get `429` with a `Retry-After` header.
- If the database is disabled or the rate-limit RPC fails, the server falls back to a per-instance in-memory limiter and logs `rate_limit_fallback`. This fallback is approximate and is only for degraded operation or local runs.
- Every route works without keys: without a Groq key the Researcher uses the archive engine only, and without Supabase keys bookmarks stay in the browser.

## Environment variables

Copy `.env.example` to `.env` for local work, or add the same names in Vercel → Settings → Environment Variables. Every variable is **server-only**: `vite.config.ts` passes them to the local API routes, and `src/` does not read environment values. No variable is bundled into the browser code.

| Name | Needed for | Default / notes |
| --- | --- | --- |
| `GROQ_API_KEY` | AI Researcher rewrite | Create one at <https://console.groq.com/keys>. Leave empty for archive-only answers. |
| `AI_API_KEY` | Optional alias for `GROQ_API_KEY` | Used only if `GROQ_API_KEY` is empty. |
| `AI_MODEL` | Optional | Code default `llama-3.3-70b-versatile`; production uses `openai/gpt-oss-120b`. |
| `AI_BASE_URL` | Optional | Default `https://api.groq.com/openai/v1`. |
| `AI_TIMEOUT_MS` | Optional | Provider timeout in ms (default 20000, max 28000). |
| `AI_MAX_ATTEMPTS` | Optional | Attempts per question (default 2, max 3). |
| `AI_RETRY_DELAY_MS` | Optional | Base retry delay in ms (default 300). |
| `SUPABASE_URL` | Saved reading, question history, device identity, shared rate limits | Project URL from Supabase → Project Settings → API. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side database access | Service role key. Runs only in `api/`. Required for sync and shared rate limits. |
| `DB_TIMEOUT_MS` | Optional | Database call timeout in ms (default 5000, max 30000). |
| `DB_RETRY_DELAY_MS` | Optional | Delay before the single read retry in ms (default 150). |
| `DEVICE_TOKEN_TTL_DAYS` | Optional | Token lifetime in days (default 30, range 1–365). |
| `DEVICE_TOKEN_GRACE_MINUTES` | Optional | Old-token grace window after rotation in minutes (default 15, range 1–1440). |
| `ERROR_REPORT_WEBHOOK_URL` | Optional | Receives error JSON (webhook relay, Slack relay, etc.). Empty means Vercel logs only. |
| `LOG_LEVEL` | Optional | `debug`, `info`, `warn`, `error` or `silent` (default `info`). |
| `PUBLIC_SITE_URL` | Reserved | Not read by the current UI. |

The old `SUPABASE_ANON_KEY` fallback is removed and is not supported. Never prefix a secret with `VITE_`. Vite puts `VITE_*` values into public browser files.

## Local development

```bash
npm install
cp .env.example .env   # add keys, or leave empty to run archive-only
npm run dev
```

`npm run dev` runs the site and the `/api` routes on `http://127.0.0.1:5173`.

Scripts:

- `npm run dev` — local site and API on `http://127.0.0.1:5173`
- `npm run build` — typecheck and production build
- `npm run preview` — preview the production build on `http://127.0.0.1:4173`
- `npm run typecheck` — TypeScript check
- `npm test` — Vitest unit, API, security and evaluation tests
- `npm run test:coverage` — tests with coverage thresholds
- `npm run test:watch` — Vitest in watch mode
- `npm run eval:ai` — archive evaluation score; set `RUN_AI_EVAL=true` and a Groq key to run the live AI evaluation
- `npm run test:e2e:install` — install the Playwright Chromium browser once
- `npm run test:e2e` — Playwright journeys, accessibility, performance and security tests against the production preview on port 4173 (run `npm run build` first)
- `npm run images:find` / `npm run images:fetch` — image search helpers in `scripts/`

Tests do not need real keys. API tests replace the database and AI modules with test doubles. End-to-end tests run against the static preview, where the app falls back to the local archive engine and browser-only bookmarks.

## Tests, evaluation and CI

- `vitest.config.ts` runs `tests/**/*.test.ts` in Node and enforces coverage thresholds on `api/**` and the main client libraries.
- `tests/api/` covers bookmarks, research, device identity lifecycle, status, forged tokens, cross-user access, rate-limit behavior and error shapes.
- `tests/lib/` covers archive search, the researcher engine, AI grounding validation, cloud sync client, distributed rate limiting, observability, resilience and database wrappers.
- `tests/security/` checks auth invariants, header/body/origin guards and token-handling edge cases.
- `tests/evals/research.eval.test.ts` runs the 18-question evaluation set in `evals/research-questions.json` (including 5 prompt-injection questions) and prints factual pass rate, source attribution and unsupported-claim counts. The live AI run is skipped unless `RUN_AI_EVAL=true` and a key are set.
- `playwright.config.ts` starts `npm run preview` and runs `e2e/` in Chromium: user journeys, axe WCAG 2.1 A/AA checks on six pages, performance budgets and client security checks (XSS escaping, bundle secret scan, no stack-trace leaks).
- `.github/workflows/ci.yml` runs on every push and pull request:
  - **test job:** typecheck, unit tests with coverage thresholds, production build, then Playwright tests; uploads coverage and Playwright reports.
  - **security job:** production dependency audit (`npm audit --omit=dev --audit-level=high`) and gitleaks secret scanning.
- `.github/workflows/codeql.yml` runs CodeQL static analysis on `main` pushes, pull requests and a weekly schedule.
- `.github/dependabot.yml` opens weekly grouped npm updates and monthly GitHub Actions updates.

## Deploy to Vercel

1. Import this repo in Vercel. The Vite preset, `vercel.json`, `/api` functions, SPA rewrites and security headers are already set up.
2. Pick a free project name. `brandora.vercel.app` is taken by another site, so use a new one.
3. **Database (Supabase):** create a free project and take a backup. On a fresh project, paste `supabase/schema.sql` in the SQL Editor and press Run. On an existing project, run the migrations in order (`0001_baseline.sql`, `0002_device_token_lifecycle.sql`, `0003_distributed_rate_limits.sql`, `0004_atomic_research_quota.sql`). Details and verification queries are in [`docs/DATABASE.md`](docs/DATABASE.md).
4. **AI (Groq):** add `GROQ_API_KEY` in Vercel → Settings → Environment Variables. Set `AI_MODEL=openai/gpt-oss-120b` (the older `llama-3.3-70b-versatile` is no longer listed on Groq). Old `SUPABASE_ANON_KEY` values are no longer used.
5. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then redeploy. Open `/api/status`: it should show `"ai": true, "database": true, "databaseOk": true`.
6. **Upgrade from an older deployment:** run the migrations before the new code goes live. Existing devices get a 30-day expiry from their creation time so live browsers are not logged out at deploy. Browser-chosen ids from older versions stop working; each browser gets a new server-issued identity on the next sync and pushes its local bookmarks again.
7. Read [`docs/OPERATIONS.md`](docs/OPERATIONS.md) for rollback, backup/restore, degraded modes, logging, timeouts and the live AI evaluation.

## Status

Done:

- [x] Deployed to Vercel: <https://brandora-kappa-one.vercel.app>
- [x] AI Researcher on (Groq, `openai/gpt-oss-120b`)
- [x] Supabase project in Mumbai (`ap-south-1`) with saved reading and history
- [x] Versioned migrations, token expiry/rotation/revocation, distributed rate limiting
- [x] Unit, API, security and E2E tests with coverage thresholds and CI scanning
- [x] MIT license

Still to do:

- [ ] Apply migrations `0001`–`0003` to the live Supabase project and deploy this hardening release
- [ ] Add screenshots to this README
- [ ] Founder photos: 29 of 58 founders have a photo; the rest show an initial placeholder
- [ ] More content: only 9 brands are in the archive; add more journeys, stories and objects

## Author

**Nirmalya Biswas**

Made by Nirmalya with love ♥

- Portfolio: <https://nirmalya-biswas.vercel.app>
- LinkedIn: <https://www.linkedin.com/in/nirmalya-biswas-13bbba42a>
- Email: <biswasnirmalya48@gmail.com>

## License

MIT License. Copyright (c) 2026 Nirmalya Biswas. See [LICENSE](LICENSE) for the full text.
