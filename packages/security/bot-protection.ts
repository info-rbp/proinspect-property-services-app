export type BotProtectionProvider = 'recaptcha_enterprise' | 'turnstile_legacy' | 'local_disabled';

export interface BotProtectionEnv {
  APP_ENV?: string;
  GCP_PROJECT_ID?: string;
  RECAPTCHA_ENTERPRISE_SITE_KEY?: string;
  RECAPTCHA_ENTERPRISE_API_KEY?: string;
  RECAPTCHA_MIN_SCORE?: string;
  ALLOW_LEGACY_TURNSTILE?: string;
  TRUSTED_PROXY_HEADER?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  MARKETING_TURNSTILE_SITE_KEY?: string;
  MARKETING_TURNSTILE_SECRET_KEY?: string;
}

export interface BotVerificationResult {
  ok: boolean;
  provider: BotProtectionProvider;
  score?: number;
  reason?: string;
}

export function resolveBotProtection(env: BotProtectionEnv): {
  provider: BotProtectionProvider;
  siteKey?: string;
} {
  if (env.RECAPTCHA_ENTERPRISE_SITE_KEY && env.GCP_PROJECT_ID && env.RECAPTCHA_ENTERPRISE_API_KEY) {
    return { provider: 'recaptcha_enterprise', siteKey: env.RECAPTCHA_ENTERPRISE_SITE_KEY };
  }
  if (env.ALLOW_LEGACY_TURNSTILE === 'true' && env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY) {
    return { provider: 'turnstile_legacy', siteKey: env.TURNSTILE_SITE_KEY };
  }
  if (env.APP_ENV === 'local') {
    return { provider: 'local_disabled' };
  }
  return { provider: 'recaptcha_enterprise', siteKey: env.RECAPTCHA_ENTERPRISE_SITE_KEY };
}

export async function verifyBotToken(
  env: BotProtectionEnv,
  token: string | undefined,
  expectedAction: string,
  options?: { fetchImpl?: typeof fetch; idempotencyKey?: string; allowedHostnames?: string[] },
): Promise<BotVerificationResult> {
  const fetcher = options?.fetchImpl ?? fetch;
  const resolved = resolveBotProtection(env);
  const allowedHosts = options?.allowedHostnames?.filter(Boolean).map((h) => h.toLowerCase());

  if (resolved.provider === 'local_disabled') {
    return { ok: true, provider: 'local_disabled', score: 1 };
  }

  if (!token || token.length < 10) {
    return { ok: false, provider: resolved.provider, reason: 'TOKEN_REQUIRED' };
  }

  if (resolved.provider === 'recaptcha_enterprise') {
    if (!env.GCP_PROJECT_ID || !env.RECAPTCHA_ENTERPRISE_API_KEY || !env.RECAPTCHA_ENTERPRISE_SITE_KEY) {
      return { ok: false, provider: 'recaptcha_enterprise', reason: 'RECAPTCHA_NOT_CONFIGURED' };
    }
    const minScore = Math.min(Math.max(Number(env.RECAPTCHA_MIN_SCORE ?? 0.5) || 0.5, 0.1), 0.99);
    const endpoint = `https://recaptchaenterprise.googleapis.com/v1/projects/${encodeURIComponent(env.GCP_PROJECT_ID)}/assessments?key=${encodeURIComponent(env.RECAPTCHA_ENTERPRISE_API_KEY)}`;
    const res = await fetcher(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: {
          token,
          siteKey: env.RECAPTCHA_ENTERPRISE_SITE_KEY,
          expectedAction,
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return { ok: false, provider: 'recaptcha_enterprise', reason: `ASSESSMENT_HTTP_${res.status}` };
    }
    const body = (await res.json()) as {
      tokenProperties?: { valid?: boolean; action?: string; hostname?: string; invalidReason?: string };
      riskAnalysis?: { score?: number };
    };
    if (!body.tokenProperties?.valid) {
      return {
        ok: false,
        provider: 'recaptcha_enterprise',
        reason: body.tokenProperties?.invalidReason ?? 'INVALID_TOKEN',
      };
    }
    if (body.tokenProperties.action && body.tokenProperties.action !== expectedAction) {
      return { ok: false, provider: 'recaptcha_enterprise', reason: 'ACTION_MISMATCH' };
    }
    if (
      allowedHosts?.length &&
      (!body.tokenProperties.hostname ||
        !allowedHosts.includes(body.tokenProperties.hostname.toLowerCase()))
    ) {
      return { ok: false, provider: 'recaptcha_enterprise', reason: 'HOSTNAME_MISMATCH' };
    }
    const score = typeof body.riskAnalysis?.score === 'number' ? body.riskAnalysis.score : 0;
    if (score < minScore) {
      return { ok: false, provider: 'recaptcha_enterprise', score, reason: 'LOW_SCORE' };
    }
    return { ok: true, provider: 'recaptcha_enterprise', score };
  }

  // Legacy Cloudflare Turnstile compatibility path during transition
  if (!env.TURNSTILE_SECRET_KEY) {
    return { ok: false, provider: 'turnstile_legacy', reason: 'TURNSTILE_NOT_CONFIGURED' };
  }
  const params = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token });
  if (options?.idempotencyKey) params.set('idempotency_key', options.idempotencyKey);
  const res = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: params,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    return { ok: false, provider: 'turnstile_legacy', reason: `SITEVERIFY_HTTP_${res.status}` };
  }
  const data = (await res.json()) as { success?: boolean; action?: string; hostname?: string };
  if (!data.success) return { ok: false, provider: 'turnstile_legacy', reason: 'VERIFICATION_FAILED' };
  if (data.action && data.action !== expectedAction) {
    return { ok: false, provider: 'turnstile_legacy', reason: 'ACTION_MISMATCH' };
  }
  if (allowedHosts?.length && (!data.hostname || !allowedHosts.includes(data.hostname.toLowerCase()))) {
    return { ok: false, provider: 'turnstile_legacy', reason: 'HOSTNAME_MISMATCH' };
  }
  return { ok: true, provider: 'turnstile_legacy' };
}

/**
 * Derive a rate-limit client key without blindly trusting client-spoofable
 * forwarded IP headers unless the platform explicitly declares TRUSTED_PROXY_HEADER.
 */
export function resolveTrustedClientKey(
  request: Request,
  env: BotProtectionEnv,
  fallbackSignal = 'unknown',
): string {
  const headerName = env.TRUSTED_PROXY_HEADER?.trim();
  if (headerName) {
    const raw = request.headers.get(headerName)?.trim();
    if (raw) {
      // Take the last hop only when reading X-Forwarded-For to resist spoofed prefixes.
      const value = headerName.toLowerCase() === 'x-forwarded-for'
        ? raw.split(',').map((part) => part.trim()).filter(Boolean).at(-1)
        : raw;
      if (value) return `ip:${value}`;
    }
  }
  if (env.APP_ENV === 'local') return 'ip:local';
  return `signal:${fallbackSignal}`;
}
