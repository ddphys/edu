#!/bin/sh
# One dump of the whole database. A failed or unreadable dump never replaces a good one.
# Connection comes from PGHOST, PGUSER, PGPASSWORD, PGDATABASE.
set -eu
dir=${BACKUP_DIR:-/backups}
keep=${KEEP:-14}
mkdir -p "$dir"
name="$dir/edu-$(date +%Y-%m-%d_%H%M%S).dump"
umask 077
trap 'rm -f "$name.partial"' EXIT
pg_dump --format=custom --file="$name.partial"
pg_restore --list "$name.partial" >/dev/null
mv "$name.partial" "$name"
echo "backup: $name"
ls -1t "$dir"/edu-*.dump | tail -n +"$((keep + 1))" | xargs -r rm --
