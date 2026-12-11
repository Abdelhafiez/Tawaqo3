#!/usr/bin/env bash
# Deploy or update the API on the VM: pull, build, migrate, restart. Run from anywhere in the repo:
#   bash deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f deploy/.env ] || { echo "deploy/.env is missing: copy deploy/.env.example and fill it in"; exit 1; }

git pull --ff-only
compose="docker compose -f deploy/compose.yml"
$compose build api migrate
$compose run --rm migrate
$compose up -d --remove-orphans
docker image prune -f >/dev/null

$compose ps
echo "Health: curl https://\$API_DOMAIN/api/v1/health"
