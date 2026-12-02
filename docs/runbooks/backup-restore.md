# Runbook — Backup and restore

## What is backed up

The PostgreSQL database (`netmekan`) via `pg_dump --format=custom`. Object
storage (SeaweedFS/S3) must be backed up separately in production (bucket
versioning or a storage sync job); this runbook covers the database.

## Nightly backup

Run on the host (or from cron):

```bash
cd /path/to/netmekan
./infra/scripts/backup.sh
```

- Writes `backups/netmekan-<UTC timestamp>.dump`.
- Keeps 7 days by default (`BACKUP_RETENTION_DAYS`).
- Fails if the dump is empty.
- Production should copy the dump off-site (restic/S3) and monitor the exit
  status. The local copy is not a backup if the disk dies.

## Restore drill (safe, non-destructive)

```bash
./infra/scripts/restore-drill.sh
# or a specific dump:
./infra/scripts/restore-drill.sh backups/netmekan-20261203T030000Z.dump
```

The script:

1. Drops/creates a throwaway database `netmekan_restore_check`.
2. Restores the dump with `pg_restore --no-owner --no-acl`.
3. Prints user/thread counts.
4. Drops the throwaway database.

A drill is successful only if the counts look plausible and the script exits 0.

## Full restore (production incident)

> This is destructive. Get owner approval first.

```bash
# 1. Put the site in maintenance mode / stop writes (Phase 8).
# 2. Take a safety dump of the current state.
./infra/scripts/backup.sh

# 3. Restore into the live database.
docker exec netmekan-postgres psql -U netmekan -d postgres \
  -c "DROP DATABASE netmekan WITH (FORCE);" \
  -c "CREATE DATABASE netmekan;"
cat backups/<file>.dump | docker exec -i netmekan-postgres \
  pg_restore -U netmekan -d netmekan --no-owner --no-acl

# 4. Run migrations (if the dump predates the current schema).
pnpm db:migrate:deploy  # Phase 8 command; adapt to the compose setup.

# 5. Smoke test: home, login, a thread, /readyz, /metrics.
```

After restoring, check:

- `pnpm --filter @netmekan/db migrate:status`
- outbox lag (`netmekan_outbox_unpublished`)
- worker logs for failed jobs
- object storage keys still match media rows

## RPO / RTO (targets, Phase 8)

- RPO (max data loss): 24 h until WAL archiving; then minutes.
- RTO (time to recover): under 2 h with a verified dump and a warm host.
