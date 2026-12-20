import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveBotProtection,
  resolveTrustedClientKey,
  verifyBotToken,
} from '../packages/security/bot-protection.ts';

const recaptchaEnv = {
  APP_ENV: 'staging',
  GCP_PROJECT_ID: 'proinspect-staging',
  RECAPTCHA_ENTERPRISE_SITE_KEY: 'site-key',
  RECAPTCHA_ENTERPRISE_API_KEY: 'api-key',
  RECAPTCHA_MIN_SCORE: '0.5',
};

test('rejects mismatched hostname on reCAPTCHA Enterprise', async () => {
  const result = await verifyBotToken(recaptchaEnv, 'valid-recaptcha-token-123456', 'enquiry', {
    allowedHostnames: ['staging.proinspect.systems'],
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          tokenProperties: { valid: true, action: 'enquiry', hostname: 'evil.example.test' },
          riskAnalysis: { score: 0.9 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
  });
  assert.equal(result.ok, false);
  assert.equal(result.provider, 'recaptcha_enterprise');
  assert.equal(result.reason, 'HOSTNAME_MISMATCH');
});

test('rejects missing hostname on reCAPTCHA Enterprise (fails closed)', async () => {
  const result = await verifyBotToken(recaptchaEnv, 'valid-recaptcha-token-123456', 'enquiry', {
    allowedHostnames: ['staging.proinspect.systems'],
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          tokenProperties: { valid: true, action: 'enquiry' },
          riskAnalysis: { score: 0.95 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
  });
  assert.equal(result.ok, false);
  assert.equal(result.provider, 'recaptcha_enterprise');
  assert.equal(result.reason, 'HOSTNAME_MISMATCH');
});

test('accepts matching hostname and score above threshold on reCAPTCHA Enterprise', async () => {
  const result = await verifyBotToken(recaptchaEnv, 'valid-recaptcha-token-123456', 'enquiry', {
    allowedHostnames: ['staging.proinspect.systems'],
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          tokenProperties: { valid: true, action: 'enquiry', hostname: 'staging.proinspect.systems' },
          riskAnalysis: { score: 0.8 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
  });
  assert.equal(result.ok, true);
  assert.equal(result.provider, 'recaptcha_enterprise');
  assert.equal(result.score, 0.8);
});

test('rejects missing or mismatched hostname on legacy Turnstile when transition flag is true', async () => {
  const legacyEnv = {
    APP_ENV: 'staging',
    ALLOW_LEGACY_TURNSTILE: 'true',
    TURNSTILE_SITE_KEY: 'turnstile-site',
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
  };
  for (const hostname of [undefined, 'evil.example.test']) {
    const result = await verifyBotToken(legacyEnv, 'valid-turnstile-token-123456', 'enquiry', {
      allowedHostnames: ['app.proinspect.systems'],
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ success: true, action: 'enquiry', ...(hostname ? { hostname } : {}) }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    });
    assert.equal(result.ok, false);
    assert.equal(result.provider, 'turnstile_legacy');
    assert.equal(result.reason, 'HOSTNAME_MISMATCH');
  }
});

test('refuses turnstile_legacy fallback when ALLOW_LEGACY_TURNSTILE is unset or false', () => {
  const baseEnv = {
    APP_ENV: 'staging',
    TURNSTILE_SITE_KEY: 'turnstile-site',
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
  };
  assert.equal(resolveBotProtection(baseEnv).provider, 'recaptcha_enterprise');
  assert.equal(
    resolveBotProtection({ ...baseEnv, ALLOW_LEGACY_TURNSTILE: 'false' }).provider,
    'recaptcha_enterprise',
  );
  assert.equal(
    resolveBotProtection({ ...baseEnv, ALLOW_LEGACY_TURNSTILE: 'true' }).provider,
    'turnstile_legacy',
  );
  assert.equal(resolveBotProtection({ APP_ENV: 'local' }).provider, 'local_disabled');
  assert.equal(resolveBotProtection({ APP_ENV: 'staging' }).provider, 'recaptcha_enterprise');
});

test('resolveTrustedClientKey ignores spoofed headers unless TRUSTED_PROXY_HEADER is explicitly set', () => {
  const req = new Request('https://staging.proinspect.systems/', {
    headers: {
      'CF-Connecting-IP': '203.0.113.10',
      'X-Forwarded-For': '198.51.100.5, 203.0.113.20',
    },
  });
  assert.equal(
    resolveTrustedClientKey(req, { APP_ENV: 'staging' }, 'email-digest-abc'),
    'signal:email-digest-abc',
  );
  assert.equal(
    resolveTrustedClientKey(
      req,
      { APP_ENV: 'staging', TRUSTED_PROXY_HEADER: 'X-Forwarded-For' },
      'email-digest-abc',
    ),
    'ip:203.0.113.20',
  );
  assert.equal(
    resolveTrustedClientKey(
      req,
      { APP_ENV: 'staging', TRUSTED_PROXY_HEADER: 'CF-Connecting-IP' },
      'email-digest-abc',
    ),
    'ip:203.0.113.10',
  );
});
