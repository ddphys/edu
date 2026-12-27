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
# Keep the chosen file out of rotation, then save the current database
copy=$(mktemp)
trap 'rm -f "$copy"' EXIT
cp "$file" "$copy"
docker compose run --rm -e KEEP=1000 --entrypoint sh backup /backup.sh
# Load into a new database first: a damaged file must not leave the site without data
docker compose exec -T db dropdb -U edu --if-exists --force edu_restore
docker compose exec -T db createdb -U edu edu_restore
docker compose exec -T db pg_restore -U edu -d edu_restore --no-owner --exit-on-error < "$copy"
docker compose stop app
docker compose exec -T db dropdb -U edu --force edu
docker compose exec -T db psql -U edu -d postgres -v ON_ERROR_STOP=1 -qc 'ALTER DATABASE edu_restore RENAME TO edu'
docker compose up -d --wait app
echo "Restored from $file"
