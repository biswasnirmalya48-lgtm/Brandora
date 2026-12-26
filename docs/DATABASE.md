# Database guide

Brandora uses one Supabase Postgres project for:

- `devices` — anonymous device identities, hashed tokens, expiry, rotation and revocation state.
- `bookmarks` — saved items per device.
- `research_queries` — saved question history per device.
- `rate_limits` — fixed-window counters shared by all serverless instances.

Only the serverless functions use these tables. They connect with
`SUPABASE_SERVICE_ROLE_KEY`; the browser never talks to Supabase directly. The old
`SUPABASE_ANON_KEY` fallback is removed and is not supported.

## Migrations

Migrations are forward-only and idempotent. Apply them in file-name order.

| Order | File | What it does |
| --- | --- | --- |
| 1 | `supabase/migrations/0001_baseline.sql` | Creates `devices`, `bookmarks`, `research_queries`, indexes, RLS and grants. Safe on an existing database. |
| 2 | `supabase/migrations/0002_device_token_lifecycle.sql` | Adds `token_expires_at`, `previous_token_hash`, `previous_token_expires_at`, `rotated_at`, `revoked_at`, `last_seen_at`. Creates `rotate_device_token`, `revoke_device` and `purge_inactive_devices`. Gives existing devices a 30-day expiry from `created_at`. |
| 3 | `supabase/migrations/0003_distributed_rate_limits.sql` | Creates `rate_limits` and the atomic `check_rate_limit` function. |
| 4 | `supabase/migrations/0004_atomic_research_quota.sql` | Adds a per-device advisory lock and a `BEFORE INSERT` trigger so the 24-hour research quota cannot be bypassed by concurrent requests. |

`supabase/schema.sql` is the concatenation of `0001` through `0004`, for a fresh
project that installs everything in one step.

### Before you migrate

1. **Take a backup** (see below). Do not run migrations on production without a
   recent backup.
2. Check which objects already exist in the SQL Editor:

   ```sql
   select table_name from information_schema.tables
   where table_schema = 'public'
   order by table_name;

   select proname from pg_proc
   where pronamespace = 'public'::regnamespace
   order by proname;
   ```

3. Apply the migrations that are missing, in order.

### How to apply (Supabase Dashboard)

1. Open the project at <https://supabase.com/dashboard>.
2. Go to **SQL Editor → New query**.
3. Paste `supabase/migrations/0001_baseline.sql`, then press **Run**.
4. Repeat for `0002_device_token_lifecycle.sql`,
   `0003_distributed_rate_limits.sql` and `0004_atomic_research_quota.sql`.
5. For a brand-new project you can instead paste the whole `supabase/schema.sql`
   once.

The Supabase CLI is not configured in this repo yet. Do not use
`supabase db reset` or any destructive command on the production project.

### Verify the upgrade

```sql
-- New device columns
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'devices'
order by ordinal_position;

-- Functions that must exist
select proname from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in (
    'rotate_device_token',
    'revoke_device',
    'purge_inactive_devices',
    'check_rate_limit',
    'enforce_research_quota'
  )
order by proname;

-- All devices must have an expiry
select count(*) as devices_without_expiry
from public.devices
where token_expires_at is null;
-- expected: 0

-- Rate limit table must be private
select relname, relrowsecurity
from pg_class
where relname in ('devices', 'bookmarks', 'research_queries', 'rate_limits');
-- expected: relrowsecurity = true for all four rows
```

Then deploy the application code and check `GET /api/status`. With Supabase
configured it must show `"database": true` and `"databaseOk": true`.

### Rollback notes

- The schema is **forward-compatible**: the previous app version still works
  after `0002` and `0003` (it ignores the new columns, table and functions).
  If needed, roll back the app in Vercel first (see `docs/OPERATIONS.md`) and
  leave the schema in place.
- Database changes are not auto-reverted. To remove them, restore the backup or
  run explicit SQL after a backup. Dropping `rate_limits`, `rotate_device_token`,
  `revoke_device`, `purge_inactive_devices` or the token columns breaks the new
  app version and logs out devices that only have a hashed current token.
- Never restore a backup over a live database without stopping writes (or
  accepting data loss).

## Backup and restore

### Automatic backups (Supabase)

- Paid plans include daily backups and point-in-time recovery (PITR). Enable PITR
  in **Project Settings → Database → Backups** if you need restore to a minute.
- Free projects have no automatic backups. Take a manual dump before every
  migration and on a regular schedule.

### Manual logical backup

Use the connection string from **Project Settings → Database → Connection
string** and keep it out of shell history and commits.

```bash
# Backup (custom format, compressed)
pg_dump "$SUPABASE_DB_URL" \
  --format=custom --no-owner --no-privileges \
  --file="brandora-backup-$(date +%Y%m%d-%H%M%S).dump"

# Restore into a NEW Supabase project or an empty database
pg_restore --no-owner --no-privileges --dbname "$RESTORE_DB_URL" brandora-backup-YYYYMMDD-HHMMSS.dump
```

`pg_dump` must be version 15 or newer (check `pg_dump --version`). Store backups
encrypted, outside the repository, and limit access.

Restore drill (recommended once before launch):

1. Create a free Supabase test project.
2. Restore the latest dump into it.
3. Point a local `.env` at the test project.
4. Check `GET /api/status`, create a device, save a bookmark, and run a saved
   reading round trip.

### Restore procedure for production

1. Stop traffic or accept a short write gap (Vercel rollback or maintenance).
2. Choose a backup or PITR timestamp just before the incident.
3. Restore with the Supabase dashboard restore option, or `pg_restore` into a
   new project.
4. If you restored into a new project, update `SUPABASE_URL` and
   `SUPABASE_SERVICE_ROLE_KEY` in Vercel and redeploy.
5. Run the verification queries above and `GET /api/status`.
6. After a restore, device tokens that were issued after the backup timestamp
   stop working. The browser automatically registers a new identity and pushes
   its local bookmarks again.

## Maintenance

- **Purge inactive devices** after a backup:

  ```sql
  select public.purge_inactive_devices(180);
  ```

  It removes devices that were revoked or expired more than 180 days ago, plus
  their bookmarks and research history. The minimum kept window is 30 days. Run
  it by hand in the SQL Editor or from a scheduled job (for example `pg_cron`).
- **Rate-limit table:** each check has a 1% chance to delete rows older than one
  day. If the table grows, delete old rows by hand:

  ```sql
  delete from public.rate_limits where window_start < now() - interval '1 day';
  ```

- **Expired tokens** are rejected by the API; no cleanup is required for
  correctness. `purge_inactive_devices` only removes old rows.

## Access control

- Row level security is on for all four tables.
- `anon` and `authenticated` have no table or function access.
- `service_role` has table access and execute rights on the SQL functions.
- All functions set `search_path = public` and are `SECURITY DEFINER`.
- Device tokens are stored as SHA-256 hashes only. A database leak does not
  expose usable bearer tokens, but it does expose saved bookmarks and questions.
