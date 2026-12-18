import { Building2, Calendar, ExternalLink, FileSpreadsheet, Mail, Plus, RefreshCw, XCircle } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import { useFirebase } from '../context/FirebaseContext';
import { ClientDashboard } from './ClientDashboard';
import { api } from '../lib/api';
import type { ClientSection } from './ClientPortalLayout';
import { buildBookingCalendarDraft } from '../lib/calendarDrafts';
import { buildBookingConfirmationDraft, type GmailEmailDraft } from '../lib/gmailDrafts';
import { buildSingleBookingSheetsDraft } from '../lib/sheetsDrafts';
import type { CalendarSyncDraft } from '../shared/calendarConfig';
import type { SheetsDbConfig, SheetsSyncDraft } from '../shared/sheetsConfig';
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
  activeSection: ClientSection;
  onSectionChange: (section: ClientSection) => void;
  currentUser: AuthenticatedUser | null;
  clients: ClientAccount[];
  sheetsConfig: SheetsDbConfig | null;
  onOpenAuthModal: () => void;
  onStartNewBooking: () => void;
  onRequestSendGmailDraft: (draft: GmailEmailDraft) => void;
  onRequestCalendarSync: (draft: CalendarSyncDraft) => void;
  onRequestSheetsSync: (draft: SheetsSyncDraft) => void;
}

export function CustomerPortalView({
  activeSection,
  onSectionChange,
  currentUser,
  clients,
  sheetsConfig,
  onOpenAuthModal,
  onStartNewBooking,
  onRequestSendGmailDraft,
  onRequestCalendarSync,
  onRequestSheetsSync,
}: CustomerPortalViewProps) {
  const {
    firebaseUser,
    cloudBookings,
    savedProperties,
    saveCloudProperty,
    updateCloudBookingScheduleOrCancel,
  } = useFirebase();
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || '');
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [subscription, setSubscription] = useState<ClientSubscriptionSummary | null>(null);
  const [bookings, setBookings] = useState<BookingSummary[]>([]);
  const [invoices, setInvoices] = useState<Array<Record<string, unknown>>>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [rescheduleTargetId, setRescheduleTargetId] = useState<string | null>(null);
  const [newSlotId, setNewSlotId] = useState('');
  const [portalMessage, setPortalMessage] = useState<string | null>(null);
  const [loadedAccount, setLoadedAccount] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const [error, setError] = useState<string | null>(null);

  // Onboard new property form
  const [showAddProp, setShowAddProp] = useState(false);
  const [newAddr, setNewAddr] = useState('');
  const [newSuburb, setNewSuburb] = useState('');
  const [newPostcode, setNewPostcode] = useState('6000');

  useEffect(() => {
    if (clients.length > 0 && !clients.some(c => c.id === selectedClientId)) {
      setSelectedClientId(clients[0].id);
    }
  }, [clients, selectedClientId]);

  async function loadPortalData() {
    if (!currentUser || !clients.some(c => c.id === selectedClientId)) return;
    const version = ++requestVersion.current;
    setLoadedAccount(null);
    setError(null);
    try {
      const [propsRes, subRes, bkgRes, availRes] = await Promise.all([
        api.getClientProperties(selectedClientId),
        api.getClientSubscription(selectedClientId),
        api.getCustomerPortalBookings(selectedClientId),
        api.getAvailability(),
      ]);
      if (version !== requestVersion.current) return;
      setProperties(propsRes.properties);
      setSubscription(subRes.subscription);
      setBookings(bkgRes.bookings);
      setInvoices(bkgRes.invoices);
      setSlots(availRes.slots);
      setLoadedAccount(selectedClientId);
    } catch (err) {
      if (version === requestVersion.current) setError(err instanceof Error ? err.message : 'Unable to load portal data.');
    }
  }

  useEffect(() => {
    loadPortalData();
    return () => { requestVersion.current++; };
  }, [currentUser, selectedClientId]);

  if (!currentUser) {
    return (
      <main id="main-content" className="max-w-[780px] mx-auto px-5 sm:px-8 py-16 text-center space-y-5">
        <p className="pi-eyebrow text-[#147B79]">PROINSPECT CLIENT PORTAL</p>
        <h1 className="pi-h2 text-[#142F38] mx-auto">ProInspect Client Portal</h1>
        <p className="text-[0.95rem] leading-[1.8] text-[#4A6067] max-w-[54ch] mx-auto">
          Sign in to your ProInspect Client Portal to view authorised properties,
          subscription entitlements, invoices, and service bookings.
        </p>
        <button
          type="button"
          onClick={onOpenAuthModal}
          className="px-6 py-3 min-h-[44px] text-[0.87rem] font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg transition-colors cursor-pointer"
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
      if (firebaseUser?.emailVerified) {
        await saveCloudProperty({
          addressLine1: newAddr,
          suburb: newSuburb,
          postcode: newPostcode,
          sector: 'RESIDENTIAL',
        });
      }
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
      const res = await api.rescheduleAuthenticatedBooking(bookingId, newSlotId, 'Customer requested via portal');
      if (firebaseUser?.emailVerified) {
        await updateCloudBookingScheduleOrCancel(res.booking);
      }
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
      if (firebaseUser?.emailVerified) {
        await updateCloudBookingScheduleOrCancel(res.booking);
      }
      setPortalMessage(
        `Booking cancelled under ${res.cancellationPolicyApplied} (${res.refundEligibilityPct}% refund eligibility).`
      );
      await loadPortalData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancellation failed.');
    }
  }

  return (
    <main id="main-content" className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-[60px] py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#DCE5DF]">
        <div>
          <p className="pi-eyebrow text-[#147B79]">
            CLIENT WORKSPACE · SIGNED IN AS {currentUser.fullName.toUpperCase()} · {currentUser.role}
          </p>
          <h1 className="pi-h2 text-[#142F38] mt-1">{({ overview: 'Client Overview', properties: 'My Properties', bookings: 'Services & Bookings', subscription: 'My Subscription', billing: 'Invoices & Payments' } as const)[activeSection]}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {clients.length > 0 && (
            <select
              aria-label="Select authorised client account"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 min-h-[44px] text-sm text-[#142F38]"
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
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] text-[0.87rem] font-semibold text-[#142F38] bg-white border border-[#DCE5DF] hover:border-[#147B79] hover:bg-[#E9EFEC] rounded-lg transition-colors cursor-pointer"
          >
            Stripe Billing Portal
            <ExternalLink className="w-4 h-4 text-[#147B79]" />
          </button>
          <button
            type="button"
            onClick={onStartNewBooking}
            className="px-5 py-2 min-h-[44px] text-[0.87rem] font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg transition-colors cursor-pointer"
          >
            New Booking
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-[3px] bg-red-50 border border-red-200 text-sm text-red-900">
          {error}
        </div>
      )}
      {portalMessage && (
        <div className="p-4 rounded-[3px] bg-[#E9EFEC] border border-[#147B79]/30 text-sm text-[#142F38]">
          {portalMessage}
        </div>
      )}

      {!clients.some(c => c.id === selectedClientId) ? <p role="status">No authorised client account selected.</p> : loadedAccount !== selectedClientId ? <div role="status" className="bg-white border border-[#DCE5DF] p-6">{error ? <button type="button" onClick={loadPortalData} className="underline text-[#135B60]">Retry loading account</button> : 'Loading your account…'}</div> : <>
      {activeSection === 'overview' && <ClientDashboard propertyCount={properties.length} bookings={bookings} invoiceCount={invoices.length} subscription={subscription} onSectionChange={onSectionChange} onStartNewBooking={onStartNewBooking} />}
      {activeSection === 'subscription' && !subscription && <p className="bg-white p-6 border border-[#DCE5DF]">No subscription recorded for this account.</p>}
      {/* Subscription Entitlements */}
      {(activeSection === 'subscription') && subscription && (
        <section className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="pi-eyebrow text-[#147B79]">SUBSCRIPTION SCHEDULE</p>
              <h2 className="pi-h3 text-[#142F38] mt-1">{subscription.productName}</h2>
              <p className="text-xs text-[#4A6067] mt-1">
                Status: <span className="font-mono font-semibold text-[#142F38]">{subscription.status}</span> ·{' '}
                {subscription.restrictions.join(' · ')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {subscription.entitlements.map((ent) => (
              <div key={ent.id} className="p-4 rounded-[3px] bg-[#F5F3EE] border border-[#DCE5DF]">
                <p className="text-sm font-semibold text-[#142F38]">{ent.serviceName}</p>
                <p className="text-xs font-mono text-[#147B79] mt-1.5 tabular-nums font-semibold">
                  {ent.isExcluded
                    ? 'Excluded (standard fee applies)'
                    : `${ent.allowanceRemaining} of ${ent.allowanceTotal} remaining`}
                </p>
                {ent.notes && <p className="text-xs text-[#4A6067] mt-1 leading-relaxed">{ent.notes}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Authorised Portfolio Properties */}
      {(activeSection === 'properties') && <section className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="pi-h3 text-[#142F38] flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#147B79]" strokeWidth={1.75} />
            Authorised Properties ({properties.length})
          </h2>
          <button
            type="button"
            onClick={() => setShowAddProp((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[0.9rem] font-bold text-[#135B60] hover:underline cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Onboard Property
          </button>
        </div>

        {showAddProp && (
          <div className="p-4 rounded-[3px] bg-[#F5F3EE] border border-[#DCE5DF] grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Street address"
              value={newAddr}
              onChange={(e) => setNewAddr(e.target.value)}
              className="sm:col-span-2 rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm text-[#142F38] bg-white"
            />
            <input
              type="text"
              placeholder="Suburb"
              value={newSuburb}
              onChange={(e) => setNewSuburb(e.target.value)}
              className="rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm text-[#142F38] bg-white"
            />
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="6000"
                value={newPostcode}
                onChange={(e) => setNewPostcode(e.target.value)}
                className="w-24 rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm font-mono text-[#142F38] bg-white"
              />
              <button
                type="button"
                onClick={handleAddProperty}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg transition-colors cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {properties.map((p) => (
            <div key={p.id} className="p-4 rounded-[3px] border border-[#DCE5DF] bg-[#F5F3EE]/40 text-sm">
              <p className="font-semibold text-[#142F38]">
                {p.lotOrUnit ? `${p.lotOrUnit}, ` : ''}
                {p.addressLine1}
              </p>
              <p className="text-xs text-[#4A6067] mt-1">
                {p.suburb} WA {p.postcode} · {p.sector}
              </p>
            </div>
          ))}
        </div>

        {firebaseUser && savedProperties.length > 0 && (
          <div className="pt-4 border-t border-[#DCE5DF] space-y-3">
            <h3 className="text-sm font-semibold text-[#142F38]">
              Synced Account Properties ({savedProperties.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {savedProperties.map((sp) => (
                <div key={sp.id} className="p-4 rounded-[3px] border border-[#147B79]/30 bg-[#E9EFEC]/40 text-sm">
                  <p className="font-semibold text-[#142F38]">{sp.addressLine1}</p>
                  <p className="text-xs text-[#4A6067] mt-1">
                    {sp.suburb} WA {sp.postcode} · {sp.sector} · {sp.bedrooms} Bed / {sp.bathrooms} Bath
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>}

      {/* Bookings & Work Orders */}
      {(activeSection === 'bookings') && <section className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 space-y-4">
        <h2 className="pi-h3 text-[#142F38]">Bookings &amp; Work Orders</h2>
        {bookings.length === 0 ? (
          <p className="text-sm text-[#4A6067]">No bookings recorded for this account yet.</p>
        ) : (
          <div className="divide-y divide-[#DCE5DF]">
            {bookings.map((b) => (
              <div key={b.id} className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A6067]">
                    <span className="font-mono font-semibold text-[#142F38]">{b.bookingReference}</span>
                    <span>·</span>
                    <span>{b.bookingStatus}</span>
                    <span>·</span>
                    <span>Payment: {b.paymentStatus}</span>
                    {b.workOrderNumber && (
                      <>
                        <span>·</span>
                        <span className="font-mono text-[#142F38]">{b.workOrderNumber}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#142F38]">
                    {b.serviceName} — {b.propertyAddress}
                  </p>
                  <p className="text-xs font-mono text-[#4A6067] tabular-nums">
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
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#142F38] bg-[#E9EFEC] border border-[#DCE5DF] rounded-lg hover:border-[#147B79] transition-colors cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#147B79]" />
                    Send Confirmation via Gmail
                  </button>
                  {b.scheduledStartUtc && b.scheduledEndUtc && (
                    <button
                      type="button"
                      onClick={() => onRequestCalendarSync(buildBookingCalendarDraft(b))}
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#142F38] bg-white border border-[#DCE5DF] rounded-lg hover:border-[#147B79] hover:bg-[#F5F3EE] transition-colors cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#147B79]" />
                      Sync to Google Calendar
                    </button>
                  )}
                  {sheetsConfig && (
                    <button
                      type="button"
                      onClick={() =>
                        onRequestSheetsSync(buildSingleBookingSheetsDraft(b, sheetsConfig))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#142F38] bg-white border border-[#DCE5DF] rounded-lg hover:border-[#147B79] hover:bg-[#F5F3EE] transition-colors cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#147B79]" />
                      Sync to Google Sheet
                    </button>
                  )}
                  {b.bookingStatus !== 'CANCELLED' && b.bookingStatus !== 'COMPLETED' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setRescheduleTargetId(b.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#142F38] border border-[#DCE5DF] rounded-lg hover:bg-[#F5F3EE] transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[#147B79]" />
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancel(b.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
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
                      className="rounded-lg border border-[#DCE5DF] px-2.5 py-2 text-xs text-[#142F38] bg-white"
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
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg transition-colors cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {firebaseUser && cloudBookings.length > 0 && (
          <div className="pt-4 border-t border-[#DCE5DF] space-y-3">
            <h3 className="text-sm font-semibold text-[#142F38]">
              Synced Account Bookings ({cloudBookings.length})
            </h3>
            <div className="divide-y divide-[#DCE5DF]">
              {cloudBookings.map((cb) => (
                <div key={cb.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono font-semibold text-[#142F38]">{cb.bookingReference}</span>
                    <span className="text-[#4A6067] ml-2">{cb.serviceName} — {cb.propertyAddress}</span>
                  </div>
                  <span className="font-mono font-medium text-[#135B60]">
                    {cb.bookingStatus} · {cb.paymentStatus}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>}

      {/* Invoices */}
      {(activeSection === 'billing') && <section className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 space-y-4">
        <h2 className="pi-h3 text-[#142F38]">Invoices &amp; Account Billing</h2>
        {invoices.length === 0 ? (
          <p className="text-sm text-[#4A6067]">No invoices issued yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE5DF] text-xs text-[#4A6067]">
                  <th className="py-2.5 pr-4">Invoice #</th>
                  <th className="py-2.5 pr-4">Booking Ref</th>
                  <th className="py-2.5 pr-4">Recipient</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Total (AUD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5DF]/60">
                {invoices.map((inv) => (
                  <tr key={String(inv.id)}>
                    <td className="py-3 pr-4 font-mono text-xs text-[#142F38]">{String(inv.invoice_number)}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#142F38]">{String(inv.booking_reference)}</td>
                    <td className="py-3 pr-4 text-xs text-[#4A6067]">
                      {String(inv.recipient_name)} ({String(inv.recipient_email)})
                    </td>
                    <td className="py-3 pr-4 text-xs font-mono text-[#142F38]">{String(inv.status)}</td>
                    <td className="py-3 text-right font-mono font-semibold text-[#142F38] tabular-nums">
                      {formatAudCents(Number(inv.total_cents))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>}
      </>}
    </main>
  );
}
