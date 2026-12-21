// Local-only demonstration. Uses a disposable database and R2, with no network delivery.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';
import { unseal } from '../packages/auth/crypto.ts';
import { seedRentalProperty } from '../tests/fixtures/rental-property.mjs';

const port = 5186;
const origin = 'http://127.0.0.1:' + port;
const key = randomBytes(32).toString('base64');
const bindings = {
  APP_ENV: 'local',
  APP_ORIGIN: origin,
  EMAIL_PROVIDER: 'local',
  DATA_ENCRYPTION_KEY: key,
  RENTAL_APPLICATIONS_ENABLED: 'true',
  RENTAL_RETENTION_DRAFT_DAYS: '14',
  RENTAL_RETENTION_SUBMITTED_DAYS: '90',
  RENTAL_RETENTION_WITHDRAWN_DAYS: '30',
};
mkdirSync('artifacts', { recursive: true });
const worker = 'artifacts/rental-demo-worker.mjs';
await build({
  entryPoints: ['apps/platform/build/server/index.js'],
  outfile: worker,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  external: ['cloudflare:workers', 'node:crypto'],
});
// Only the application Worker is exposed. Run the normal approval service from the local process.
await build({
  entryPoints: ['apps/platform/worker/features/rental-governance.server.ts'],
  outfile: 'artifacts/rental-demo-governance.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
});
const { issueRecipientChallenge, verifyRecipient, approveRentalListing } =
  await import('../artifacts/rental-demo-governance.mjs');
const mf = new Miniflare({
  host: '127.0.0.1',
  port,
  modules: [{ type: 'ESModule', path: worker }],
  compatibilityDate: '2026-07-01',
  compatibilityFlags: ['nodejs_compat'],
  assets: { directory: 'apps/platform/build/client', routerConfig: { has_user_worker: true } },
  d1Databases: ['DB'],
  r2Buckets: ['DOCUMENTS', 'RESTRICTED_DOCUMENTS'],
  bindings,
  outboundService: () => new Response('Demo network disabled', { status: 403 }),
});
try {
  const db = await mf.getD1Database('DB');
  const stamp = new Date().toISOString();
  for (const sql of JSON.parse(
    execFileSync('python3', ['scripts/schema-statements.py'], { encoding: 'utf8' }),
  ))
    await db.prepare(sql).run();
  await seedRentalProperty(mf, stamp);
  const env = { ...bindings, DB: db };
  const admin = { id: 'usr_rental_synthetic_admin', staffRole: 'administrator' };
  const listingId = 'lst_managed_synthetic';
  await db
    .prepare(
      "INSERT INTO property_application_management(property_id,provider,authority_reference,updated_by,updated_at) VALUES('prop_managed_synthetic','proinspect','SYNTHETIC-LOCAL-ONLY',?,?)",
    )
    .bind(admin.id, stamp)
    .run();
  await db
    .prepare(
      "UPDATE leasing_listings SET application_recipient_email='owner@example.invalid',tenancy_database_notice_mode='not_used' WHERE id=?",
    )
    .bind(listingId)
    .run();
  await issueRecipientChallenge(env, admin, listingId, { version: 1 });
  const mail = await db
    .prepare("SELECT id,envelope FROM outbox_events WHERE kind='rental.recipient.verification'")
    .first();
  const { href } = await unseal(key, 'outbox:' + mail.id, mail.envelope);
  await verifyRecipient(env, new URL(href).pathname.split('/').pop());
  await approveRentalListing(env, admin, listingId, {
    version: 1,
    authorityAttestation: 'Synthetic authority for a disposable local demonstration only.',
    authorityDocumentReference: 'SYNTHETIC-LOCAL-ONLY',
    privacyNoticeVersion: 'demo-privacy-v1',
    confirmAuthority: true,
    confirmDirectManagement: true,
    confirmNotice: true,
    confirmRecipient: true,
  });
  console.log('Demo property', origin + '/properties-for-lease/residential/managed-synthetic');
  console.log('Use fictional data only. Private links appear here. Stop with Ctrl+C to discard the demo.');
  const seen = new Set();
  let stopped = false;
  process.once('SIGINT', () => {
    stopped = true;
  });
  process.once('SIGTERM', () => {
    stopped = true;
  });
  while (!stopped) {
    const rows = await db
      .prepare(
        "SELECT id,envelope FROM outbox_events WHERE kind IN ('rental.application.started','rental.application.resume','rental.coapplicant.invited') ORDER BY created_at",
      )
      .all();
    for (const row of rows.results) {
      if (seen.has(row.id)) continue;
      const message = await unseal(key, 'outbox:' + row.id, row.envelope);
      console.log('Demo inbox', message.to, message.href);
      seen.add(row.id);
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
} finally {
  await mf.dispose();
}
