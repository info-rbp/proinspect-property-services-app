import type {
  LifecycleStatus,
  OnboardingFormData,
  SubmissionRecord,
  WorksheetConfig,
} from '../types/onboarding';

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function getWorksheetConfig(): Promise<WorksheetConfig> {
  return apiRequest<WorksheetConfig>('/api/worksheet-config');
}

export async function saveWorksheetConfig(
  config: WorksheetConfig
): Promise<WorksheetConfig> {
  return apiRequest<WorksheetConfig>('/api/worksheet-config', {
    method: 'PUT',
    body: JSON.stringify(config),
  });
}

export async function testWorksheetConnection(
  appsScriptUrl: string
): Promise<{ ok: boolean; message: string }> {
  return apiRequest<{ ok: boolean; message: string }>('/api/worksheet-config/test', {
    method: 'POST',
    body: JSON.stringify({ appsScriptUrl }),
  });
}

export async function fetchSubmissions(): Promise<SubmissionRecord[]> {
  return apiRequest<SubmissionRecord[]>('/api/submissions');
}

export async function submitOnboardingForm(
  form: OnboardingFormData
): Promise<SubmissionRecord> {
  return apiRequest<SubmissionRecord>('/api/submissions', {
    method: 'POST',
    body: JSON.stringify(form),
  });
}

export async function retrySubmissionSync(
  submissionRef: string
): Promise<SubmissionRecord> {
  return apiRequest<SubmissionRecord>(
    `/api/submissions/${encodeURIComponent(submissionRef)}/retry-sync`,
    { method: 'POST' }
  );
}

export async function updateSubmissionStatus(
  submissionRef: string,
  lifecycleStatus: LifecycleStatus
): Promise<SubmissionRecord> {
  return apiRequest<SubmissionRecord>(
    `/api/submissions/${encodeURIComponent(submissionRef)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ lifecycleStatus }),
    }
  );
}
