import { createSign } from 'node:crypto';

export const CENTRAL_DATABASE_ID = '1QedKrPtvmDd-UO4tOyG4sGXzYP1QBJs8WK6lsOp4lg4';
const scope = 'https://www.googleapis.com/auth/spreadsheets.readonly';
const tokenUrl = 'https://oauth2.googleapis.com/token';
let cached: { token: string; expires: number } | undefined;

async function accessToken(): Promise<string> {
  if (cached && cached.expires > Date.now() + 60000) return cached.token;
  const email = process.env.PROINSPECT_SHEETS_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.PROINSPECT_SHEETS_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!email || !key) throw new Error('DATABASE_CREDENTIALS_MISSING');
  const now = Math.floor(Date.now() / 1000);
  const encode = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const payload = encode({ alg: 'RS256', typ: 'JWT' }) + '.' + encode({ iss: email, scope, aud: tokenUrl, iat: now, exp: now + 3600 });
  const signature = createSign('RSA-SHA256').update(payload).sign(key).toString('base64url');
  const response = await fetch(tokenUrl, {
    method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: payload + '.' + signature }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('DATABASE_TOKEN_REJECTED');
  const result = await response.json() as { access_token?: string; expires_in?: number };
  if (!result.access_token) throw new Error('DATABASE_TOKEN_REJECTED');
  cached = { token: result.access_token, expires: Date.now() + (result.expires_in || 3600) * 1000 };
  return cached.token;
}

const headers = {
  Services: ['Service_ID', 'Service_Group_ID', 'Service_Name', 'Approval_Status', 'Publication_Status'],
  Service_Prices: ['Price_ID', 'Service_ID', 'Approval_Status', 'Activation_Status'],
  Bookings: ['Booking_ID', 'Service_Order_Line_ID', 'Property_ID', 'Record_Version'],
  System_Settings: ['Setting_Key', 'Setting_Value', 'Approval_Status'],
} as const;

export async function checkCentralDatabase() {
  const token = await accessToken();
  const url = new URL('https://sheets.googleapis.com/v4/spreadsheets/' + CENTRAL_DATABASE_ID + '/values:batchGet');
  for (const name of Object.keys(headers)) url.searchParams.append('ranges', "'" + name + "'!A1:Z1");
  const response = await fetch(url, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('DATABASE_READ_FAILED');
  const data = await response.json() as { valueRanges?: Array<{ values?: string[][] }> };
  const registers = Object.entries(headers).map(([name, expected], i) => ({
    name, valid: expected.every(h => data.valueRanges?.[i]?.values?.[0]?.includes(h)),
  }));
  return { connected: true, schemaValid: registers.every(r => r.valid), mode: 'read-only', registers };
}
