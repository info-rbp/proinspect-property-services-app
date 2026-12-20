import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes, timingSafeEqual } from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const CLIENT_DIR = path.join(ROOT, 'apps/platform/build/client');
const NODE_SSR_ENTRY = path.join(ROOT, 'apps/platform/build/server/node-entry.js');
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

// Lightweight per-instance token-bucket limiter for public mutation routes.
const rateBuckets = new Map();
function checkRateLimit(key, maxRequests = 30, windowMs = 60_000) {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (rateBuckets.size > 5_000) {
      for (const [k, v] of rateBuckets) if (v.resetAt <= now) rateBuckets.delete(k);
    }
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= maxRequests;
}

function log(severity, message, extra = {}) {
  const entry = JSON.stringify({ severity, message, time: new Date().toISOString(), ...extra });
  if (severity === 'ERROR' || severity === 'CRITICAL') console.error(entry);
  else console.log(entry);
}

function securityHeaders(nonce) {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
  if (process.env.APP_ENV && process.env.APP_ENV !== 'local') {
    const turnstileOrigin = process.env.ALLOW_LEGACY_TURNSTILE === 'true' ? ' https://challenges.cloudflare.com' : '';
    headers['Strict-Transport-Security'] = 'max-age=31536000';
    headers['Content-Security-Policy'] =
      `default-src 'self'; script-src 'self' 'nonce-${nonce}'${turnstileOrigin} https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'${turnstileOrigin} https://www.google.com/recaptcha/ https://recaptchaenterprise.googleapis.com; frame-src${turnstileOrigin} https://www.google.com/recaptcha/ https://recaptcha.google.com/; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`;
  }
  return headers;
}

function sendJson(res, status, body, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
}

function resolveStaticAsset(urlPath) {
  if (!urlPath.startsWith('/') || urlPath.includes('\0')) return null;
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const candidate = path.resolve(CLIENT_DIR, '.' + decoded);
  if (!candidate.startsWith(CLIENT_DIR + path.sep)) return null;
  if (!existsSync(candidate)) return null;
  const st = statSync(candidate);
  return st.isFile() ? candidate : null;
}

async function checkInternalRequest(req) {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) return false;
  const supplied = header.slice('Bearer '.length).trim();
  if (!supplied) return false;

  const expected = process.env.INTERNAL_TASK_SECRET;
  if (expected) {
    const a = Buffer.from(supplied, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }

  const audience = process.env.INTERNAL_TASK_AUDIENCE;
  if (audience && supplied.split('.').length === 3) {
    try {
      const verify = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(supplied)}`,
        { signal: AbortSignal.timeout(5_000) },
      );
      if (!verify.ok) return false;
      const claims = await verify.json();
      const validIssuer =
        claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
      const allowedInvoker = process.env.INTERNAL_TASK_INVOKER_EMAIL;
      const emailOk = !allowedInvoker || claims.email === allowedInvoker;
      return Boolean(validIssuer && claims.aud === audience && claims.email_verified === 'true' && emailOk);
    } catch {
      return false;
    }
  }
  return false;
}

async function readBody(req, maxBytes = 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) throw new Error('PAYLOAD_TOO_LARGE');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function loadSsrHandler() {
  if (!existsSync(NODE_SSR_ENTRY)) return null;
  try {
    const mod = await import(pathToFileURL(NODE_SSR_ENTRY).href);
    const { createRequestHandler } = await import('react-router');
    return createRequestHandler(mod, process.env.NODE_ENV ?? 'production');
  } catch (err) {
    log('WARNING', 'Node SSR bundle could not be loaded; running probe/static mode', {
      event: 'ssr.load_skipped',
      reason: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

async function toFetchRequest(req, url) {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) v.forEach((item) => headers.append(k, item));
    else headers.set(k, v);
  }
  const hasBody = !['GET', 'HEAD'].includes(req.method ?? 'GET');
  const body = hasBody ? await readBody(req) : undefined;
  return new Request(url.href, {
    method: req.method,
    headers,
    body,
  });
}

const ssrHandler = await loadSsrHandler();

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const url = new URL(req.url ?? '/', `${proto}://${req.headers.host ?? 'localhost'}`);
  const nonce = randomBytes(16).toString('base64');

  try {
    // Cloud Run startup / liveness probe
    if (url.pathname === '/healthz') {
      return sendJson(res, 200, {
        ok: true,
        service: 'proinspect-platform',
        runtime: 'cloud-run',
        ssrMounted: Boolean(ssrHandler),
        env: process.env.APP_ENV ?? 'staging',
      });
    }

    // Cloud Run readiness probe (verifies core configuration without exposing secrets)
    if (url.pathname === '/readyz') {
      const checks = {
        databaseConfigured: Boolean(process.env.DATABASE_URL || process.env.CLOUD_SQL_CONNECTION_NAME),
        storageConfigured: Boolean(process.env.GCS_DOCUMENTS_BUCKET),
        encryptionConfigured: Boolean(process.env.DATA_ENCRYPTION_KEY),
        botProtectionConfigured: Boolean(
          process.env.RECAPTCHA_ENTERPRISE_SITE_KEY || process.env.APP_ENV === 'local',
        ),
      };
      const ready = Object.values(checks).every(Boolean);
      return sendJson(res, ready ? 200 : 503, { ok: ready, ssrMounted: Boolean(ssrHandler), checks });
    }

    // Rate limit public mutating submissions
    if (
      req.method === 'POST' &&
      (url.pathname.startsWith('/api/public/') ||
        url.pathname === '/contact' ||
        url.pathname.startsWith('/guest/'))
    ) {
      const clientIp = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? 'unknown')
        .split(',')[0]
        .trim();
      if (!checkRateLimit(`post:${clientIp}`, 30, 60_000)) {
        return sendJson(res, 429, { ok: false, error: 'RATE_LIMITED' });
      }
    }

    // Authenticated Cloud Tasks event consumer endpoint
    if (url.pathname === '/internal/tasks/events' && req.method === 'POST') {
      if (!(await checkInternalRequest(req))) {
        return sendJson(res, 401, { ok: false, error: 'UNAUTHORIZED' });
      }
      const raw = (await readBody(req, 64 * 1024)).toString('utf8');
      const payload = JSON.parse(raw || '{}');
      log('INFO', 'Cloud Task event received', {
        event: 'cloud_task.received',
        eventId: payload.eventId ?? null,
      });
      return sendJson(res, 202, { ok: true, accepted: true, eventId: payload.eventId ?? null });
    }

    // Authenticated Cloud Scheduler job trigger endpoint
    if (url.pathname.startsWith('/internal/cron/') && req.method === 'POST') {
      if (!(await checkInternalRequest(req))) {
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

    // Mount compiled React Router SSR handler when Node server bundle is available
    if (ssrHandler) {
      const fetchReq = await toFetchRequest(req, url);
      const response = await ssrHandler(fetchReq);
      const headers = Object.fromEntries(response.headers.entries());
      res.writeHead(response.status, { ...securityHeaders(nonce), ...headers });
      if (req.method === 'HEAD' || !response.body) return res.end();
      const buf = Buffer.from(await response.arrayBuffer());
      return res.end(buf);
    }

    return sendJson(
      res,
      503,
      {
        ok: false,
        error: 'SSR_BUNDLE_MISSING',
        message: 'Build apps/platform/build/server/node-entry.js to serve SSR routes on Cloud Run.',
      },
      securityHeaders(nonce),
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'PAYLOAD_TOO_LARGE') {
      return sendJson(res, 413, { ok: false, error: 'PAYLOAD_TOO_LARGE' });
    }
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
    ssrMounted: Boolean(ssrHandler),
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
