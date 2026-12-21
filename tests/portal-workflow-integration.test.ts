import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyBotToken } from '../packages/security/bot-protection.ts';
import { portalJourneys } from '../packages/operations/portal-integration.ts';

test('verifyBotToken rejects hostname mismatch on reCAPTCHA Enterprise', async () => {
  const result = await verifyBotToken(
    {
      APP_ENV: 'staging',
      GCP_PROJECT_ID: 'proinspect-staging',
      RECAPTCHA_ENTERPRISE_SITE_KEY: 'site-key',
      RECAPTCHA_ENTERPRISE_API_KEY: 'api-key',
    },
    'valid-recaptcha-token-123456',
    'guest_booking',
    {
      allowedHostnames: ['staging.proinspect.systems'],
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            tokenProperties: {
              valid: true,
              action: 'guest_booking',
              hostname: 'evil.example.test',
            },
            riskAnalysis: { score: 0.9 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    },
  );
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'HOSTNAME_MISMATCH');
});

test('verifyBotToken accepts matching hostname and high score on reCAPTCHA Enterprise', async () => {
  const result = await verifyBotToken(
    {
      APP_ENV: 'production',
      GCP_PROJECT_ID: 'proinspect-prod',
      RECAPTCHA_ENTERPRISE_SITE_KEY: 'site-key',
      RECAPTCHA_ENTERPRISE_API_KEY: 'api-key',
      RECAPTCHA_MIN_SCORE: '0.6',
    },
    'valid-recaptcha-token-123456',
    'open_home_check_in',
    {
      allowedHostnames: ['proinspect.systems', 'app.proinspect.systems'],
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            tokenProperties: {
              valid: true,
              action: 'open_home_check_in',
              hostname: 'proinspect.systems',
            },
            riskAnalysis: { score: 0.85 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    },
  );
  assert.equal(result.ok, true);
  assert.equal(result.provider, 'recaptcha_enterprise');
  assert.equal(result.score, 0.85);
});

test('verifyBotToken rejects missing/mismatched hostname on legacy Turnstile fallback', async () => {
  const result = await verifyBotToken(
    {
      APP_ENV: 'staging',
      ALLOW_LEGACY_TURNSTILE: 'true',
      TURNSTILE_SITE_KEY: 'turnstile-site',
      TURNSTILE_SECRET_KEY: 'turnstile-secret',
    },
    'valid-turnstile-token-123456',
    'leasing',
    {
      allowedHostnames: ['app.proinspect.systems'],
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            success: true,
            action: 'leasing',
            hostname: 'wrong-host.example.test',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    },
  );
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'HOSTNAME_MISMATCH');
});

test('each core portal resolves to an authorised journey without granting access itself', () => {
  const workspace = (kind: 'landlord' | 'tenant' | 'staff', href: string) => ({
    kind, scopeId: 'scope', name: 'Scope', role: kind === 'staff' ? 'administrator' : 'owner', href,
  });
  const owner = portalJourneys({
    workspace: workspace('landlord', '/w/landlord/scope'),
    properties: [{ id: 'p1', sector: 'residential' as const }],
    tenancies: [{ id: 't1', status: 'active' }],
    bookings: [{ id: 'b1', status: 'confirmed' }],
    workOrders: [{ id: 'o1', status: 'open' }],
  });
  const ownerIds = owner.map(j => j.id);
  assert.ok(ownerIds.includes('property-onboarding'));
  assert.ok(ownerIds.includes('service-bookings'));
  assert.ok(ownerIds.includes('tenancy-onboarding'));
  assert.ok(owner.every(j => j.actions.every(a => a.href.startsWith('/w/landlord/scope/'))));

  const resident = portalJourneys({ workspace: workspace('tenant', '/w/tenant/scope') });
  assert.deepEqual(resident.map(j => j.id), ['resident-tenancy']);

  const staff = portalJourneys({ workspace: workspace('staff', '/w/staff/scope'), staffRole: 'inspector' });
  assert.deepEqual(staff.map(j => j.id), ['staff-delivery']);

  // A viewer relationship gets no booking/tenancy actions; journeys never imply eligibility.
  const viewer = portalJourneys({ workspace: { ...workspace('landlord', '/w/landlord/scope'), role: 'viewer' } });
  assert.deepEqual(viewer.map(j => j.id), ['property-onboarding']);
});
