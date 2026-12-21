import type { CalendarEventItem } from '../shared/calendarConfig.js';
import {
  PROINSPECT_GOOGLE_CALENDAR_ICS_URL,
  PROINSPECT_GOOGLE_CALENDAR_ID,
} from '../shared/calendarConfig.js';

function unfoldIcsLines(rawIcs: string): string[] {
  const normalized = rawIcs.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');
  const unfolded: string[] = [];
  for (const line of rawLines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && unfolded.length > 0) {
      unfolded[unfolded.length - 1] += line.slice(1);
    } else {
      unfolded.push(line);
    }
  }
  return unfolded;
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function parseIcsDateToUtcIso(rawVal: string, tzid?: string): string | null {
  const v = rawVal.trim();
  // Format: 20261218T090000Z or 20261218T090000
  const dtMatch = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (dtMatch) {
    const [, y, m, d, hh, mm, ss, z] = dtMatch;
    if (z === 'Z') {
      return `${y}-${m}-${d}T${hh}:${mm}:${ss}.000Z`;
    }
    // Treat Australia/Perth or unspecified local times sensibly; default +08:00 if Perth, else UTC
    if (tzid && /Perth|AWST/i.test(tzid)) {
      return new Date(`${y}-${m}-${d}T${hh}:${mm}:${ss}+08:00`).toISOString();
    }
    return new Date(`${y}-${m}-${d}T${hh}:${mm}:${ss}Z`).toISOString();
  }
  // All-day date format: 20261218
  const dateOnly = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    const [, y, m, d] = dateOnly;
    return new Date(`${y}-${m}-${d}T00:00:00+08:00`).toISOString();
  }
  const parsed = Date.parse(v);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

export function parseIcsEvents(rawIcs: string, timeMinMs: number, timeMaxMs: number): CalendarEventItem[] {
  const lines = unfoldIcsLines(rawIcs);
  const events: CalendarEventItem[] = [];
  let inEvent = false;
  let current: Record<string, { value: string; params: string }> = {};

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      current = {};
      continue;
    }
    if (line === 'END:VEVENT') {
      inEvent = false;
      const dtStartEntry = current.DTSTART;
      const dtEndEntry = current.DTEND;
      if (dtStartEntry) {
        const tzStartMatch = dtStartEntry.params.match(/TZID=([^;:]+)/i);
        const tzEndMatch = dtEndEntry?.params.match(/TZID=([^;:]+)/i);
        const startIso = parseIcsDateToUtcIso(dtStartEntry.value, tzStartMatch?.[1]);
        const endIso = dtEndEntry
          ? parseIcsDateToUtcIso(dtEndEntry.value, tzEndMatch?.[1] || tzStartMatch?.[1])
          : startIso;

        if (startIso && endIso) {
          const startMs = Date.parse(startIso);
          const endMs = Date.parse(endIso);
          if (endMs >= timeMinMs && startMs <= timeMaxMs) {
            events.push({
              id: current.UID?.value || `ics_${startMs}`,
              summary: unescapeIcsText(current.SUMMARY?.value || 'Busy'),
              location: unescapeIcsText(current.LOCATION?.value || ''),
              description: unescapeIcsText(current.DESCRIPTION?.value || ''),
              startUtc: startIso,
              endUtc: endIso,
              status: (current.STATUS?.value || 'CONFIRMED').toUpperCase(),
              htmlLink: null,
              source: 'PUBLIC_ICS_FEED',
            });
          }
        }
      }
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const rawKey = line.slice(0, colonIdx);
    const value = line.slice(colonIdx + 1);
    const semiIdx = rawKey.indexOf(';');
    const name = (semiIdx >= 0 ? rawKey.slice(0, semiIdx) : rawKey).toUpperCase();
    const params = semiIdx >= 0 ? rawKey.slice(semiIdx + 1) : '';
    current[name] = { value, params };
  }

  return events.sort((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc));
}

export async function fetchGoogleCalendarEvents(options: {
  googleAccessToken?: string | null;
  calendarId?: string;
  daysAhead?: number;
}): Promise<{
  calendarId: string;
  source: 'GOOGLE_CALENDAR_API' | 'PUBLIC_ICS_FEED';
  events: CalendarEventItem[];
  warning?: string;
}> {
  const calendarId = (options.calendarId || PROINSPECT_GOOGLE_CALENDAR_ID).trim();
  const daysAhead = options.daysAhead ?? 45;
  const nowMs = Date.now() - 24 * 60 * 60 * 1000;
  const maxMs = Date.now() + daysAhead * 24 * 60 * 60 * 1000;
  const timeMin = new Date(nowMs).toISOString();
  const timeMax = new Date(maxMs).toISOString();

  if (options.googleAccessToken) {
    const apiUrl = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`
    );
    apiUrl.searchParams.set('singleEvents', 'true');
    apiUrl.searchParams.set('orderBy', 'startTime');
    apiUrl.searchParams.set('timeMin', timeMin);
    apiUrl.searchParams.set('timeMax', timeMax);
    apiUrl.searchParams.set('maxResults', '100');

    const resp = await fetch(apiUrl.toString(), {
      headers: { Authorization: `Bearer ${options.googleAccessToken}` },
    });

    if (resp.status === 401 || resp.status === 403) {
      throw new CalendarAuthError(
        resp.status,
        'Google Calendar authorization expired or lacking permission. Please reconnect Google.'
      );
    }

    if (resp.ok) {
      const data = (await resp.json()) as {
        items?: Array<{
          id?: string;
          summary?: string;
          location?: string;
          description?: string;
          status?: string;
          htmlLink?: string;
          start?: { dateTime?: string; date?: string };
          end?: { dateTime?: string; date?: string };
        }>;
      };
      const events: CalendarEventItem[] = (data.items || [])
        .map((ev): CalendarEventItem | null => {
          const rawStart = ev.start?.dateTime || (ev.start?.date ? `${ev.start.date}T00:00:00+08:00` : null);
          const rawEnd = ev.end?.dateTime || (ev.end?.date ? `${ev.end.date}T00:00:00+08:00` : rawStart);
          if (!rawStart || !rawEnd) return null;
          return {
            id: ev.id || `gcal_${rawStart}`,
            summary: ev.summary || 'Busy',
            location: ev.location || '',
            description: ev.description || '',
            startUtc: new Date(rawStart).toISOString(),
            endUtc: new Date(rawEnd).toISOString(),
            status: (ev.status || 'confirmed').toUpperCase(),
            htmlLink: ev.htmlLink || null,
            source: 'GOOGLE_CALENDAR_API',
          };
        })
        .filter((x): x is CalendarEventItem => Boolean(x));

      return {
        calendarId,
        source: 'GOOGLE_CALENDAR_API',
        events,
      };
    }
  }

  // Fallback to reading the configured public calendar ICS feed (strictly confined to calendar.google.com)
  const icsUrl =
    calendarId === PROINSPECT_GOOGLE_CALENDAR_ID
      ? PROINSPECT_GOOGLE_CALENDAR_ICS_URL
      : `https://calendar.google.com/calendar/ical/${encodeURIComponent(calendarId)}/public/basic.ics`;

  try {
    const icsResp = await fetch(icsUrl);
    if (!icsResp.ok) {
      return {
        calendarId,
        source: 'PUBLIC_ICS_FEED',
        events: [],
        warning: `Unable to read public calendar feed (HTTP ${icsResp.status}). Sign in with Google to view private or write events.`,
      };
    }
    const rawIcs = await icsResp.text();
    const events = parseIcsEvents(rawIcs, nowMs, maxMs);
    return {
      calendarId,
      source: 'PUBLIC_ICS_FEED',
      events,
    };
  } catch (err) {
    return {
      calendarId,
      source: 'PUBLIC_ICS_FEED',
      events: [],
      warning:
        err instanceof Error
          ? `Could not reach public calendar feed: ${err.message}`
          : 'Could not reach public calendar feed.',
    };
  }
}

export class CalendarAuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
