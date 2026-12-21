import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import blueprint from '../../firebase-blueprint.json';

export const app: FirebaseApp =
  getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

export const db: Firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth: Auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

// --- Blueprint-Synchronized Sanitization & Validation Helpers ---
const USER_PROPS = blueprint.entities.UserProfile.properties;
const PRIVATE_PROPS = blueprint.entities.UserPrivateInfo.properties;
const PROPERTY_PROPS = blueprint.entities.SavedProperty.properties;
const BOOKING_PROPS = blueprint.entities.CloudBookingRecord.properties;

export const BLUEPRINT_PATTERNS = {
  id: new RegExp(USER_PROPS.ownerUid.pattern),
  email: new RegExp(PRIVATE_PROPS.email.pattern),
  phone: new RegExp(PRIVATE_PROPS.phone.pattern),
  postcode: new RegExp(PROPERTY_PROPS.postcode.pattern),
  bookingReference: new RegExp(BOOKING_PROPS.bookingReference.pattern),
  serviceCode: new RegExp(BOOKING_PROPS.serviceCode.pattern),
};

export function sanitizeDocId(raw: string): string {
  const maxLen = USER_PROPS.ownerUid.maxLength;
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned.length > 0 && BLUEPRINT_PATTERNS.id.test(cleaned) ? cleaned : `doc_${Date.now()}`;
}

export function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizePostcode(value: string): string {
  const trimmed = value.trim().slice(0, PROPERTY_PROPS.postcode.maxLength);
  return BLUEPRINT_PATTERNS.postcode.test(trimmed) ? trimmed : '6000';
}

export function sanitizePhone(value: string): string {
  const cleaned = value.replace(/[^0-9+() -]/g, '').trim().slice(0, PRIVATE_PROPS.phone.maxLength);
  if (cleaned.length < 6 || !BLUEPRINT_PATTERNS.phone.test(cleaned)) {
    return '';
  }
  return cleaned;
}

export function clampInt(value: number | null | undefined, min: number, max: number, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

export const BLUEPRINT_LIMITS = {
  displayNameMax: USER_PROPS.displayName.maxLength,
  emailMax: PRIVATE_PROPS.email.maxLength,
  preferredSuburbMax: PRIVATE_PROPS.preferredSuburb.maxLength,
  addressLine1Max: PROPERTY_PROPS.addressLine1.maxLength,
  suburbMax: PROPERTY_PROPS.suburb.maxLength,
  propertyNotesMax: PROPERTY_PROPS.propertyNotes.maxLength,
  bookingRefMax: BOOKING_PROPS.bookingReference.maxLength,
  serviceCodeMax: BOOKING_PROPS.serviceCode.maxLength,
  serviceNameMax: BOOKING_PROPS.serviceName.maxLength,
  propertyAddressMax: BOOKING_PROPS.propertyAddress.maxLength,
  isoDateMax: BOOKING_PROPS.scheduledStartUtc.maxLength,
};
