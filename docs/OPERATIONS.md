# Operations guide

This guide covers deploy, rollback, recovery, degraded modes, logging and
monitoring for Brandora. For schema changes and backups see
[`docs/DATABASE.md`](./DATABASE.md).

## Deploy checklist

1. **Database first.** Apply missing migrations in order (`0001` → `0003`) in the
   Supabase SQL Editor. Take a backup first. See `docs/DATABASE.md`.
2. **Environment variables.** Set these in Vercel → Settings → Environment
   Variables (Production and Preview as needed):

   | Name | Required | Purpose |
   | --- | --- | --- |
   | `SUPABASE_URL` | For saved reading and shared rate limits | Supabase project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | With `SUPABASE_URL` | Server-only database key |
   | `GROQ_API_KEY` or `AI_API_KEY` | No | AI rewrite; without it answers come from the archive only |
   | `AI_MODEL` | No | Production uses `openai/gpt-oss-120b` |
   | `AI_BASE_URL` | No | Default `https://api.groq.com/openai/v1` |
   | `AI_TIMEOUT_MS` / `AI_MAX_ATTEMPTS` / `AI_RETRY_DELAY_MS` | No | AI timeout (default 20000 ms, max 28000) and retries (default 2, max 3) |
   | `DB_TIMEOUT_MS` / `DB_RETRY_DELAY_MS` | No | DB timeout (default 5000 ms, max 30000) and read retry delay (default 150 ms) |
   | `DEVICE_TOKEN_TTL_DAYS` | No | Token lifetime (default 30, range 1–365) |
   | `DEVICE_TOKEN_GRACE_MINUTES` | No | Old-token grace after rotation (default 15, range 1–1440) |
   | `ERROR_REPORT_WEBHOOK_URL` | No | Optional webhook for error events |
   | `LOG_LEVEL` | No | `debug`, `info`, `warn`, `error` or `silent` (default `info`) |
   | `PUBLIC_SITE_URL` | No | Reserved |

   Never add `VITE_*` secrets. `SUPABASE_ANON_KEY` is not used by the app.

3. **Deploy** the `main` branch on Vercel (or run `npm run build` locally).
4. **Verify** `GET /api/status`:
   - Database on: `"database": true, "databaseOk": true`.
   - AI on: `"ai": true` with the expected model name.
   - Without keys: `"ai": false, "database": false` and the site still works in
     archive-only / browser-bookmarks mode.
5. **Smoke check** one device flow on the live site: save a bookmark, reload
   `/saved`, remove it, ask one Researcher question.

## Rollback

### Application rollback (fast)

1. Vercel → Project → Deployments.
2. Find the last known-good production deployment.
3. Use **Instant Rollback** (or promote that deployment).
4. Re-check `/api/status`.

Database migrations are forward-compatible with the previous app version, so
rolling back the code does not need a database rollback. Do not revert schema
changes on a live database unless you have a verified backup.

### Environment variable rollback

If a new env value causes failures, restore the previous value in Vercel and
redeploy. Bounded variables fall back to safe defaults when invalid; out-of-range
values are clamped.

## Backup and recovery

- Backups, restore steps and verification queries are in
  [`docs/DATABASE.md`](./DATABASE.md).
- Recovery after a database restore: browsers whose tokens were issued after the
  backup get `401`, rotate/register a new identity automatically, and push their
  local bookmarks again. Server-side history between the backup time and the
  incident is lost.
- If `SUPABASE_SERVICE_ROLE_KEY` leaks: rotate the key in Supabase, update Vercel,
  redeploy. Existing device tokens are separate random values and stay valid.
  Review logs and database rows.
- If `GROQ_API_KEY` leaks: revoke it in the Groq console, create a new key,
  update Vercel, redeploy.
- If a device token leaks: call `DELETE /api/device` with that token (erases its
  saved data and revokes both current and grace tokens), or revoke the device in
  SQL with `select public.revoke_device('<device_id>');`.

## Degraded modes

The app is built to keep working when an external service fails.

| Failure | What the user sees | What the server does |
| --- | --- | --- |
| Groq key missing | Archive-only answers with facts, sources and links | Skips the AI call |
| Groq timeout, 5xx or 429 | Archive-only answer | Retries transient errors (`AI_MAX_ATTEMPTS`), times out at `AI_TIMEOUT_MS`, logs `ai_unavailable`, falls back to the archive answer |
| AI output fails grounding check | Archive-only answer | Number/name/URL/prompt-marker guard rejects rewritten text not present in archive context; logs `ai_output_rejected` |
| Supabase missing | Bookmarks stay in the browser; saved banner explains sync is off; device registration returns 503 | No database call |
| Supabase down or slow | Saved reading sync pauses; browser keeps local bookmarks; device/rotate/revoke return 503; `/api/status` shows `databaseOk: false` | DB calls time out at `DB_TIMEOUT_MS`; reads retry once; route logs show `request_complete` with 5xx/4xx status; rate limiting falls back to the in-memory limiter and logs `rate_limit_fallback` (approximate per instance) |
| Database rate-limit call fails | Requests still limited per instance | In-memory fallback for the same rule |
| Research daily quota check or token lookup fails | Grounded archive answer only; no AI rewrite and no saved history for that request | Fails safe: skips the AI call and the save, logs `research_daily_limit_check_failed` or `auth_unavailable_anonymous_answer` with `degraded: "archive-only"` |
| Vercel function crash | Safe JSON 500 with a request id, no stack trace | Error reported to logs and optional webhook |

Rate limiting uses the shared Postgres table when the database is on, so limits
hold across all serverless instances. The in-memory fallback is degraded and
approximate; restore the database to get global limits back.

## Logging and error monitoring

- Every API request is wrapped by `withObservability` (`api/_lib/observability.ts`).
  It adds an `x-request-id` response header and writes one JSON line per request:

  ```json
  {"ts":"2026-01-01T00:00:00.000Z","level":"info","event":"request_complete","requestId":"...","route":"research","method":"POST","status":200,"durationMs":42}
  ```

- Log lines are JSON, one per line, so Vercel log drains or any log collector can
  parse them. `LOG_LEVEL` filters output; set `silent` in local tests only.
- Fields whose names look sensitive (`token`, `authorization`, `secret`,
  `question`, `title`, etc.) are replaced with `[redacted]`. Strings that look
  like bearer tokens or API keys are scrubbed too.
- Unhandled errors log `error_reported` with name and message, and return a safe
  500 with the request id.
- **Optional webhook:** set `ERROR_REPORT_WEBHOOK_URL` to a receiver (for example
  a Slack workflow relay, a Sentry-compatible endpoint or your own collector).
  The server POSTs a JSON body with `service`, `timestamp`, `errorName`,
  `message`, `stack` (first 2000 chars) and redacted request fields, with a 2 s
  timeout. Webhook failures log `error_webhook_failed` and do not break the
  request.
- **Suggested alerts** (from Vercel logs / webhook):
  - Any `level: "error"` event or HTTP 5xx rate above baseline.
  - Repeated `ai_unavailable` or `ai_output_rejected`.
  - Repeated `ai_rewrite_threw`, `research_save_failed` or `auth_unavailable_anonymous_answer`.
  - Repeated `rate_limit_fallback` (means the shared limiter is down).
  - Repeated `request_complete` with status 503 on `device`/`bookmarks` (database
    outage).

## Timeouts and retries

| Call | Timeout | Retries | Notes |
| --- | --- | --- | --- |
| AI provider | `AI_TIMEOUT_MS` (default 20 s, max 28 s) | `AI_MAX_ATTEMPTS` (default 2, max 3) on network error, timeout, 408, 429, 5xx | Linear backoff `AI_RETRY_DELAY_MS × attempt`; function max duration is 30 s |
| Supabase reads | `DB_TIMEOUT_MS` (default 5 s, max 30 s) | One retry after `DB_RETRY_DELAY_MS` (default 150 ms) | Only reads and device lookup retry; writes do not retry automatically to avoid duplicates |
| Supabase writes | `DB_TIMEOUT_MS` | None | Errors return safe 503/500 through the route wrapper |
| Error webhook | 2 s | None | Failure only logs a warning |

## AI evaluation

The deterministic archive evaluation runs with the normal test suite:

```bash
npm run eval:ai
```

It scores 18 questions (including 5 prompt-injection attempts) on factual pass
rate, source attribution and unsupported claims. No key is needed.

The live AI evaluation is skipped unless explicitly enabled:

```bash
RUN_AI_EVAL=true GROQ_API_KEY=... npm run eval:ai
```

Run it after changing the AI model, prompt or grounding validator. Read the
`EVAL_RESULTS` line in the output. If factual pass rate or unsupported claims get
worse, roll back the prompt/model.

## Routine maintenance

- Weekly: review Dependabot pull requests, CI and `npm audit` results; check
  `/api/status` in production.
- Monthly: check Vercel logs for error patterns, review device/bookmark growth,
  and consider running `select public.purge_inactive_devices(180);` after a
  backup.
- Before every migration: manual `pg_dump` or confirmed automatic backup.
