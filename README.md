# <img src="public/favicon.svg" alt="Brandora logo" height="30" align="absmiddle"> randora — A Living Museum of Global Business History

Brandora is a small, fast museum on the web. It tells the story of companies that rose, fell or changed the world — through brand journeys, founders, products, a timeline, case studies and the lessons behind them.

It is built with **React, TypeScript and Vite**, with **Vercel Functions** for AI research answers and **Supabase** for saved reading and question history. No account is needed: the server gives each browser an anonymous device identity (a random id and a secret token) that it keeps in `localStorage`.

**Live site:** <https://brandora-kappa-one.vercel.app>

---

## What you can do

- **Explore brands** — nine full brand journeys: Apple, Ford, Coca-Cola, Kodak, Nokia, Toyota, Sony, Blockbuster and Starbucks. Each page has the founding story, key events, products, founders, rise and fall notes and lessons.
- **Timeline** — 144 events across all brands, filterable by year, industry and country. Important moments are marked.
- **Founders** — 58 founder profiles linked to their brands and products.
- **Case studies** — 7 long-form stories with structured lessons (for example Apple's near-death experience and Ford's five-dollar day).
- **Objects** — 14 everyday objects that changed the world: Model T, Brownie camera, Coca-Cola contour bottle, Apple II, Corolla, Trinitron, Walkman, Blockbuster membership card, PlayStation, Prius, iMac, Nokia 3310 and iPhone.
- **Image archive** — 56 historical photos, each linked to the brand, founder or story that uses it.
- **Researcher** — ask a question about a company, founder, product or decision. The answer is built from the local archive first. If a Groq key is set, an AI model rewrites the explanation using only those archive records. Every answer keeps verified facts, dates, sources and links from the archive.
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
| AI | Groq API (`openai/gpt-oss-120b` in production), archive-first answers with AI rewrite |
| Database | Supabase Postgres (`devices`, `bookmarks`, `research_queries` tables) |
| Data & content | Typed TypeScript data files in `src/data/`, historical photos in `public/images/` |
| Tooling | TypeScript 7, `@vercel/node`, small Node scripts for finding and fetching open images |
| Testing | Vitest (unit and API integration), Playwright (end-to-end), GitHub Actions CI |
| Deploy target | Vercel (Vite preset, SPA rewrites and `/api` functions in `vercel.json`) |

## Project structure

```
api/                 Vercel Functions
  _lib/ai.ts         Groq client and grounded rewrite
  _lib/auth.ts       server-issued device identity and bearer token check
  _lib/db.ts         Supabase client, devices, bookmarks and research queries
  _lib/http.ts       small HTTP helpers, bearer token and IP readers
  _lib/rateLimit.ts  server-side rate limits
  device.ts          POST /api/device → new anonymous device identity
  bookmarks.ts       GET / POST / DELETE bookmarks
  research.ts        GET history, POST a question
  status.ts          GET server feature flags
tests/               Vitest unit and API tests
e2e/                 Playwright end-to-end tests
src/
  components/        Header, Footer, cards, search, timeline, reveal, modal...
  data/              brands, founders, stories, objects, lessons, images
  lib/               archive search, researcher engine, cloud sync, settings
  pages/             Home, Explore, Brand, Founders, Founder, Stories, Story,
                     Timeline, Objects, Archive, Researcher, Discover,
                     Bookmarks, About, NotFound
  styles/            CSS for the museum look
public/images/       56 archive photos
scripts/             image discovery and fetch helpers
supabase/schema.sql  two tables for Supabase
```

## API

All routes return JSON. Unsupported methods return `405` with an `Allow` header.

| Route | Method | What it does |
| --- | --- | --- |
| `/api/status` | GET | Tells the browser if AI and the database are on. Never returns keys. |
| `/api/device` | POST | Creates a new anonymous device identity. Returns `201 { deviceId, token }` once. Rate limited per IP. `503` when the database is off. |
| `/api/research` | POST | Body `{ question, mode }`. `mode` is `simple` or `advanced`. Builds an archive answer, optionally rewrites it with Groq, and saves it for the bearer token's device when the database is on. A missing token gives an answer without saving. |
| `/api/research?limit=12` | GET | Recent questions for the bearer token's device. `limit` is clamped to 1–50. |
| `/api/bookmarks` | GET | Saved items for the bearer token's device. |
| `/api/bookmarks` | POST | Body `{ bookmarks }`. Replaces the bookmark list for the bearer token's device. At most 200 items. |
| `/api/bookmarks` | DELETE | Clears the bookmark list for the bearer token's device. Returns `{ ok, cleared, database }`. |

### Device identity and authorization

- The browser never chooses a device id. `POST /api/device` returns a server-generated UUID and a random 256-bit token. The server stores only the SHA-256 hash of the token in the `devices` table.
- The browser keeps `{ deviceId, token }` in `localStorage` under `brandora.device.v2`. The old `brandora.device.v1` id is removed on first use.
- Requests to `/api/bookmarks` and the `GET` side of `/api/research` must send `Authorization: Bearer <token>`. Without a valid token they return `401` when the database is on.
- A `deviceId` in a query string or body is ignored. Identity comes only from the token, so one browser cannot read, replace or delete another browser's data.
- The client refreshes its identity once and retries if the server answers `401` (for example after a database reset or redeploy).
- Server-side rate limits count each request by IP address and by authenticated device: research 20 per minute per IP and per device, bookmark writes 60 per minute per IP and 30 per minute per device, device registration 10 per hour per IP. A device can save up to 60 research questions per 24 hours (database count).
- Every route works without keys: without a Groq key the Researcher uses the archive engine only, and without Supabase keys bookmarks stay in the browser.

## Environment variables

Copy `.env.example` to `.env` for local work, or add the same names in Vercel → Settings → Environment Variables. Every variable is **server-only**: `vite.config.ts` passes them to the local API routes, and `src/` does not read environment values. No variable is bundled into the browser code.

| Name | Server-only | Needed for | Notes |
| --- | --- | --- | --- |
| `GROQ_API_KEY` | Yes | AI Researcher rewrite | Create one at <https://console.groq.com/keys>. Leave empty for archive-only answers. |
| `AI_API_KEY` | Yes | Optional alias | Used only if `GROQ_API_KEY` is empty. |
| `AI_MODEL` | Yes | Optional | Code default `llama-3.3-70b-versatile`; production uses `openai/gpt-oss-120b`. |
| `AI_BASE_URL` | Yes | Optional | Default `https://api.groq.com/openai/v1`. |
| `SUPABASE_URL` | Yes | Saved reading, question history, device identity | Project URL from Supabase → Project Settings → API. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-side database access | Service role key. Runs only in `api/`. Required for sync. |
| `SUPABASE_ANON_KEY` | Yes | Optional alternative | The tables use row level security and deny `anon`, so the service role key is the supported option. |
| `PUBLIC_SITE_URL` | Yes | Reserved | Not read by the current UI. |

Never prefix a secret with `VITE_`. Vite puts `VITE_*` values into public browser files.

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
- `npm test` — Vitest unit and API integration tests
- `npm run test:watch` — Vitest in watch mode
- `npm run test:e2e:install` — install the Playwright Chromium browser once
- `npm run test:e2e` — Playwright end-to-end tests against the production preview on port 4173 (run `npm run build` first)
- `npm run images:find` / `npm run images:fetch` — image search helpers in `scripts/`

Tests do not need real keys. API tests replace the database and AI modules with test doubles. End-to-end tests run against the static preview, where the app falls back to the local archive engine and browser-only bookmarks.

## Tests and CI

- `vitest.config.ts` runs `tests/**/*.test.ts` in Node.
- `tests/api/` covers bookmarks, research, device identity, status, forged tokens, cross-user access and rate-limit bypass.
- `tests/lib/` covers archive search, the researcher engine and the browser sync client.
- `playwright.config.ts` starts `npm run preview` and runs `e2e/` in Chromium.
- `.github/workflows/ci.yml` runs on every push and pull request: typecheck, unit tests, production build, then Playwright tests.

## Deploy to Vercel

1. Import this repo in Vercel. The Vite preset, `vercel.json`, `/api` functions and SPA rewrites are already set up.
2. Pick a free project name. `brandora.vercel.app` is taken by another site, so use a new one.
3. **AI (Groq):** add `GROQ_API_KEY` in Vercel → Settings → Environment Variables. Set `AI_MODEL=openai/gpt-oss-120b` (the older `llama-3.3-70b-versatile` is no longer listed on Groq).
4. **Database (Supabase):** create a free project, paste `supabase/schema.sql` in the SQL Editor and press Run. This creates `devices`, `bookmarks` and `research_queries`, turns on row level security, and grants access to `service_role` only. Then add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
5. Redeploy. Open `/api/status`: it should show `"ai": true, "database": true, "databaseOk": true`.
6. **Migration from the old device id:** run the updated `supabase/schema.sql` before the new code goes live. Old browser-chosen ids stop working; each browser gets a new server-issued identity on the next sync. Local bookmarks stay in the browser and sync again under the new identity. Old rows remain in the tables and are no longer reachable through the API.

## Status

Done:

- [x] Deployed to Vercel: <https://brandora-kappa-one.vercel.app>
- [x] AI Researcher on (Groq, `openai/gpt-oss-120b`)
- [x] Supabase project in Mumbai (`ap-south-1`) with `devices`, `bookmarks` and `research_queries` tables
- [x] `/api/status` shows `ai: true, database: true, databaseOk: true`
- [x] Research history and bookmark sync work against the live database
- [x] MIT license

Still to do:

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
