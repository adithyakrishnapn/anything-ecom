#!/usr/bin/env bash
# Automated PostgreSQL + SeaweedFS Backup Script (for cron / systemd timer)
set -euo pipefail

BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/baas}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
DATE_TAG="$(date +%Y%m%d_%H%M%S)"
DEST="${BACKUP_ROOT}/${DATE_TAG}"

mkdir -p "${DEST}"

echo "[$(date -Iseconds)] Starting PostgreSQL physical basebackup..."
docker exec baas-postgres pg_basebackup -U "${POSTGRES_USER:-postgres}" -D - -Ft -z -P > "${DEST}/pg_basebackup.tar.gz"

echo "[$(date -Iseconds)] Dumping platform_meta logical backup..."
docker exec baas-postgres pg_dump -U "${POSTGRES_USER:-postgres}" -Fc platform_meta > "${DEST}/platform_meta.dump"

echo "[$(date -Iseconds)] Pruning backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_ROOT}" -maxdepth 1 -type d -mtime +"${RETENTION_DAYS}" -exec rm -rf {} +

echo "[$(date -Iseconds)] Backup complete at ${DEST}"
