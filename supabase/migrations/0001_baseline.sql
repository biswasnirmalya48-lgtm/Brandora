-- 0001_baseline.sql
-- Brandora baseline schema. Safe to run on a fresh project and on installations
-- that already ran the old supabase/schema.sql (all statements are idempotent).
-- Forward-only. See docs/DATABASE.md for the upgrade and backup plan.

CREATE TABLE IF NOT EXISTS public.devices (
  device_id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bookmarks (
  device_id TEXT NOT NULL,
  id TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  path TEXT NOT NULL,
  image TEXT,
  saved_at BIGINT NOT NULL,
  PRIMARY KEY (device_id, id)
);

CREATE TABLE IF NOT EXISTS public.research_queries (
  id BIGSERIAL PRIMARY KEY,
  device_id TEXT NOT NULL,
  question TEXT NOT NULL,
  mode TEXT NOT NULL,
  engine TEXT NOT NULL,
  answer JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS research_queries_device_time
  ON public.research_queries (device_id, created_at DESC);
CREATE INDEX IF NOT EXISTS bookmarks_device_time
  ON public.bookmarks (device_id, saved_at DESC);

-- Defence in depth. The API functions use the service role key on the server.
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_queries ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.devices TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.bookmarks TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.research_queries TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.research_queries_id_seq TO service_role;

REVOKE ALL ON TABLE public.devices FROM anon, authenticated;
REVOKE ALL ON TABLE public.bookmarks FROM anon, authenticated;
REVOKE ALL ON TABLE public.research_queries FROM anon, authenticated;
