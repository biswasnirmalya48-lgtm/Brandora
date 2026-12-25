-- 0003_distributed_rate_limits.sql
-- Distributed fixed-window rate limiting shared by all serverless instances.
-- One atomic statement per check, so concurrent requests cannot overshoot.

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

-- Atomic check-and-increment. Returns one row:
--   allowed, remaining, retry_after_seconds
-- The upsert locks the bucket row, so two concurrent requests get counts 1 and 2.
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

  -- Occasional cleanup keeps the table bounded without a scheduler.
  IF random() < 0.01 THEN
    DELETE FROM public.rate_limits WHERE window_start < v_now - INTERVAL '1 day';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;
