import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

test('Cloudflare is reference-only and cannot be connected as the deployment target', () => {
  assert.equal(existsSync('apps/platform/wrangler.jsonc'), false);
  assert.equal(existsSync('apps/marketing/wrangler.jsonc'), false);
  assert.equal(existsSync('scripts/deploy/connect-platform.mjs'), false);
  assert.equal(existsSync('scripts/deploy/stamp-connected.mjs'), false);
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.equal(pkg.devDependencies?.wrangler, undefined);
  assert.equal(pkg.dependencies?.wrangler, undefined);
});
