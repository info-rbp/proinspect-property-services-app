import { Calendar, CheckCircle2, Clock, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { buildBookingCalendarDraft } from '../lib/calendarDrafts';
import { buildBookingConfirmationDraft, type GmailEmailDraft } from '../lib/gmailDrafts';
import type { CalendarSyncDraft } from '../shared/calendarConfig';
import { formatAudCents, formatPerthTimeRange } from '../shared/timezone';
import type { BookingSummary } from '../shared/types';

interface ConfirmationViewProps {
  bookingRef: string;
  onStartNewBooking: () => void;
  onOpenManage: () => void;
  onRequestSendGmailDraft: (draft: GmailEmailDraft) => void;
  onRequestCalendarSync: (draft: CalendarSyncDraft) => void;
}

export function ConfirmationView({
  bookingRef,
  onStartNewBooking,
  onOpenManage,
  onRequestSendGmailDraft,
  onRequestCalendarSync,
}: ConfirmationViewProps) {
  const [booking, setBooking] = useState<BookingSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingRef) return;
    api
      .getBookingByReference(bookingRef)
      .then((res) => setBooking(res.booking))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load booking'));
  }, [bookingRef]);

  return (
    <main id="main-content" className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        {error && (
          <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
            {error}
          </div>
        )}

        {booking && (
          <>
            <div className="flex items-start gap-3 pb-4 border-b border-slate-200">
              {booking.bookingStatus === 'SCHEDULED' || booking.bookingStatus === 'CONFIRMED' ? (
                <CheckCircle2 className="w-7 h-7 text-teal-700 shrink-0 mt-0.5" />
              ) : (
                <Clock className="w-7 h-7 text-amber-700 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-xs font-mono text-teal-800">
                  Booking Reference · {booking.bookingReference}
                </p>
                <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
                  {booking.bookingStatus === 'SCHEDULED'
                    ? 'Booking Confirmed'
                    : `Booking Status: ${booking.bookingStatus}`}
                </h1>
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Service</dt>
                <dd className="font-semibold text-slate-900">{booking.serviceName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Property Address</dt>
                <dd className="font-medium text-slate-900">{booking.propertyAddress}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Appointment Time (Perth)</dt>
                <dd className="font-mono text-slate-900">
                  {formatPerthTimeRange(booking.scheduledStartUtc, booking.scheduledEndUtc)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Customer Name</dt>
                <dd className="font-medium text-slate-900">{booking.customerName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Payment Status</dt>
                <dd className="font-mono text-slate-900">
                  {booking.paymentStatus} ({formatAudCents(booking.totalCents)} AUD)
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Canonical Work Order</dt>
                <dd className="font-mono text-slate-900">
                  {booking.workOrderNumber
                    ? `${booking.workOrderNumber} (${booking.workOrderStatus})`
                    : 'Awaiting Payment Settlement'}
                </dd>
              </div>
            </dl>

            <div className="p-4 rounded-lg bg-[#FAF9F6] border border-slate-200 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">Preparation Instructions</p>
              <p className="mt-1">{booking.preparationNotes}</p>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onRequestSendGmailDraft(buildBookingConfirmationDraft(booking))}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                Send Confirmation via Gmail
              </button>
              {booking.scheduledStartUtc && booking.scheduledEndUtc && (
                <button
                  type="button"
                  onClick={() => onRequestCalendarSync(buildBookingCalendarDraft(booking, 'CREATE'))}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  Add to Google Calendar
                </button>
              )}
              <button
                type="button"
                onClick={onOpenManage}
                className="px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Manage Booking
              </button>
              <button
                type="button"
                onClick={onStartNewBooking}
                className="px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Book Another Service
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
