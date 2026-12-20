import type { Workspace } from '../domain/index';

/**
 * Presentation-only choices for the existing registered booking journey.
 * Server booking APIs continue to enforce active membership, property authority,
 * service eligibility, price, schedule availability and financial obligations.
 * Keep this list aligned with booksServices() in packages/authorization/server.ts.
 */
const REGISTERED_BOOKING_WORKSPACES = new Set<Workspace['kind']>([
  'landlord',
  'property-manager',
  'commercial',
  'strata-manager',
]);

export function bookableWorkspaceChoices(workspaces: readonly Workspace[]): Workspace[] {
  return workspaces.filter(
    (workspace) => REGISTERED_BOOKING_WORKSPACES.has(workspace.kind) && workspace.role !== 'viewer',
  );
}
