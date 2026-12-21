import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('Worker CSP and both React SSR layers use the same per-request nonce without unsafe-inline', () => {
  const entry = readFileSync('apps/platform/app/entry.server.tsx', 'utf8');
  const worker = readFileSync('apps/platform/worker/app.ts', 'utf8');
  assert.match(entry, /const nonce = loadContext\.get\(runtimeContext\)\.nonce/);
  assert.match(entry, /<ServerRouter\b[^>]*nonce=\{nonce\}/);
  assert.match(entry, /renderToReadableStream\([\s\S]*?\{ nonce, signal: request\.signal \}/);
  assert.match(worker, /script-src 'self' 'nonce-\$\{nonce\}'/);
  // Turnstile is the bot-protection widget rendered by the public forms.
  assert.match(worker, /https:\/\/challenges\.cloudflare\.com/);
  const scriptSrcMatch = worker.match(/script-src[^;]+/);
  assert.ok(scriptSrcMatch && !scriptSrcMatch[0].includes('unsafe-inline'));
  // Blanket nonce injection would trust arbitrary inline scripts. CSP protection
  // should come from the two framework renderers rather than rewriting all HTML.
  assert.doesNotMatch(worker, /new HTMLRewriter|nonceHtmlScripts/);
});
