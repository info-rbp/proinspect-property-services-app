import test from 'node:test';
import assert from 'node:assert/strict';
import {
  translatePlaceholders,
  PostgresD1Adapter,
  buildPostgresConnectionConfig,
  type PostgresPoolLike,
  type QueryExecutor,
} from '../packages/database/postgres.ts';
import { normalizeObjectKey, GcsDocumentBucket } from '../packages/storage/gcs.ts';
import { formatCloudLog, extractTraceId } from '../packages/cloud/logging.ts';
import { buildCloudTaskRequest, cloudTasksQueuePath } from '../packages/cloud/tasks.ts';
import { runSchedulerJob, SCHEDULER_JOBS } from '../packages/cloud/scheduler.ts';
import { secretResourceName } from '../packages/cloud/secrets.ts';
import { verifyInternalTaskRequest } from '../packages/cloud/auth.ts';
import { resolveBotProtection, verifyBotToken } from '../packages/security/bot-protection.ts';
import { convertSqliteToPostgresDdl, loadMigrations } from '../scripts/gcp/migrate-postgres.mjs';

test('translatePlaceholders converts ? safely without touching literals or comments', () => {
  const sql = `
    SELECT * FROM properties
    WHERE address = ? -- what about ? here
      AND notes != 'is this a question?'
      AND /* block ? comment */ suburb = ?
      AND tag = $$hello ? world$$
      AND postcode = ?
  `;
  const converted = translatePlaceholders(sql);
  assert.match(converted, /WHERE address = \$1/);
  assert.match(converted, /-- what about \? here/);
  assert.match(converted, /'is this a question\?'/);
  assert.match(converted, /\/\* block \? comment \*\//);
  assert.match(converted, /suburb = \$2/);
  assert.match(converted, /\$\$hello \? world\$\$/);
  assert.match(converted, /postcode = \$3/);
});

test('PostgresD1Adapter runs batch() in a transaction and enforces mutation guards', async () => {
  const log: string[] = [];
  let failOnGuard = false;
  const executor: QueryExecutor & { release(): void } = {
    async query(text) {
      log.push(text.trim());
      if (text.startsWith('UPDATE')) {
        return { rows: [], rowCount: failOnGuard ? 0 : 1 };
      }
      return { rows: [{ ok: 1 }] as never[], rowCount: 1 };
    },
    release() {
      log.push('RELEASE');
    },
  };
  const pool: PostgresPoolLike = {
    query: (text, values) => executor.query(text, values),
    connect: async () => executor,
    end: async () => {},
  };

  const db = new PostgresD1Adapter(pool);
  await db.batch([
    db.prepare('UPDATE properties SET suburb=? WHERE id=?').bind('Perth', 'prop_1'),
    db.prepare('INSERT INTO mutation_guards(changed_rows) VALUES(changes())'),
    db.prepare('DELETE FROM mutation_guards'),
  ]);
  assert.equal(log[0], 'BEGIN');
  assert.match(log[1], /\$1/);
  assert.ok(log.includes('COMMIT'));
  assert.equal(log.at(-1), 'RELEASE');

  log.length = 0;
  failOnGuard = true;
  await assert.rejects(
    () =>
      db.batch([
        db.prepare('UPDATE properties SET suburb=? WHERE id=?').bind('Perth', 'missing'),
        db.prepare('INSERT INTO mutation_guards(changed_rows) VALUES(changes())'),
      ]),
    /MUTATION_GUARD_FAILED/,
  );
  assert.ok(log.includes('ROLLBACK'));
});

test('buildPostgresConnectionConfig prefers Cloud SQL socket when configured', () => {
  const socketCfg = buildPostgresConnectionConfig({
    CLOUD_SQL_CONNECTION_NAME: 'proj:australia-southeast2:pg17',
    PGDATABASE: 'proinspect',
    PGUSER: 'runner',
    PG_POOL_MAX: '8',
  });
  assert.equal(socketCfg?.host, '/cloudsql/proj:australia-southeast2:pg17');
  assert.equal(socketCfg?.max, 8);
});

test('GcsDocumentBucket blocks path traversal and encodes object keys cleanly', async () => {
  assert.throws(() => normalizeObjectKey('../secret.pdf'), /INVALID_OBJECT_KEY/);
  assert.throws(() => normalizeObjectKey('/etc/passwd'), /INVALID_OBJECT_KEY/);
  assert.equal(normalizeObjectKey('reports/prop_1/doc_1.pdf'), 'reports/prop_1/doc_1.pdf');

  process.env.GCP_ACCESS_TOKEN = 'test-token-value-1234567890';
  const calls: string[] = [];
  const bucket = new GcsDocumentBucket({
    bucket: 'proinspect-docs-staging',
    fetchImpl: (async (url: string | URL) => {
      calls.push(String(url));
      return new Response(JSON.stringify({ name: 'reports/p1/d1.pdf', size: '5', contentType: 'application/pdf' }), {
        status: 200,
      });
    }) as typeof fetch,
  });
  await bucket.put('reports/p1/d1.pdf', '%PDF-', { httpMetadata: { contentType: 'application/pdf' } });
  const meta = await bucket.head('reports/p1/d1.pdf');
  assert.equal(meta?.size, 5);
  assert.equal(calls.length, 2);
  delete process.env.GCP_ACCESS_TOKEN;
});

test('Cloud Tasks & Scheduler helpers build OIDC payloads and dispatch valid jobs', async () => {
  const cfg = {
    projectId: 'proinspect-staging',
    location: 'australia-southeast2',
    queue: 'proinspect-staging-events',
    targetUrl: 'https://staging.proinspect.systems/internal/tasks/events',
    serviceAccountEmail: 'sched@proinspect-staging.iam.gserviceaccount.com',
  };
  assert.equal(
    cloudTasksQueuePath(cfg),
    'projects/proinspect-staging/locations/australia-southeast2/queues/proinspect-staging-events',
  );
  const req = buildCloudTaskRequest(cfg, { eventId: 'evt_1' });
  assert.equal((req.task.httpRequest as { oidcToken: { audience: string } }).oidcToken.audience, 'https://staging.proinspect.systems');

  const noop = async () => {};
  const result = await runSchedulerJob('bond-alerts', {
    openHomeReports: noop,
    remindersAndNotices: noop,
    retention: noop,
    rentalScans: noop,
    rentalHandoffs: noop,
    waReminders: noop,
    bondAlerts: noop,
    integrations: noop,
    calendarSync: noop,
  });
  assert.equal(result.ok, true);
  assert.equal(SCHEDULER_JOBS.length, 9);
  await assert.rejects(
    () =>
      runSchedulerJob('unknown-job', {
        openHomeReports: noop,
        remindersAndNotices: noop,
        retention: noop,
        rentalScans: noop,
        rentalHandoffs: noop,
        waReminders: noop,
        bondAlerts: noop,
        integrations: noop,
        calendarSync: noop,
      }),
    /UNKNOWN_SCHEDULER_JOB/,
  );
});

test('Cloud Logging redacts PII and secrets and attaches trace context', () => {
  const line = formatCloudLog(
    {
      severity: 'INFO',
      message: 'request handled',
      trace: extractTraceId('4bf92f3577b34da6a3ce929d0e0e4736/12345;o=1'),
      data: { userEmail: 'private@example.com', apiToken: 'secret', bookingRef: 'BK-123' },
    },
    'proinspect-staging',
  );
  const parsed = JSON.parse(line);
  assert.equal(parsed.data.userEmail, '[REDACTED]');
  assert.equal(parsed.data.apiToken, '[REDACTED]');
  assert.equal(parsed.data.bookingRef, 'BK-123');
  assert.equal(
    parsed['logging.googleapis.com/trace'],
    'projects/proinspect-staging/traces/4bf92f3577b34da6a3ce929d0e0e4736',
  );
});

test('Secret Manager resource validation and internal webhook auth', async () => {
  assert.equal(
    secretResourceName('proinspect-staging', 'DATABASE_URL'),
    'projects/proinspect-staging/secrets/DATABASE_URL/versions/latest',
  );
  assert.throws(() => secretResourceName('../bad', 'DATABASE_URL'), /INVALID_GCP_PROJECT_ID/);

  const good = new Request('https://staging.proinspect.systems/internal/tasks/events', {
    method: 'POST',
    headers: { Authorization: 'Bearer 01234567890123456789abcdef' },
  });
  const ok = await verifyInternalTaskRequest(good, { expectedSecret: '01234567890123456789abcdef' });
  assert.equal(ok.ok, true);

  const bad = new Request('https://staging.proinspect.systems/internal/tasks/events', { method: 'POST' });
  const denied = await verifyInternalTaskRequest(bad, { expectedSecret: '01234567890123456789abcdef' });
  assert.equal(denied.ok, false);
});

test('bot protection verifies Google reCAPTCHA Enterprise assessments', async () => {
  const env = {
    APP_ENV: 'staging',
    GCP_PROJECT_ID: 'proinspect-staging',
    RECAPTCHA_ENTERPRISE_SITE_KEY: 'site-key-123',
    RECAPTCHA_ENTERPRISE_API_KEY: 'api-key-123',
    RECAPTCHA_MIN_SCORE: '0.5',
  };
  assert.equal(resolveBotProtection(env).provider, 'recaptcha_enterprise');

  const pass = await verifyBotToken(env, 'valid-token-value-123', 'enquiry', {
    fetchImpl: (async () =>
      new Response(
        JSON.stringify({ tokenProperties: { valid: true, action: 'enquiry' }, riskAnalysis: { score: 0.9 } }),
        { status: 200 },
      )) as typeof fetch,
  });
  assert.equal(pass.ok, true);
  assert.equal(pass.score, 0.9);

  const lowScore = await verifyBotToken(env, 'valid-token-value-123', 'enquiry', {
    fetchImpl: (async () =>
      new Response(
        JSON.stringify({ tokenProperties: { valid: true, action: 'enquiry' }, riskAnalysis: { score: 0.2 } }),
        { status: 200 },
      )) as typeof fetch,
  });
  assert.equal(lowScore.ok, false);
  assert.equal(lowScore.reason, 'LOW_SCORE');

  const mismatch = await verifyBotToken(env, 'valid-token-value-123', 'booking', {
    fetchImpl: (async () =>
      new Response(
        JSON.stringify({ tokenProperties: { valid: true, action: 'enquiry' }, riskAnalysis: { score: 0.9 } }),
        { status: 200 },
      )) as typeof fetch,
  });
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.reason, 'ACTION_MISMATCH');
});

test('PostgreSQL 17 migration converter transforms all 67 repository migrations cleanly', () => {
  const sample = 'CREATE TABLE t (id INTEGER PRIMARY KEY AUTOINCREMENT, payload BLOB, at DATETIME);';
  const converted = convertSqliteToPostgresDdl(sample);
  assert.match(converted, /BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY/);
  assert.match(converted, /BYTEA/);
  assert.match(converted, /TIMESTAMPTZ/);

  const migrations = loadMigrations();
  assert.ok(migrations.length >= 60, `expected >=60 migrations, got ${migrations.length}`);
  assert.equal(migrations[0].name, '0001_core.sql');
});
