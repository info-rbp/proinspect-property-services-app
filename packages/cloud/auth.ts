const METADATA_ROOT = 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default';

interface CachedToken {
  value: string;
  expiresAt: number;
}

const tokenCache = new Map<string, CachedToken>();

export async function getGcpAccessToken(fetchImpl: typeof fetch = fetch): Promise<string> {
  const override = process.env.GCP_ACCESS_TOKEN;
  if (override) return override;

  const cacheKey = 'access_token';
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.value;
  }

  const res = await fetchImpl(`${METADATA_ROOT}/token`, {
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(5_000),
  });
  if (!res.ok) {
    throw new Error(`GCP_METADATA_TOKEN_FAILED_${res.status}`);
  }
  const body = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache.set(cacheKey, {
    value: body.access_token,
    expiresAt: Date.now() + Math.max(60, body.expires_in) * 1000,
  });
  return body.access_token;
}

export async function getGcpIdentityToken(
  audience: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const cacheKey = `id_token:${audience}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.value;
  }

  const url = `${METADATA_ROOT}/identity?audience=${encodeURIComponent(audience)}&format=full`;
  const res = await fetchImpl(url, {
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(5_000),
  });
  if (!res.ok) {
    throw new Error(`GCP_IDENTITY_TOKEN_FAILED_${res.status}`);
  }
  const token = (await res.text()).trim();
  tokenCache.set(cacheKey, { value: token, expiresAt: Date.now() + 45 * 60_000 });
  return token;
}

/**
 * Validates that an internal Cloud Tasks or Cloud Scheduler webhook request
 * carries either a matching shared internal bearer secret (for staged smoke
 * tests) or a Google-issued OIDC token whose audience matches the service URL.
 */
export function verifyInternalBearerFormat(authHeader: string | null | undefined): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length >= 20 ? token : null;
}

export async function verifyInternalTaskRequest(
  request: Request,
  options: {
    expectedSecret?: string;
    expectedAudience?: string;
    fetchImpl?: typeof fetch;
  },
): Promise<{ ok: boolean; reason?: string }> {
  const bearer = verifyInternalBearerFormat(request.headers.get('authorization'));
  if (!bearer) return { ok: false, reason: 'MISSING_BEARER_TOKEN' };

  if (options.expectedSecret && bearer.length === options.expectedSecret.length) {
    const a = new TextEncoder().encode(bearer);
    const b = new TextEncoder().encode(options.expectedSecret);
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
    if (diff === 0) return { ok: true };
  }

  // Cloud Tasks / Cloud Scheduler OIDC verification via Google tokeninfo endpoint
  if (options.expectedAudience) {
    const fetcher = options.fetchImpl ?? fetch;
    const res = await fetcher(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(bearer)}`,
      { signal: AbortSignal.timeout(5_000) },
    );
    if (!res.ok) return { ok: false, reason: 'INVALID_OIDC_TOKEN' };
    const info = (await res.json()) as {
      aud?: string;
      email_verified?: string | boolean;
      exp?: string;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    if (info.aud !== options.expectedAudience) return { ok: false, reason: 'OIDC_AUDIENCE_MISMATCH' };
    if (info.email_verified !== true && info.email_verified !== 'true') {
      return { ok: false, reason: 'OIDC_EMAIL_UNVERIFIED' };
    }
    if (!info.exp || Number(info.exp) <= nowSec) return { ok: false, reason: 'OIDC_TOKEN_EXPIRED' };
    return { ok: true };
  }

  return { ok: false, reason: 'UNAUTHORIZED_INTERNAL_CALLER' };
}
