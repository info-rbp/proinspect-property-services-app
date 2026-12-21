import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

test('Cloudflare builds main directly without a GitHub Actions deployment workflow', () => {
  assert.equal(existsSync('.github/workflows/connect-cloudflare-platform.yml'), false);
  assert.equal(existsSync('.github/workflows/deploy-staging.yml'), false);
  const verification = readFileSync('.github/workflows/verify.yml', 'utf8');
  assert.match(verification, /branches: \[main\]/);
  assert.doesNotMatch(verification, /wrangler deploy(?! --dry-run)/);
});

test('deployment targets Google Cloud and retired Cloudflare commands fail closed', () => {
  assert.equal(existsSync('apps/platform/wrangler.jsonc'), false);
  const platform = JSON.parse(readFileSync('apps/platform/package.json', 'utf8'));
  assert.match(platform.scripts.deploy, /requires an approved release workflow/);
  assert.equal(existsSync('scripts/deploy/prepare-direct.mjs'), true);
  const config = JSON.parse(readFileSync('config/environment.json', 'utf8'));
  assert.equal(config.variables.RESTRICTED_WORKFLOWS_ENABLED.default, 'false');
  assert.equal(config.variables.EMAIL_FROM.targets.includes('platform'), true);
  assert.equal(config.variables.OPERATIONS_EMAIL.targets.includes('platform'), true);
});