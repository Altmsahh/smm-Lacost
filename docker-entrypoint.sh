#!/bin/sh
set -e

if [ "${AUTO_DB_PUSH:-false}" = "true" ]; then
  echo "[entrypoint] Syncing Prisma schema with database..."
  prisma db push --skip-generate
  echo "[entrypoint] Prisma schema synced."
fi

exec node server.js
