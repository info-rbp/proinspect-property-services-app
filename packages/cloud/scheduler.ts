export const SCHEDULER_JOBS = [
  'open-home-reports',
  'reminders-and-notices',
  'retention',
  'rental-scans',
  'rental-handoffs',
  'wa-reminders',
  'bond-alerts',
  'integrations',
  'calendar-sync',
] as const;

export type SchedulerJobName = (typeof SCHEDULER_JOBS)[number];

export function isValidSchedulerJob(name: string): name is SchedulerJobName {
  return (SCHEDULER_JOBS as readonly string[]).includes(name);
}

export interface SchedulerHandlers {
  openHomeReports: () => Promise<unknown>;
  remindersAndNotices: () => Promise<unknown>;
  retention: () => Promise<unknown>;
  rentalScans: () => Promise<unknown>;
  rentalHandoffs: () => Promise<unknown>;
  waReminders: () => Promise<unknown>;
  bondAlerts: () => Promise<unknown>;
  integrations: () => Promise<unknown>;
  calendarSync: () => Promise<unknown>;
}

export async function runSchedulerJob(
  name: string,
  handlers: SchedulerHandlers,
): Promise<{ job: SchedulerJobName; ok: boolean; durationMs: number }> {
  if (!isValidSchedulerJob(name)) {
    throw new Error(`UNKNOWN_SCHEDULER_JOB:${name}`);
  }
  const started = Date.now();
  const dispatch: Record<SchedulerJobName, () => Promise<unknown>> = {
    'open-home-reports': handlers.openHomeReports,
    'reminders-and-notices': handlers.remindersAndNotices,
    retention: handlers.retention,
    'rental-scans': handlers.rentalScans,
    'rental-handoffs': handlers.rentalHandoffs,
    'wa-reminders': handlers.waReminders,
    'bond-alerts': handlers.bondAlerts,
    integrations: handlers.integrations,
    'calendar-sync': handlers.calendarSync,
  };
  await dispatch[name]();
  return { job: name, ok: true, durationMs: Date.now() - started };
}
