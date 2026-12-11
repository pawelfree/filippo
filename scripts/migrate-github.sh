#!/usr/bin/env bash
set -euo pipefail

if [[ ! "${PRODUCTION_DATABASE_HOST:-}" =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]]; then
  printf 'Brak lub niepoprawny host produkcyjnej bazy.\n' >&2; exit 1
fi

if [[ -z "${DATABASE_URL_UNPOOLED:-}" || "$DATABASE_URL_UNPOOLED" == *$'\n'* ]]; then
  printf 'Brak lub niepoprawny format sekretu migracji.\n' >&2; exit 1
fi
DATABASE_URL="$DATABASE_URL_UNPOOLED"
export DATABASE_URL DATABASE_URL_UNPOOLED
node scripts/check-deploy-databases.cjs
npm run db:migrate
