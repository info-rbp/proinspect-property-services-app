import type {
  AuthenticatedUser,
  AvailabilitySlot,
  BookingSummary,
  ClientAccount,
  ClientSubscriptionSummary,
  IntegrationReadiness,
  PropertyRecord,
  ProInspectService,
  ServiceCategory,
} from '../shared/types';
import type { CalendarEventItem } from '../shared/calendarConfig';
import type {
  DriveSpreadsheetFile,
  SheetsDbConfig,
  SpreadsheetTabInfo,
} from '../shared/sheetsConfig';

// In-memory session token only (never stored in localStorage/sessionStorage)
let inMemoryAccessToken: string | null = null;

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  issues?: Array<{ path: string; message: string }>;
  constructor(
    status: number,
    message: string,
    code?: string,
    issues?: Array<{ path: string; message: string }>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers || {});
  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }
  const resp = await fetch(path, { ...init, headers });
  const text = await resp.text();
  const data = text ? JSON.parse(text) : {};
  if (!resp.ok) {
    throw new ApiError(
      resp.status,
      data.error || `Request failed (${resp.status})`,
      data.code,
      data.issues
    );
  }
  return data as T;
}

export const api = {
  getSession: () => apiFetch<{ user: AuthenticatedUser; clients: ClientAccount[] }>('/api/auth/me'),
  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  getHealth: () => apiFetch<IntegrationReadiness & { status: string }>('/api/health'),

  getServices: () =>
    apiFetch<{ categories: ServiceCategory[]; services: ProInspectService[] }>('/api/services'),

  getAvailability: (date?: string) =>
    apiFetch<{ slots: AvailabilitySlot[] }>(
      date ? `/api/availability?date=${encodeURIComponent(date)}` : '/api/availability'
    ),

  createHold: (body: { slotId: string; serviceId: string; sessionToken: string; quantity?: number }) =>
    apiFetch<{ holdId: string; slotId: string; expiresAtUtc: string; quantity: number }>(
      '/api/availability/holds',
      { method: 'POST', body: JSON.stringify(body) }
    ),

  requestEmailVerification: (email: string) =>
    apiFetch<{ verificationId: string; expiresAtUtc: string; devPreviewCode?: string }>(
      '/api/verifications/email/request',
      { method: 'POST', body: JSON.stringify({ email }) }
    ),

  confirmEmailVerification: (email: string, code: string) =>
    apiFetch<{ verificationId: string; verified: boolean }>('/api/verifications/email/confirm', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),

  getHandoffPersonas: () =>
    apiFetch<{
      liveSsoConfigured: boolean;
      personas: Array<{ id: string; email: string; fullName: string; role: string }>;
    }>('/api/auth/handoff-personas'),

  signInHandoff: (payload: { userId?: string; email?: string }) =>
    apiFetch<{ accessToken: string; user: AuthenticatedUser; clients: ClientAccount[] }>(
      '/api/auth/handoff',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  signInWithGoogleToken: async (googleAccessToken: string) => {
    const resp = await fetch('/api/auth/google-handoff', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${googleAccessToken}`,
      },
      body: JSON.stringify({}),
    });
    const text = await resp.text();
    const data = text ? JSON.parse(text) : {};
    if (!resp.ok) {
      throw new ApiError(resp.status, data.error || 'Google sign-in failed', data.code, data.issues);
    }
    return data as { accessToken: string; user: AuthenticatedUser; clients: ClientAccount[] };
  },

  requestEmailSignInLink: (email: string, fullName?: string) =>
    apiFetch<{
      recipientEmail: string;
      subject: string;
      bodyText: string;
      signInUrl: string;
      expiresMinutes: number;
    }>('/api/auth/signin-link', {
      method: 'POST',
      body: JSON.stringify({ email, fullName }),
    }),

  signInWithEmailLink: (token: string) =>
    apiFetch<{ accessToken: string; user: AuthenticatedUser; clients: ClientAccount[] }>(
      '/api/auth/signin-with-link',
      { method: 'POST', body: JSON.stringify({ token }) }
    ),

  sendEmailViaGmail: async (
    googleAccessToken: string,
    payload: {
      to: string;
      subject: string;
      bodyText: string;
      bookingId?: string | null;
      emailQueueId?: string | null;
      templateKey?: string;
    }
  ) => {
    const resp = await fetch('/api/gmail/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${googleAccessToken}`,
      },
      body: JSON.stringify(payload),
    });
    const text = await resp.text();
    const data = text ? JSON.parse(text) : {};
    if (!resp.ok) {
      throw new ApiError(resp.status, data.error || 'Gmail send failed', data.code, data.issues);
    }
    return data as {
      sent: boolean;
      messageId: string;
      threadId: string | null;
      to: string;
      subject: string;
    };
  },

  getCalendarEvents: async (googleAccessToken?: string | null, calendarId?: string) => {
    const headers: Record<string, string> = {};
    if (googleAccessToken) {
      headers.Authorization = `Bearer ${googleAccessToken}`;
    }
    const params = new URLSearchParams();
    if (calendarId) params.set('calendarId', calendarId);
    const qs = params.toString();
    const resp = await fetch(`/api/calendar/events${qs ? `?${qs}` : ''}`, { headers });
    const text = await resp.text();
    const data = text ? JSON.parse(text) : {};
    if (!resp.ok) {
      throw new ApiError(resp.status, data.error || 'Failed to load Google Calendar', data.code, data.issues);
    }
    return data as {
      calendarId: string;
      source: 'GOOGLE_CALENDAR_API' | 'PUBLIC_ICS_FEED';
      events: CalendarEventItem[];
      warning?: string;
    };
  },

  syncCalendarEvent: async (
    googleAccessToken: string,
    payload: {
      action: 'CREATE' | 'UPDATE' | 'DELETE';
      calendarId: string;
      bookingId?: string | null;
      existingEventId?: string | null;
      summary: string;
      location: string;
      description: string;
      startUtc: string;
      endUtc: string;
    }
  ) => {
    const resp = await fetch('/api/calendar/events/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${googleAccessToken}`,
      },
      body: JSON.stringify(payload),
    });
    const text = await resp.text();
    const data = text ? JSON.parse(text) : {};
    if (!resp.ok) {
      throw new ApiError(resp.status, data.error || 'Google Calendar sync failed', data.code, data.issues);
    }
      return data as {
      synced: boolean;
      action: 'CREATE' | 'UPDATE' | 'DELETE';
      calendarId: string;
      eventId: string | null;
      htmlLink: string | null;
    };
  },

  getSheetsConfig: () => apiFetch<{ config: SheetsDbConfig | null }>('/api/sheets/config'),

  saveSheetsConfig: async (
    googleAccessToken: string,
    payload: {
      spreadsheetId: string;
      spreadsheetTitle: string;
      sheetTitle: string;
      spreadsheetUrl?: string | null;
    }
  ) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${googleAccessToken}`,
    };
    if (inMemoryAccessToken) {
      headers['X-ProInspect-Auth'] = `Bearer ${inMemoryAccessToken}`;
    }
    const resp = await fetch('/api/sheets/config', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const text = await resp.text();
    const data = text ? JSON.parse(text) : {};
    if (!resp.ok) {
      throw new ApiError(
        resp.status,
        data.error || 'Failed to save Google Sheets database config',
        data.code,
        data.issues
      );
    }
    return data as { config: SheetsDbConfig };
  },

  listDriveSpreadsheets: async (googleAccessToken: string) => {
    const resp = await fetch('/api/sheets/files', {
      headers: { Authorization: `Bearer ${googleAccessToken}` },
    });
    const text = await resp.text();
    const data = text ? JSON.parse(text) : {};
    if (!resp.ok) {
      throw new ApiError(
        resp.status,
        data.error || 'Failed to list Google Spreadsheets',
        data.code,
        data.issues
      );
    }
    return data as { files: DriveSpreadsheetFile[] };
  },

  getSpreadsheetData: async (
    googleAccessToken: string,
    spreadsheetId: string,
    sheetTitle?: string
  ) => {
    const qs = sheetTitle ? `?sheetTitle=${encodeURIComponent(sheetTitle)}` : '';
    const resp = await fetch(`/api/sheets/spreadsheets/${encodeURIComponent(spreadsheetId)}${qs}`, {
      headers: { Authorization: `Bearer ${googleAccessToken}` },
    });
    const text = await resp.text();
    const data = text ? JSON.parse(text) : {};
    if (!resp.ok) {
      throw new ApiError(
        resp.status,
        data.error || 'Failed to read Google Sheet',
        data.code,
        data.issues
      );
    }
    return data as {
      spreadsheetId: string;
      title: string;
      spreadsheetUrl: string;
      sheets: SpreadsheetTabInfo[];
      activeSheetTitle: string;
      headers: string[];
      rows: string[][];
    };
  },

  createBookingsSpreadsheet: async (
    googleAccessToken: string,
    payload: { title: string; sheetTitle: string }
  ) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${googleAccessToken}`,
    };
    if (inMemoryAccessToken) {
      headers['X-ProInspect-Auth'] = `Bearer ${inMemoryAccessToken}`;
    }
    const resp = await fetch('/api/sheets/spreadsheets', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const text = await resp.text();
    const data = text ? JSON.parse(text) : {};
    if (!resp.ok) {
      throw new ApiError(
        resp.status,
        data.error || 'Failed to create Google Sheet',
        data.code,
        data.issues
      );
    }
    return data as {
      spreadsheetId: string;
      title: string;
      spreadsheetUrl: string;
      sheetTitle: string;
    };
  },

  syncBookingsToSheet: async (
    googleAccessToken: string,
    spreadsheetId: string,
    payload: {
      sheetTitle: string;
      bookingId?: string | null;
      bookingReference?: string | null;
      guestToken?: string | null;
      syncAll?: boolean;
    }
  ) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${googleAccessToken}`,
    };
    if (inMemoryAccessToken) {
      headers['X-ProInspect-Auth'] = `Bearer ${inMemoryAccessToken}`;
    }
    const resp = await fetch(
      `/api/sheets/spreadsheets/${encodeURIComponent(spreadsheetId)}/sync-bookings`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }
    );
    const text = await resp.text();
    const data = text ? JSON.parse(text) : {};
    if (!resp.ok) {
      throw new ApiError(
        resp.status,
        data.error || 'Failed to sync bookings to Google Sheets',
        data.code,
        data.issues
      );
    }
    return data as {
      synced: boolean;
      spreadsheetId: string;
      sheetTitle: string;
      inserted: number;
      updated: number;
      totalProcessed: number;
    };
  },

  getClientProperties: (clientId: string) =>
    apiFetch<{ properties: PropertyRecord[] }>(
      `/api/clients/${encodeURIComponent(clientId)}/properties`
    ),

  onboardProperty: (
    clientId: string,
    payload: {
      addressLine1: string;
      suburb: string;
      state: 'WA';
      postcode: string;
      sector: 'RESIDENTIAL' | 'COMMERCIAL' | 'STRATA';
      bedrooms?: number | null;
      lotOrUnit?: string | null;
      strataPlanRef?: string | null;
      keyReference?: string | null;
      accessNotes?: string;
    }
  ) =>
    apiFetch<{ property: PropertyRecord }>(
      `/api/clients/${encodeURIComponent(clientId)}/properties`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  getClientSubscription: (clientId: string) =>
    apiFetch<{ subscription: ClientSubscriptionSummary | null }>(
      `/api/clients/${encodeURIComponent(clientId)}/subscription`
    ),

  checkEntitlement: (clientId: string, serviceId: string, sector: string) =>
    apiFetch<{
      eligibleForIncluded: boolean;
      entitlementId: string | null;
      reason: string;
      subscriptionStatus: string | null;
    }>(`/api/clients/${encodeURIComponent(clientId)}/entitlement-check`, {
      method: 'POST',
      body: JSON.stringify({ serviceId, sector }),
    }),

  createBooking: (payload: Record<string, unknown>) =>
    apiFetch<{
      deduplicated: boolean;
      booking: BookingSummary;
      checkoutUrl: string | null;
      stripeSessionId: string | null;
      guestManagementToken: string | null;
      quotationId: string | null;
    }>('/api/bookings', { method: 'POST', body: JSON.stringify(payload) }),

  createAgencyBulkBookings: (payload: Record<string, unknown>) =>
    apiFetch<{ bookings: BookingSummary[] }>('/api/agency/bulk-bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getBookingByReference: (ref: string) =>
    apiFetch<{ booking: BookingSummary }>(
      `/api/bookings/reference/${encodeURIComponent(ref)}`
    ),

  completeTestCheckout: (sessionId: string, outcome: 'SUCCEEDED' | 'FAILED') =>
    apiFetch<{ received: boolean; outcome: string }>('/api/stripe/test-checkout-complete', {
      method: 'POST',
      body: JSON.stringify({ sessionId, outcome }),
    }),

  getCustomerPortalBookings: (clientId?: string) =>
    apiFetch<{
      bookings: BookingSummary[];
      invoices: Array<Record<string, unknown>>;
    }>(clientId ? '/api/customer/bookings?clientId=' + encodeURIComponent(clientId) : '/api/customer/bookings'),

  createStripeBillingPortal: (clientId: string) =>
    apiFetch<{ url: string; isSimulated: boolean; warning?: string }>(
      '/api/billing/customer-portal',
      { method: 'POST', body: JSON.stringify({ clientId }) }
    ),

  rescheduleAuthenticatedBooking: (bookingId: string, newSlotId: string, reason: string) =>
    apiFetch<{ booking: BookingSummary }>(
      `/api/bookings/${encodeURIComponent(bookingId)}/reschedule`,
      { method: 'POST', body: JSON.stringify({ newSlotId, reason }) }
    ),

  cancelAuthenticatedBooking: (bookingId: string, reason: string) =>
    apiFetch<{
      booking: BookingSummary;
      cancellationPolicyApplied: string;
      refundEligibilityPct: number;
    }>(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  getGuestBooking: (token: string) =>
    apiFetch<{
      booking: BookingSummary;
      reports: Array<{ id: string; title: string; r2ObjectKey: string; issuedAtUtc: string }>;
      invoices: Array<{ invoiceNumber: string; status: string; totalCents: number; paidAtUtc: string | null }>;
      quotation: Record<string, unknown> | null;
    }>(`/api/guest/booking?token=${encodeURIComponent(token)}`),

  rescheduleGuestBooking: (token: string, newSlotId: string, reason: string) =>
    apiFetch<{ booking: BookingSummary }>('/api/guest/booking/reschedule', {
      method: 'POST',
      body: JSON.stringify({ token, newSlotId, reason }),
    }),

  cancelGuestBooking: (token: string, reason: string) =>
    apiFetch<{
      booking: BookingSummary;
      cancellationPolicyApplied: string;
      refundEligibilityPct: number;
    }>('/api/guest/booking/cancel', {
      method: 'POST',
      body: JSON.stringify({ token, reason }),
    }),

  respondToQuotation: (quotationId: string, decision: 'ACCEPT' | 'DECLINE', slotId?: string) =>
    apiFetch<{
      status: string;
      checkoutUrl: string | null;
      stripeSessionId?: string;
      booking: BookingSummary;
    }>(`/api/quotations/${encodeURIComponent(quotationId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ decision, slotId }),
    }),

  getStaffDashboard: () =>
    apiFetch<{
      bookings: BookingSummary[];
      quotations: Array<Record<string, unknown>>;
      staffUsers: Array<{ id: string; fullName: string; email: string; role: string }>;
      payments: Array<Record<string, unknown>>;
      refunds: Array<Record<string, unknown>>;
      integrationEvents: Array<Record<string, unknown>>;
      stripeEvents: Array<Record<string, unknown>>;
      emailQueue: Array<Record<string, unknown>>;
      auditLogs: Array<Record<string, unknown>>;
      slots: AvailabilitySlot[];
    }>('/api/staff/dashboard'),

  staffAssignInspector: (bookingId: string, staffId: string) =>
    apiFetch<{ booking: BookingSummary }>(
      `/api/staff/bookings/${encodeURIComponent(bookingId)}/assign`,
      { method: 'POST', body: JSON.stringify({ staffId }) }
    ),

  staffProcessRefund: (bookingId: string, reason: string, amountCents?: number) =>
    apiFetch<{ stripeRefundId: string; refundedCents: number; paymentStatus: string }>(
      `/api/staff/bookings/${encodeURIComponent(bookingId)}/refund`,
      { method: 'POST', body: JSON.stringify({ reason, amountCents }) }
    ),

  staffIssueQuotation: (
    quotationId: string,
    amountCents: number,
    scopeNotes: string,
    validDays = 14
  ) =>
    apiFetch<{ quotation: Record<string, unknown> }>(
      `/api/staff/quotations/${encodeURIComponent(quotationId)}/issue`,
      { method: 'POST', body: JSON.stringify({ amountCents, scopeNotes, validDays }) }
    ),

  staffUpsertSlot: (payload: {
    slotDatePerth: string;
    startHourPerth: number;
    durationMinutes: number;
    capacityTotal: number;
    assignedStaffId?: string;
  }) =>
    apiFetch<{ slot: AvailabilitySlot }>('/api/staff/availability/slots', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  staffRetryCalendarSync: (bookingId: string) =>
    apiFetch<{ calendarSyncStatus: string; eventId: string | null; detail: string }>(
      `/api/staff/bookings/${encodeURIComponent(bookingId)}/retry-calendar`,
      { method: 'POST' }
    ),
};
