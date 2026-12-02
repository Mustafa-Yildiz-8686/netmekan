#!/usr/bin/env bash
# Restore the latest (or a given) dump into a throwaway database and verify it.
# This proves the backup is usable without touching the live database.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
CONTAINER="${PG_CONTAINER:-netmekan-postgres}"
DB_USER="${PG_USER:-netmekan}"
RESTORE_DB="${RESTORE_DB:-netmekan_restore_check}"
DUMP="${1:-$(ls -t "$ROOT"/backups/netmekan-*.dump 2>/dev/null | head -1)}"

if [ -z "${DUMP:-}" ] || [ ! -f "$DUMP" ]; then
  echo "No dump found. Run infra/scripts/backup.sh first." >&2
  exit 1
fi

echo "Restoring $DUMP into $RESTORE_DB"
docker exec "$CONTAINER" psql -U "$DB_USER" -d postgres -v ON_ERROR_STOP=1 \
  -c "DROP DATABASE IF EXISTS $RESTORE_DB WITH (FORCE);" \
  -c "CREATE DATABASE $RESTORE_DB;"
cat "$DUMP" | docker exec -i "$CONTAINER" pg_restore -U "$DB_USER" -d "$RESTORE_DB" --no-owner --no-acl

USERS=$(docker exec "$CONTAINER" psql -U "$DB_USER" -d "$RESTORE_DB" -tAc "select count(*) from users;")
THREADS=$(docker exec "$CONTAINER" psql -U "$DB_USER" -d "$RESTORE_DB" -tAc "select count(*) from threads;")
echo "Restore drill OK: users=$USERS threads=$THREADS"

docker exec "$CONTAINER" psql -U "$DB_USER" -d postgres -v ON_ERROR_STOP=1 \
  -c "DROP DATABASE $RESTORE_DB WITH (FORCE);"
echo "Throwaway database dropped."
