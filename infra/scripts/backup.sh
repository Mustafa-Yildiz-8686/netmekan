#!/usr/bin/env bash
# Nightly PostgreSQL backup. Run from anywhere; writes to backups/.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
CONTAINER="${PG_CONTAINER:-netmekan-postgres}"
DB_USER="${PG_USER:-netmekan}"
DB_NAME="${PG_DB:-netmekan}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="$BACKUP_DIR/netmekan-$STAMP.dump"

echo "Backing up $DB_NAME from $CONTAINER → $FILE"
docker exec "$CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" --format=custom --no-owner --no-acl > "$FILE"

if [ ! -s "$FILE" ]; then
  echo "Backup failed: file is empty" >&2
  exit 1
fi

find "$BACKUP_DIR" -name 'netmekan-*.dump' -type f -mtime "+$RETENTION_DAYS" -delete
echo "Backup complete: $(du -h "$FILE" | cut -f1)"
