import { getGcpAccessToken } from './auth.ts';

export interface CloudTasksConfig {
  projectId: string;
  location: string;
  queue: string;
  targetUrl: string;
  serviceAccountEmail?: string;
}

export interface TaskPayload {
  eventId: string;
  kind?: string;
  scheduleTime?: string;
}

export function cloudTasksQueuePath(config: CloudTasksConfig): string {
  return `projects/${config.projectId}/locations/${config.location}/queues/${config.queue}`;
}

export function buildCloudTaskRequest(config: CloudTasksConfig, payload: TaskPayload) {
  const httpRequest: Record<string, unknown> = {
    httpMethod: 'POST',
    url: config.targetUrl,
    headers: { 'Content-Type': 'application/json' },
    body: Buffer.from(JSON.stringify(payload), 'utf8').toString('base64'),
  };
  if (config.serviceAccountEmail) {
    httpRequest.oidcToken = {
      serviceAccountEmail: config.serviceAccountEmail,
      audience: new URL(config.targetUrl).origin,
    };
  }
  const task: Record<string, unknown> = { httpRequest };
  if (payload.scheduleTime) task.scheduleTime = payload.scheduleTime;
  return { task };
}

export class CloudTasksQueue {
  private readonly config: CloudTasksConfig;
  private readonly fetchImpl: typeof fetch;

  constructor(config: CloudTasksConfig, fetchImpl: typeof fetch = fetch) {
    this.config = config;
    this.fetchImpl = fetchImpl;
  }

  async send(payload: TaskPayload): Promise<{ name: string }> {
    const token = await getGcpAccessToken(this.fetchImpl);
    const parent = cloudTasksQueuePath(this.config);
    const res = await this.fetchImpl(`https://cloudtasks.googleapis.com/v2/${parent}/tasks`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildCloudTaskRequest(this.config, payload)),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      throw new Error(`CLOUD_TASKS_ENQUEUE_FAILED_${res.status}`);
    }
    return (await res.json()) as { name: string };
  }
}
