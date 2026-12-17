import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { buildBookingCalendarDraft, buildDeleteCalendarEventDraft } from '../lib/calendarDrafts';
import { buildBookingConfirmationDraft, type GmailEmailDraft } from '../lib/gmailDrafts';
import {
  PROINSPECT_GOOGLE_CALENDAR_ID,
  type CalendarEventItem,
  type CalendarSyncDraft,
} from '../shared/calendarConfig';
import { formatAudCents, formatPerthTimeRange } from '../shared/timezone';
import type {
  AuthenticatedUser,
  AvailabilitySlot,
  BookingSummary,
  IntegrationReadiness,
} from '../shared/types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface StaffAdminViewProps {
  currentUser: AuthenticatedUser | null;
  readiness: IntegrationReadiness | null;
  googleEmail: string | null;
  googleAccessToken: string | null;
  gmailSentTick: number;
  calendarSyncTick: number;
  onConnectGoogle: () => Promise<string | null>;
  onGoogleTokenExpired: () => void;
  onOpenAuthModal: () => void;
  onRequestSendGmailDraft: (draft: GmailEmailDraft) => void;
  onRequestCalendarSync: (draft: CalendarSyncDraft) => void;
}

type AdminTab = 'BOOKINGS' | 'QUOTATIONS' | 'AVAILABILITY' | 'FINANCE' | 'INTEGRATIONS';

export function StaffAdminView({
  currentUser,
  readiness,
  googleEmail,
  googleAccessToken,
  gmailSentTick,
  calendarSyncTick,
  onConnectGoogle,
  onGoogleTokenExpired,
  onOpenAuthModal,
  onRequestSendGmailDraft,
  onRequestCalendarSync,
}: StaffAdminViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('BOOKINGS');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [data, setData] = useState<{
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
  } | null>(null);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Quote issuing inputs
  const [quoteAmounts, setQuoteAmounts] = useState<Record<string, string>>({});
  const [quoteNotes, setQuoteNotes] = useState<Record<string, string>>({});

  // Slot creation inputs
  const [slotDate, setSlotDate] = useState(() => {
    const d = new Date(Date.now() + 86400_000 * 3);
    return d.toISOString().slice(0, 10);
  });
  const [slotHour, setSlotHour] = useState('9');
  const [slotCap, setSlotCap] = useState('2');

  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [calendarSource, setCalendarSource] = useState<'GOOGLE_CALENDAR_API' | 'PUBLIC_ICS_FEED'>('PUBLIC_ICS_FEED');
  const [calendarWarning, setCalendarWarning] = useState<string | null>(null);
  const [loadingCalendar, setLoadingCalendar] = useState(false);

  const isStaff = currentUser && (currentUser.role === 'STAFF' || currentUser.role === 'ADMIN');

  async function loadGoogleCalendar() {
    if (!isStaff) return;
    setLoadingCalendar(true);
    setCalendarWarning(null);
    try {
      const calRes = await api.getCalendarEvents(googleAccessToken, PROINSPECT_GOOGLE_CALENDAR_ID);
      setCalendarEvents(calRes.events);
      setCalendarSource(calRes.source);
      if (calRes.warning) setCalendarWarning(calRes.warning);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        onGoogleTokenExpired();
      }
      setCalendarWarning(err instanceof Error ? err.message : 'Unable to load Google Calendar.');
    } finally {
      setLoadingCalendar(false);
    }
  }

  async function loadDashboard() {
    if (!isStaff) return;
    setError(null);
    try {
      const res = await api.getStaffDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load staff operations.');
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [isStaff, gmailSentTick, calendarSyncTick]);

  useEffect(() => {
    loadGoogleCalendar();
  }, [isStaff, googleAccessToken, calendarSyncTick]);

  const filteredBookings = useMemo(() => {
    if (!data) return [];
    return data.bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.bookingStatus !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        b.bookingReference.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.propertyAddress.toLowerCase().includes(q) ||
        b.serviceName.toLowerCase().includes(q)
      );
    });
  }, [data, search, statusFilter]);

  if (!currentUser || !isStaff) {
    return (
      <main id="main-content" className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-teal-700 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-900">ProInspect Staff Operations</h1>
        <p className="text-sm text-slate-600">
          Authorised ProInspect Staff or Admin credentials are required to manage bookings,
          quotations, inspector assignments, refunds, and webhook synchronisation.
        </p>
        <button
          type="button"
          onClick={onOpenAuthModal}
          className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
        >
          Sign In as ProInspect Staff
        </button>
      </main>
    );
  }

  async function handleAssignInspector(bookingId: string, staffId: string) {
    setError(null);
    try {
      await api.staffAssignInspector(bookingId, staffId);
      setMessage('Inspector assigned and canonical Work Order updated.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed.');
    }
  }

  async function handleIssueQuote(quotationId: string) {
    setError(null);
    const dollars = Number(quoteAmounts[quotationId] || '0');
    if (!dollars || dollars <= 0) {
      setError('Enter a valid positive base AUD amount (ex GST).');
      return;
    }
    try {
      await api.staffIssueQuotation(
        quotationId,
        Math.round(dollars * 100),
        quoteNotes[quotationId] || 'Commercial assessment scope approved by ProInspect WA.'
      );
      setMessage('Versioned quotation issued to customer.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue quotation.');
    }
  }

  async function handleProcessRefund(bookingId: string) {
    setError(null);
    try {
      const res = await api.staffProcessRefund(bookingId, 'Staff approved refund');
      setMessage(
        `Refund processed (${res.stripeRefundId}, ${formatAudCents(res.refundedCents)} AUD).`
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refund failed.');
    }
  }

  async function handleRetryCalendar(bookingId: string) {
    setError(null);
    try {
      const res = await api.staffRetryCalendarSync(bookingId);
      setMessage(`Calendar sync result: ${res.calendarSyncStatus} — ${res.detail}`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Calendar retry failed.');
    }
  }

  async function handleAddSlot() {
    setError(null);
    try {
      await api.staffUpsertSlot({
        slotDatePerth: slotDate,
        startHourPerth: Number(slotHour),
        durationMinutes: 90,
        capacityTotal: Number(slotCap),
      });
      setMessage('Availability window updated.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save slot.');
    }
  }

  return (
    <main id="main-content" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs text-slate-500">
            Operations Console · {currentUser.fullName} ({currentUser.role})
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
            Bookings, Work Orders &amp; Integration Health
          </h1>
        </div>

        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 self-start cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Honest Readiness Banner */}
      {readiness && !readiness.productionReady && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              Development Adapter Mode Active (Not Production Ready)
            </p>
            <p className="mt-0.5">
              Active adapters: {readiness.adaptersActive.join(' · ')}. Stripe mode:{' '}
              <span className="font-mono">{readiness.stripeMode}</span>.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900">
          {error}
        </div>
      )}
      {message && (
        <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-950">
          {message}
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Staff administration sections"
        className="flex flex-wrap gap-1.5 p-1 bg-[#F3F2EE] rounded-xl border border-slate-200"
      >
        {(
          [
            ['BOOKINGS', 'Bookings & Work Orders'],
            ['QUOTATIONS', 'Quotations'],
            ['AVAILABILITY', 'Perth Availability'],
            ['FINANCE', 'Payments & Refunds'],
            ['INTEGRATIONS', 'Webhooks, Emails & Readiness'],
          ] as Array<[AdminTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: BOOKINGS */}
      {activeTab === 'BOOKINGS' && data && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                aria-label="Search bookings"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search reference, customer, suburb, or service..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <select
              aria-label="Filter by booking status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="AWAITING_PAYMENT">AWAITING_PAYMENT</option>
              <option value="AWAITING_QUOTE">AWAITING_QUOTE</option>
              <option value="AWAITING_APPROVAL">AWAITING_APPROVAL</option>
              <option value="RESCHEDULED">RESCHEDULED</option>
              <option value="CANCELLED">CANCELLED</option>
              <option value="FAILED">FAILED</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3">Ref / Pathway</th>
                  <th className="py-2.5 pr-3">Service &amp; Property</th>
                  <th className="py-2.5 pr-3">Perth Window</th>
                  <th className="py-2.5 pr-3">Booking / Payment / Work Order</th>
                  <th className="py-2.5 pr-3">Inspector</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3 align-top">
                      <div className="font-mono font-semibold text-slate-900">{b.bookingReference}</div>
                      <div className="text-slate-500 mt-0.5">{b.pathway}</div>
                    </td>
                    <td className="py-3 pr-3 align-top">
                      <div className="font-medium text-slate-900">{b.serviceName}</div>
                      <div className="text-slate-600 mt-0.5">{b.propertyAddress}</div>
                      <div className="text-slate-500 mt-0.5">{b.customerName}</div>
                    </td>
                    <td className="py-3 pr-3 align-top font-mono text-slate-700">
                      {formatPerthTimeRange(b.scheduledStartUtc, b.scheduledEndUtc)}
                      <div className="text-slate-500 mt-0.5">Cal: {b.calendarSyncStatus}</div>
                    </td>
                    <td className="py-3 pr-3 align-top font-mono">
                      <div>Bkg: {b.bookingStatus}</div>
                      <div>Pay: {b.paymentStatus}</div>
                      <div>
                        WO: {b.workOrderNumber ? `${b.workOrderNumber} (${b.workOrderStatus})` : b.workOrderStatus}
                      </div>
                    </td>
                    <td className="py-3 pr-3 align-top">
                      <select
                        aria-label={`Assign inspector for ${b.bookingReference}`}
                        value={b.assignedStaffId || ''}
                        onChange={(e) => handleAssignInspector(b.id, e.target.value)}
                        className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                      >
                        <option value="">Unassigned</option>
                        {data.staffUsers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.fullName}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 text-right align-top space-y-1">
                      <button
                        type="button"
                        onClick={() => onRequestSendGmailDraft(buildBookingConfirmationDraft(b))}
                        className="block ml-auto text-teal-800 hover:underline cursor-pointer"
                      >
                        Send Confirmation via Gmail
                      </button>
                      {b.scheduledStartUtc && b.scheduledEndUtc && (
                        <button
                          type="button"
                          onClick={() => onRequestCalendarSync(buildBookingCalendarDraft(b))}
                          className="block ml-auto text-teal-800 hover:underline cursor-pointer"
                        >
                          {b.googleCalendarEventId && !b.googleCalendarEventId.startsWith('gcal_dev_')
                            ? 'Update Google Calendar'
                            : 'Sync to Google Calendar'}
                        </button>
                      )}
                      {b.scheduledStartUtc && (
                        <button
                          type="button"
                          onClick={() => handleRetryCalendar(b.id)}
                          className="block ml-auto text-slate-600 hover:underline cursor-pointer"
                        >
                          Retry Queue Sync
                        </button>
                      )}
                      {b.paymentStatus === 'PAID' && (
                        <button
                          type="button"
                          onClick={() => handleProcessRefund(b.id)}
                          className="block ml-auto text-red-700 hover:underline cursor-pointer"
                        >
                          Issue Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: QUOTATIONS */}
      {activeTab === 'QUOTATIONS' && data && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Quotation Requests &amp; Issued Quotes</h2>
          {data.quotations.length === 0 ? (
            <p className="text-sm text-slate-600">No quotation requests recorded.</p>
          ) : (
            <div className="space-y-4">
              {data.quotations.map((q) => {
                const qid = String(q.id);
                return (
                  <div key={qid} className="p-4 rounded-lg border border-slate-200 space-y-3 text-sm">
                    <div className="flex flex-wrap justify-between gap-2">
                      <div>
                        <span className="font-mono font-semibold text-slate-900">
                          {String(q.quote_number)}
                        </span>{' '}
                        · {String(q.service_name)} · {String(q.address_line_1)}, {String(q.suburb)}
                      </div>
                      <span className="font-mono text-xs text-slate-700">
                        v{String(q.version)} · {String(q.status)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Customer: {String(q.customer_name)} ({String(q.customer_email)})
                    </p>
                    {q.status === 'REQUESTED' && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2">
                        <input
                          type="number"
                          placeholder="Base AUD (ex GST) e.g. 950"
                          value={quoteAmounts[qid] || ''}
                          onChange={(e) =>
                            setQuoteAmounts((prev) => ({ ...prev, [qid]: e.target.value }))
                          }
                          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                        />
                        <input
                          type="text"
                          placeholder="Scope notes for quotation"
                          value={quoteNotes[qid] || ''}
                          onChange={(e) =>
                            setQuoteNotes((prev) => ({ ...prev, [qid]: e.target.value }))
                          }
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleIssueQuote(qid)}
                          className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg cursor-pointer"
                        >
                          Issue Quote
                        </button>
                      </div>
                    )}
                    {q.total_cents !== null && q.total_cents !== undefined && (
                      <p className="text-xs font-mono text-slate-800">
                        Quoted Total: {formatAudCents(Number(q.total_cents))} inc. GST
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: AVAILABILITY */}
      {activeTab === 'AVAILABILITY' && data && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="p-4 rounded-lg bg-[#FAF9F6] border border-slate-200 space-y-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-teal-700" />
              Configure Perth Appointment Capacity (AWST)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="date"
                aria-label="Perth slot date"
                value={slotDate}
                onChange={(e) => setSlotDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              />
              <select
                aria-label="Perth start hour"
                value={slotHour}
                onChange={(e) => setSlotHour(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {[7, 8, 9, 10, 11, 13, 14, 15, 16].map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00 AWST
                  </option>
                ))}
              </select>
              <input
                type="number"
                aria-label="Capacity total"
                min={1}
                max={10}
                value={slotCap}
                onChange={(e) => setSlotCap(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono bg-white"
              />
              <button
                type="button"
                onClick={handleAddSlot}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg cursor-pointer"
              >
                Save Slot Capacity
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {data.slots.slice(0, 18).map((s) => (
              <div key={s.id} className="p-3 rounded-lg border border-slate-200 flex justify-between">
                <div>
                  <div className="font-mono font-semibold text-slate-900">
                    {formatPerthTimeRange(s.startTimeUtc, s.endTimeUtc)}
                  </div>
                  <div className="text-slate-500 mt-0.5">{s.assignedStaffName || 'Unassigned'}</div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div>Cap: {s.capacityTotal}</div>
                  <div className="text-teal-800">Avail: {s.capacityAvailable}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-5 border-t border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-teal-700" />
                  Connected Google Calendar Events
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono break-all">
                  {PROINSPECT_GOOGLE_CALENDAR_ID} ({calendarSource === 'GOOGLE_CALENDAR_API' ? 'Google API' : 'Public ICS Feed'})
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!googleAccessToken && (
                  <GoogleSignInButton
                    onClick={() => {
                      onConnectGoogle().catch((err) =>
                        setError(err instanceof Error ? err.message : 'Unable to connect Google Calendar.')
                      );
                    }}
                  />
                )}
                <button
                  type="button"
                  onClick={loadGoogleCalendar}
                  disabled={loadingCalendar}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-teal-700 rounded-lg cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingCalendar ? 'animate-spin' : ''}`} />
                  Refresh Calendar
                </button>
              </div>
            </div>

            {calendarWarning && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                {calendarWarning}
              </div>
            )}

            {calendarEvents.length === 0 ? (
              <p className="text-xs text-slate-500">
                No upcoming events found on this Google Calendar in the next 45 days.
              </p>
            ) : (
              <div className="space-y-2">
                {calendarEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{ev.summary}</div>
                      <div className="font-mono text-slate-600 mt-0.5">
                        {formatPerthTimeRange(ev.startUtc, ev.endUtc)}
                      </div>
                      {ev.location && <div className="text-slate-500 mt-0.5">{ev.location}</div>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {googleAccessToken && (
                        <button
                          type="button"
                          onClick={() =>
                            onRequestCalendarSync(
                              buildDeleteCalendarEventDraft(ev, PROINSPECT_GOOGLE_CALENDAR_ID)
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 4: FINANCE */}
      {activeTab === 'FINANCE' && data && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Stripe Payments</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">Booking</th>
                    <th className="py-2 pr-3">Mode</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3 text-right">Amount</th>
                    <th className="py-2 text-right">Refunded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.payments.map((p) => (
                    <tr key={String(p.id)}>
                      <td className="py-2 pr-3 font-mono">{String(p.booking_reference)}</td>
                      <td className="py-2 pr-3 font-mono">{String(p.stripe_mode)}</td>
                      <td className="py-2 pr-3 font-mono">{String(p.status)}</td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums">
                        {formatAudCents(Number(p.amount_cents))}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {formatAudCents(Number(p.refunded_cents))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-slate-900">Refund Requests &amp; Ledger</h2>
            {data.refunds.length === 0 ? (
              <p className="text-xs text-slate-500 mt-2">No refunds recorded.</p>
            ) : (
              <div className="mt-2 space-y-2 text-xs">
                {data.refunds.map((r) => (
                  <div key={String(r.id)} className="p-3 rounded-lg border border-slate-200 flex justify-between">
                    <span>
                      <span className="font-mono font-semibold">{String(r.booking_reference)}</span> ·{' '}
                      {String(r.reason)}
                    </span>
                    <span className="font-mono">
                      {formatAudCents(Number(r.amount_cents))} · {String(r.status)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 5: INTEGRATIONS & READINESS */}
      {activeTab === 'INTEGRATIONS' && data && readiness && (
        <section className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Integration Readiness &amp; Authoritative External Resources
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                <span>Production Ready Claim</span>
                <span className="font-mono font-semibold">
                  {readiness.productionReady ? 'VERIFIED' : 'FALSE (Dev Adapters Active)'}
                </span>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                <span>Stripe Mode / Secret Configured</span>
                <span className="font-mono">
                  {readiness.stripeMode} / {readiness.stripeConfigured ? 'Yes' : 'No (Test Adapter)'}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-800">
                Inaccessible External Project References (Explicitly Flagged)
              </p>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {readiness.inaccessibleExternalResources.map((res) => (
                  <li key={res.url} className="p-2.5 rounded-lg bg-[#FAF9F6] border border-slate-200">
                    <span className="font-semibold text-slate-900">{res.name}</span> — {res.reason}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">Stripe Webhook Events</h3>
              {data.stripeEvents.length === 0 ? (
                <p className="text-xs text-slate-500">No Stripe webhooks received yet.</p>
              ) : (
                data.stripeEvents.map((ev) => (
                  <div key={String(ev.provider_event_id)} className="text-xs p-2.5 rounded border border-slate-100">
                    <div className="font-mono font-semibold">{String(ev.event_type)}</div>
                    <div className="text-slate-500">
                      {String(ev.provider_event_id)} · {String(ev.processing_status)}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Transactional Email Outbox (Access Secrets Redacted)
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {googleAccessToken
                      ? `Gmail connected as ${googleEmail || 'Google Account'}`
                      : 'Connect Gmail to dispatch confirmation and sign-in emails directly.'}
                  </p>
                </div>
                {!googleAccessToken && (
                  <GoogleSignInButton
                    onClick={() => {
                      onConnectGoogle().catch((err) =>
                        setError(err instanceof Error ? err.message : 'Unable to connect Google.')
                      );
                    }}
                  />
                )}
              </div>
              {data.emailQueue.map((em) => (
                <div key={String(em.id)} className="text-xs p-3 rounded-lg border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900">{String(em.subject)}</div>
                    <div className="text-slate-500 mt-0.5">
                      To: {String(em.recipient_email)} · {String(em.template_key)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono">
                      <div>{String(em.status)}</div>
                      <div className="text-emerald-700 flex items-center gap-1 justify-end">
                        <CheckCircle2 className="w-3 h-3" /> Safe
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onRequestSendGmailDraft({
                          label: `Staff Outbox Dispatch (${String(em.template_key)})`,
                          to: String(em.recipient_email),
                          subject: String(em.subject),
                          bodyText: String(em.body_preview || em.subject),
                          templateKey: String(em.template_key || 'GMAIL_OUTBOX'),
                          bookingId: em.booking_id ? String(em.booking_id) : null,
                          emailQueueId: String(em.id),
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Send via Gmail
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
