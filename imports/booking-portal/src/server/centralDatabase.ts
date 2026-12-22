import { createSign } from 'node:crypto';

export const CENTRAL_DATABASE_ID =
  process.env.PROINSPECT_CENTRAL_DATABASE_ID ||
  '1QedKrPtvmDd-UO4tOyG4sGXzYP1QBJs8WK6lsOp4lg4';
const scope = 'https://www.googleapis.com/auth/spreadsheets.readonly';
const tokenUrl = 'https://oauth2.googleapis.com/token';
let cached: { token: string; expires: number } | undefined;

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: payload + '.' + signature }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('DATABASE_TOKEN_REJECTED');
  const result = await response.json() as { access_token?: string; expires_in?: number };
  if (!result.access_token) throw new Error('DATABASE_TOKEN_REJECTED');
  cached = { token: result.access_token, expires: Date.now() + (result.expires_in || 3600) * 1000 };
  return cached.token;
}

async function fetchWithRetry(url: string | URL, token: string, attempt = 1): Promise<Response> {
  const response = await fetch(url.toString(), {
    headers: { Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(15000),
  });
  if (response.ok || attempt >= MAX_RETRIES) return response;
  await sleep(RETRY_DELAY_MS * attempt);
  return fetchWithRetry(url, token, attempt + 1);
}

const headers = {
  Services: ['Service_ID', 'Service_Group_ID', 'Service_Name', 'Approval_Status', 'Publication_Status'],
  Service_Prices: ['Price_ID', 'Service_ID', 'Approval_Status', 'Activation_Status'],
  Bookings: ['Booking_ID', 'Service_Order_Line_ID', 'Property_ID', 'Record_Version'],
  System_Settings: ['Setting_Key', 'Setting_Value', 'Approval_Status'],
  Clients: ['Client_ID', 'Client_Code', 'Legal_Name', 'Client_Type', 'Billing_Email'],
  Properties: ['Property_ID', 'Client_ID', 'Address_Line_1', 'Suburb', 'Postcode', 'Sector'],
  Service_Categories: ['Category_ID', 'Category_Code', 'Category_Name', 'Sort_Order', 'Is_Active'],
  Subscription_Products: ['Product_ID', 'Product_Code', 'Product_Name', 'Stripe_Product_ID', 'Is_Active'],
} as const;

export interface CentralService {
  serviceId: string;
  serviceGroupId: string;
  serviceName: string;
  approvalStatus: string;
  publicationStatus: string;
}

export interface CentralServicePrice {
  priceId: string;
  serviceId: string;
  approvalStatus: string;
  activationStatus: string;
}

export interface CentralBooking {
  bookingId: string;
  serviceOrderLineId: string;
  propertyId: string;
  recordVersion: string;
}

export interface CentralClient {
  clientId: string;
  clientCode: string;
  legalName: string;
  clientType: string;
  billingEmail: string;
}

export interface CentralProperty {
  propertyId: string;
  clientId: string;
  addressLine1: string;
  suburb: string;
  postcode: string;
  sector: string;
}

export interface CentralServiceCategory {
  categoryId: string;
  categoryCode: string;
  categoryName: string;
  sortOrder: string;
  isActive: string;
}

export interface CentralSubscriptionProduct {
  productId: string;
  productCode: string;
  productName: string;
  stripeProductId: string;
  isActive: string;
}

export interface CentralSystemSetting {
  settingKey: string;
  settingValue: string;
  approvalStatus: string;
}

export interface CentralDatabaseStatus {
  connected: boolean;
  schemaValid: boolean;
  mode: 'read-only';
  registers: Array<{ name: string; valid: boolean }>;
  databaseId: string;
}

function parseRows<T>(values?: string[][]): T[] {
  if (!values || values.length < 2) return [];
  const header = values[0];
  return values.slice(1).map((row) => {
    const record: Record<string, string> = {};
    header.forEach((h, i) => {
      record[h] = row[i] ?? '';
    });
    return record as unknown as T;
  });
}

export async function checkCentralDatabase(): Promise<CentralDatabaseStatus> {
  const token = await accessToken();
  const ranges = Object.keys(headers).map((name) => `'${name}'!A1:Z1`);
  const url = new URL('https://sheets.googleapis.com/v4/spreadsheets/' + CENTRAL_DATABASE_ID + '/values:batchGet');
  for (const range of ranges) url.searchParams.append('ranges', range);
  const response = await fetchWithRetry(url, token);
  if (!response.ok) throw new Error('DATABASE_READ_FAILED');
  const data = await response.json() as { valueRanges?: Array<{ values?: string[][] }> };
  const registers = Object.entries(headers).map(([name, expected], i) => {
    const values = data.valueRanges?.[i]?.values;
    const headerRow = values?.[0] ?? [];
    const valid = expected.every((h) => headerRow.includes(h));
    return { name, valid };
  });
  return {
    connected: true,
    schemaValid: registers.every((r) => r.valid),
    mode: 'read-only',
    registers,
    databaseId: CENTRAL_DATABASE_ID,
  };
}

export async function getServiceCatalogFromCentral(): Promise<{ services: CentralService[]; prices: CentralServicePrice[] }> {
  const token = await accessToken();
  const url = new URL('https://sheets.googleapis.com/v4/spreadsheets/' + CENTRAL_DATABASE_ID + '/values:batchGet');
  url.searchParams.append('ranges', "'Services'!A:Z");
  url.searchParams.append('ranges', "'Service_Prices'!A:Z");
  const response = await fetchWithRetry(url, token);
  if (!response.ok) throw new Error('DATABASE_READ_FAILED');
  const data = await response.json() as { valueRanges?: Array<{ values?: string[][] }> };
  const services = parseRows<CentralService>(data.valueRanges?.[0]?.values);
  const prices = parseRows<CentralServicePrice>(data.valueRanges?.[1]?.values);
  return { services, prices };
}

export async function getBookingsFromCentral(): Promise<CentralBooking[]> {
  const token = await accessToken();
  const url = new URL('https://sheets.googleapis.com/v4/spreadsheets/' + CENTRAL_DATABASE_ID + '/values:batchGet');
  url.searchParams.append('ranges', "'Bookings'!A:Z");
  const response = await fetchWithRetry(url, token);
  if (!response.ok) throw new Error('DATABASE_READ_FAILED');
  const data = await response.json() as { valueRanges?: Array<{ values?: string[][] }> };
  return parseRows<CentralBooking>(data.valueRanges?.[0]?.values);
}

export async function getClientsFromCentral(): Promise<CentralClient[]> {
  const token = await accessToken();
  const url = new URL('https://sheets.googleapis.com/v4/spreadsheets/' + CENTRAL_DATABASE_ID + '/values:batchGet');
  url.searchParams.append('ranges', "'Clients'!A:Z");
  const response = await fetchWithRetry(url, token);
  if (!response.ok) throw new Error('DATABASE_READ_FAILED');
  const data = await response.json() as { valueRanges?: Array<{ values?: string[][] }> };
  return parseRows<CentralClient>(data.valueRanges?.[0]?.values);
}

export async function getPropertiesFromCentral(): Promise<CentralProperty[]> {
  const token = await accessToken();
  const url = new URL('https://sheets.googleapis.com/v4/spreadsheets/' + CENTRAL_DATABASE_ID + '/values:batchGet');
  url.searchParams.append('ranges', "'Properties'!A:Z");
  const response = await fetchWithRetry(url, token);
  if (!response.ok) throw new Error('DATABASE_READ_FAILED');
  const data = await response.json() as { valueRanges?: Array<{ values?: string[][] }> };
  return parseRows<CentralProperty>(data.valueRanges?.[0]?.values);
}

export async function getServiceCategoriesFromCentral(): Promise<CentralServiceCategory[]> {
  const token = await accessToken();
  const url = new URL('https://sheets.googleapis.com/v4/spreadsheets/' + CENTRAL_DATABASE_ID + '/values:batchGet');
  url.searchParams.append('ranges', "'Service_Categories'!A:Z");
  const response = await fetchWithRetry(url, token);
  if (!response.ok) throw new Error('DATABASE_READ_FAILED');
  const data = await response.json() as { valueRanges?: Array<{ values?: string[][] }> };
  return parseRows<CentralServiceCategory>(data.valueRanges?.[0]?.values);
}

export async function getSubscriptionProductsFromCentral(): Promise<CentralSubscriptionProduct[]> {
  const token = await accessToken();
  const url = new URL('https://sheets.googleapis.com/v4/spreadsheets/' + CENTRAL_DATABASE_ID + '/values:batchGet');
  url.searchParams.append('ranges', "'Subscription_Products'!A:Z");
  const response = await fetchWithRetry(url, token);
  if (!response.ok) throw new Error('DATABASE_READ_FAILED');
  const data = await response.json() as { valueRanges?: Array<{ values?: string[][] }> };
  return parseRows<CentralSubscriptionProduct>(data.valueRanges?.[0]?.values);
}

export async function getSystemSettingsFromCentral(): Promise<CentralSystemSetting[]> {
  const token = await accessToken();
  const url = new URL('https://sheets.googleapis.com/v4/spreadsheets/' + CENTRAL_DATABASE_ID + '/values:batchGet');
  url.searchParams.append('ranges', "'System_Settings'!A:Z");
  const response = await fetchWithRetry(url, token);
  if (!response.ok) throw new Error('DATABASE_READ_FAILED');
  const data = await response.json() as { valueRanges?: Array<{ values?: string[][] }> };
  return parseRows<CentralSystemSetting>(data.valueRanges?.[0]?.values);
}

// Write operations are explicitly disabled on the central database connector.
// All writes must go through the approved transactional backend.
export async function centralDatabaseWriteNotSupported(): Promise<never> {
  throw new Error('CENTRAL_DATABASE_WRITE_DISABLED');
}
