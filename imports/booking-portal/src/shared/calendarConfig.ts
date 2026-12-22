export const PROINSPECT_GOOGLE_CALENDAR_ID =
  process.env.PROINSPECT_GOOGLE_CALENDAR_ID ||
  'c_4bf5fc54ee54bf60371059cf824ec7e018fb6c43ca66bbdd4051fafaa74e3c32@group.calendar.google.com';

export const PROINSPECT_GOOGLE_CALENDAR_ICS_URL =
  process.env.PROINSPECT_GOOGLE_CALENDAR_ICS_URL ||
  'https://calendar.google.com/calendar/ical/c_4bf5fc54ee54bf60371059cf824ec7e018fb6c43ca66bbdd4051fafaa74e3c32%40group.calendar.google.com/public/basic.ics';

export interface CalendarEventItem {
  id: string;
  summary: string;
  location: string;
  description: string;
  startUtc: string;
  endUtc: string;
  status: string;
  htmlLink?: string | null;
  source: 'GOOGLE_CALENDAR_API' | 'PUBLIC_ICS_FEED';
}

export interface CalendarSyncDraft {
  label: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  calendarId: string;
  bookingId?: string | null;
  bookingReference?: string | null;
  existingEventId?: string | null;
  summary: string;
  location: string;
  description: string;
  startUtc: string;
  endUtc: string;
}
