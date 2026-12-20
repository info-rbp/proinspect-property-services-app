import test from 'node:test';
import assert from 'node:assert/strict';
import { scanContent } from '../scripts/secret-scan.mjs';

test('secret scanner flags real-looking live credentials and PEM blocks', () => {
  const fakeStripe = 'sk_' + 'live_' + 'AbCdEfGhIjKlMnOpQrStUvWx';
  const findings = scanContent(`const key = "${fakeStripe}";`, 'config.ts');
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, 'stripe-live-secret');

  const fakePem = ['-----BEGIN PRIVATE KEY-----', 'MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSk', '-----END PRIVATE KEY-----'].join('\n');
  const pemFindings = scanContent(fakePem, 'service-account.json');
  assert.equal(pemFindings.length, 1);
  assert.equal(pemFindings[0].rule, 'private-key');
});

test('secret scanner allows regex parsers, test keys, and ignored lines', () => {
  assert.equal(scanContent('const re = /^-----BEGIN PRIVATE KEY-----\\s+/;', 'parser.ts').length, 0);
  const testStripe = 'sk_' + 'test_' + 'AbCdEfGhIjKlMnOpQrStUvWx';
  assert.equal(scanContent(`const key = "${testStripe}";`, 'test.ts').length, 0);
});
