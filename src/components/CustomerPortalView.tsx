import { Building2, Calendar, ExternalLink, Mail, Plus, RefreshCw, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { buildBookingCalendarDraft } from '../lib/calendarDrafts';
import { buildBookingConfirmationDraft, type GmailEmailDraft } from '../lib/gmailDrafts';
import type { CalendarSyncDraft } from '../shared/calendarConfig';
import { formatAudCents, formatPerthTimeRange } from '../shared/timezone';
import type {
  AuthenticatedUser,
  AvailabilitySlot,
  BookingSummary,
  ClientAccount,
  ClientSubscriptionSummary,
  PropertyRecord,
} from '../shared/types';

interface CustomerPortalViewProps {
  currentUser: AuthenticatedUser | null;
  clients: ClientAccount[];
  onOpenAuthModal: () => void;
  onStartNewBooking: () => void;
  onRequestSendGmailDraft: (draft: GmailEmailDraft) => void;
  onRequestCalendarSync: (draft: CalendarSyncDraft) => void;
}

export function CustomerPortalView({
  currentUser,
  clients,
  onOpenAuthModal,
  onStartNewBooking,
  onRequestSendGmailDraft,
  onRequestCalendarSync,
}: CustomerPortalViewProps) {
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || '');
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [subscription, setSubscription] = useState<ClientSubscriptionSummary | null>(null);
  const [bookings, setBookings] = useState<BookingSummary[]>([]);
  const [invoices, setInvoices] = useState<Array<Record<string, unknown>>>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [rescheduleTargetId, setRescheduleTargetId] = useState<string | null>(null);
  const [newSlotId, setNewSlotId] = useState('');
  const [portalMessage, setPortalMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Onboard new property form
  const [showAddProp, setShowAddProp] = useState(false);
  const [newAddr, setNewAddr] = useState('');
  const [newSuburb, setNewSuburb] = useState('');
  const [newPostcode, setNewPostcode] = useState('6000');

  useEffect(() => {
    if (clients.length > 0 && !selectedClientId) {
      setSelectedClientId(clients[0].id);
    }
  }, [clients, selectedClientId]);

  async function loadPortalData() {
    if (!currentUser || !selectedClientId) return;
    setError(null);
    try {
      const [propsRes, subRes, bkgRes, availRes] = await Promise.all([
        api.getClientProperties(selectedClientId),
        api.getClientSubscription(selectedClientId),
        api.getCustomerPortalBookings(),
        api.getAvailability(),
      ]);
      setProperties(propsRes.properties);
      setSubscription(subRes.subscription);
      setBookings(bkgRes.bookings);
      setInvoices(bkgRes.invoices);
      setSlots(availRes.slots);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load portal data.');
    }
  }

  useEffect(() => {
    loadPortalData();
  }, [currentUser, selectedClientId]);

  if (!currentUser) {
    return (
      <main id="main-content" className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">ProInspect Customer &amp; Agency Portal</h1>
        <p className="text-sm text-slate-600">
          Sign in through the shared ProInspect identity adapter to view authorised properties,
          subscription entitlements, invoices, and operational bookings.
        </p>
        <button
          type="button"
          onClick={onOpenAuthModal}
          className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
        >
          Sign In to ProInspect
        </button>
      </main>
    );
  }

  async function handleOpenBillingPortal() {
    setError(null);
    setPortalMessage(null);
    try {
      const res = await api.createStripeBillingPortal(selectedClientId);
      if (res.isSimulated) {
        setPortalMessage(
          res.warning || 'Stripe Customer Portal runs via hosted redirect when STRIPE_SECRET_KEY is configured.'
        );
      } else {
        window.location.assign(res.url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open Stripe Customer Portal.');
    }
  }

  async function handleAddProperty() {
    setError(null);
    try {
      await api.onboardProperty(selectedClientId, {
        addressLine1: newAddr,
        suburb: newSuburb,
        state: 'WA',
        postcode: newPostcode,
        sector: 'RESIDENTIAL',
      });
      setNewAddr('');
      setNewSuburb('');
      setShowAddProp(false);
      await loadPortalData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Property onboarding failed.');
    }
  }

  async function handleReschedule(bookingId: string) {
    if (!newSlotId) return;
    setError(null);
    try {
      await api.rescheduleAuthenticatedBooking(bookingId, newSlotId, 'Customer requested via portal');
      setRescheduleTargetId(null);
      setNewSlotId('');
      setPortalMessage('Appointment rescheduled and calendar sync updated.');
      await loadPortalData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reschedule failed.');
    }
  }

  async function handleCancel(bookingId: string) {
    setError(null);
    try {
      const res = await api.cancelAuthenticatedBooking(bookingId, 'Cancelled by customer in portal');
      setPortalMessage(
        `Booking cancelled under ${res.cancellationPolicyApplied} (${res.refundEligibilityPct}% refund eligibility).`
      );
      await loadPortalData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancellation failed.');
    }
  }

  return (
    <main id="main-content" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs text-slate-500">
            Signed in as {currentUser.fullName} · {currentUser.role}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-0.5">ProInspect Customer Workspace</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {clients.length > 0 && (
            <select
              aria-label="Select authorised client account"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.tradingName} ({c.clientCode})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleOpenBillingPortal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:border-teal-700 rounded-lg cursor-pointer"
          >
            Stripe Billing Portal
            <ExternalLink className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onStartNewBooking}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
          >
            New Booking
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900">
          {error}
        </div>
      )}
      {portalMessage && (
        <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-950">
          {portalMessage}
        </div>
      )}

      {/* Subscription Entitlements */}
      {subscription && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{subscription.productName}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Status: <span className="font-mono font-semibold text-slate-900">{subscription.status}</span> ·{' '}
                {subscription.restrictions.join(' · ')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {subscription.entitlements.map((ent) => (
              <div key={ent.id} className="p-4 rounded-lg bg-[#FAF9F6] border border-slate-200">
                <p className="text-sm font-semibold text-slate-900">{ent.serviceName}</p>
                <p className="text-xs font-mono text-slate-600 mt-1 tabular-nums">
                  {ent.isExcluded
                    ? 'Excluded (standard fee applies)'
                    : `${ent.allowanceRemaining} of ${ent.allowanceTotal} remaining`}
                </p>
                {ent.notes && <p className="text-xs text-slate-500 mt-1">{ent.notes}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Authorised Portfolio Properties */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-teal-700" />
            Authorised Properties ({properties.length})
          </h2>
          <button
            type="button"
            onClick={() => setShowAddProp((v) => !v)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Onboard Property
          </button>
        </div>

        {showAddProp && (
          <div className="p-4 rounded-lg bg-[#FAF9F6] border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Street address"
              value={newAddr}
              onChange={(e) => setNewAddr(e.target.value)}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            />
            <input
              type="text"
              placeholder="Suburb"
              value={newSuburb}
              onChange={(e) => setNewSuburb(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            />
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="6000"
                value={newPostcode}
                onChange={(e) => setNewPostcode(e.target.value)}
                className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono bg-white"
              />
              <button
                type="button"
                onClick={handleAddProperty}
                className="px-3 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {properties.map((p) => (
            <div key={p.id} className="p-4 rounded-lg border border-slate-200 text-sm">
              <p className="font-semibold text-slate-900">
                {p.lotOrUnit ? `${p.lotOrUnit}, ` : ''}
                {p.addressLine1}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {p.suburb} WA {p.postcode} · {p.sector}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Bookings & Work Orders */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Bookings &amp; Work Orders</h2>
        {bookings.length === 0 ? (
          <p className="text-sm text-slate-600">No bookings recorded for this account yet.</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {bookings.map((b) => (
              <div key={b.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900">{b.bookingReference}</span>
                    <span>·</span>
                    <span>{b.bookingStatus}</span>
                    <span>·</span>
                    <span>Payment: {b.paymentStatus}</span>
                    {b.workOrderNumber && (
                      <>
                        <span>·</span>
                        <span className="font-mono">{b.workOrderNumber}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    {b.serviceName} — {b.propertyAddress}
                  </p>
                  <p className="text-xs font-mono text-slate-600">
                    {formatPerthTimeRange(b.scheduledStartUtc, b.scheduledEndUtc)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const kind =
                        b.bookingStatus === 'CANCELLED'
                          ? 'CANCELLATION'
                          : b.bookingStatus === 'RESCHEDULED'
                          ? 'RESCHEDULE'
                          : b.bookingStatus === 'AWAITING_QUOTE'
                          ? 'QUOTATION'
                          : 'CONFIRMATION';
                      onRequestSendGmailDraft(buildBookingConfirmationDraft(b, { kind }));
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Send Confirmation via Gmail
                  </button>
                  {b.scheduledStartUtc && b.scheduledEndUtc && (
                    <button
                      type="button"
                      onClick={() => onRequestCalendarSync(buildBookingCalendarDraft(b))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:border-teal-700 cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5 text-teal-700" />
                      Sync to Google Calendar
                    </button>
                  )}
                  {b.bookingStatus !== 'CANCELLED' && b.bookingStatus !== 'COMPLETED' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setRescheduleTargetId(b.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancel(b.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    </>
                  )}
                </div>

                {rescheduleTargetId === b.id && (
                  <div className="w-full md:w-auto flex items-center gap-2 pt-2">
                    <select
                      aria-label="New appointment window"
                      value={newSlotId}
                      onChange={(e) => setNewSlotId(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                    >
                      <option value="">Choose new Perth slot</option>
                      {slots
                        .filter((s) => s.capacityAvailable > 0)
                        .slice(0, 12)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {formatPerthTimeRange(s.startTimeUtc, s.endTimeUtc)}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleReschedule(b.id)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Invoices */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Invoices &amp; Account Billing</h2>
        {invoices.length === 0 ? (
          <p className="text-sm text-slate-600">No invoices issued yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-4">Invoice #</th>
                  <th className="py-2 pr-4">Booking Ref</th>
                  <th className="py-2 pr-4">Recipient</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Total (AUD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={String(inv.id)}>
                    <td className="py-2.5 pr-4 font-mono text-xs">{String(inv.invoice_number)}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{String(inv.booking_reference)}</td>
                    <td className="py-2.5 pr-4 text-xs text-slate-700">
                      {String(inv.recipient_name)} ({String(inv.recipient_email)})
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-mono">{String(inv.status)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      {formatAudCents(Number(inv.total_cents))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
