import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';

const platformPackage=JSON.parse(readFileSync('apps/platform/package.json','utf8'));
const marketingPackage=JSON.parse(readFileSync('apps/marketing/package.json','utf8'));
const rootPackage=JSON.parse(readFileSync('package.json','utf8'));

test('the platform build targets React Router and Node.js without Worker deployment gates',()=>{
  assert.match(platformPackage.scripts.build,/react-router build/);
  assert.match(platformPackage.scripts.build,/build-domain\.mjs/);
  assert.doesNotMatch(platformPackage.scripts.build,/wrangler|prepare-direct|assert-worker-exports/);
  assert.match(platformPackage.scripts.deploy,/Google Cloud deployment requires an approved release workflow/);
  assert.match(marketingPackage.scripts.deploy,/Google Cloud deployment requires an approved release workflow/);
  assert.equal(rootPackage.devDependencies['@cloudflare/vite-plugin'],undefined);
});

test('the Google domain bundle has no Cloudflare compatibility resolver or Durable Object shim',()=>{
  const buildDomain=readFileSync('scripts/migration/build-domain.mjs','utf8');
  const scheduler=readFileSync('apps/platform/worker/scheduler.ts','utf8');
  const coordinator=readFileSync('apps/platform/worker/legacy-booking-coordinator.ts','utf8');
  assert.doesNotMatch(buildDomain,/cloudflare:workers|DurableObject/);
  assert.doesNotMatch(scheduler,/cloudflare:workers|extends DurableObject/);
  assert.doesNotMatch(coordinator,/cloudflare:workers|extends DurableObject/);
  assert.equal(existsSync('apps/platform/node/unsupported-workers.ts'),false);
});
