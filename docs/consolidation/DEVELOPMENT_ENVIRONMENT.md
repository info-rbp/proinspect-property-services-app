# Development Environment

Updated: 20 December 2026

## Supported toolchain and current workspace

The repository pins Node.js `22.22.0` in `.node-version` and `.mise.toml`, pnpm `10.17.1` in `.mise.toml` and `package.json`, and requires Node.js `>=22.22.0 <23`. CI uses the Node version file and pnpm's package-manager declaration.

This session runs in a remote Ubuntu 24.04.5 x86_64 workspace using Bash at `/workspaces/proinspect-property-services-app/info-rbp/proinspect-property-services-app`. The system Node is `v26.13.1` with npm `11.20.0`; system pnpm, Corepack and mise are unavailable. The verified system Node is left untouched.

### Reproducible activation

From a fresh Bash shell at the repository root, source the repository bootstrap:

```bash
source scripts/dev/activate-toolchain.sh
node --version
pnpm --version
command -v node
command -v pnpm
```

The script checks `.node-version`, `.mise.toml` and `package.json` agree, then uses the host `npm` to install the exact `node@22.22.0`, `node-bin-setup@1.1.4` and `pnpm@10.17.1` packages into the user cache at `${XDG_CACHE_HOME:-$HOME/.cache}/proinspect/toolchains/node-22.22.0-pnpm-10.17.1`. It verifies both executable versions before adding that directory to the current shell's `PATH`. It makes no system/global installation and does not change project dependencies or the lockfile. If the cache is absent or mismatched, sourcing the script recreates it; npm registry access is required.

Verified paths in this workspace are `/root/.cache/proinspect/toolchains/node-22.22.0-pnpm-10.17.1/node_modules/.bin/node` and `/root/.cache/proinspect/toolchains/node-22.22.0-pnpm-10.17.1/node_modules/.bin/pnpm`; they report `v22.22.0` and `10.17.1`. The system Node remains `/usr/local/bin/node` (`v26.13.1`).

If npm reports that the platform-specific Node install script is blocked, the bootstrap fails with an explicit error; it never falls back to system Node 26. Use an approved mise installation instead if local npm policy disallows that script.

To test or use a separate toolchain location:

```bash
export PROINSPECT_TOOLCHAIN_DIR=/path/to/private/toolchain
source scripts/dev/activate-toolchain.sh
node --version
pnpm --version
```

The host can continue to use Node `v26.13.1`; only shells that source the bootstrap prefer the pinned user-local toolchain. mise remains supported as an alternative because its pins are aligned with the same repository versions. Do not uninstall a system Node version or install a competing global pnpm.

## Install, build and test

```bash
source scripts/dev/activate-toolchain.sh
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

## Stage 1 verification status

- From a fresh shell with no temporary toolchain path, the bootstrap recreated and activated Node `v22.22.0` and pnpm `10.17.1` in the user cache.
- Frozen pnpm install, `pnpm check` (handbook checks, typecheck, Node tests, schema tests and application builds) pass.
- Generated Google Node bundles parse and contain no `cloudflare:` imports.
- PostgreSQL 17 phase-2 verification passes all nine tests, including 1,814 application queries, SQLite/PostgreSQL parity fixtures, the Node adapter and a signed synthetic booking/payment journey.
- PostgreSQL transaction tests exercise booking concurrency, rollback, idempotency, cancellation and settlement. Use a fresh database for each run because the suite creates its schema.
- `postgres-schema.py --check` verifies the immutable D1-0062 PostgreSQL baseline. `--check-forward` verifies PostgreSQL migrations 0002–0006 against source D1 migrations 0063–0067. Candidate commercial pricing seeds remain inactive.
- Stage 1 development-environment criteria are complete; the toolchain is reproducible and self-recreating rather than dependent on `/tmp`.
- Google Cloud resources are not provisioned. Live payments, production data migration, customer communication and Cloudflare service decommissioning are not authorized. The current Turnstile-compatible bot-protection replacement remains an open production-readiness decision.
- No approved local secret-scanning executable or CI secret-scanning job was available. This is recorded as Stage 2 security work; no complete security assessment is claimed.

## Troubleshooting and restart recovery

- If Node reports v26 or pnpm is missing, source `scripts/dev/activate-toolchain.sh` again and check the reported executable paths.
- If toolchain recreation fails, confirm host `npm` is available and the npm registry is reachable. The bootstrap does not change the system runtime; alternatively install/activate mise using <https://mise.jdx.dev/getting-started.html>.
- If PostgreSQL is unhealthy, inspect `docker ps -a` and `docker logs proinspect-gcp-postgres17`. The test container has no mounted volume; recreate only the explicitly named disposable databases.
- The platform and marketing Vite inspector both use port 9229. Start their development servers separately.
- Wrangler configuration and Worker-based tests are historical references. Do not run legacy deployment workflows or use them as a Stage 1 acceptance gate.
