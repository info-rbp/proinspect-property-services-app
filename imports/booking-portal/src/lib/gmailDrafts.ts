import { formatAudCents, formatPerthTimeRange } from '../shared/timezone';
import type { BookingSummary } from '../shared/types';

export interface GmailEmailDraft {
  label: string;
  to: string;
  subject: string;
  bodyText: string;
  templateKey: string;
  bookingId?: string | null;
  emailQueueId?: string | null;
}

export function buildBookingConfirmationDraft(
  booking: BookingSummary,
  options?: {
    kind?: 'CONFIRMATION' | 'RESCHEDULE' | 'CANCELLATION' | 'QUOTATION';
    extraDetail?: string;
    guestManagementLink?: string | null;
  }
): GmailEmailDraft {
  const kind = options?.kind || (booking.bookingStatus === 'AWAITING_QUOTE' ? 'QUOTATION' : 'CONFIRMATION');
  const windowLabel = formatPerthTimeRange(booking.scheduledStartUtc, booking.scheduledEndUtc);
  const totalLabel = `${formatAudCents(booking.totalCents)} AUD (inc. GST)`;

  if (kind === 'RESCHEDULE') {
    return {
      label: 'Reschedule Confirmation Email',
      to: booking.customerEmail,
      subject: `ProInspect Appointment Rescheduled — ${booking.bookingReference}`,
      templateKey: 'BOOKING_RESCHEDULED',
      bookingId: booking.id,
      bodyText: [
        `Hello ${booking.customerName},`,
        '',
        `Your ProInspect appointment (${booking.bookingReference}) has been rescheduled.`,
        '',
        `Service: ${booking.serviceName}`,
        `Property: ${booking.propertyAddress}`,
        `Updated Appointment Window (Perth AWST): ${windowLabel}`,
        `Current Status: ${booking.bookingStatus}`,
        ...(options?.extraDetail ? ['', options.extraDetail] : []),
        '',
        'For property security, confidential access codes are never included in emails.',
        '',
        'Kind regards,',
        'ProInspect Property Services (WA)',
      ].join('\n'),
    };
  }

  if (kind === 'CANCELLATION') {
    return {
      label: 'Cancellation Confirmation Email',
      to: booking.customerEmail,
      subject: `ProInspect Booking Cancelled — ${booking.bookingReference}`,
      templateKey: 'BOOKING_CANCELLED',
      bookingId: booking.id,
      bodyText: [
        `Hello ${booking.customerName},`,
        '',
        `This email confirms cancellation of your ProInspect booking (${booking.bookingReference}).`,
        '',
        `Service: ${booking.serviceName}`,
        `Property: ${booking.propertyAddress}`,
        ...(options?.extraDetail ? [`Cancellation Policy & Refund: ${options.extraDetail}`] : []),
        '',
        'If you need to book another inspection, please visit ProInspect Bookings.',
        '',
        'Kind regards,',
        'ProInspect Property Services (WA)',
      ].join('\n'),
    };
  }

  if (kind === 'QUOTATION') {
    return {
      label: 'Quotation Request Confirmation Email',
      to: booking.customerEmail,
      subject: `ProInspect Quotation Request Recorded — ${booking.bookingReference}`,
      templateKey: 'QUOTATION_REQUESTED',
      bookingId: booking.id,
      bodyText: [
        `Hello ${booking.customerName},`,
        '',
        `Thank you for your ProInspect quotation request (${booking.bookingReference}).`,
        '',
        `Service: ${booking.serviceName}`,
        `Property: ${booking.propertyAddress}`,
        `Status: ${booking.bookingStatus}`,
        ...(options?.guestManagementLink
          ? ['', `View or respond to your quotation online: ${options.guestManagementLink}`]
          : []),
        '',
        'Our Western Australian operations team will review the scope and issue your formal quote shortly.',
        '',
        'Kind regards,',
        'ProInspect Property Services (WA)',
      ].join('\n'),
    };
  }

  return {
    label: 'Booking Confirmation Email',
    to: booking.customerEmail,
    subject: `ProInspect Booking Confirmation — ${booking.bookingReference}`,
    templateKey: 'BOOKING_CONFIRMED',
    bookingId: booking.id,
    bodyText: [
      `Hello ${booking.customerName},`,
      '',
      `Your ProInspect inspection booking (${booking.bookingReference}) has been recorded.`,
      '',
      `Service: ${booking.serviceName}`,
      `Property: ${booking.propertyAddress}`,
      `Appointment Window (Perth AWST): ${windowLabel}`,
      `Booking Status: ${booking.bookingStatus}`,
      `Payment Status: ${booking.paymentStatus} (${totalLabel})`,
      ...(booking.workOrderNumber ? [`Work Order: ${booking.workOrderNumber}`] : []),
      ...(booking.preparationNotes ? ['', `Preparation Notes: ${booking.preparationNotes}`] : []),
      ...(options?.guestManagementLink
        ? ['', `Manage Booking Link: ${options.guestManagementLink}`]
        : []),
      '',
      'For property security, confidential access details (such as key safe codes) are stored securely and omitted from emails.',
      '',
      'Kind regards,',
      'ProInspect Property Services (WA)',
    ].join('\n'),
  };
}
