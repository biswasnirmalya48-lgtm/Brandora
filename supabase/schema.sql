-- Brandora database schema for a fresh Supabase project.
-- This file is the concatenation of supabase/migrations/0001..0003.
-- For EXISTING installations use the versioned files in supabase/migrations/
-- in order. Read docs/DATABASE.md first, and take a backup.
-- The versioned migrations are the source of truth; keep this file in sync.

-- ---------------------------------------------------------------------------
-- 0001_baseline.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 0002_device_token_lifecycle.sql
-- ---------------------------------------------------------------------------
ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS token_expires_at TIMESTAMPTZ;
ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS previous_token_hash TEXT;
ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS previous_token_expires_at TIMESTAMPTZ;
ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS rotated_at TIMESTAMPTZ;
ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;
ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

UPDATE public.devices
SET token_expires_at = COALESCE(token_expires_at, created_at + INTERVAL '30 days')
WHERE token_expires_at IS NULL;

ALTER TABLE public.devices
  ALTER COLUMN token_expires_at SET DEFAULT (NOW() + INTERVAL '30 days');
ALTER TABLE public.devices
  ALTER COLUMN token_expires_at SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS devices_previous_token_hash_key
  ON public.devices (previous_token_hash)
  WHERE previous_token_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS devices_expiry_idx
  ON public.devices (token_expires_at);

CREATE OR REPLACE FUNCTION public.rotate_device_token(
  p_device_id TEXT,
  p_new_token_hash TEXT,
  p_expires_at TIMESTAMPTZ,
  p_grace_expires_at TIMESTAMPTZ
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_hash TEXT;
BEGIN
  SELECT token_hash INTO v_old_hash
  FROM public.devices
  WHERE device_id = p_device_id AND revoked_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  UPDATE public.devices
  SET previous_token_hash = v_old_hash,
      previous_token_expires_at = p_grace_expires_at,
      token_hash = p_new_token_hash,
      token_expires_at = p_expires_at,
      rotated_at = NOW()
  WHERE device_id = p_device_id;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.rotate_device_token(TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rotate_device_token(TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ) TO service_role;

CREATE OR REPLACE FUNCTION public.revoke_device(p_device_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.devices
  SET revoked_at = NOW(),
      token_hash = 'revoked:' || p_device_id || ':' || gen_random_uuid()::text,
      previous_token_hash = NULL,
      previous_token_expires_at = NULL,
      token_expires_at = NOW()
  WHERE device_id = p_device_id;

  DELETE FROM public.bookmarks WHERE device_id = p_device_id;
  DELETE FROM public.research_queries WHERE device_id = p_device_id;
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_device(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_device(TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.purge_inactive_devices(p_older_than_days INTEGER DEFAULT 180)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cutoff TIMESTAMPTZ := NOW() - make_interval(days => GREATEST(p_older_than_days, 30));
  v_removed INTEGER := 0;
BEGIN
  WITH stale AS (
    SELECT device_id FROM public.devices
    WHERE revoked_at < v_cutoff
       OR (revoked_at IS NULL AND token_expires_at < v_cutoff)
  ), removed_bookmarks AS (
    DELETE FROM public.bookmarks WHERE device_id IN (SELECT device_id FROM stale)
  ), removed_research AS (
    DELETE FROM public.research_queries WHERE device_id IN (SELECT device_id FROM stale)
  ), removed_devices AS (
    DELETE FROM public.devices WHERE device_id IN (SELECT device_id FROM stale)
    RETURNING 1
  )
  SELECT COUNT(*) INTO v_removed FROM removed_devices;
  RETURN v_removed;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_inactive_devices(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_inactive_devices(INTEGER) TO service_role;

REVOKE ALL ON TABLE public.devices FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.devices TO service_role;

-- ---------------------------------------------------------------------------
-- 0003_distributed_rate_limits.sql
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rate_limits (
  bucket TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL,
  count INTEGER NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS rate_limits_window_idx ON public.rate_limits (window_start);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rate_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_bucket TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
)
RETURNS TABLE (allowed BOOLEAN, remaining INTEGER, retry_after_seconds INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_window INTERVAL := make_interval(secs => GREATEST(p_window_seconds, 1));
  v_limit INTEGER := GREATEST(p_limit, 1);
  v_row public.rate_limits%ROWTYPE;
BEGIN
  INSERT INTO public.rate_limits (bucket, window_start, count, updated_at)
  VALUES (p_bucket, v_now, 1, v_now)
  ON CONFLICT (bucket) DO UPDATE
    SET count = CASE
          WHEN public.rate_limits.window_start <= v_now - v_window THEN 1
          ELSE public.rate_limits.count + 1
        END,
        window_start = CASE
          WHEN public.rate_limits.window_start <= v_now - v_window THEN v_now
          ELSE public.rate_limits.window_start
        END,
        updated_at = v_now
  RETURNING * INTO v_row;

  IF v_row.count <= v_limit THEN
    RETURN QUERY SELECT TRUE, GREATEST(v_limit - v_row.count, 0), 0;
  ELSE
    RETURN QUERY
      SELECT FALSE,
             0,
             GREATEST(CEIL(EXTRACT(EPOCH FROM (v_row.window_start + v_window - v_now)))::INTEGER, 1);
  END IF;

  IF random() < 0.01 THEN
    DELETE FROM public.rate_limits WHERE window_start < v_now - INTERVAL '1 day';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;

-- ---------------------------------------------------------------------------
-- 0004_atomic_research_quota.sql
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_research_quota()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
  v_limit INTEGER := 60;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.device_id)::bigint);

  SELECT count(*) INTO v_count
  FROM public.research_queries
  WHERE device_id = NEW.device_id
    AND created_at >= NOW() - INTERVAL '24 hours';

  IF v_count >= v_limit THEN
    RAISE EXCEPTION 'research quota exceeded for device %', NEW.device_id
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_research_quota() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_research_quota() TO service_role;

DROP TRIGGER IF EXISTS research_quota_guard ON public.research_queries;
CREATE TRIGGER research_quota_guard
  BEFORE INSERT ON public.research_queries
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_research_quota();

CREATE INDEX IF NOT EXISTS research_queries_device_time
  ON public.research_queries (device_id, created_at DESC);
