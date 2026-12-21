import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, appendFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const app = resolve(root, 'apps/platform');
mkdirSync('artifacts', { recursive: true });

const variables = resolve(app, '.dev.vars');
if (!existsSync(variables)) {
  writeFileSync(variables, `DATA_ENCRYPTION_KEY="${randomBytes(32).toString('base64')}"\n`, { mode: 0o600 });
}

const marketingVars = resolve(root, 'apps/marketing/.dev.vars');
const existingGateway = readFileSync(variables, 'utf8').match(/^ENQUIRY_GATEWAY_SECRET="([^"]+)"/m)?.[1];
const gateway = existingGateway || randomBytes(32).toString('hex');
if (!existingGateway) appendFileSync(variables, `ENQUIRY_GATEWAY_SECRET="${gateway}"\n`, { mode: 0o600 });
if (!existsSync(marketingVars)) writeFileSync(marketingVars, `ENQUIRY_GATEWAY_SECRET="${gateway}"\n`, { mode: 0o600 });
else if (!readFileSync(marketingVars, 'utf8').includes('ENQUIRY_GATEWAY_SECRET=')) appendFileSync(marketingVars, `ENQUIRY_GATEWAY_SECRET="${gateway}"\n`);

if (process.argv.includes('--remote')) throw new Error('Local init refuses remote database targets.');

writeFileSync('artifacts/local-seed.sql', '-- PostgreSQL local seed setup is provided by database/postgres/migrations.\n');
console.log('Local Google/Node environment variables are prepared.');
console.log('Initialize a disposable PostgreSQL 17 database with: python3 scripts/migration/postgres-local.py');
console.log('Synthetic fixtures: pass --full only when a disposable PostgreSQL fixture suite is required.');
