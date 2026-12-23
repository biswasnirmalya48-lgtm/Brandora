-- Brandora database tables for Supabase.
-- Paste this whole file in the Supabase SQL Editor and press Run.
-- It is safe to run more than once.

CREATE TABLE IF NOT EXISTS bookmarks (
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

CREATE TABLE IF NOT EXISTS research_queries (
  id BIGSERIAL PRIMARY KEY,
  device_id TEXT NOT NULL,
  question TEXT NOT NULL,
  mode TEXT NOT NULL,
  engine TEXT NOT NULL,
  answer JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS research_queries_device_time
  ON research_queries (device_id, created_at DESC);

-- Server access: the API functions use the service_role key.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.bookmarks TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.research_queries TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.research_queries_id_seq TO service_role;
