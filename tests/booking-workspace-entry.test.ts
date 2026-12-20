import test from 'node:test';
import assert from 'node:assert/strict';
import type { Workspace, WorkspaceKind } from '../packages/domain/index.ts';
import { bookableWorkspaceChoices } from '../packages/booking/workspace-entry.ts';

function workspace(kind: WorkspaceKind, role = 'owner'): Workspace {
  return { kind, role, scopeId: kind, name: kind, href: '/w/' + kind + '/' + kind };
}

test('registered booking entry includes the current eligible property, commercial and strata workspaces', () => {
  const candidates = [
    workspace('landlord'),
    workspace('property-manager'),
    workspace('commercial'),
    workspace('strata-manager'),
    workspace('tenant'),
    workspace('commercial-occupant'),
    workspace('building'),
    workspace('council'),
    workspace('building-manager'),
    workspace('staff'),
  ];
  assert.deepEqual(bookableWorkspaceChoices(candidates).map(w => w.kind), [
    'landlord', 'property-manager', 'commercial', 'strata-manager',
  ]);
});

test('view-only roles and unverified resident memberships never create booking choices', () => {
  const inputs = [workspace('commercial', 'viewer'), workspace('landlord', 'viewer'), workspace('tenant')];
  assert.deepEqual(bookableWorkspaceChoices(inputs), []);
});

test('selection is presentation only and preserves existing server-authorised workspace data', () => {
  const entry = workspace('strata-manager', 'manager');
  const source = [entry];
  assert.deepEqual(bookableWorkspaceChoices(source), source);
  assert.equal(bookableWorkspaceChoices(source)[0], entry);
});
