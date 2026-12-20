import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const CLIENT_DIR = path.join(ROOT, 'apps/platform/build/client');
const PORT = Number(process.env.PORT ?? 8080);
const HOST = process.env.HOST ?? '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function log(severity, message, extra = {}) {
  const entry = JSON.stringify({ severity, message, time: new Date().toISOString(), ...extra });
  if (severity === 'ERROR' || severity === 'CRITICAL') console.error(entry);
  else console.log(entry);
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(body));
}

function resolveStaticAsset(urlPath) {
  if (!urlPath.startsWith('/') || urlPath.includes('\0')) return null;
  const decoded = decodeURIComponent(urlPath);
  const candidate = path.resolve(CLIENT_DIR, '.' + decoded);
  if (!candidate.startsWith(CLIENT_DIR + path.sep)) return null;
  if (!existsSync(candidate)) return null;
  const st = statSync(candidate);
  return st.isFile() ? candidate : null;
}

function checkInternalAuth(req) {
  const expected = process.env.INTERNAL_TASK_SECRET;
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) return false;
  const supplied = header.slice('Bearer '.length).trim();
  if (!expected || supplied.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < supplied.length; i += 1) {
    diff |= supplied.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

async function readBody(req, maxBytes = 64 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) throw new Error('PAYLOAD_TOO_LARGE');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

const VALID_CRON_JOBS = new Set([
  'open-home-reports',
  'reminders-and-notices',
  'retention',
  'rental-scans',
  'rental-handoffs',
  'wa-reminders',
  'bond-alerts',
  'integrations',
  'calendar-sync',
]);

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  try {
    // Cloud Run startup / liveness probe
    if (url.pathname === '/healthz') {
      return sendJson(res, 200, {
        ok: true,
        service: 'proinspect-platform',
        runtime: 'cloud-run',
        env: process.env.APP_ENV ?? 'staging',
      });
    }

    // Cloud Run readiness probe (verifies core configuration without exposing secrets)
    if (url.pathname === '/readyz') {
      const checks = {
        databaseConfigured: Boolean(process.env.DATABASE_URL || process.env.CLOUD_SQL_CONNECTION_NAME),
        storageConfigured: Boolean(process.env.GCS_DOCUMENTS_BUCKET),
        encryptionConfigured: Boolean(process.env.DATA_ENCRYPTION_KEY),
        botProtectionConfigured: Boolean(process.env.RECAPTCHA_ENTERPRISE_SITE_KEY || process.env.APP_ENV === 'local'),
      };
      const ready = Object.values(checks).every(Boolean);
      return sendJson(res, ready ? 200 : 503, { ok: ready, checks });
    }

    // Authenticated Cloud Tasks event consumer endpoint
    if (url.pathname === '/internal/tasks/events' && req.method === 'POST') {
      if (!checkInternalAuth(req)) {
        return sendJson(res, 401, { ok: false, error: 'UNAUTHORIZED' });
      }
      const raw = await readBody(req);
      const payload = JSON.parse(raw || '{}');
      log('INFO', 'Cloud Task event received', { event: 'cloud_task.received', eventId: payload.eventId ?? null });
      return sendJson(res, 202, { ok: true, accepted: true, eventId: payload.eventId ?? null });
    }

    // Authenticated Cloud Scheduler job trigger endpoint
    if (url.pathname.startsWith('/internal/cron/') && req.method === 'POST') {
      if (!checkInternalAuth(req)) {
        return sendJson(res, 401, { ok: false, error: 'UNAUTHORIZED' });
      }
      const job = url.pathname.slice('/internal/cron/'.length);
      if (!VALID_CRON_JOBS.has(job)) {
        return sendJson(res, 404, { ok: false, error: 'UNKNOWN_JOB' });
      }
      log('INFO', 'Cloud Scheduler job accepted', { event: 'cloud_scheduler.accepted', job });
      return sendJson(res, 202, { ok: true, job, acceptedAt: new Date().toISOString() });
    }

    // Serve built static assets cleanly
    if (req.method === 'GET' || req.method === 'HEAD') {
      const asset = resolveStaticAsset(url.pathname);
      if (asset) {
        const ext = path.extname(asset).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
          'Cache-Control': url.pathname.startsWith('/assets/')
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=3600',
          'X-Content-Type-Options': 'nosniff',
        });
        if (req.method === 'HEAD') return res.end();
        return createReadStream(asset).pipe(res);
      }
    }

    return sendJson(res, 404, {
      ok: false,
      error: 'NOT_FOUND',
      message: 'Mount the compiled React Router SSR handler during Cloud Run deployment.',
    });
  } catch (error) {
    log('ERROR', 'Unhandled request error', {
      event: 'http.error',
      path: url.pathname,
      error: error instanceof Error ? error.message : String(error),
    });
    return sendJson(res, 500, { ok: false, error: 'INTERNAL_ERROR' });
  } finally {
    log('INFO', 'request', {
      event: 'http.request',
      httpRequest: {
        requestMethod: req.method,
        requestUrl: url.pathname,
        status: res.statusCode,
        latency: `${((Date.now() - started) / 1000).toFixed(3)}s`,
      },
    });
  }
});

server.listen(PORT, HOST, () => {
  log('INFO', `ProInspect Cloud Run server listening on ${HOST}:${PORT}`, {
    event: 'server.started',
    port: PORT,
    env: process.env.APP_ENV ?? 'staging',
  });
});

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    log('INFO', `Received ${signal}; shutting down gracefully`, { event: 'server.shutdown' });
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
