-- 0004_atomic_research_quota.sql
-- Make the daily research quota atomic. A per-device advisory lock serialises
-- concurrent inserts for the same device, and the trigger rejects any insert
-- that would push the device past its 24-hour limit. This closes the race
-- window that existed when the count check and the insert ran as separate
-- statements (two concurrent requests could both observe count < limit and
-- both insert, exceeding the quota).
--
-- The limit here must match DAILY_LIMIT in api/research.ts (60). Change both
-- together if the limit changes.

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
  -- Serialise quota checks for one device. The lock is released at commit.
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

-- Keep the supporting index in place for the quota count query.
CREATE INDEX IF NOT EXISTS research_queries_device_time
  ON public.research_queries (device_id, created_at DESC);