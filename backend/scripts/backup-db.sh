#!/usr/bin/env bash
# Daily PostgreSQL backup with retention (production plan P0-19).
#
# Usage (cron on the host, daily at 02:00):
#   0 2 * * * /path/to/backend/scripts/backup-db.sh >> /var/log/ecobserve-backup.log 2>&1
#
# Environment:
#   BACKUP_DIR        where dumps are written (default /var/backups/ecobserve)
#   RETENTION_DAYS    how long to keep dumps (default 30)
#   DB_CONTAINER      docker container name (default ecobserve-db); set empty to use local pg_dump
#   DB_NAME, DB_USER  database and user (default ecobserve / postgres)
#   BACKUP_S3_URI     optional, e.g. s3://my-bucket/ecobserve (requires aws cli) for off-site copies
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/ecobserve}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
DB_CONTAINER="${DB_CONTAINER-ecobserve-db}"
DB_NAME="${DB_NAME:-ecobserve}"
DB_USER="${DB_USER:-postgres}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="${BACKUP_DIR}/${DB_NAME}-${STAMP}.dump"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

echo "[$(date -u)] Backing up ${DB_NAME} to ${FILE}"
if [ -n "$DB_CONTAINER" ]; then
  docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc > "$FILE"
else
  pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc > "$FILE"
fi
chmod 600 "$FILE"

# A dump that pg_restore cannot list is useless; fail loudly.
if [ -n "$DB_CONTAINER" ]; then
  docker exec -i "$DB_CONTAINER" pg_restore --list < "$FILE" > /dev/null
else
  pg_restore --list "$FILE" > /dev/null
fi
echo "[$(date -u)] Backup OK ($(du -h "$FILE" | cut -f1))"

if [ -n "${BACKUP_S3_URI:-}" ]; then
  aws s3 cp "$FILE" "${BACKUP_S3_URI}/" --only-show-errors
  echo "[$(date -u)] Copied off-site to ${BACKUP_S3_URI}"
fi

find "$BACKUP_DIR" -name "${DB_NAME}-*.dump" -mtime +"$RETENTION_DAYS" -delete
echo "[$(date -u)] Removed backups older than ${RETENTION_DAYS} days"

# Restore test (run quarterly, into a scratch database, never into production):
#   docker exec ecobserve-db createdb -U postgres restore_test
#   docker exec -i ecobserve-db pg_restore -U postgres -d restore_test < <dump file>
#   docker exec ecobserve-db psql -U postgres -d restore_test -c 'SELECT COUNT(*) FROM events;'
#   docker exec ecobserve-db dropdb -U postgres restore_test
