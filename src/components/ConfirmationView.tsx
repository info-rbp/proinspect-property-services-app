import { Calendar, CheckCircle2, Clock, FileSpreadsheet, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { buildBookingCalendarDraft } from '../lib/calendarDrafts';
import { buildBookingConfirmationDraft, type GmailEmailDraft } from '../lib/gmailDrafts';
import { buildSingleBookingSheetsDraft } from '../lib/sheetsDrafts';
import type { CalendarSyncDraft } from '../shared/calendarConfig';
import type { SheetsDbConfig, SheetsSyncDraft } from '../shared/sheetsConfig';
import { formatAudCents, formatPerthTimeRange } from '../shared/timezone';
import type { BookingSummary } from '../shared/types';

interface ConfirmationViewProps {
  bookingRef: string;
  sheetsConfig: SheetsDbConfig | null;
  onStartNewBooking: () => void;
  onOpenManage: () => void;
  onRequestSendGmailDraft: (draft: GmailEmailDraft) => void;
  onRequestCalendarSync: (draft: CalendarSyncDraft) => void;
  onRequestSheetsSync: (draft: SheetsSyncDraft) => void;
}

export function ConfirmationView({
  bookingRef,
  sheetsConfig,
  onStartNewBooking,
  onOpenManage,
  onRequestSendGmailDraft,
  onRequestCalendarSync,
  onRequestSheetsSync,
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
    <main id="main-content" className="max-w-[920px] mx-auto px-5 sm:px-10 py-12">
      <div className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 sm:p-8 space-y-6">
        {error && (
          <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
            {error}
          </div>
        )}

        {booking && (
          <>
            <div className="flex items-start gap-3 pb-5 border-b border-[#DCE5DF]">
              {booking.bookingStatus === 'SCHEDULED' || booking.bookingStatus === 'CONFIRMED' ? (
                <CheckCircle2 className="w-7 h-7 text-[#147B79] shrink-0 mt-0.5" />
              ) : (
                <Clock className="w-7 h-7 text-amber-700 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-mono text-xs text-[#147B79]">
                  Booking Reference · {booking.bookingReference}
                </p>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#142F38] mt-1">
                  {booking.bookingStatus === 'SCHEDULED'
                    ? 'Booking Confirmed'
                    : `Booking Status: ${booking.bookingStatus}`}
                </h1>
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
              <div>
                <dt className="text-xs text-[#4A6067]">Service</dt>
                <dd className="font-semibold text-[#142F38] mt-0.5">{booking.serviceName}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A6067]">Property Address</dt>
                <dd className="font-medium text-[#142F38] mt-0.5">{booking.propertyAddress}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A6067]">Appointment Time (Perth)</dt>
                <dd className="font-mono text-[#142F38] mt-0.5">
                  {formatPerthTimeRange(booking.scheduledStartUtc, booking.scheduledEndUtc)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A6067]">Customer Name</dt>
                <dd className="font-medium text-[#142F38] mt-0.5">{booking.customerName}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A6067]">Payment Status</dt>
                <dd className="font-mono text-[#142F38] mt-0.5">
                  {booking.paymentStatus} ({formatAudCents(booking.totalCents)} AUD)
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A6067]">Canonical Work Order</dt>
                <dd className="font-mono text-[#142F38] mt-0.5">
                  {booking.workOrderNumber
                    ? `${booking.workOrderNumber} (${booking.workOrderStatus})`
                    : 'Awaiting Payment Settlement'}
                </dd>
              </div>
            </dl>

            <div className="p-4 rounded-[3px] bg-[#F5F3EE] border border-[#DCE5DF] text-xs text-[#4A6067]">
              <p className="font-semibold text-[#142F38]">Preparation Instructions</p>
              <p className="mt-1 leading-[1.8]">{booking.preparationNotes}</p>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onRequestSendGmailDraft(buildBookingConfirmationDraft(booking))}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                Send Confirmation via Gmail
              </button>
              {booking.scheduledStartUtc && booking.scheduledEndUtc && (
                <button
                  type="button"
                  onClick={() => onRequestCalendarSync(buildBookingCalendarDraft(booking, 'CREATE'))}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#142F38] bg-[#E9EFEC] border border-[#147B79] hover:bg-[#DCE5DF] rounded-lg cursor-pointer"
                >
                  <Calendar className="w-4 h-4 text-[#147B79]" />
                  Add to Google Calendar
                </button>
              )}
              {sheetsConfig && (
                <button
                  type="button"
                  onClick={() =>
                    onRequestSheetsSync(buildSingleBookingSheetsDraft(booking, sheetsConfig))
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#142F38] bg-white border border-[#DCE5DF] hover:border-[#147B79] hover:bg-[#E9EFEC] rounded-lg cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#147B79]" />
                  Save to Google Sheet
                </button>
              )}
              <button
                type="button"
                onClick={onOpenManage}
                className="px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#142F38] bg-white border border-[#DCE5DF] rounded-lg hover:bg-[#F5F3EE] cursor-pointer"
              >
                Manage Booking
              </button>
              <button
                type="button"
                onClick={onStartNewBooking}
                className="px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#142F38] bg-white border border-[#DCE5DF] rounded-lg hover:bg-[#F5F3EE] cursor-pointer"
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
