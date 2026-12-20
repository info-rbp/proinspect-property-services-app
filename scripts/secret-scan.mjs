import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.wrangler',
  '.playwright-cli',
  '.tmp',
  'artifacts',
  'coverage',
]);

const IGNORED_FILES = new Set([
  'bun.lock',
  'package-lock.json',
  'pnpm-lock.yaml',
  '.env.example',
  'terraform.tfvars.example',
]);

const BINARY_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.ico',
  '.svg',
  '.pdf',
  '.woff',
  '.woff2',
  '.ttf',
  '.zip',
  '.mp4',
  '.webm',
]);

export const SECRET_RULES = [
  { id: 'private-key', label: 'Private key block', pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----(?:\\n|\r?\n)[A-Za-z0-9+/=]{20,}/ },
  { id: 'stripe-live-secret', label: 'Stripe live secret key', pattern: /\b(?:sk|rk)_live_[0-9a-zA-Z]{16,}\b/ },
  { id: 'stripe-webhook-secret', label: 'Stripe webhook signing secret', pattern: /\bwhsec_[0-9a-zA-Z]{24,}\b/ },
  { id: 'gcp-api-key', label: 'Google API key', pattern: /\bAIza[0-9A-Za-z\-_]{35}\b/ },
  { id: 'github-token', label: 'GitHub token', pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{36}\b/ },
  { id: 'github-pat', label: 'GitHub fine-grained PAT', pattern: /\bgithub_pat_[0-9A-Za-z_]{40,}\b/ },
  { id: 'aws-access-key', label: 'AWS access key ID', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: 'slack-token', label: 'Slack token', pattern: /\bxox[baprs]-[0-9A-Za-z\-]{10,}\b/ },
  { id: 'resend-key', label: 'Resend API key', pattern: /\bre_[0-9A-Za-z_]{24,}\b/ },
  { id: 'openai-key', label: 'OpenAI-style secret key', pattern: /\bsk-proj-[0-9A-Za-z\-_]{24,}\b/ },
];

export function scanContent(content, filePath = '<memory>') {
  const findings = [];
  // Multi-line check for PEM private key blocks containing actual key material
  const pemRule = SECRET_RULES[0];
  if (pemRule.pattern.test(content) && !/secret-scan:ignore|SYNTHETIC_TEST/i.test(content)) {
    const match = pemRule.pattern.exec(content);
    const line = match ? content.slice(0, match.index).split(/\r?\n/).length : 1;
    findings.push({ file: filePath, line, rule: pemRule.id, label: pemRule.label });
  }
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    // Allow explicit synthetic/placeholder lines used in unit test fixtures
    if (/secret-scan:ignore|EXAMPLE|PLACEHOLDER|SYNTHETIC_TEST/i.test(line)) continue;
    for (const rule of SECRET_RULES.slice(1)) {
      if (rule.pattern.test(line)) {
        findings.push({
          file: filePath,
          line: i + 1,
          rule: rule.id,
          label: rule.label,
        });
      }
    }
  }
  return findings;
}

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if (IGNORED_DIRS.has(entry)) continue;
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full, files);
    } else if (stat.isFile()) {
      if (IGNORED_FILES.has(entry)) continue;
      if (BINARY_EXTS.has(path.extname(entry).toLowerCase())) continue;
      if (stat.size > 1024 * 1024) continue;
      files.push(full);
    }
  }
  return files;
}

export function scanRepository(rootDir = ROOT) {
  const files = walk(rootDir);
  const findings = [];
  for (const file of files) {
    const rel = path.relative(rootDir, file);
    if (rel === 'scripts/secret-scan.mjs' || rel === 'tests/secret-scan.test.ts') continue;
    const content = readFileSync(file, 'utf8');
    const fileFindings = scanContent(content, rel).filter(
      (f) => !(rel === 'firebase-applet-config.json' && f.rule === 'gcp-api-key'),
    );
    findings.push(...fileFindings);
  }
  return { filesScanned: files.length, findings };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = scanRepository(ROOT);
  if (result.findings.length > 0) {
    console.error(`Secret scan found ${result.findings.length} potential issue(s) across ${result.filesScanned} files:`);
    for (const f of result.findings) {
      console.error(`  - ${f.file}:${f.line} [${f.rule}] ${f.label}`);
    }
    process.exitCode = 1;
  } else {
    console.log(`Secret scan passed: ${result.filesScanned} files scanned, 0 findings.`);
  }
}
