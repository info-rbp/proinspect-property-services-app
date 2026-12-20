# Development Environment

## Required versions

The repository pins Node.js `22.22.0` in `.node-version` and `.mise.toml`, pnpm `10.17.1` in `.mise.toml` and `package.json`, and requires Node.js `>=22.22.0 <23`. The Google Cloud foundation workflow and Node proof image use the same Node release.

## Install and activate the toolchain

Install mise using the instructions for your operating system at <https://mise.jdx.dev/getting-started.html>. From the repository root, install the pinned runtimes and activate mise in the current Bash session:

```bash
git switch integration/master-application-consolidation
mise install
eval "$(mise activate bash)"
node --version
pnpm --version
```

Expected versions are `v22.22.0` and `10.17.1`. To activate mise automatically in future Bash sessions, add `eval "$(mise activate bash)"` to `~/.bashrc` once, then open a new terminal. Do not uninstall a system Node.js version used by other projects.

For the already-provisioned temporary agent toolchain only, activate it with:

```bash
export PATH="/tmp/proinspect-toolchain/node_modules/.bin:$PATH"
```

That temporary path is not a workspace-persistent installation; use mise for workspace restarts and regular development.

## Install dependencies and run the applications

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
pnpm test:schema
pnpm dev
```

The platform runs at `http://127.0.0.1:5173/`. Start the public marketing application separately with `pnpm dev:marketing`; it runs at `http://127.0.0.1:5174/`.

## Isolated PostgreSQL 17 tests

Docker Compose is not required. The following test-only container has no mounted volume, binds only to loopback, and uses synthetic credentials and fixtures. It must not be pointed at production or any shared database.

Start PostgreSQL 17:

```bash
docker run --rm --detach \
  --name proinspect-postgres17-stage1 \
  --publish 127.0.0.1:54329:5432 \
  --env POSTGRES_USER=postgres \
  --env POSTGRES_PASSWORD=synthetic-local-only \
  --env POSTGRES_DB=proinspect_spike \
  --env POSTGRES_INITDB_ARGS='--locale=C --encoding=UTF8' \
  --health-cmd='pg_isready -U postgres -d proinspect_spike' \
  --health-interval=2s --health-timeout=3s --health-retries=20 \
  postgres:17
```

Wait for readiness and verify the server:

```bash
docker exec proinspect-postgres17-stage1 pg_isready -U postgres -d proinspect_spike
docker exec proinspect-postgres17-stage1 psql -U postgres -d proinspect_spike -Atc 'SELECT version()'
```

Run the PostgreSQL transaction tests against the isolated database:

```bash
SPIKE_DATABASE_URL='postgresql://postgres:synthetic-local-only@127.0.0.1:54329/proinspect_spike' \
  node --test tests/migration/postgres.test.mjs
```

For the foundation parity suite, create its explicitly allow-listed disposable database:

```bash
docker exec proinspect-postgres17-stage1 createdb -U postgres \
  --template=template0 --locale=C --encoding=UTF8 proinspect_phase2_verify
PHASE2_DATABASE_URL='postgresql://postgres:synthetic-local-only@127.0.0.1:54329/proinspect_phase2_verify' \
  node --test tests/migration/phase2.test.mjs
```

The phase-2 test requires the Node adapter artifacts first:

```bash
PROINSPECT_RUNTIME=node-proof pnpm --dir apps/platform exec react-router build
node scripts/migration/build-domain.mjs
```

When finished, stop the container. `--rm` removes it and its database files:

```bash
docker stop proinspect-postgres17-stage1
```

On a host with PostgreSQL server tools installed, `python3 scripts/migration/postgres-local.py` runs the disposable loopback-cluster transaction suite without Docker. Its `--full` option additionally invokes the complete application/schema migration coverage.

## Current verification and known blockers

- `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm build`, `pnpm test`, and `pnpm test:schema` pass in the isolated Node 22/pnpm 10 environment.
- PostgreSQL 17 transaction tests pass against the disposable loopback container. The migration runner applies `0001_platform.sql`, records its checksum, returns no work on a second invocation, and rolls back a synthetic transaction.
- `tests/migration/phase2.test.mjs` currently fails before its tests run because the generated Worker server bundle imports `cloudflare:workers`, which Node's default ESM loader cannot load. `tests/migration/node-proof.test.mjs` also cannot complete against that bundle.
- `python3 scripts/migration/postgres-schema.py --check` reports that `database/postgres/migrations/0001_platform.sql` differs from the generated source. Do not regenerate or rewrite the checked-in baseline as part of environment setup; resolve that schema reconciliation separately.
- PostgreSQL migrations 0063–0067 remain outstanding as recorded in `DATABASE_RECONCILIATION.md`. Do not activate commercial seed data or alter applied migration history.
- The temporary test container is not a persistent service. Recreate it with the commands above after a workspace restart.

## Troubleshooting and restart recovery

- If Node reports v26 or pnpm is missing, verify that mise is installed, run `mise install`, and activate it in the current shell. Use `mise current` to see which configuration is active.
- If the temporary agent toolchain path no longer exists after a workspace restart, use mise; do not install competing global pnpm versions.
- The Vite inspector uses port 9229 in both apps. Start platform and marketing separately, or stop the first server before starting the other.
- If PostgreSQL is not healthy, inspect `docker ps -a` and container logs. The test container has no mounted volume; stopping it removes all data. Recreate only the two disposable test databases using the commands above.
- The PostgreSQL phase-2 test currently stops at Node's unsupported `cloudflare:` module import. The schema generator check currently reports a checked-in baseline mismatch; neither issue is repaired by changing the test database.
