-- 0002_device_token_lifecycle.sql
-- Adds expiry, rotation and revocation to device tokens, plus a maintenance
-- function to purge inactive devices. Idempotent and safe on existing data.

ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS token_expires_at TIMESTAMPTZ;
ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS previous_token_hash TEXT;
ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS previous_token_expires_at TIMESTAMPTZ;
ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS rotated_at TIMESTAMPTZ;
ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;
ALTER TABLE public.devices ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

-- Existing devices created before this migration get a 30-day expiry counted
-- from their creation time, so live browsers are not logged out at deploy.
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

-- Rotate one device token atomically. The old token becomes the grace token.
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

-- Revoke one device: invalidate both tokens and erase its saved data.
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

-- Maintenance helper. Run by hand or from a scheduled job after a backup.
-- Default keeps devices that expired or were revoked less than 180 days ago.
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

-- Keep existing grants tight after the schema change.
REVOKE ALL ON TABLE public.devices FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.devices TO service_role;
