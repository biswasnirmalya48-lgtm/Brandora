-- Brandora database tables for Supabase.
-- Paste this whole file in the Supabase SQL Editor and press Run.
-- It is safe to run more than once.
-- Existing rows from the old browser-chosen device ids stay in place. They are
-- no longer reachable because new devices get a server-issued identity.

CREATE TABLE IF NOT EXISTS devices (
  device_id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

-- Defence in depth: the tables hold no public data. Only the service_role key
-- (used by the API functions on the server) may read or write them.
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_queries ENABLE ROW LEVEL SECURITY;

-- Server access: the API functions use the service_role key.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.devices TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.bookmarks TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.research_queries TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.research_queries_id_seq TO service_role;

-- Keep the publishable key from reading server data directly. RLS blocks it and
-- the table grants below make the intent clear. Safe to run more than once.
REVOKE ALL ON TABLE public.devices FROM anon, authenticated;
REVOKE ALL ON TABLE public.bookmarks FROM anon, authenticated;
REVOKE ALL ON TABLE public.research_queries FROM anon, authenticated;
