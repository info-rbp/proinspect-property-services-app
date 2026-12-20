/**
 * Node.js / Cloud Run compatibility shim for Cloudflare DurableObject base class.
 * Used exclusively by apps/platform/vite.gcp.config.ts when bundling for Node 22.
 * Cloud Run coordinates booking serialization via PostgreSQL transactions and
 * Cloud Tasks rather than Cloudflare Durable Objects.
 */
export class DurableObject<Env = unknown> {
  protected ctx: unknown;
  protected env: Env;
  constructor(ctx: unknown, env: Env) {
    this.ctx = ctx;
    this.env = env;
  }
}
