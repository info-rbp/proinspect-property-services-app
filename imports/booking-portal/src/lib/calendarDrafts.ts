import {
  PROINSPECT_GOOGLE_CALENDAR_ID,
  type CalendarEventItem,
  type CalendarSyncDraft,
} from '../shared/calendarConfig';
import type { BookingSummary } from '../shared/types';

export function buildBookingCalendarDraft(
  booking: BookingSummary,
  actionOverride?: 'CREATE' | 'UPDATE' | 'DELETE',
  calendarId = PROINSPECT_GOOGLE_CALENDAR_ID
): CalendarSyncDraft {
  const existingRealEventId =
    booking.googleCalendarEventId && !booking.googleCalendarEventId.startsWith('gcal_dev_')
      ? booking.googleCalendarEventId
      : null;

  const action =
    actionOverride ||
    (booking.bookingStatus === 'CANCELLED' && existingRealEventId
      ? 'DELETE'
      : existingRealEventId
      ? 'UPDATE'
      : 'CREATE');

  const startUtc = booking.scheduledStartUtc || new Date(Date.now() + 86400_000).toISOString();
  const endUtc =
    booking.scheduledEndUtc || new Date(Date.parse(startUtc) + 60 * 60 * 1000).toISOString();

  return {
    label:
      action === 'DELETE'
        ? `Remove Booking Event (${booking.bookingReference})`
        : action === 'UPDATE'
        ? `Update Calendar Event (${booking.bookingReference})`
        : `Add Booking to Google Calendar (${booking.bookingReference})`,
    action,
    calendarId,
    bookingId: booking.id,
    bookingReference: booking.bookingReference,
    existingEventId: existingRealEventId,
    summary: `ProInspect: ${booking.serviceName} (${booking.bookingReference})`,
    location: booking.propertyAddress,
    description: [
      `Booking Reference: ${booking.bookingReference}`,
      `Service: ${booking.serviceName}`,
      `Client: ${booking.customerName}`,
      `Booking Status: ${booking.bookingStatus}`,
      booking.workOrderNumber ? `Work Order: ${booking.workOrderNumber}` : null,
      'Note: Confidential property access codes are stored securely in ProInspect.',
    ]
      .filter(Boolean)
      .join('\n'),
    startUtc,
    endUtc,
  };
}

export function buildDeleteCalendarEventDraft(
  event: CalendarEventItem,
  calendarId = PROINSPECT_GOOGLE_CALENDAR_ID
): CalendarSyncDraft {
  return {
    label: `Delete Calendar Event`,
    action: 'DELETE',
    calendarId,
    existingEventId: event.id,
    summary: event.summary,
    location: event.location,
    description: event.description,
    startUtc: event.startUtc,
    endUtc: event.endUtc,
  };
}
