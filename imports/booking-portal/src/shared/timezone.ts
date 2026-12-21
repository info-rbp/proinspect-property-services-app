export const PERTH_TIMEZONE = 'Australia/Perth';

export function formatAudCents(cents: number): string {
  const dollars = cents / 100;
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(dollars);
}

export function formatPerthDateTime(utcIso: string | null | undefined): string {
  if (!utcIso) return 'Not scheduled';
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) return 'Invalid time';
  return `${new Intl.DateTimeFormat('en-AU', {
    timeZone: PERTH_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date)} AWST`;
}

export function formatPerthTimeRange(
  startUtcIso: string | null | undefined,
  endUtcIso: string | null | undefined
): string {
  if (!startUtcIso || !endUtcIso) return 'Unscheduled';
  const start = new Date(startUtcIso);
  const end = new Date(endUtcIso);
  const dateStr = new Intl.DateTimeFormat('en-AU', {
    timeZone: PERTH_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(start);
  const startStr = new Intl.DateTimeFormat('en-AU', {
    timeZone: PERTH_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(start);
  const endStr = new Intl.DateTimeFormat('en-AU', {
    timeZone: PERTH_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(end);
  return `${dateStr}, ${startStr} – ${endStr} AWST`;
}

export function perthLocalToUtcIso(dateYmd: string, hour24: number, minute = 0): string {
  // Australia/Perth is strictly UTC+8 year-round (no daylight saving)
  const [y, m, d] = dateYmd.split('-').map(Number);
  const utcMillis = Date.UTC(y, m - 1, d, hour24 - 8, minute, 0, 0);
  return new Date(utcMillis).toISOString();
}
