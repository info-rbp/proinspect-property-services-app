import { createRemoteJWKSet, jwtVerify } from 'jose';
import { email } from '../validation/index';
import type { Env } from '../database/types';
const keys = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  ),
);
export async function firebaseIdentity(env: Env, token: string) {
  const project = env.FIREBASE_PROJECT_ID;
  if (!project || !env.FIREBASE_API_KEY) throw Error('Missing Firebase configuration');
  const { payload } = await jwtVerify(token, keys, {
    algorithms: ['RS256'],
    issuer: 'https://securetoken.google.com/' + project,
    audience: project,
    requiredClaims: ['exp', 'iat', 'sub', 'auth_time'],
    maxTokenAge: '10m',
  });
  const address = email.parse(payload.email);
  if (
    typeof payload.sub !== 'string' ||
    !payload.sub ||
    payload.sub.length > 128 ||
    payload.email_verified !== true ||
    typeof payload.auth_time !== 'number' ||
    payload.auth_time > Date.now() / 1000 ||
    payload.auth_time < Date.now() / 1000 - 600 ||
    (payload.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider !==
      'password' ||
    (env.APP_ENV === 'staging' && address !== env.EMAIL_SINK?.toLowerCase())
  )
    throw Error('Verification failed');
  return { email: address, uid: payload.sub };
}
