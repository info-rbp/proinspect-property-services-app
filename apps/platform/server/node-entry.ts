import { createRequestHandler, RouterContextProvider } from 'react-router';
import { runtimeContext } from '../../../packages/database/context';
import type { Env } from '../../../packages/database/types';
import { PostgresD1Adapter, buildPostgresConfigFromEnv } from '../../../packages/database/postgres';
import { GcsDocumentBucket } from '../../../packages/storage/gcs';
import { CloudTasksQueue } from '../../../packages/cloud/tasks';
import { handleApi } from '../worker/api';
import { canonicalPageRedirect } from '../../../packages/security/canonical';
import { prelaunchPublicResponse } from '../app/lib/prelaunch';
import { residentialPublicResponse } from '../../../packages/domain/residential-policy';
import { shouldIndexPublicPage } from '../app/lib/public-routes';

let cachedEnv: Env | null = null;

/**
 * Constructs a platform Env bound to Google Cloud adapters (Cloud SQL PG17,
 * Cloud Storage, and Cloud Tasks) rather than Cloudflare Workers bindings.
 */
export function buildCloudRunEnv(source: NodeJS.ProcessEnv = process.env): Env {
  if (cachedEnv) return cachedEnv;
  const pgConfig = buildPostgresConfigFromEnv(source);
  const gcsBucket = source.GCS_DOCUMENTS_BUCKET
    ? new GcsDocumentBucket({ bucket: source.GCS_DOCUMENTS_BUCKET })
    : undefined;
  const tasksQueue =
    source.GCP_PROJECT_ID && source.CLOUD_TASKS_QUEUE && source.CLOUD_TASKS_TARGET_URL
      ? new CloudTasksQueue({
          projectId: source.GCP_PROJECT_ID,
          location: source.GCP_REGION ?? 'australia-southeast2',
          queue: source.CLOUD_TASKS_QUEUE,
          targetUrl: source.CLOUD_TASKS_TARGET_URL,
          serviceAccountEmail: source.CLOUD_TASKS_SERVICE_ACCOUNT,
        })
      : undefined;

  const env = {
    ...source,
    DB: pgConfig ? new PostgresD1Adapter({} as any) : undefined,
    DOCUMENTS: gcsBucket,
    EVENTS: tasksQueue,
  } as unknown as Env;
  cachedEnv = env;
  return env;
}

const noopExecutionContext = {
  waitUntil(promise: Promise<unknown>) {
    promise.catch((err) => {
      console.error(JSON.stringify({ severity: 'ERROR', event: 'background.task_failed', error: String(err) }));
    });
  },
  passThroughOnException() {},
} as unknown as ExecutionContext;

export function createCloudRunHandler(serverBuild: Parameters<typeof createRequestHandler>[0]) {
  const ssrHandle = createRequestHandler(serverBuild, process.env.NODE_ENV ?? 'production');
  return async function handleCloudRunRequest(request: Request, envOverride?: Env): Promise<Response> {
    const env = envOverride ?? buildCloudRunEnv();
    const canonical = canonicalPageRedirect(request, env.APP_ORIGIN, env.APP_ENV);
    if (canonical) return canonical;
    const prelaunch = prelaunchPublicResponse(request, env.APP_ENV);
    if (prelaunch) return prelaunch;
    const retired = residentialPublicResponse(request);
    if (retired) return retired;

    const nonce = btoa(crypto.randomUUID());
    const context = new RouterContextProvider();
    context.set(runtimeContext, { env, ctx: noopExecutionContext, nonce });
    const response = new URL(request.url).pathname.startsWith('/api/')
      ? await handleApi(request, env, noopExecutionContext)
      : await ssrHandle(request, context);

    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'private, no-store');
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'strict-origin');
    headers.set('X-Frame-Options', 'DENY');
    headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    const requestUrl = new URL(request.url);
    if (response.ok && shouldIndexPublicPage(requestUrl.pathname, requestUrl.origin, env.APP_ENV)) {
      headers.delete('X-Robots-Tag');
    } else {
      headers.set('X-Robots-Tag', 'noindex, nofollow');
    }

    if (env.APP_ENV !== 'local') {
      headers.set('Strict-Transport-Security', 'max-age=31536000');
      if (headers.get('Content-Disposition')?.startsWith('attachment')) {
        headers.set('Content-Security-Policy', "sandbox; default-src 'none'");
      } else {
        headers.set(
          'Content-Security-Policy',
          `default-src 'self'; script-src 'self' 'nonce-${nonce}' https://challenges.cloudflare.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://challenges.cloudflare.com https://www.google.com/recaptcha/ https://recaptchaenterprise.googleapis.com; frame-src https://challenges.cloudflare.com https://www.google.com/recaptcha/ https://recaptcha.google.com/; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`,
        );
      }
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };
}
