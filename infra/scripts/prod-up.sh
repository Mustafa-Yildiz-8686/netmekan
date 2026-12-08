#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
if [ ! -f .env.prod ]; then
  echo "Missing .env.prod. Copy .env.prod.example and fill secrets." >&2
  exit 1
fi
docker compose -f infra/compose/compose.prod.yml --env-file .env.prod up -d --build "$@"
echo "netmekan is starting: http://localhost:8080 (Caddy), http://localhost:9000 (Portainer)"
