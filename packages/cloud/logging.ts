export type LogSeverity = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';

const REDACT_KEYS = /secret|token|password|authorization|cookie|private.?key|api.?key|email|phone|abn|tfn|bsb|account.?number/i;

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return value.length > 500 ? value.slice(0, 500) + '…' : value;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACT_KEYS.test(k) ? '[REDACTED]' : sanitizeValue(v, depth + 1);
    }
    return out;
  }
  return String(value);
}

export interface CloudLogEntry {
  severity: LogSeverity;
  message: string;
  event?: string;
  trace?: string;
  httpRequest?: {
    requestMethod: string;
    requestUrl: string;
    status: number;
    latency?: string;
    userAgent?: string;
  };
  labels?: Record<string, string>;
  data?: Record<string, unknown>;
}

export function formatCloudLog(entry: CloudLogEntry, projectId?: string): string {
  const payload: Record<string, unknown> = {
    severity: entry.severity,
    message: entry.message,
    time: new Date().toISOString(),
  };
  if (entry.event) payload.event = entry.event;
  if (entry.trace && projectId) {
    payload['logging.googleapis.com/trace'] = `projects/${projectId}/traces/${entry.trace}`;
  }
  if (entry.httpRequest) payload.httpRequest = entry.httpRequest;
  if (entry.labels) payload.labels = entry.labels;
  if (entry.data) payload.data = sanitizeValue(entry.data);
  return JSON.stringify(payload);
}

export function cloudLog(entry: CloudLogEntry, projectId = process.env.GCP_PROJECT_ID): void {
  const line = formatCloudLog(entry, projectId);
  if (entry.severity === 'ERROR' || entry.severity === 'CRITICAL') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export function extractTraceId(header: string | null | undefined): string | undefined {
  if (!header) return undefined;
  const traceId = header.split('/')[0]?.trim();
  return traceId && /^[a-f0-9]{16,64}$/i.test(traceId) ? traceId : undefined;
}
