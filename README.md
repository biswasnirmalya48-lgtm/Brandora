# <img src="public/favicon.svg" alt="Brandora logo" height="30" align="absmiddle"> randora — A Living Museum of Global Business History

Brandora is a small, fast museum on the web. It tells the story of companies that rose, fell or changed the world — through brand journeys, founders, products, a timeline, case studies and the lessons behind them.

It is built with **React, TypeScript and Vite**, with **Vercel Functions** for AI research answers and **Supabase** for saved reading and question history. No account is needed: each browser gets a random device id in `localStorage`.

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
- **Saved reading** — bookmark any page. Bookmarks live in `localStorage` and sync to Supabase for the same browser device when the database is on.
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
| Database | Supabase Postgres (`bookmarks`, `research_queries` tables) |
| Data & content | Typed TypeScript data files in `src/data/`, historical photos in `public/images/` |
| Tooling | TypeScript 7, `@vercel/node`, small Node scripts for finding and fetching open images |
| Deploy target | Vercel (Vite preset, SPA rewrites and `/api` functions in `vercel.json`) |

## Project structure

```
api/                 Vercel Functions
  _lib/ai.ts         Groq client and grounded rewrite
  _lib/db.ts         Supabase client, bookmarks and research queries
  _lib/http.ts       small HTTP helpers
  bookmarks.ts       GET / POST / DELETE bookmarks
  research.ts        GET history, POST a question
  status.ts          GET server feature flags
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

| Route | Method | What it does |
| --- | --- | --- |
| `/api/status` | GET | Tells the browser if AI and the database are on |
| `/api/research` | POST | Body `{ question, mode, deviceId }`. Builds an archive answer, optionally rewrites it with Groq, saves it when the DB is on |
| `/api/research?deviceId=...&limit=12` | GET | Recent questions for this device |
| `/api/bookmarks?deviceId=...` | GET | Saved items for this device |
| `/api/bookmarks` | POST | Replace the bookmark list for this device |
| `/api/bookmarks` | DELETE | Clear bookmarks for this device |

Every route works without keys: without a Groq key the Researcher uses the archive engine only, and without Supabase keys bookmarks stay in the browser.

## Environment variables

Copy `.env.example` to `.env` for local work, or add the same names in Vercel → Settings → Environment Variables.

| Name | Needed for | Notes |
| --- | --- | --- |
| `GROQ_API_KEY` | AI Researcher rewrite | Create one at <https://console.groq.com/keys> |
| `AI_MODEL` | Optional | Code default `llama-3.3-70b-versatile`; production uses `openai/gpt-oss-120b` |
| `AI_BASE_URL` | Optional | Default `https://api.groq.com/openai/v1` |
| `SUPABASE_URL` | Saved reading, question history | Project URL from Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side database access | Service role key; runs only on the server |
| `SUPABASE_ANON_KEY` | Alternative to the key above | The publishable key also works |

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
- `npm run images:find` / `npm run images:fetch` — image search helpers in `scripts/`

## Deploy to Vercel

1. Import this repo in Vercel. The Vite preset, `vercel.json`, `/api` functions and SPA rewrites are already set up.
2. Pick a free project name. `brandora.vercel.app` is taken by another site, so use a new one.
3. **AI (Groq):** add `GROQ_API_KEY` in Vercel → Settings → Environment Variables. Set `AI_MODEL=openai/gpt-oss-120b` (the older `llama-3.3-70b-versatile` is no longer listed on Groq).
4. **Database (Supabase):** create a free project, paste `supabase/schema.sql` in the SQL Editor and press Run. Then add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
5. Redeploy. Open `/api/status`: it should show `"ai": true, "database": true, "databaseOk": true`.

## Status

Done:

- [x] Deployed to Vercel: <https://brandora-kappa-one.vercel.app>
- [x] AI Researcher on (Groq, `openai/gpt-oss-120b`)
- [x] Supabase project in Mumbai (`ap-south-1`) with `bookmarks` and `research_queries` tables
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
