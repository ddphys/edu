#!/bin/sh
# Replace the database with a dump:  ./deploy/restore.sh backups/edu-….dump
# The current database is saved first. Add -y to skip the question.
set -eu
cd "$(dirname "$0")/.."
yes=no
if [ "${1:-}" = "-y" ]; then yes=yes; shift; fi
file=${1:?usage: restore.sh [-y] backups/file.dump}
[ -f "$file" ] || { echo "no file $file" >&2; exit 1; }
if [ "$yes" != yes ]; then
  printf 'Replace all data with %s? Type yes: ' "$file"
  read -r answer
  [ "$answer" = yes ] || exit 1
fi
# Keep the safety copy and the chosen file out of rotation
copy=$(mktemp)
cp "$file" "$copy"
docker compose run --rm -e KEEP=1000 --entrypoint sh backup /backup.sh
docker compose stop app
docker compose exec -T db dropdb -U edu --force edu
docker compose exec -T db createdb -U edu edu
docker compose exec -T db pg_restore -U edu -d edu --no-owner --exit-on-error < "$copy"
rm -f "$copy"
docker compose up -d --wait app
echo "Restored from $file"
