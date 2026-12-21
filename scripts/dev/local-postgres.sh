#!/usr/bin/env bash
# Local PostgreSQL housekeeping for the Node application mode.
#
# Usage: scripts/dev/local-postgres.sh <start|stop|status|psql|clear-rate-limits>
#
# The cluster lives under .tmp/ (gitignored) and is only for synthetic demo data.
set -euo pipefail

repo_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
data_dir="${LOCAL_PG_DATA:-$repo_root/.tmp/local-postgres-app/data}"
log_file="${LOCAL_PG_LOG:-$repo_root/.tmp/local-postgres-app/server.log}"
port="${LOCAL_PG_PORT:-55432}"
database="${LOCAL_PG_DATABASE:-proinspect_local}"
user="${LOCAL_PG_USER:-$(whoami)}"
url="postgresql://$user@127.0.0.1:$port/$database"

if ! pg_bin="${PG_BIN:-$(dirname -- "$(command -v pg_ctl 2>/dev/null || true)")}"; then
  pg_bin=""
fi
if [[ -z "$pg_bin" || ! -x "$pg_bin/pg_ctl" ]]; then
  for candidate in /opt/homebrew/opt/postgresql@18/bin /opt/homebrew/opt/postgresql@17/bin /usr/lib/postgresql/18/bin /usr/lib/postgresql/17/bin; do
    if [[ -x "$candidate/pg_ctl" ]]; then pg_bin="$candidate"; break; fi
  done
fi
if [[ -z "${pg_bin:-}" || ! -x "$pg_bin/pg_ctl" ]]; then
  printf 'PostgreSQL server tools not found. Set PG_BIN to the directory containing pg_ctl.\n' >&2
  exit 2
fi

command="${1:-status}"
case "$command" in
  start)
    if [[ ! -f "$data_dir/PG_VERSION" ]]; then
      mkdir -p "$(dirname -- "$data_dir")"
      "$pg_bin/initdb" -D "$data_dir" -U "$user" --auth=trust >/dev/null
    fi
    if "$pg_bin/pg_ctl" -D "$data_dir" status >/dev/null 2>&1; then
      printf 'Local PostgreSQL is already running on port %s.\n' "$port"
    else
      mkdir -p "$(dirname -- "$log_file")"
      "$pg_bin/pg_ctl" -D "$data_dir" -l "$log_file" -o "-p $port -h 127.0.0.1" start >/dev/null
      printf 'Started local PostgreSQL on 127.0.0.1:%s.\n' "$port"
    fi
    if ! "$pg_bin/psql" -h 127.0.0.1 -p "$port" -U "$user" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$database'" | grep -q 1; then
      "$pg_bin/createdb" -h 127.0.0.1 -p "$port" -U "$user" "$database"
      printf 'Created database %s.\n' "$database"
    fi
    printf 'Connection: %s\n' "$url"
    ;;
  stop)
    "$pg_bin/pg_ctl" -D "$data_dir" stop -m fast
    ;;
  status)
    "$pg_bin/pg_ctl" -D "$data_dir" status
    ;;
  psql)
    exec "$pg_bin/psql" "$url"
    ;;
  clear-rate-limits)
    # Automated sign-in tests can trip the built-in limiter; clear only synthetic local rows.
    "$pg_bin/psql" "$url" -c 'DELETE FROM auth_rate_limits;'
    ;;
  *)
    printf 'Usage: %s <start|stop|status|psql|clear-rate-limits>\n' "$0" >&2
    exit 2
    ;;
esac
