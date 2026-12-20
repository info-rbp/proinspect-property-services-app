import { getGcpAccessToken } from './auth.ts';

export interface SecretLoaderOptions {
  projectId?: string;
  secretManagerEnabled?: boolean;
  fetchImpl?: typeof fetch;
}

const RUNTIME_SECRET_NAMES = [
  'DATA_ENCRYPTION_KEY',
  'ENQUIRY_GATEWAY_SECRET',
  'DATABASE_URL',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'RESEND_API_KEY',
  'RECAPTCHA_ENTERPRISE_API_KEY',
  'INTERNAL_TASK_SECRET',
  'REPORT_TOOL_SECRET',
  'GOOGLE_CALENDAR_PRIVATE_KEY',
] as const;

export type RuntimeSecretName = (typeof RUNTIME_SECRET_NAMES)[number];

export function secretResourceName(projectId: string, secretId: string, version = 'latest'): string {
  if (!/^[a-z][a-z0-9-]{4,62}$/i.test(projectId)) {
    throw new Error('INVALID_GCP_PROJECT_ID');
  }
  if (!/^[A-Z0-9_]{2,128}$/.test(secretId)) {
    throw new Error('INVALID_SECRET_ID');
  }
  return `projects/${projectId}/secrets/${secretId}/versions/${version}`;
}

export async function fetchSecretValue(
  projectId: string,
  secretId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string | undefined> {
  const token = await getGcpAccessToken(fetchImpl);
  const resource = secretResourceName(projectId, secretId);
  const res = await fetchImpl(`https://secretmanager.googleapis.com/v1/${resource}:access`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8_000),
  });
  if (res.status === 404) return undefined;
  if (!res.ok) throw new Error(`SECRET_MANAGER_ACCESS_FAILED_${secretId}_${res.status}`);
  const payload = (await res.json()) as { payload?: { data?: string } };
  if (!payload.payload?.data) return undefined;
  return Buffer.from(payload.payload.data, 'base64').toString('utf8');
}

export async function loadRuntimeSecrets(
  baseEnv: Record<string, string | undefined>,
  options: SecretLoaderOptions = {},
): Promise<Record<string, string | undefined>> {
  const env = { ...baseEnv };
  if (!options.secretManagerEnabled || !options.projectId) return env;
  for (const key of RUNTIME_SECRET_NAMES) {
    if (env[key]) continue;
    const value = await fetchSecretValue(options.projectId, key, options.fetchImpl);
    if (value) env[key] = value;
  }
  return env;
}

export { RUNTIME_SECRET_NAMES };
