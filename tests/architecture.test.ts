import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('one platform application and one marketing site, no legacy runtime', () => {
  const platform = JSON.parse(readFileSync('apps/platform/package.json', 'utf8'));
  const marketing = JSON.parse(readFileSync('apps/marketing/package.json', 'utf8'));
  assert.notEqual(platform.name, marketing.name);
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  // Client-side `firebase` SDK is used for user-confirmed Google Drive OAuth sign-in.
  // Server-side legacy runtimes remain forbidden.
  for (const forbidden of ['firebase-admin', 'express', 'googleapis']) {
    assert.equal(pkg.dependencies[forbidden], undefined);
  }
  // Cloudflare is reference-only; no Wrangler configuration may define the runtime.
  for (const path of [
    'apps/platform/wrangler.jsonc',
    'apps/marketing/wrangler.jsonc',
    'apps/residential-campaign/wrangler.jsonc',
  ])
    assert.equal(existsSync(path), false, path);
});
