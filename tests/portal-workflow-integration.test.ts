import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyBotToken } from '../packages/security/bot-protection.ts';
import { evaluatePortalIntegrations } from '../packages/operations/portal-integration.ts';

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

test('all three core portals evaluate ready for staging when shared GCP services are configured', () => {
  const report = evaluatePortalIntegrations({
    appEnv: 'staging',
    rentalApplicationsEnabled: true,
    tenancyHandoverEnabled: true,
    coLivingOnboardingReady: true,
    guestBookingsEnabled: true,
    stripePaymentsEnabled: true,
    stripeTestMode: true,
    gcpProjectId: 'proinspect-staging',
    gcsBucket: 'proinspect-staging-docs',
    cloudSqlConfigured: true,
    recaptchaConfigured: true,
    googleCalendarEnabled: true,
    emailProvider: 'resend',
  });
  assert.equal(report.overall, 'ready_for_staging');
  assert.equal(report.missingForStaging.length, 0);
  const ids = report.portals.map((p) => p.id);
  assert.ok(ids.includes('residential_applications'));
  assert.ok(ids.includes('onboarding_platform'));
  assert.ok(ids.includes('booking_portal'));
  assert.ok(report.portals.every((p) => p.status === 'integrated'));
});
