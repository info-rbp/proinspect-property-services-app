// Disposable PostgreSQL database creation for S2-002 GitHub Actions and local testing.
// Never accept cloud/production hosts or a nonstandard administrator database.
import pg from 'pg';

const supplied = process.env.S2_PG_ADMIN_URL;
if (!supplied) throw Error('S2_PG_ADMIN_URL is required (disposable local PostgreSQL only).');
const target = new URL(supplied);
if (
  !['postgres:', 'postgresql:'].includes(target.protocol) ||
  !['127.0.0.1', 'localhost'].includes(target.hostname) ||
  target.pathname !== '/postgres' ||
  (target.port && target.port !== '5432') ||
  target.search || target.hash
) throw Error('Refusing nonlocal or nonstandard PostgreSQL administrator connection.');
const client = new pg.Client({ connectionString: target.href, connectionTimeoutMillis: 8000 });
const databases = ['proinspect_spike', 'proinspect_phase2'];
try {
  await client.connect();
  for (const name of databases) {
    const exists = await client.query('SELECT 1 FROM pg_database WHERE datname=$1', [name]);
    if (exists.rowCount) {
      console.log('Disposable test database already exists:', name);
      continue;
    }
    // Static, reviewed fixture database names; never interpolate user input.
    await client.query(`CREATE DATABASE ${name} TEMPLATE template0`);
    console.log('Created disposable test database:', name);
  }
} finally {
  await client.end();
}
