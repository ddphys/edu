#!/bin/sh
# New version of the site and courses from GitHub: a backup first, then rebuild.
set -eu
cd "$(dirname "$0")/.."
docker compose run --rm --entrypoint sh backup /backup.sh
git pull --ff-only
docker compose up -d --build --wait
