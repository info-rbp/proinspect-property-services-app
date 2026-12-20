# Development Environment

Updated: 20 December 2026

## Supported toolchain and current workspace

The repository pins Node.js `22.22.0` in `.node-version` and `.mise.toml`, pnpm `10.17.1` in `.mise.toml` and `package.json`, and requires Node.js `>=22.22.0 <23`. CI uses the Node version file and pnpm's package-manager declaration.

This session runs in a remote Ubuntu 24.04.5 x86_64 workspace using Bash at `/workspaces/proinspect-property-services-app/info-rbp/proinspect-property-services-app`. The system Node is `v26.13.1`; system pnpm and Corepack are unavailable. A verified isolated toolchain is available at `/tmp/proinspect-toolchain/node_modules/.bin` and provides Node `v22.22.0` and pnpm `10.17.1`. That temporary path does not survive workspace recreation and is not shared with a separate local VS Code terminal. No system-level installation was made.

For regular persistent development, install mise using the instructions for your OS at <https://mise.jdx.dev/getting-started.html>, then from the repository root:

```bash
git switch integration/master-application-consolidation
mise install
eval "$(mise activate bash)"
node --version
pnpm --version
```

For this remote agent session only, activate the existing verified toolchain:

```bash
export PATH="/tmp/proinspect-toolchain/node_modules/.bin:$PATH"
node --version
pnpm --version
```

Expected output is Node `v22.22.0` and pnpm `10.17.1`. Do not uninstall a system Node version used by other projects or install a competing global pnpm.

## Install, build and test

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
pnpm test:schema
```

The platform build creates the standard React Router application and Google Node domain bundle. `pnpm dev` serves the platform at `http://127.0.0.1:5173/`; `pnpm dev:marketing` separately serves marketing at `http://127.0.0.1:5174/`.

## Disposable PostgreSQL 17 verification

Docker 29.1.3 is available in the current workspace. Docker Compose and host `psql` are not installed; use the isolated PostgreSQL 17 container and its own client. The container has no mounted volume, binds only to loopback and uses synthetic credentials/data. Never point it at production or a shared database.

Start the local-only server:

```bash
docker run --rm --detach \
  --name proinspect-gcp-postgres17 \
  --publish 127.0.0.1:54329:5432 \
  --env POSTGRES_USER=postgres \
  --env POSTGRES_PASSWORD=synthetic-local-only \
  --env POSTGRES_DB=proinspect_phase2_verify \
  --env POSTGRES_INITDB_ARGS='--locale=C --encoding=UTF8' \
  --health-cmd='pg_isready -U postgres -d proinspect_phase2_verify' \
  --health-interval=2s --health-timeout=3s --health-retries=20 \
  postgres:17
```

Wait for health and confirm the server version:

```bash
docker exec proinspect-gcp-postgres17 pg_isready -U postgres -d proinspect_phase2_verify
docker exec proinspect-gcp-postgres17 psql -U postgres -d proinspect_phase2_verify -Atc 'SELECT version()'
```

Build the Node artifacts, then verify both immutable migration inputs and the complete PostgreSQL adapter/schema parity:

```bash
pnpm --filter @proinspect/platform build
python3 scripts/migration/postgres-schema.py --check
python3 scripts/migration/postgres-schema.py --check-forward
PHASE2_DATABASE_URL='postgresql://postgres:synthetic-local-only@127.0.0.1:54329/proinspect_phase2_verify' \
  node --test tests/migration/phase2.test.mjs
```

The phase-2 test requires an allow-listed disposable database name and may be rerun after a successful complete run. To recreate it after an interrupted run, confirm the container name and explicitly recreate only that test database:

```bash
docker exec proinspect-gcp-postgres17 dropdb -U postgres --if-exists proinspect_phase2_verify
docker exec proinspect-gcp-postgres17 createdb -U postgres --template=template0 --locale=C --encoding=UTF8 proinspect_phase2_verify
```

The transaction suite creates its own schema and must use a fresh database for every run:

```bash
docker exec proinspect-gcp-postgres17 createdb -U postgres --template=template0 --locale=C --encoding=UTF8 proinspect_spike_stage1
SPIKE_DATABASE_URL='postgresql://postgres:synthetic-local-only@127.0.0.1:54329/proinspect_spike_stage1' \
  node --test tests/migration/postgres.test.mjs
```

The suite creates only synthetic booking/finance test data. After use, stop the named container; `--rm` removes its database files:

```bash
docker stop proinspect-gcp-postgres17
```

## Verified status and remaining gate

- Frozen pnpm install, typecheck, full application build, Node tests and schema tests passed during Stage 1 verification.
- Generated Google Node bundles parse and contain no `cloudflare:` imports.
- PostgreSQL 17 phase-2 verification passes all nine tests, including 1,814 application queries, SQLite/PostgreSQL parity fixtures, the Node adapter and a signed synthetic booking/payment journey.
- PostgreSQL transaction tests exercise booking concurrency, rollback, idempotency, cancellation and settlement. Use a fresh database for each run because the suite creates its schema.
- `postgres-schema.py --check` verifies the immutable D1-0062 PostgreSQL baseline. `--check-forward` verifies PostgreSQL migrations 0002–0006 against source D1 migrations 0063–0067. Candidate commercial pricing seeds remain inactive.
- The compatible toolchain in this agent workspace is still temporary. A persistent mise installation or equivalent workspace provisioning is required before Stage 1 can be approved.
- Google Cloud resources are not provisioned. Live payments, production data migration, customer communication and Cloudflare service decommissioning are not authorized. The current Turnstile-compatible bot-protection replacement remains an open production-readiness decision.

## Troubleshooting and restart recovery

- If Node reports v26 or pnpm is missing, verify `mise install` and `mise activate bash`; in this remote session only, prepend the temporary toolchain path above.
- If the temporary toolchain path is absent after a workspace restart, use mise or the CI-provided toolchain; do not install competing global runtimes.
- If PostgreSQL is unhealthy, inspect `docker ps -a` and `docker logs proinspect-gcp-postgres17`. The test container has no mounted volume; recreate only the explicitly named disposable databases.
- The platform and marketing Vite inspector both use port 9229. Start their development servers separately.
- Wrangler configuration and Worker-based tests are historical references. Do not run legacy deployment workflows or use them as a Stage 1 acceptance gate.
