import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePortalIntegrations } from '../packages/operations/portal-integration.ts';

test('evaluatePortalIntegrations reports ready_for_staging when GCP and portal flags are set', () => {
  const result = evaluatePortalIntegrations({
    appEnv: 'staging',
    rentalApplicationsEnabled: true,
    tenancyHandoverEnabled: true,
    coLivingOnboardingReady: true,
    guestBookingsEnabled: true,
    stripePaymentsEnabled: true,
    stripeTestMode: true,
    gcpProjectId: 'proinspect-staging',
    gcsBucket: 'proinspect-staging-documents',
    cloudSqlConfigured: true,
    recaptchaConfigured: true,
    googleCalendarEnabled: true,
    emailProvider: 'resend',
  });
  assert.equal(result.overall, 'ready_for_staging');
  assert.equal(result.missingForStaging.length, 0);
  assert.equal(result.portals.length, 4);
  assert.ok(result.portals.every((p) => p.status === 'integrated'));
});

test('evaluatePortalIntegrations identifies exact missing staging prerequisites', () => {
  const result = evaluatePortalIntegrations({
    appEnv: 'staging',
    rentalApplicationsEnabled: true,
    tenancyHandoverEnabled: false,
    coLivingOnboardingReady: false,
    guestBookingsEnabled: true,
    stripePaymentsEnabled: false,
    stripeTestMode: true,
    cloudSqlConfigured: false,
    recaptchaConfigured: false,
    googleCalendarEnabled: false,
  });
  assert.equal(result.overall, 'action_required');
  assert.equal(result.missingForStaging.length, 4);
});
