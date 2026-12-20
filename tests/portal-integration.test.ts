import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Workspace, WorkspaceKind } from '../packages/domain/index.ts';
import { portalJourneys, portalJourneyEntry } from '../packages/operations/portal-integration.ts';

const workspace = (kind: WorkspaceKind, role = 'owner'): Workspace => ({
  kind, role, scopeId: 'synthetic', name: 'Synthetic '+kind, href: '/w/'+kind+'/synthetic',
});
const paths = (kind: WorkspaceKind, opts: Parameters<typeof portalJourneys>[0] = {workspace:workspace(kind)}) =>
  portalJourneys({workspace:workspace(kind), ...opts}).flatMap(j=>j.actions.map(a=>a.href));

test('residential owner onboarding connects property, booking, tenancy and document master routes', () => {
  const w=workspace('landlord');
  const empty=portalJourneys({workspace:w});
  assert.deepEqual(empty.map(j=>j.id), ['property-onboarding','service-bookings','tenancy-onboarding']);
  assert.equal(empty[0].detail.includes('Add an authorised residential property'),true);
  assert.ok(!empty.flatMap(j=>j.actions).some(a=>a.label==='Book a service'));
  const ready=portalJourneys({workspace:w,
    properties:[{id:'property1',sector:'residential'}],
    tenancies:[{id:'tenancy1',status:'active'}, {id:'old',status:'ended'}],
    bookings:[{id:'booking1',status:'confirmed'}],
  });
  assert.ok(ready[1].actions.some(a=>a.href===w.href+'/book'));
  assert.ok(ready[1].detail.includes('1 current booking'));
  assert.ok(ready[2].detail.includes('1 current tenancy'));
  assert.ok(ready[2].actions.some(a=>a.href===w.href+'/resident-invitations'));
  assert.equal(portalJourneyEntry(w),w.href+'/portal-journeys');
});

test('agency viewer cannot be offered booking, tenancy mutation or resident invitations', () => {
  const w=workspace('property-manager','viewer');
  const journeys=portalJourneys({workspace:w, properties:[{id:'property1',sector:'residential'}]});
  assert.deepEqual(journeys.map(j=>j.id),['property-onboarding']);
  assert.ok(journeys.every(j=>j.actions.every(a=>!a.href.includes('/book') && !a.href.includes('/resident-invitations'))));
});

test('agency staff roles and restricted applicant records remain separate', () => {
  const manager=workspace('staff');
  const staff=portalJourneys({workspace:manager,staffRole:'operations_manager'});
  assert.deepEqual(staff.map(j=>j.id),['rental-applications','service-delivery']);
  assert.ok(staff[0].actions.some(a=>a.href===manager.href+'/rental-applications'));
  assert.ok(staff[1].actions.some(a=>a.href===manager.href+'/work-orders'));
  assert.equal(staff.some(j=>j.actions.some(a=>a.href.includes('/rental-application/'))),false);
  for(const role of ['inspector','read_only'] as const){
    const all=portalJourneys({workspace:manager,staffRole:role});
    assert.ok(all.every(j=>j.id!=='rental-applications'));
    assert.equal(all.flatMap(j=>j.actions).some(a=>a.href.includes('rental-applications')),false);
  }
  assert.equal(portalJourneyEntry(manager,'read_only'),null);
  assert.equal(portalJourneyEntry(manager,'inspector'),manager.href+'/portal-journeys');
});

test('invited tenant gets only tenancy, requests and issued-document entry points', () => {
  const tenant=workspace('tenant');
  const all=paths('tenant',{workspace:tenant,tenancies:[{id:'t',status:'active'}]});
  assert.deepEqual(all,[tenant.href+'/tenancies',tenant.href+'/requests',tenant.href+'/documents']);
  assert.ok(!all.some(p=>/book|finance|rental-applications|resident-invitations/.test(p)));
  assert.equal(portalJourneyEntry(tenant),tenant.href+'/portal-journeys');
});

test('retired commercial and strata workspaces do not receive new service shortcuts', () => {
  for(const kind of ['commercial','strata-manager','building-manager','building','council','commercial-occupant'] as const){
    const w=workspace(kind);
    assert.deepEqual(portalJourneys({workspace:w}),[]);
    assert.equal(portalJourneyEntry(w),null);
  }
});

test('journeys use only existing master routes and never external specialist stores', () => {
  const contents=readFileSync('apps/platform/app/routes.ts','utf8');
  assert.match(contents, /route\('portal-journeys', 'routes\/portal-journeys.tsx'\)/);
  for(const w of [workspace('landlord'),workspace('property-manager'),workspace('tenant'),workspace('staff')]){
    const links=paths(w.kind,{workspace:w,staffRole:'administrator'});
    for(const link of links){
      assert.ok(link.startsWith(w.href+'/'),link);
      assert.ok(!/firebase|firestore|google\.com|stripe\.com|localStorage|\/imports\//.test(link),link);
      assert.ok(!link.includes('//'),link);
    }
  }
});
