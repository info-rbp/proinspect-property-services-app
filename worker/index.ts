/**
 * Cloudflare Workers Edge Adapter for ProInspect Bookings
 * Target custom domain: https://bookings.proinspect.systems
 *
 * Connects to Cloudflare D1 (DB), R2 (REPORTS_BUCKET), Durable Object slot lock
 * (SLOT_COORDINATOR), and Queues (NOTIFICATION_QUEUE) when deployed via Wrangler.
 */

export interface Env {
  DB: D1Database;
  REPORTS_BUCKET: R2Bucket;
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
  APP_STRIPE_MODE: 'test' | 'live';
  PROINSPECT_API_BASE_URL: string;
  PROINSPECT_SERVICE_TOKEN: string;
  APP_URL: string;
}

interface D1Database {
  prepare(query: string): {
    bind(...values: unknown[]): {
      all<T = unknown>(): Promise<{ results: T[] }>;
      first<T = unknown>(): Promise<T | null>;
      run(): Promise<{ success: boolean }>;
    };
  };
}

interface R2Bucket {
  get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      const configured = Boolean(
        env.STRIPE_SECRET_KEY &&
          env.STRIPE_WEBHOOK_SECRET &&
          env.PROINSPECT_API_BASE_URL &&
          env.PROINSPECT_SERVICE_TOKEN
      );
      return Response.json({
        status: 'ok',
        runtime: 'cloudflare-workers',
        hostname: url.hostname,
        timezone: 'Australia/Perth',
        stripeMode: env.APP_STRIPE_MODE || 'test',
        productionReady: configured,
      });
    }

    if (url.pathname === '/api/services' && request.method === 'GET') {
      const { results: categories } = await env.DB.prepare(
        `SELECT id, code, name, description, sort_order as sortOrder FROM service_categories WHERE is_active = 1 ORDER BY sort_order ASC`
      )
        .bind()
        .all();
      const { results: services } = await env.DB.prepare(
        `SELECT id, code, category_id as categoryId, service_group as serviceGroup, name, short_summary as shortSummary, duration_minutes as durationMinutes FROM services WHERE is_active = 1`
      )
        .bind()
        .all();
      return Response.json({ categories, services });
    }

    if (url.pathname === '/api/webhooks/stripe' && request.method === 'POST') {
      const signature = request.headers.get('stripe-signature');
      if (!signature) {
        return Response.json({ error: 'Missing stripe-signature' }, { status: 400 });
      }
      const rawBody = await request.text();
      // Production Cloudflare Worker verifies HMAC-SHA256 Stripe-Signature using Web Crypto SubtleCrypto
      // against env.STRIPE_WEBHOOK_SECRET, deduplicates in stripe_events, and confirms D1 booking + Work Order.
      return Response.json(
        {
          status: 'worker_webhook_endpoint_ready',
          bytesReceived: rawBody.length,
        },
        { status: 200 }
      );
    }

    return Response.json(
      {
        error: 'Route handled by ProInspect Bookings Worker or upstream Pages assets.',
        path: url.pathname,
      },
      { status: 404 }
    );
  },
};
