import type { SheetsDbConfig, SheetsSyncDraft } from '../shared/sheetsConfig';
import { formatPerthTimeRange } from '../shared/timezone';
import type { BookingSummary } from '../shared/types';

export function buildSingleBookingSheetsDraft(
  booking: BookingSummary,
  config: SheetsDbConfig,
  options?: { guestToken?: string | null }
): SheetsSyncDraft {
  const windowLabel =
    booking.scheduledStartUtc && booking.scheduledEndUtc
      ? formatPerthTimeRange(booking.scheduledStartUtc, booking.scheduledEndUtc)
      : 'Unscheduled / Quotation';

  return {
    kind: 'SYNC_BOOKINGS',
    label: `Sync Booking ${booking.bookingReference}`,
    spreadsheetId: config.spreadsheetId,
    spreadsheetTitle: config.spreadsheetTitle,
    sheetTitle: config.sheetTitle,
    spreadsheetUrl: config.spreadsheetUrl,
    bookingId: booking.id,
    bookingReference: booking.bookingReference,
    guestToken: options?.guestToken ?? null,
    syncAll: false,
    summaryPreview: `${booking.bookingReference} — ${booking.serviceName} (${booking.propertyAddress} · ${windowLabel})`,
  };
}

export function buildAllBookingsSheetsDraft(
  config: SheetsDbConfig,
  bookingCount: number
): SheetsSyncDraft {
  return {
    kind: 'SYNC_BOOKINGS',
    label: 'Full Booking Database Sync',
    spreadsheetId: config.spreadsheetId,
    spreadsheetTitle: config.spreadsheetTitle,
    sheetTitle: config.sheetTitle,
    spreadsheetUrl: config.spreadsheetUrl,
    syncAll: true,
    summaryPreview: `${bookingCount} booking record${bookingCount === 1 ? '' : 's'} from ProInspect Bookings SQLite database`,
  };
}
