import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

test('Cloud Run server serves health, readiness, and enforces auth on internal routes', async () => {
  const port = 8107;
  const secret = '0123456789abcdef0123456789abcdef';
  const proc = spawn(process.execPath, ['apps/platform/server/gcp-server.mjs'], {
    env: {
      ...process.env,
      PORT: String(port),
      APP_ENV: 'staging',
      DATABASE_URL: 'postgres://localhost/test',
      GCS_DOCUMENTS_BUCKET: 'test-bucket',
      DATA_ENCRYPTION_KEY: secret,
      RECAPTCHA_ENTERPRISE_SITE_KEY: 'test-site',
      INTERNAL_TASK_SECRET: secret,
    },
    stdio: 'ignore',
  });

  // Wait for server bind
  let ready = false;
  for (let i = 0; i < 20; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/healthz`);
      if (r.ok) {
        ready = true;
        break;
      }
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  assert.equal(ready, true, 'Cloud Run server failed to start');

  try {
    const health = (await (await fetch(`http://127.0.0.1:${port}/healthz`)).json()) as {
      ok: boolean;
      runtime: string;
    };
    assert.equal(health.ok, true);
    assert.equal(health.runtime, 'cloud-run');

    const readyRes = await fetch(`http://127.0.0.1:${port}/readyz`);
    assert.equal(readyRes.status, 200);

    // Unauthenticated task & cron calls rejected
    assert.equal(
      (await fetch(`http://127.0.0.1:${port}/internal/tasks/events`, { method: 'POST', body: '{}' })).status,
      401,
    );
    assert.equal(
      (await fetch(`http://127.0.0.1:${port}/internal/cron/bond-alerts`, { method: 'POST' })).status,
      401,
    );

    // Authenticated calls accepted
    assert.equal(
      (
        await fetch(`http://127.0.0.1:${port}/internal/tasks/events`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${secret}` },
          body: JSON.stringify({ eventId: 'evt_123' }),
        })
      ).status,
      202,
    );
    assert.equal(
      (
        await fetch(`http://127.0.0.1:${port}/internal/cron/bond-alerts`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${secret}` },
        })
      ).status,
      202,
    );
    assert.equal(
      (
        await fetch(`http://127.0.0.1:${port}/internal/cron/invalid-job`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${secret}` },
        })
      ).status,
      404,
    );

    // Traversal attempts never leak files
    assert.equal((await fetch(`http://127.0.0.1:${port}/..%2f..%2fpackage.json`)).status, 503);
  } finally {
    proc.kill('SIGTERM');
    await new Promise((resolve) => proc.once('exit', resolve));
  }
});
