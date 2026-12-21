import { useState } from 'react';
import type { WorkspaceData } from '../lib/workspace';
import { Dashboard } from './Dashboard';
import { WorkspaceShell } from './WorkspaceShell';

// Public design fixtures only. This never supplies an identity to the application.
const accounts = {
  'client@proinspect.systems': 'landlord',
  'tenant@proinspect.systems': 'tenant',
  'admin@proinspect.ystems': 'staff',
} as const;
export type DesignAccount = keyof typeof accounts;

// Remember only the selected fixture in this tab. Embedded previews may block storage.
const storageKey = 'proinspect:design-dashboard';
export function restoredDemo(): DesignAccount | null {
  try {
    const value = sessionStorage.getItem(storageKey);
    return value && Object.hasOwn(accounts, value) ? value as DesignAccount : null;
  } catch {
    return null;
  }
}
export function rememberDemo(value: DesignAccount | null) {
  try {
    if (value) sessionStorage.setItem(storageKey, value);
    else sessionStorage.removeItem(storageKey);
  } catch {
    // The in-memory preview remains usable without persistence.
  }
}

export async function designAccount(email: string, password: string) {
  const key = email.trim().toLowerCase();
  if (!Object.hasOwn(accounts, key)) return null;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  const digest = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
  return digest === 'a109e36947ad56de1dca1cc49f0ef8ac9ad9a7b1aa0df41fb3c4cb73c1ff01ea'
    ? (key as DesignAccount)
    : null;
}

function sample(email: DesignAccount): WorkspaceData {
  const kind = accounts[email];
  const staff = kind === 'staff';
  const name = staff ? 'Admin' : kind === 'tenant' ? 'Tenant' : 'Client';
  const property = {
    id: 'sample',
    address: '1 Demo Property Lane',
    suburb: 'Perth',
    state: 'WA',
    postcode: '6000',
    sector: 'residential',
    property_type: 'House',
  };
  const now = new Date().toISOString();
  return {
    user: {
      id: 'sample',
      display_name: 'Demo ' + name,
      email,
      staffRole: staff ? 'administrator' : undefined,
    },
    workspace: {
      kind,
      scopeId: 'sample',
      name: name + ' demo',
      href: '/design-dashboard',
      role: staff ? 'administrator' : kind === 'tenant' ? 'tenant' : 'owner',
    },
    properties: [property],
    requests: [
      {
        id: 'sample',
        property_id: property.id,
        title: 'Kitchen tap repair',
        status: 'open',
        created_at: now,
      },
    ],
    bookings:
      kind === 'tenant'
        ? []
        : [
            {
              id: 'visit',
              property_id: property.id,
              address: property.address,
              service_name: 'Routine inspection',
              status: 'confirmed',
              starts_at: new Date(Date.now() + 86400000).toISOString(),
            },
          ],
    workOrders: [],
    documents: [],
    tenancies: [],
    inspections: [],
    notifications: [],
    staff: [],
    contractors: [],
    services: [],
    subscriptionBookingServices: {},
    professionalPortfolioApproved: false,
    schemes: [],
    approvals: [],
    payments: [],
    plans: [],
    documentRequests: [],
    restrictedEnabled: false,
  };
}

export function DesignDashboard({ email, exit }: { email: DesignAccount; exit: () => void }) {
  const [data] = useState(() => sample(email));
  const [notice, setNotice] = useState(false);
  return (
    <div
      onClickCapture={(event) => {
        if (event.target instanceof Element && event.target.closest('a')) {
          event.preventDefault();
          setNotice(true);
        }
      }}
    >
      <WorkspaceShell data={data} exitDemo={exit}>
        <p className="notice" role="status">
          Dashboard demo · Sample data only
          {notice && ' · Linked pages are unavailable in this preview.'}
        </p>
        <Dashboard data={data} staffReports={[]} />
      </WorkspaceShell>
    </div>
  );
}
