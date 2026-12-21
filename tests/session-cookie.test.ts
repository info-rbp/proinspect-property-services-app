import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const auth = readFileSync('packages/auth/server.ts', 'utf8');

test('hosted session cookie keeps the __Host- prefix, Secure and HttpOnly attributes', () => {
  assert.match(auth, /isLocal\(request, env\) \? 'proinspect_local' : '__Host-proinspect'/);
  assert.match(auth, /HttpOnly; Path=\/; SameSite=Lax; Max-Age=/);
  // Secure must be unconditional for hosted cookies, and __Host- forbids Domain.
  assert.match(auth, /isLocal\(request, env\) \? '' : '; Secure'/);
  assert.doesNotMatch(auth, /Domain=/);
});

test('loopback development cookie is only non-Secure in the local environment', () => {
  assert.match(auth, /env\.APP_ENV === 'local' &&/);
  assert.match(auth, /\['localhost', '127\.0\.0\.1', '\[::1\]'\]\.includes\(new URL\(request\.url\)\.hostname\)/);
});

test('origin checks compare against loopback origin only when local', () => {
  assert.match(auth, /const expected = isLocal\(request, env\) \? new URL\(request\.url\)\.origin : env\.APP_ORIGIN/);
});
