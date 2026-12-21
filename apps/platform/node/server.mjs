import { createServer } from 'node:http';
import { randomBytes, pbkdf2Sync } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
import { createRequestListener } from '@react-router/node';
import { createRequestListener as createFetchListener } from '@remix-run/node-fetch-server';
import { RouterContextProvider } from 'react-router';
import pg from 'pg';
import * as build from '../build/server/index.js';
import { createDatabase, poolOptions } from './google/postgres.mjs';
import { applyMigrations } from './google/migrations.mjs';
import { platform, reserveBookingRequest } from '../build/google/domain.mjs';

const localApplication = process.env.RUN_MODE === 'application';
if (!localApplication && process.env.FOUNDATION_PROOF !== 'true') throw Error('FOUNDATION_PROOF=true is required or RUN_MODE=application');
if (!localApplication && !['dev', 'staging'].includes(process.env.FOUNDATION_ENV)) throw Error('Only dev/staging are allowed');
const revisionFile = new URL('../../../REVISION', import.meta.url);
const source = await readFile(revisionFile, 'utf8').then(value => value.trim()).catch(error => {
  if (error.code === 'ENOENT') return process.env.BUILD_SHA;
  throw error;
});
if (!/^[0-9a-f]{40}$/.test(source ?? '')) throw Error('An exact BUILD_SHA is required');
const clientRoot = await realpath(fileURLToPath(new URL('../build/client', import.meta.url)));
const pages = new Set(['/about', '/how-it-works', '/why-proinspect']);
let cloud, application, connectionPromise, localPool, localDb, handler, withSql = false, withAdapters = false;

if (localApplication) {
  const connectionString = process.env.LOCAL_DATABASE_URL;
  if (!connectionString) throw Error('LOCAL_DATABASE_URL is required');
  const url = new URL(connectionString);
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') {
    throw Error('LOCAL_DATABASE_URL must be a loopback PostgreSQL URL');
  }
  localPool = new pg.Pool({...poolOptions, connectionString, max:10});
  await applyMigrations(localPool);
  const password = process.env.LOCAL_DEMO_PASSWORD ?? 'ProInspectDemo26';
  const salt = 'proinspect-local-demo-v1';
  const hash = pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('base64');
  const key = process.env.DATA_ENCRYPTION_KEY ?? randomBytes(32).toString('base64');
  if (Buffer.from(key, 'base64').length !== 32) throw Error('Invalid DATA_ENCRYPTION_KEY');

  await localPool.query(`
    INSERT INTO users(id,email,display_name,active,created_at,verified_at) VALUES
      ('usr_localdemo_client','client@proinspect.test','Demo Client',1,'2026-01-01T00:00:00Z','2026-01-01T00:00:00Z'),
      ('usr_localdemo_tenant','tenant@proinspect.test','Demo Tenant',1,'2026-01-01T00:00:00Z','2026-01-01T00:00:00Z'),
      ('usr_localdemo_admin','admin@proinspect.test','Demo Administrator',1,'2026-01-01T00:00:00Z','2026-01-01T00:00:00Z')
    ON CONFLICT(id) DO UPDATE SET email=excluded.email,display_name=excluded.display_name,active=1,verified_at=COALESCE(users.verified_at,excluded.verified_at);

    INSERT INTO staff_profiles(user_id,role,active) VALUES('usr_localdemo_admin','administrator',1)
    ON CONFLICT(user_id) DO UPDATE SET role='administrator',active=1;

    INSERT INTO clients(id,name,client_type,status,created_at) VALUES
      ('cli_localdemo_landlord','Demo Residential Owner','landlord','active','2026-01-01T00:00:00Z'),
      ('cli_localdemo_manager','Demo Property Manager','agency','active','2026-01-01T00:00:00Z')
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,status='active';

    INSERT INTO client_entitlements(client_id,workspace_kind,active,approved_by,created_at) VALUES
      ('cli_localdemo_landlord','landlord',1,'usr_localdemo_admin','2026-01-01T00:00:00Z'),
      ('cli_localdemo_manager','property-manager',1,'usr_localdemo_admin','2026-01-01T00:00:00Z')
    ON CONFLICT(client_id,workspace_kind) DO UPDATE SET active=1,approved_by='usr_localdemo_admin';

    INSERT INTO client_memberships(id,client_id,user_id,role,active,created_at) VALUES
      ('cm_localdemo_landlord','cli_localdemo_landlord','usr_localdemo_client','owner',1,'2026-01-01T00:00:00Z'),
      ('cm_localdemo_manager','cli_localdemo_manager','usr_localdemo_client','owner',1,'2026-01-01T00:00:00Z')
    ON CONFLICT(client_id,user_id) DO UPDATE SET role=excluded.role,active=1;

    INSERT INTO properties(id,address,suburb,state,postcode,address_key,sector,property_type,created_at) VALUES
      ('prop_localdemo','24 Demo Avenue','Perth','WA','6000','WA|6000|24 DEMO AVENUE','residential','House','2026-01-01T00:00:00Z')
    ON CONFLICT(address_key) DO UPDATE SET address=excluded.address,suburb=excluded.suburb,postcode=excluded.postcode,sector='residential';

    INSERT INTO client_property_links(id,client_id,property_id,role,starts_at,ends_at) VALUES
      ('cpl_localdemo','cli_localdemo_landlord','prop_localdemo','owner','2026-01-01T00:00:00Z',NULL)
    ON CONFLICT(client_id,property_id,role,starts_at) DO UPDATE SET ends_at=NULL;

    DELETE FROM property_management_relationships WHERE property_id='prop_localdemo';
    INSERT INTO property_management_relationships(id,property_id,manager_client_id,mode,starts_at,ends_at) VALUES
      ('pmr_localdemo_owner','prop_localdemo','cli_localdemo_landlord','self_managed','2026-01-01T00:00:00Z',NULL);

    INSERT INTO tenancies(id,property_id,status,starts_at,ends_at,reference,version,bond_reference,rent_cents) VALUES
      ('ten_localdemo','prop_localdemo','active','2026-01-01T00:00:00Z',NULL,'LOCAL-DEMO-TENANCY',1,NULL,55000)
    ON CONFLICT(id) DO UPDATE SET status='active',ends_at=NULL;

    INSERT INTO tenancy_memberships(id,tenancy_id,user_id,starts_at,ends_at) VALUES
      ('tm_localdemo','ten_localdemo','usr_localdemo_tenant','2026-01-01T00:00:00Z',NULL)
    ON CONFLICT(id) DO UPDATE SET ends_at=NULL;
  `);

  localDb = createDatabase(localPool);
  const stagingFlags = JSON.parse(await readFile(new URL('../node/google/staging-flags.json', import.meta.url), 'utf8'));
  const origin = process.env.APP_ORIGIN ?? 'http://127.0.0.1:3001';
  const env = {...stagingFlags,
    APP_ENV:'local', APP_ORIGIN:origin, MARKETING_ORIGIN:origin, PLATFORM_ORIGIN:origin,
    BUILD_SHA:source, DB:localDb, DATA_ENCRYPTION_KEY:key,
    EMAIL_PROVIDER:'local', LOCAL_DEMO_PASSWORD_HASH:`${salt}:${hash}`,
    TURNSTILE_SITE_KEY:'', TURNSTILE_SECRET_KEY:'',
  };
  env.SCHEDULER = {
    idFromName(name) { if (name !== 'default') throw Error('Unknown booking resource'); return name; },
    get(id) { if (id !== 'default') throw Error('Unknown scheduler'); return {fetch: request => localDb.schedule(transaction => reserveBookingRequest({...env,DB:transaction},request))}; },
  };
  withSql = true;
  const localHandler=createRequestListener({build,mode:'production',onError(error){console.error(JSON.stringify({severity:'ERROR',event:'local.react.error',message:String(error?.message ?? error),stack:String(error?.stack ?? '').split('\n').slice(0,6).join(' | ')}));return new Response(null,{status:500});},getLoadContext(request){
    const context=new RouterContextProvider();
    const nonce=request.headers.get('x-foundation-nonce') ?? randomBytes(18).toString('base64');
    context.set(build.entry.module.runtimeContext,{nonce,env,ctx:{waitUntil(promise){Promise.resolve(promise).catch(()=>{});},passThroughOnException(){}}});
    return context;
  }});
  application = {listener:localHandler, apiListener:null, handle:async(request) => {
    const ctx={waitUntil(promise){Promise.resolve(promise).catch(()=>{});}, passThroughOnException(){}};
    let response;
    try { response=await platform.fetch(request,env,ctx); }
    catch(error) { console.error(JSON.stringify({severity:'ERROR',event:'local.application.error',message:String(error?.message ?? error),stack:String(error?.stack ?? '').split('\n').slice(0,4).join(' | ')})); throw error; }
    const headers=new Headers(response.headers);
    headers.set('X-Robots-Tag','noindex,nofollow');
    headers.set('Cache-Control','private,no-store');
    return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  }};
  const appOrigin=new URL(origin);
  application.apiListener=createFetchListener(application.handle,{host:appOrigin.host,protocol:appOrigin.protocol});
  cloud={close:async()=>{await localPool.end();}};
} else {
  const unavailable = new Proxy({APP_ENV:'dev', APP_ORIGIN:'http://localhost'}, {
    get(target, key) { if (Object.hasOwn(target,key)) return target[key]; throw Error('Operational binding unavailable in foundation proof'); },
  });
  handler = createRequestListener({ build, mode:'production', getLoadContext(request) {
    const context=new RouterContextProvider();
    context.set(build.entry.module.runtimeContext,{nonce:request.headers.get('x-foundation-nonce'),env:unavailable,ctx:{waitUntil(){throw Error('Background work is unavailable in foundation proof');}}});
    return context;
  }});
  const stage=process.env.FOUNDATION_ENV;
  withAdapters=process.env.GCP_ADAPTERS_ENABLED==='true';
  withSql=withAdapters&&process.env.GCP_SQL_ENABLED==='true';
  if(withAdapters){
    const {cloudBindings}=await import('./google/bindings.mjs');
    const {googleApplication}=await import('./google/application.mjs');
    cloud=cloudBindings(stage);
    if(Buffer.from(process.env.DATA_ENCRYPTION_KEY??'', 'base64').length!==32)throw Error('Invalid nonproduction key');
    const database=async()=>{if(!connectionPromise)connectionPromise=import('./google/postgres.mjs').then(({connectCloudSql})=>connectCloudSql(stage)).catch(error=>{connectionPromise=undefined;throw error;});return connectionPromise;};
    application=googleApplication({cloud,key:process.env.DATA_ENCRYPTION_KEY,source,database:withSql?database:null});
  }
}
const types = { '.csv':'text/csv; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const server = createServer(async (req, res) => {
  const started = Date.now();
  // Never log paths, query strings, bodies, credentials or provider responses.
  res.on('finish', () => console.info(JSON.stringify({ severity: 'INFO', event: 'foundation.request', status: res.statusCode, duration_ms: Date.now() - started })));
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  try {
    const url = new URL(req.url, 'http://foundation.invalid');
    if (url.pathname === '/internal/proof' && req.method === 'POST') {
      res.writeHead(204); res.end(); return; // IAM authenticated no-op; never dispatch application jobs.
    }
    if (application && url.pathname.startsWith('/internal/')) { (application.apiListener ?? application.listener)(req, res); return; }
    if (localApplication && url.pathname.startsWith('/api/')) { application.apiListener(req, res); return; }
    if (!withSql && !['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
    if (['GET','HEAD'].includes(req.method) && ['/health', '/healthz'].includes(url.pathname)) {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: true, mode: localApplication ? 'local-postgres-application' : withSql ? 'google-application' : 'foundation-proof', environment: localApplication ? 'local' : process.env.FOUNDATION_ENV, source, operationalRoutes: withSql, cloudAdapters: withAdapters })); return;
    }
    if (!withSql && url.pathname === '/') { res.writeHead(302, { Location: '/about' }); res.end(); return; }
    if (!withSql && pages.has(url.pathname) && !url.search) {
      const nonce = randomBytes(18).toString('base64');
      req.headers['x-foundation-nonce'] = nonce;
      res.setHeader('Content-Security-Policy', `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'`);
      handler(req, res); return;
    }
    // Assets only: realpath confines symlinks and traversal to the build/public directories.
    const extension = extname(url.pathname);
    if (['GET','HEAD'].includes(req.method) && types[extension] && !url.search && !/%2f|%5c/i.test(url.pathname)) {
      for (const root of [clientRoot]) {
        try {
          const path = await realpath(resolve(root, '.' + decodeURIComponent(url.pathname)));
          if (!path.startsWith(root + sep) || !(await stat(path)).isFile()) continue;
          res.setHeader('Content-Type', types[extension]);
          res.end(req.method === 'HEAD' ? undefined : await readFile(path)); return;
        } catch (error) { if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error; }
      }
    }
    if (localApplication && application) { application.listener(req, res); return; }
    if (withSql) { application.listener(req, res); return; }
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 'FOUNDATION_ROUTE_UNAVAILABLE' }));
  } catch {
    console.error(JSON.stringify({ severity: 'ERROR', event: 'foundation.request_failed' }));
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(Number(process.env.PORT || 8080), process.env.HOST || '0.0.0.0');
process.on('SIGTERM', () => server.close(async () => {
  try { await (await connectionPromise)?.close(); await cloud?.close(); } finally { process.exit(0); }
}));
