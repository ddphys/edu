#!/bin/sh
# First start and every later start:  ./deploy/install.sh [domain]
# Needs Docker with Compose (Ubuntu: apt install -y docker.io docker-compose-v2).
set -eu
cd "$(dirname "$0")/.."

docker compose version >/dev/null 2>&1 || {
  echo "Docker Compose is not installed. Ubuntu: apt install -y docker.io docker-compose-v2" >&2
  exit 1
}

if [ ! -f .env ]; then
  password=$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')
  (umask 077; sed "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$password/" .env.example > .env)
  echo "Created server/.env with a new database password."
fi
if [ -n "${1:-}" ]; then
  sed -i "s/^SITE_ADDRESS=.*/SITE_ADDRESS=$1/" .env
fi

docker compose up -d --build --wait

echo
echo "The server is running. Create the teacher account (once):"
echo "  cd $(pwd) && docker compose exec app node server/src/cli.js user:create --login teacher"
echo "Sign in at <site address>/account"
