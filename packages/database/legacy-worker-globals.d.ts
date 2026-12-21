/**
 * Reference-only ambient types for the retired Cloudflare Worker runtime.
 *
 * The active runtime is Node.js on Google Cloud (see README). Legacy Worker
 * modules and the PostgreSQL/Cloud SQL adapters still reference these global
 * names, so this file declares only the structural surface they use. It adds
 * no runtime code, package or binding, and must not be used to reintroduce a
 * Cloudflare deployment target.
 */

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

interface ScheduledController {
  cron: string;
  scheduledTime: number;
  noRetry(): void;
}

interface MessageBatch<T = unknown> {
  queue: string;
  messages: Array<{ body: T; ack(): void; retry(options?: { delaySeconds?: number }): void }>;
}

interface ExportedHandler<Env = unknown, T = unknown> {
  fetch?(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response>;
  scheduled?(event: ScheduledController, env: Env, ctx: ExecutionContext): void | Promise<void>;
  queue?(batch: MessageBatch<T>, env: Env, ctx: ExecutionContext): void | Promise<void>;
}

// Defaults stay permissive: legacy call sites often read columns straight off
// `first()`/`run()` without annotating the row shape.
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = any>(column?: string): Promise<T | null>;
  run<T = any>(): Promise<{ success: boolean; results?: T[]; meta: { changes: number; [key: string]: any } }>;
  all<T = any>(): Promise<{ success: boolean; results: T[]; meta: { [key: string]: any } }>;
  raw<T = any>(): Promise<T[]>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<Array<{ success: boolean; meta: { changes: number; [key: string]: any }; results?: any[] }>>;
  exec(query: string): Promise<unknown>;
}

interface R2UploadedPart {
  partNumber: number;
  etag: string;
}

interface R2ObjectBody {
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
  body?: ReadableStream;
  size?: number;
}

interface R2MultipartUpload {
  uploadPart(partNumber: number, value: Uint8Array): Promise<R2UploadedPart>;
  complete(parts: R2UploadedPart[]): Promise<{ size: number; [key: string]: any }>;
  abort(): Promise<void>;
}

interface R2Bucket {
  get(key: string): Promise<R2ObjectBody | null>;
  head(key: string): Promise<{ size: number; customMetadata?: Record<string, string>; [key: string]: any } | null>;
  put(key: string, value: unknown, options?: unknown): Promise<unknown>;
  delete(key: string | string[]): Promise<void>;
  createMultipartUpload(key: string, options?: unknown): Promise<R2MultipartUpload>;
}

interface DurableObjectStub {
  fetch(request: Request): Promise<Response>;
}

interface DurableObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStub;
}

interface Queue<T = unknown> {
  send(message: T): Promise<void>;
}

interface Fetcher {
  fetch(input: string | Request, init?: RequestInit): Promise<Response>;
}

interface SendEmail {
  send(message: unknown): Promise<unknown>;
}
