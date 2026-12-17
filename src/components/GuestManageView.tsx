import { Calendar, Download, Mail, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { buildBookingCalendarDraft } from '../lib/calendarDrafts';
import { buildBookingConfirmationDraft, type GmailEmailDraft } from '../lib/gmailDrafts';
import type { CalendarSyncDraft } from '../shared/calendarConfig';
import { formatAudCents, formatPerthTimeRange } from '../shared/timezone';
import type { AvailabilitySlot, BookingSummary } from '../shared/types';

interface GuestManageViewProps {
  initialToken: string | null;
  onRequestSendGmailDraft: (draft: GmailEmailDraft) => void;
  onRequestCalendarSync: (draft: CalendarSyncDraft) => void;
}

export function GuestManageView({
  initialToken,
  onRequestSendGmailDraft,
  onRequestCalendarSync,
}: GuestManageViewProps) {
  const [tokenInput, setTokenInput] = useState(initialToken || '');
  const [activeToken, setActiveToken] = useState(initialToken || '');
  const [data, setData] = useState<{
    booking: BookingSummary;
    reports: Array<{ id: string; title: string; r2ObjectKey: string; issuedAtUtc: string }>;
    invoices: Array<{ invoiceNumber: string; status: string; totalCents: number; paidAtUtc: string | null }>;
    quotation: Record<string, unknown> | null;
  } | null>(null);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [newSlotId, setNewSlotId] = useState('');
  const [quoteSlotId, setQuoteSlotId] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [lastActionKind, setLastActionKind] = useState<'CONFIRMATION' | 'RESCHEDULE' | 'CANCELLATION'>('CONFIRMATION');
  const [lastActionDetail, setLastActionDetail] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  async function loadGuestData(tok: string) {
    if (!tok.trim()) return;
    setError(null);
    try {
      const [res, avail] = await Promise.all([
        api.getGuestBooking(tok.trim()),
        api.getAvailability(),
      ]);
      setData(res);
      setSlots(avail.slots);
      setActiveToken(tok.trim());
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : 'Unable to load guest booking.');
    }
  }

  useEffect(() => {
    if (initialToken) {
      loadGuestData(initialToken);
    }
  }, [initialToken]);

  async function handleReschedule() {
    if (!newSlotId || !activeToken) return;
    setError(null);
    try {
      await api.rescheduleGuestBooking(activeToken, newSlotId, 'Guest requested reschedule');
      setMessage('Appointment rescheduled successfully.');
      setLastActionKind('RESCHEDULE');
      setLastActionDetail('Rescheduled via guest booking management.');
      await loadGuestData(activeToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reschedule booking.');
    }
  }

  async function handleCancel() {
    if (!activeToken) return;
    setError(null);
    try {
      const res = await api.cancelGuestBooking(activeToken, 'Guest requested cancellation');
      const detail = `${res.cancellationPolicyApplied} (${res.refundEligibilityPct}% refund eligibility)`;
      setMessage(
        `Booking cancelled (${res.cancellationPolicyApplied}, ${res.refundEligibilityPct}% refund eligibility).`
      );
      setLastActionKind('CANCELLATION');
      setLastActionDetail(detail);
      await loadGuestData(activeToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    }
  }

  async function handleQuoteDecision(decision: 'ACCEPT' | 'DECLINE') {
    if (!data?.quotation) return;
    setError(null);
    try {
      const res = await api.respondToQuotation(
        String(data.quotation.id),
        decision,
        decision === 'ACCEPT' ? quoteSlotId : undefined
      );
      if (res.checkoutUrl && res.stripeSessionId) {
        window.location.assign(
          `/?view=stripe-test-checkout&session_id=${encodeURIComponent(
            res.stripeSessionId
          )}&ref=${encodeURIComponent(res.booking.bookingReference)}`
        );
        return;
      }
      setMessage(`Quotation ${res.status.toLowerCase()}.`);
      await loadGuestData(activeToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quotation action failed.');
    }
  }

  return (
    <main id="main-content" className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Manage Guest Booking</h1>
        <p className="text-sm text-slate-600 mt-1">
          Enter your single-purpose guest management token to view status, reschedule, cancel, or
          download issued reports. Guests do not receive general portal membership.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadGuestData(tokenInput);
        }}
        className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          aria-label="Guest access token"
          value={tokenInput}
          onChange={(e) => setTokenInput(e.target.value)}
          placeholder="Paste guest access token..."
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono"
        />
        <button
          type="submit"
          className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
        >
          Load Booking
        </button>
      </form>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-sm text-red-900">
          <ShieldAlert className="w-5 h-5 text-red-700 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-950">
          {message}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-mono text-teal-800">{data.booking.bookingReference}</p>
                <h2 className="text-xl font-bold text-slate-900 mt-0.5">
                  {data.booking.serviceName}
                </h2>
              </div>
              <div className="text-right text-xs font-mono text-slate-700">
                <div>Status: {data.booking.bookingStatus}</div>
                <div>Payment: {data.booking.paymentStatus}</div>
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Property</dt>
                <dd className="font-medium text-slate-900">{data.booking.propertyAddress}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Appointment (Perth AWST)</dt>
                <dd className="font-mono text-slate-900">
                  {formatPerthTimeRange(data.booking.scheduledStartUtc, data.booking.scheduledEndUtc)}
                </dd>
              </div>
            </dl>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const kind =
                      data.booking.bookingStatus === 'CANCELLED'
                        ? 'CANCELLATION'
                        : lastActionKind === 'RESCHEDULE' || data.booking.bookingStatus === 'RESCHEDULED'
                        ? 'RESCHEDULE'
                        : 'CONFIRMATION';
                    onRequestSendGmailDraft(
                      buildBookingConfirmationDraft(data.booking, {
                        kind,
                        extraDetail: lastActionDetail,
                      })
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  {data.booking.bookingStatus === 'CANCELLED'
                    ? 'Send Cancellation Confirmation via Gmail'
                    : lastActionKind === 'RESCHEDULE' || data.booking.bookingStatus === 'RESCHEDULED'
                    ? 'Send Reschedule Confirmation via Gmail'
                    : 'Send Confirmation via Gmail'}
                </button>
                {data.booking.scheduledStartUtc && data.booking.scheduledEndUtc && (
                  <button
                    type="button"
                    onClick={() => onRequestCalendarSync(buildBookingCalendarDraft(data.booking))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:border-teal-700 rounded-lg cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 text-teal-700" />
                    {data.booking.bookingStatus === 'CANCELLED'
                      ? 'Remove from Google Calendar'
                      : 'Sync to Google Calendar'}
                  </button>
                )}
              </div>

              {data.booking.bookingStatus !== 'CANCELLED' && data.booking.bookingStatus !== 'COMPLETED' && (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="New appointment slot"
                      value={newSlotId}
                      onChange={(e) => setNewSlotId(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                    >
                      <option value="">Select new Perth slot...</option>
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
                      onClick={handleReschedule}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Reschedule
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel Booking
                  </button>
                </div>
              )}
            </div>
          </section>

          {data.quotation && data.quotation.status === 'ISSUED' && (
            <section className="bg-amber-50 border border-amber-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-amber-950">
                Issued Quotation Ready for Acceptance ({String(data.quotation.quote_number)})
              </h3>
              <p className="text-sm text-amber-900">
                Approved Amount:{' '}
                <span className="font-mono font-bold">
                  {formatAudCents(Number(data.quotation.total_cents))} inc. GST
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Select slot for quotation acceptance"
                  value={quoteSlotId}
                  onChange={(e) => setQuoteSlotId(e.target.value)}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">Choose appointment window...</option>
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
                  onClick={() => handleQuoteDecision('ACCEPT')}
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg cursor-pointer"
                >
                  Accept Quote &amp; Pay
                </button>
                <button
                  type="button"
                  onClick={() => handleQuoteDecision('DECLINE')}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
                >
                  Decline
                </button>
              </div>
            </section>
          )}

          {/* Receipts & Issued Reports */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">Authorised Receipts</h3>
              {data.invoices.length === 0 ? (
                <p className="text-xs text-slate-500">No payment receipts issued yet.</p>
              ) : (
                data.invoices.map((inv) => (
                  <div key={inv.invoiceNumber} className="text-xs flex justify-between py-2 border-b border-slate-100">
                    <span className="font-mono">{inv.invoiceNumber} ({inv.status})</span>
                    <span className="font-mono font-semibold">{formatAudCents(inv.totalCents)}</span>
                  </div>
                ))
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">Issued Reports</h3>
              {data.reports.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No reports have been explicitly issued to this booking yet.
                </p>
              ) : (
                data.reports.map((rep) => (
                  <div key={rep.id} className="flex items-center justify-between gap-2 text-xs py-2 border-b border-slate-100">
                    <span>{rep.title}</span>
                    <a
                      href={`/api/guest/reports/${encodeURIComponent(rep.id)}?token=${encodeURIComponent(activeToken)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-teal-800 font-medium"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  </div>
                ))
              )}
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
