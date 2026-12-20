import { assert, type Env } from '../../../../packages/database/types';
import { verifyBotToken, type BotProtectionEnv } from '../../../../packages/security/bot-protection';

/**
 * Verifies public form submissions using Google Cloud reCAPTCHA Enterprise
 * when configured, falling back cleanly to legacy Cloudflare Turnstile during
 * migration. Fails closed outside local development.
 */
export async function verifyPublicFormBot(
  env: Env,
  token: string | undefined,
  action: string,
  options?: {
    marketing?: boolean;
    idempotencyKey?: string;
    expectedHostname?: string;
    allowedHostnames?: string[];
    errorCode?: string;
    unavailableCode?: string;
  },
) {
  const extended = env as Env & BotProtectionEnv;
  const botEnv: BotProtectionEnv = {
    APP_ENV: env.APP_ENV,
    GCP_PROJECT_ID: extended.GCP_PROJECT_ID,
    RECAPTCHA_ENTERPRISE_SITE_KEY: extended.RECAPTCHA_ENTERPRISE_SITE_KEY,
    RECAPTCHA_ENTERPRISE_API_KEY: extended.RECAPTCHA_ENTERPRISE_API_KEY,
    RECAPTCHA_MIN_SCORE: extended.RECAPTCHA_MIN_SCORE,
    ALLOW_LEGACY_TURNSTILE: extended.ALLOW_LEGACY_TURNSTILE,
    TRUSTED_PROXY_HEADER: extended.TRUSTED_PROXY_HEADER,
    TURNSTILE_SITE_KEY: options?.marketing ? env.MARKETING_TURNSTILE_SITE_KEY : env.TURNSTILE_SITE_KEY,
    TURNSTILE_SECRET_KEY: options?.marketing ? env.MARKETING_TURNSTILE_SECRET_KEY : env.TURNSTILE_SECRET_KEY,
  };
  const allowedHostnames = options?.allowedHostnames?.length
    ? options.allowedHostnames
    : options?.expectedHostname
      ? [options.expectedHostname]
      : env.APP_ORIGIN
        ? [new URL(env.APP_ORIGIN).hostname]
        : undefined;
  const result = await verifyBotToken(botEnv, token, action, {
    idempotencyKey: options?.idempotencyKey,
    allowedHostnames,
  });
  const unavailable =
    result.reason === 'RECAPTCHA_NOT_CONFIGURED' || result.reason === 'TURNSTILE_NOT_CONFIGURED';
  assert(
    result.ok,
    unavailable ? 503 : 403,
    unavailable ? (options?.unavailableCode ?? 'BOT_VERIFICATION_FAILED') : (options?.errorCode ?? 'BOT_VERIFICATION_FAILED'),
    'Complete the security check before submitting.',
  );
  return result;
}
