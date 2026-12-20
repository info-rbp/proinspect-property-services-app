import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const rootDir = path.resolve(__dirname, '..');
const blueprint = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'firebase-blueprint.json'), 'utf8')
) as {
  entities: Record<
    string,
    {
      title: string;
      description: string;
      type: string;
      properties: Record<
        string,
        {
          type: string;
          format?: string;
          description?: string;
          enum?: unknown[];
          maxLength?: number;
          minLength?: number;
          pattern?: string;
        }
      >;
      required?: string[];
    }
  >;
  firestore: Record<string, { schema: { $ref: string }; description: string }>;
};

const rulesSource = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');

type SimAuth = {
  uid: string;
  email: string;
  email_verified: boolean;
} | null;

type SimDecision = 'ALLOW' | 'PERMISSION_DENIED';

const SERVER_TIME = 'SERVER_TIMESTAMP';
const BOOTSTRAPPED_ADMIN_EMAIL = 'info@remotebusinesspartner.com.au';

function isValidId(id: string): boolean {
  const prop = blueprint.entities.UserProfile.properties.ownerUid;
  const maxLen = prop.maxLength ?? 128;
  const regex = new RegExp(prop.pattern ?? '^[a-zA-Z0-9_-]+$');
  return typeof id === 'string' && id.length >= 1 && id.length <= maxLen && regex.test(id);
}

function isVerifiedUser(auth: SimAuth): boolean {
  return Boolean(auth && auth.uid && auth.email_verified === true);
}

function isBootstrappedAdmin(auth: SimAuth): boolean {
  return isVerifiedUser(auth) && auth!.email === BOOTSTRAPPED_ADMIN_EMAIL;
}

function matchesEntitySchema(entityName: string, data: Record<string, unknown>): boolean {
  const entity = blueprint.entities[entityName];
  if (!entity) return false;
  const required = entity.required ?? [];
  const allowedKeys = Object.keys(entity.properties);
  const dataKeys = Object.keys(data);

  if (!required.every((k) => dataKeys.includes(k))) return false;
  if (!dataKeys.every((k) => allowedKeys.includes(k))) return false;

  for (const key of dataKeys) {
    const def = entity.properties[key];
    const val = data[key];
    if (key === 'scheduledStartUtc' || key === 'scheduledEndUtc') {
      if (val !== null && (typeof val !== 'string' || val.length < 10 || val.length > (def.maxLength ?? 40))) {
        return false;
      }
      continue;
    }
    if (def.format === 'date-time') {
      if (val !== SERVER_TIME) return false;
      continue;
    }
    if (def.type === 'string') {
      if (typeof val !== 'string') return false;
      if (def.minLength !== undefined && val.length < def.minLength) return false;
      if (def.maxLength !== undefined && val.length > def.maxLength) return false;
      if (def.enum && !def.enum.includes(val)) return false;
      if (def.pattern && !(key === 'phone' && val === '')) {
        if (!new RegExp(def.pattern).test(val)) return false;
      }
    } else if (def.type === 'integer') {
      if (typeof val !== 'number' || !Number.isInteger(val)) return false;
    }
  }
  return true;
}

function evaluateSecurityRules(params: {
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: SimAuth;
  data?: Record<string, unknown>;
  existingData?: Record<string, unknown>;
  parentExists?: boolean;
  adminRoster?: Set<string>;
  queryOwnerFilter?: string | null;
}): SimDecision {
  const { path: targetPath, operation, auth, data, existingData, parentExists, adminRoster, queryOwnerFilter } = params;
  const isAdmin = isBootstrappedAdmin(auth) || (isVerifiedUser(auth) && Boolean(adminRoster?.has(auth!.uid)));

  if (operation === 'get' && targetPath === '/test/connection') {
    return 'PERMISSION_DENIED';
  }

  // /admins/{adminId}
  const adminMatch = targetPath.match(/^\/admins\/([^/]+)$/);
  if (adminMatch && operation !== 'list') {
    const adminId = adminMatch[1];
    if (!isValidId(adminId)) return 'PERMISSION_DENIED';
    if (operation === 'get') return auth && (auth.uid === adminId || isAdmin) ? 'ALLOW' : 'PERMISSION_DENIED';
    if (!isBootstrappedAdmin(auth)) return 'PERMISSION_DENIED';
    if (operation === 'create') {
      if (!data || !matchesEntitySchema('AdminMembership', data)) return 'PERMISSION_DENIED';
      return data.uid === adminId ? 'ALLOW' : 'PERMISSION_DENIED';
    }
    if (operation === 'delete') return 'ALLOW';
  }

  // /users/{userId}
  const userMatch = targetPath.match(/^\/users\/([^/]+)$/);
  if (userMatch && operation !== 'list') {
    const userId = userMatch[1];
    if (!isValidId(userId)) return 'PERMISSION_DENIED';
    if (operation === 'get') return auth && (auth.uid === userId || isAdmin) ? 'ALLOW' : 'PERMISSION_DENIED';
    if (!isVerifiedUser(auth)) return 'PERMISSION_DENIED';
    if (operation === 'create') {
      if (!data || !matchesEntitySchema('UserProfile', data)) return 'PERMISSION_DENIED';
      if (data.ownerUid !== userId) return 'PERMISSION_DENIED';
      if (auth!.uid !== userId && !isAdmin) return 'PERMISSION_DENIED';
      if (data.role !== 'CUSTOMER' && !isAdmin) return 'PERMISSION_DENIED';
      return 'ALLOW';
    }
    if (operation === 'update') {
      if (!data || !existingData) return 'PERMISSION_DENIED';
      const merged = { ...existingData, ...data };
      if (!matchesEntitySchema('UserProfile', merged)) return 'PERMISSION_DENIED';
      if (merged.ownerUid !== existingData.ownerUid) return 'PERMISSION_DENIED';
      const affected = Object.keys(data);
      if (isAdmin) return 'ALLOW';
      if (auth!.uid !== userId) return 'PERMISSION_DENIED';
      if (merged.role !== existingData.role) return 'PERMISSION_DENIED';
      return affected.every((k) => k === 'displayName' || k === 'updatedAt') ? 'ALLOW' : 'PERMISSION_DENIED';
    }
    return isAdmin ? 'ALLOW' : 'PERMISSION_DENIED';
  }

  // /users/{userId}/private/{docId}
  const privateMatch = targetPath.match(/^\/users\/([^/]+)\/private\/([^/]+)$/);
  if (privateMatch) {
    const [, userId, docId] = privateMatch;
    if (operation === 'list') return 'PERMISSION_DENIED';
    if (!isValidId(userId) || !isValidId(docId) || docId !== 'info') return 'PERMISSION_DENIED';
    if (operation === 'get') return auth && (auth.uid === userId || isAdmin) ? 'ALLOW' : 'PERMISSION_DENIED';
    if (!isVerifiedUser(auth)) return 'PERMISSION_DENIED';
    if (operation === 'create') {
      if (!parentExists) return 'PERMISSION_DENIED';
      if (!data || !matchesEntitySchema('UserPrivateInfo', data)) return 'PERMISSION_DENIED';
      return data.ownerUid === userId && (auth!.uid === userId || isAdmin) ? 'ALLOW' : 'PERMISSION_DENIED';
    }
  }

  // /users/{userId}/properties/{propertyId}
  const propMatch = targetPath.match(/^\/users\/([^/]+)\/properties\/([^/]+)$/);
  if (propMatch && operation !== 'list') {
    const [, userId, propertyId] = propMatch;
    if (!isValidId(userId) || !isValidId(propertyId)) return 'PERMISSION_DENIED';
    if (operation === 'get') return auth && (auth.uid === userId || isAdmin) ? 'ALLOW' : 'PERMISSION_DENIED';
    if (!isVerifiedUser(auth)) return 'PERMISSION_DENIED';
    if (operation === 'create') {
      if (!parentExists) return 'PERMISSION_DENIED';
      if (!data || !matchesEntitySchema('SavedProperty', data)) return 'PERMISSION_DENIED';
      return data.ownerUid === userId && (auth!.uid === userId || isAdmin) ? 'ALLOW' : 'PERMISSION_DENIED';
    }
  }

  // /bookings list
  if (targetPath === '/bookings' && operation === 'list') {
    if (!auth) return 'PERMISSION_DENIED';
    if (isAdmin) return 'ALLOW';
    return queryOwnerFilter === auth.uid ? 'ALLOW' : 'PERMISSION_DENIED';
  }

  // /bookings/{bookingId}
  const bookingMatch = targetPath.match(/^\/bookings\/([^/]+)$/);
  if (bookingMatch && operation !== 'list') {
    const bookingId = bookingMatch[1];
    if (!isValidId(bookingId)) return 'PERMISSION_DENIED';
    if (operation === 'get') {
      return auth && existingData && (existingData.ownerUid === auth.uid || isAdmin)
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (!isVerifiedUser(auth)) return 'PERMISSION_DENIED';
    if (operation === 'create') {
      if (!data || !matchesEntitySchema('CloudBookingRecord', data)) return 'PERMISSION_DENIED';
      if (data.ownerUid !== auth!.uid) return 'PERMISSION_DENIED';
      return ['DRAFT', 'AWAITING_PAYMENT', 'AWAITING_QUOTE', 'CONFIRMED', 'SCHEDULED'].includes(
        String(data.bookingStatus)
      )
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (operation === 'update') {
      if (!data || !existingData) return 'PERMISSION_DENIED';
      const merged = { ...existingData, ...data };
      if (!matchesEntitySchema('CloudBookingRecord', merged)) return 'PERMISSION_DENIED';
      if (merged.ownerUid !== existingData.ownerUid) return 'PERMISSION_DENIED';
      if (isAdmin) return 'ALLOW';
      if (existingData.ownerUid !== auth!.uid) return 'PERMISSION_DENIED';
      if (existingData.bookingStatus === 'COMPLETED' || existingData.bookingStatus === 'CANCELLED') {
        return 'PERMISSION_DENIED';
      }
      const affected = Object.keys(data);
      const isReschedule =
        ['CONFIRMED', 'SCHEDULED', 'RESCHEDULED'].includes(String(existingData.bookingStatus)) &&
        affected.every((k) =>
          ['bookingStatus', 'schedulingStatus', 'scheduledStartUtc', 'scheduledEndUtc', 'updatedAt'].includes(k)
        ) &&
        ['RESCHEDULED', 'SCHEDULED'].includes(String(merged.bookingStatus)) &&
        ['RESCHEDULED', 'SCHEDULED'].includes(String(merged.schedulingStatus));
      const isCancel =
        affected.every((k) => ['bookingStatus', 'schedulingStatus', 'updatedAt'].includes(k)) &&
        merged.bookingStatus === 'CANCELLED' &&
        merged.schedulingStatus === 'CANCELLED';
      return isReschedule || isCancel ? 'ALLOW' : 'PERMISSION_DENIED';
    }
  }

  return 'PERMISSION_DENIED';
}

describe('Firestore Security Rules & Blueprint Integrity', () => {
  it('enforces Eight Pillars structure, global catch-all, and exact blueprint collections in firestore.rules', () => {
    expect(rulesSource).toContain("rules_version = '2';");
    expect(rulesSource).toContain('match /{document=**} {\n      allow read, write: if false;\n    }');
    expect(rulesSource).toContain('request.auth.token.email_verified == true');
    expect(rulesSource).toContain("request.auth.token.email == 'info@remotebusinesspartner.com.au'");
    expect(rulesSource).toContain('match /admins/{adminId}');
    expect(rulesSource).toContain('match /users/{userId}');
    expect(rulesSource).toContain('match /private/{docId}');
    expect(rulesSource).toContain('match /properties/{propertyId}');
    expect(rulesSource).toContain('match /bookings/{bookingId}');

    // Ensure no blanket signed-in reads or list delegations exist
    expect(rulesSource).not.toMatch(/allow\s+(read|list|get)\s*:\s*if\s+(true|isSignedIn\(\))\s*;/);

    // Ensure blueprint regex constants are injected verbatim into firestore.rules
    expect(rulesSource).toContain(blueprint.entities.UserProfile.properties.ownerUid.pattern!);
    expect(rulesSource).toContain(blueprint.entities.SavedProperty.properties.postcode.pattern!);
    const escapedEmailPattern = blueprint.entities.UserPrivateInfo.properties.email.pattern!.replaceAll('\\', '\\\\');
    expect(rulesSource).toContain(escapedEmailPattern);
  });

  it('rejects all 12 Dirty Dozen adversarial payloads with PERMISSION_DENIED', () => {
    const aliceAuth: SimAuth = { uid: 'user_alice', email: 'alice@example.com', email_verified: true };
    const attackerAuth: SimAuth = { uid: 'user_attacker_1', email: 'attacker@example.com', email_verified: true };

    // 1. Self-assigned ADMIN role on user creation
    expect(
      evaluateSecurityRules({
        path: '/users/user_attacker_1',
        operation: 'create',
        auth: attackerAuth,
        data: {
          ownerUid: 'user_attacker_1',
          displayName: 'Attacker',
          role: 'ADMIN',
          createdAt: SERVER_TIME,
          updatedAt: SERVER_TIME,
        },
      })
    ).toBe('PERMISSION_DENIED');

    // 2. Shadow / ghost field injection
    expect(
      evaluateSecurityRules({
        path: '/users/user_alice',
        operation: 'create',
        auth: aliceAuth,
        data: {
          ownerUid: 'user_alice',
          displayName: 'Alice',
          role: 'CUSTOMER',
          isVerified: true,
          createdAt: SERVER_TIME,
          updatedAt: SERVER_TIME,
        },
      })
    ).toBe('PERMISSION_DENIED');

    // 3. Unverified bootstrapped admin email spoof
    expect(
      evaluateSecurityRules({
        path: '/admins/user_spoof',
        operation: 'create',
        auth: { uid: 'user_spoof', email: BOOTSTRAPPED_ADMIN_EMAIL, email_verified: false },
        data: {
          uid: 'user_spoof',
          email: BOOTSTRAPPED_ADMIN_EMAIL,
          grantedAt: SERVER_TIME,
        },
      })
    ).toBe('PERMISSION_DENIED');

    // 4. Cross-tenant ownerUid spoofing on booking create
    expect(
      evaluateSecurityRules({
        path: '/bookings/bkg_spoof_1',
        operation: 'create',
        auth: attackerAuth,
        data: {
          ownerUid: 'user_victim_1',
          bookingReference: 'PI-WA-99999999',
          serviceCode: 'PRO-RES-01-001',
          serviceName: 'Routine Inspection',
          sector: 'RESIDENTIAL',
          propertyAddress: '10 St Georges Terrace',
          suburb: 'Perth',
          postcode: '6000',
          pathway: 'GUEST',
          bookingStatus: 'CONFIRMED',
          paymentStatus: 'PAID',
          schedulingStatus: 'SCHEDULED',
          scheduledStartUtc: '2026-12-20T01:00:00Z',
          scheduledEndUtc: '2026-12-20T02:00:00Z',
          totalCents: 19500,
          currency: 'AUD',
          createdAt: SERVER_TIME,
          updatedAt: SERVER_TIME,
        },
      })
    ).toBe('PERMISSION_DENIED');

    // 5. Orphaned subcollection property without parent /users/{userId}
    expect(
      evaluateSecurityRules({
        path: '/users/user_no_parent/properties/prop_1',
        operation: 'create',
        auth: { uid: 'user_no_parent', email: 'orphan@example.com', email_verified: true },
        parentExists: false,
        data: {
          ownerUid: 'user_no_parent',
          addressLine1: '12 Hay Street',
          suburb: 'Subiaco',
          state: 'WA',
          postcode: '6008',
          sector: 'RESIDENTIAL',
          bedrooms: 3,
          bathrooms: 2,
          parking: 1,
          propertyNotes: '',
          createdAt: SERVER_TIME,
          updatedAt: SERVER_TIME,
        },
      })
    ).toBe('PERMISSION_DENIED');

    // 6. Cross-user PII read attempt
    expect(
      evaluateSecurityRules({
        path: '/users/user_victim_1/private/info',
        operation: 'get',
        auth: attackerAuth,
      })
    ).toBe('PERMISSION_DENIED');

    // 7. Unfiltered list query on /bookings
    expect(
      evaluateSecurityRules({
        path: '/bookings',
        operation: 'list',
        auth: attackerAuth,
        queryOwnerFilter: null,
      })
    ).toBe('PERMISSION_DENIED');

    // 8. Update-gap role escalation on /users/{userId}
    expect(
      evaluateSecurityRules({
        path: '/users/user_alice',
        operation: 'update',
        auth: aliceAuth,
        existingData: {
          ownerUid: 'user_alice',
          displayName: 'Alice',
          role: 'CUSTOMER',
          createdAt: SERVER_TIME,
          updatedAt: SERVER_TIME,
        },
        data: {
          role: 'ADMIN',
          updatedAt: SERVER_TIME,
        },
      })
    ).toBe('PERMISSION_DENIED');

    // 9. Client-forged timestamp backdating
    expect(
      evaluateSecurityRules({
        path: '/users/user_alice',
        operation: 'create',
        auth: aliceAuth,
        data: {
          ownerUid: 'user_alice',
          displayName: 'Alice',
          role: 'CUSTOMER',
          createdAt: '2020-01-01T00:00:00Z',
          updatedAt: SERVER_TIME,
        },
      })
    ).toBe('PERMISSION_DENIED');

    // 10. Terminal state modification on COMPLETED booking
    expect(
      evaluateSecurityRules({
        path: '/bookings/bkg_completed_1',
        operation: 'update',
        auth: aliceAuth,
        existingData: {
          ownerUid: 'user_alice',
          bookingReference: 'PI-WA-10000001',
          serviceCode: 'PRO-RES-01-001',
          serviceName: 'Routine Inspection',
          sector: 'RESIDENTIAL',
          propertyAddress: '10 St Georges Terrace',
          suburb: 'Perth',
          postcode: '6000',
          pathway: 'SUBSCRIPTION',
          bookingStatus: 'COMPLETED',
          paymentStatus: 'PAID',
          schedulingStatus: 'COMPLETED',
          scheduledStartUtc: '2026-12-20T01:00:00Z',
          scheduledEndUtc: '2026-12-20T02:00:00Z',
          totalCents: 19500,
          currency: 'AUD',
          createdAt: SERVER_TIME,
          updatedAt: SERVER_TIME,
        },
        data: {
          bookingStatus: 'SCHEDULED',
          schedulingStatus: 'SCHEDULED',
          updatedAt: SERVER_TIME,
        },
      })
    ).toBe('PERMISSION_DENIED');

    // 11. Path ID poisoning
    expect(
      evaluateSecurityRules({
        path: '/bookings/bad$id..injection',
        operation: 'create',
        auth: aliceAuth,
        data: { ownerUid: 'user_alice' },
      })
    ).toBe('PERMISSION_DENIED');

    // 12. Non-WA postcode & oversized notes value poisoning
    expect(
      evaluateSecurityRules({
        path: '/users/user_alice/properties/prop_bad',
        operation: 'create',
        auth: aliceAuth,
        parentExists: true,
        data: {
          ownerUid: 'user_alice',
          addressLine1: '12 George St',
          suburb: 'Sydney',
          state: 'NSW',
          postcode: '2000',
          sector: 'RESIDENTIAL',
          bedrooms: 2,
          bathrooms: 1,
          parking: 1,
          propertyNotes: 'x'.repeat(600),
          createdAt: SERVER_TIME,
          updatedAt: SERVER_TIME,
        },
      })
    ).toBe('PERMISSION_DENIED');
  });

  it('allows valid owner operations and verified bootstrapped admin actions', () => {
    const aliceAuth: SimAuth = { uid: 'user_alice', email: 'alice@example.com', email_verified: true };
    const adminAuth: SimAuth = { uid: 'user_owner', email: BOOTSTRAPPED_ADMIN_EMAIL, email_verified: true };

    expect(
      evaluateSecurityRules({
        path: '/users/user_alice',
        operation: 'create',
        auth: aliceAuth,
        data: {
          ownerUid: 'user_alice',
          displayName: 'Alice Smith',
          role: 'CUSTOMER',
          createdAt: SERVER_TIME,
          updatedAt: SERVER_TIME,
        },
      })
    ).toBe('ALLOW');

    expect(
      evaluateSecurityRules({
        path: '/users/user_alice/properties/prop_perth_1',
        operation: 'create',
        auth: aliceAuth,
        parentExists: true,
        data: {
          ownerUid: 'user_alice',
          addressLine1: '240 St Georges Terrace',
          suburb: 'Perth',
          state: 'WA',
          postcode: '6000',
          sector: 'RESIDENTIAL',
          bedrooms: 3,
          bathrooms: 2,
          parking: 1,
          propertyNotes: 'Side gate unlocked.',
          createdAt: SERVER_TIME,
          updatedAt: SERVER_TIME,
        },
      })
    ).toBe('ALLOW');

    expect(
      evaluateSecurityRules({
        path: '/bookings',
        operation: 'list',
        auth: aliceAuth,
        queryOwnerFilter: 'user_alice',
      })
    ).toBe('ALLOW');

    expect(
      evaluateSecurityRules({
        path: '/admins/staff_1',
        operation: 'create',
        auth: adminAuth,
        data: {
          uid: 'staff_1',
          email: 'staff@proinspect.com.au',
          grantedAt: SERVER_TIME,
        },
      })
    ).toBe('ALLOW');
  });
});
