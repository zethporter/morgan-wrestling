#!/usr/bin/env bash
# Manage the local development databases defined in docker-compose.yml.
#
#   scripts/db-local.sh up       start the databases and apply migrations
#   scripts/db-local.sh down     stop them (data is kept)
#   scripts/db-local.sh reset    stop them and DELETE their data
#   scripts/db-local.sh migrate  apply migrations to the running databases
#
# Migrations are only ever run against these loopback URLs, set explicitly:
# `packages/*/.env` may point at the real database, and drizzle-kit would use
# it otherwise.
set -euo pipefail

cd "$(dirname "$0")/.."

APP_URL=http://127.0.0.1:8080
AUTH_URL=http://127.0.0.1:8081

if command -v podman >/dev/null 2>&1; then
	compose=(podman compose)
	# `podman compose` hands off to the docker-compose plugin, which talks to
	# Podman's API socket. It is socket-activated and off by default.
	if [ ! -S "${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/podman/podman.sock" ]; then
		systemctl --user start podman.socket
	fi
elif command -v docker >/dev/null 2>&1; then
	compose=(docker compose)
else
	echo 'Neither podman nor docker is installed.' >&2
	exit 1
fi

wait_for() {
	local url=$1
	for _ in $(seq 1 40); do
		if curl -fsS "$url/health" >/dev/null 2>&1; then return 0; fi
		sleep 0.5
	done
	echo "Timed out waiting for $url" >&2
	return 1
}

migrate() {
	wait_for "$APP_URL"
	wait_for "$AUTH_URL"
	(cd packages/db && TURSO_CONNECTION_URL=$APP_URL TURSO_TOKEN= bun --bun drizzle-kit migrate)
	(cd packages/auth && TURSO_BETTER_AUTH_CONNECTION_URL=$AUTH_URL TURSO_BETTER_AUTH_TOKEN= bun --bun drizzle-kit migrate)
}

case "${1:-}" in
up)
	"${compose[@]}" up -d
	migrate
	echo "App DB:  $APP_URL"
	echo "Auth DB: $AUTH_URL"
	;;
down) "${compose[@]}" down ;;
reset)
	"${compose[@]}" down --volumes
	;;
migrate) migrate ;;
*)
	echo "Usage: $0 {up|down|reset|migrate}" >&2
	exit 1
	;;
esac
