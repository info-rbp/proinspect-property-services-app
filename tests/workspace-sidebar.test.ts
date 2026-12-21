import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clientSection,
  buildWorkspaceSidebarItems,
} from '../apps/platform/app/lib/workspace-sidebar.ts';

function makeData(overrides: {
  kind: string;
  role?: string;
  staffRole?: string;
  experienceTags?: string[];
  properties?: Array<{ sector?: string }>;
  restrictedEnabled?: boolean;
  amenitiesEnabled?: boolean;
}) {
  return {
    workspace: {
      kind: overrides.kind,
      role: overrides.role ?? 'owner',
      scopeId: 'scope-1',
      name: 'Test Workspace',
      href: `/w/${overrides.kind}/scope-1`,
      experienceTags: overrides.experienceTags ?? [],
    } as any,
    user: {
      id: 'user-1',
      email: 'test@example.com',
      display_name: 'Test User',
      staffRole: overrides.staffRole,
    } as any,
    properties: (overrides.properties ?? []) as any,
    restrictedEnabled: overrides.restrictedEnabled ?? false,
    amenitiesEnabled: overrides.amenitiesEnabled ?? false,
  };
}

test('landlord sees residential management tools and tagged co-living stays contextual', () => {
  const base = buildWorkspaceSidebarItems(makeData({ kind: 'landlord' }));
  assert.ok(base.items.some(([p]) => p === 'properties'));
  assert.ok(base.items.some(([p]) => p === 'bookings'));
  assert.ok(!base.items.some(([p]) => p === 'co-living'));
  assert.ok(!base.items.some(([p]) => p === 'outsourcing'));

  const coLiving = buildWorkspaceSidebarItems(
    makeData({ kind: 'landlord', experienceTags: ['co_living'] }),
  );
  assert.ok(coLiving.secondary.some(([p]) => p === 'co-living'));
});

test('property-manager owner sees outsourcing and owner invitations', () => {
  const res = buildWorkspaceSidebarItems(makeData({ kind: 'property-manager', role: 'owner' }));
  assert.ok(res.items.some(([p]) => p === 'outsourcing'));
  assert.ok(res.items.some(([p]) => p === 'owner-invitations'));
  assert.ok(!res.items.some(([p]) => p === 'commercial-leases'));
});

test('commercial-occupant and building-manager use dedicated compact link sets with retired tools removed', () => {
  const occupant = buildWorkspaceSidebarItems(makeData({ kind: 'commercial-occupant' }));
  assert.deepEqual(
    occupant.items.map(([p]) => p),
    [''],
  );

  const buildingMgr = buildWorkspaceSidebarItems(makeData({ kind: 'building-manager' }));
  assert.ok(!buildingMgr.items.some(([p]) => p === 'facilities'));
  assert.ok(!buildingMgr.items.some(([p]) => p === 'building-communications'));
  assert.ok(buildingMgr.items.some(([p]) => p === ''));
});

test('retired commercial and strata-manager workspaces keep only read-safe historical links', () => {
  for (const kind of ['commercial', 'strata-manager']) {
    const res = buildWorkspaceSidebarItems(
      makeData({
        kind,
        role: 'owner',
        properties: [{ sector: 'commercial' }],
        amenitiesEnabled: true,
      }),
    );
    for (const [path] of res.items) {
      assert.ok(
        [
          '',
          'records',
          'reports',
          'documents',
          'billing',
          'finance',
          'bookings',
          'work-orders',
        ].includes(path),
        `${kind} leaked ${path}`,
      );
    }
  }
});

test('tenant sees tenancy, inspections, my-room, and optional confidential link', () => {
  const res = buildWorkspaceSidebarItems(makeData({ kind: 'tenant', restrictedEnabled: true }));
  assert.ok(res.items.some(([p]) => p === 'tenancies'));
  assert.ok(res.items.some(([p]) => p === 'my-room'));
  assert.ok(res.items.some(([p]) => p === 'confidential'));
  assert.ok(!res.items.some(([p]) => p === 'properties'));
});

test('staff administrator sees primary labels and operations tools while inspector is scoped down', () => {
  const admin = buildWorkspaceSidebarItems(makeData({ kind: 'staff', staffRole: 'administrator' }));
  assert.equal(admin.primary.find(([p]) => p === '')?.[1], 'Today');
  assert.ok(admin.items.some(([p]) => p === 'enquiries'));
  assert.ok(admin.items.some(([p]) => p === 'wa-form-queue'));
  assert.ok(!admin.items.some(([p]) => p === 'market-packs'));

  const inspector = buildWorkspaceSidebarItems(makeData({ kind: 'staff', staffRole: 'inspector' }));
  assert.ok(inspector.items.some(([p]) => p === 'properties'));
  assert.ok(!inspector.items.some(([p]) => p === 'enquiries'));
  assert.ok(!inspector.items.some(([p]) => p === 'administration'));
});

test('client navigation groups every authorised tool and keeps billing controls role scoped', () => {
  for (const kind of ['landlord', 'property-manager']) {
    for (const role of ['owner', 'viewer']) {
      const { primary, secondary, items } = buildWorkspaceSidebarItems(makeData({ kind, role }));
      assert.deepEqual(
        primary.map(([, label]) => label),
        [
          'Dashboard',
          'My Properties',
          'Bookings & Services',
          'Requests & Maintenance',
          'Documents & Reports',
          'Billing & Payments',
          'Settings',
        ],
      );
      const paths = primary.map(([path]) => path);
      for (const [path] of secondary) assert.ok(paths.includes(clientSection(path)), path);
      for (const key of [
        'team',
        'billing',
        'contractor-payments',
        'resident-invitations',
        'document-operations',
      ])
        assert.equal(
          items.some(([path]) => path === key),
          role === 'owner',
        );
      assert.ok(!items.some(([path]) => path === 'administration'));
    }
  }
});
