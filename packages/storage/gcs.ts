import { getGcpAccessToken } from '../cloud/auth.ts';

export interface GcsBucketConfig {
  bucket: string;
  fetchImpl?: typeof fetch;
}

export interface StoredObjectMeta {
  key: string;
  size: number;
  httpMetadata?: { contentType?: string };
  customMetadata?: Record<string, string>;
}

export interface StoredObjectResult extends StoredObjectMeta {
  arrayBuffer(): Promise<ArrayBuffer>;
}

/**
 * Validates object keys to prevent path traversal or bucket-root injection.
 */
export function normalizeObjectKey(key: string): string {
  const cleaned = key.trim();
  if (!cleaned || cleaned.startsWith('/') || cleaned.includes('\\') || cleaned.includes('\0')) {
    throw new Error('INVALID_OBJECT_KEY');
  }
  const parts = cleaned.split('/');
  if (parts.some((p) => p === '' || p === '.' || p === '..')) {
    throw new Error('INVALID_OBJECT_KEY');
  }
  return cleaned;
}

/**
 * R2-compatible document bucket adapter backed by Google Cloud Storage JSON API
 * using Workload Identity access tokens.
 */
export class GcsDocumentBucket {
  private readonly bucket: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: GcsBucketConfig) {
    if (!/^[a-z0-9][a-z0-9._-]{1,61}[a-z0-9]$/.test(config.bucket)) {
      throw new Error('INVALID_GCS_BUCKET_NAME');
    }
    this.bucket = config.bucket;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async put(
    key: string,
    value: ArrayBuffer | Uint8Array | string,
    options?: {
      httpMetadata?: { contentType?: string };
      customMetadata?: Record<string, string>;
    },
  ): Promise<StoredObjectMeta> {
    const objectKey = normalizeObjectKey(key);
    const token = await getGcpAccessToken(this.fetchImpl);
    const contentType = options?.httpMetadata?.contentType ?? 'application/octet-stream';
    const bytes =
      typeof value === 'string'
        ? new TextEncoder().encode(value)
        : value instanceof Uint8Array
          ? value
          : new Uint8Array(value);

    const boundary = `proinspect_${crypto.randomUUID().replaceAll('-', '')}`;
    const metadata = JSON.stringify({
      name: objectKey,
      contentType,
      metadata: options?.customMetadata ?? {},
    });

    const preamble = new TextEncoder().encode(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
        `--${boundary}\r\nContent-Type: ${contentType}\r\n\r\n`,
    );
    const closing = new TextEncoder().encode(`\r\n--${boundary}--`);
    const body = new Uint8Array(preamble.byteLength + bytes.byteLength + closing.byteLength);
    body.set(preamble, 0);
    body.set(bytes, preamble.byteLength);
    body.set(closing, preamble.byteLength + bytes.byteLength);

    const url = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(this.bucket)}/o?uploadType=multipart`;
    const res = await this.fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`GCS_PUT_FAILED_${res.status}`);
    return {
      key: objectKey,
      size: bytes.byteLength,
      httpMetadata: { contentType },
      customMetadata: options?.customMetadata,
    };
  }

  async head(key: string): Promise<StoredObjectMeta | null> {
    const objectKey = normalizeObjectKey(key);
    const token = await getGcpAccessToken(this.fetchImpl);
    const url = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(this.bucket)}/o/${encodeURIComponent(objectKey)}`;
    const res = await this.fetchImpl(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GCS_HEAD_FAILED_${res.status}`);
    const data = (await res.json()) as {
      name: string;
      size: string;
      contentType?: string;
      metadata?: Record<string, string>;
    };
    return {
      key: data.name,
      size: Number(data.size ?? 0),
      httpMetadata: { contentType: data.contentType },
      customMetadata: data.metadata,
    };
  }

  async get(key: string): Promise<StoredObjectResult | null> {
    const meta = await this.head(key);
    if (!meta) return null;
    const token = await getGcpAccessToken(this.fetchImpl);
    const url = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(this.bucket)}/o/${encodeURIComponent(meta.key)}?alt=media`;
    const res = await this.fetchImpl(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GCS_GET_FAILED_${res.status}`);
    const buffer = await res.arrayBuffer();
    return {
      ...meta,
      arrayBuffer: async () => buffer,
    };
  }

  async delete(key: string): Promise<void> {
    const objectKey = normalizeObjectKey(key);
    const token = await getGcpAccessToken(this.fetchImpl);
    const url = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(this.bucket)}/o/${encodeURIComponent(objectKey)}`;
    const res = await this.fetchImpl(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status !== 404 && !res.ok) {
      throw new Error(`GCS_DELETE_FAILED_${res.status}`);
    }
  }
}
