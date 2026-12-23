# Brandora — A Living Museum of Global Business History

A historical archive of companies, founders, products and lessons. Built with Vite, React and TypeScript, with Vercel Functions for AI answers and a Supabase database.

## What the server adds

- **AI researcher** — `POST /api/research` builds a grounded answer from the local archive, then asks an AI model (Groq) to rewrite the explanation from those records only. Verified facts, dates, sources and links always come from the archive. Without a key, the archive engine answers alone.
- **Research history** — questions and answers are saved per anonymous browser device, and recent questions appear on the Researcher page.
- **Bookmark sync** — bookmarks are kept in `localStorage` and copied to the database, so they follow the same browser device.
- **Status** — `GET /api/status` tells the browser which features are on.

No account is needed. Each browser gets a random device id in `localStorage`.

## Local development

```bash
npm install
cp .env.example .env   # add your keys, or leave empty to run archive-only
npm run dev
```

`npm run dev` also runs the `/api` routes locally. Without keys, the site still works: the Researcher uses the archive engine and bookmarks stay in the browser.

## Deploy to Vercel

1. Deploy this folder to Vercel. The Vite preset, `vercel.json`, the `/api` functions and SPA rewrites are already set up.
2. **AI (Groq):** create a key at <https://console.groq.com/keys> and add `GROQ_API_KEY` in Vercel → Settings → Environment Variables. Optionally add `AI_MODEL` (default `llama-3.3-70b-versatile`).
3. **Database (Supabase):**
   - Create a free project at <https://supabase.com>.
   - Open **SQL Editor**, paste the file `supabase/schema.sql` and press **Run**. This creates the two tables.
   - Open **Project Settings → API** and copy the **Project URL** and the **secret key** (service_role).
   - Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel → Settings → Environment Variables. The publishable/anon key also works as `SUPABASE_ANON_KEY`.
4. Redeploy. Check `https://your-site.vercel.app/api/status`: it should show `"ai": true, "database": true, "databaseOk": true`.

Without these variables, the deployment still works as an archive-only site.

## Scripts

- `npm run dev` — local site and API on `http://127.0.0.1:5173`
- `npm run build` — typecheck and production build
- `npm run preview` — preview the production build
- `npm run typecheck` — TypeScript check
