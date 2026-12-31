#!/usr/bin/env bash
# Runs the database migrations and access-rule tests on a throwaway local Postgres.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
db="upkeep_test_$$"
createdb "$db"
trap 'dropdb --if-exists "$db"' EXIT
run() { psql -v ON_ERROR_STOP=1 -q -o /dev/null -d "$db" -f "$1"; }
run supabase/tests/supabase_stub.sql
for f in supabase/migrations/*.sql; do run "$f"; done
run supabase/migrations/20261231000000_event_setup.sql # promises to be safe to run twice
run supabase/tests/rls_test.sql
run supabase/tests/event_setup_test.sql
echo "Database tests passed."
