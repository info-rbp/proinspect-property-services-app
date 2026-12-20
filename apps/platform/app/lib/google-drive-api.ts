export const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
export const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
export const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';
export const PROINSPECT_BRAND_IMAGES_FOLDER_ID = '1n5TQInFBklSKPf-hRz64CNHgQl0tNf0k';

export type DriveSection =
  | 'my-drive'
  | 'brand-images'
  | 'shared'
  | 'starred'
  | 'recent'
  | 'all'
  | 'trash';

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  viewedByMeTime?: string;
  createdTime?: string;
  webViewLink?: string;
  webContentLink?: string;
  thumbnailLink?: string;
  iconLink?: string;
  starred?: boolean;
  trashed?: boolean;
  parents?: string[];
  owners?: Array<{ displayName?: string; emailAddress?: string }>;
}

export interface DriveAbout {
  user?: {
    displayName?: string;
    emailAddress?: string;
    photoLink?: string;
  };
  storageQuota?: {
    limit?: string;
    usage?: string;
    usageInDrive?: string;
    usageInDriveTrash?: string;
  };
}

export class DriveApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
  }
}

export function isDriveFolder(file: Pick<DriveFile, 'mimeType'>): boolean {
  return file.mimeType === FOLDER_MIME_TYPE;
}

export function formatBytes(bytes?: string | number | null): string {
  if (bytes === undefined || bytes === null || bytes === '') return '—';
  const num = typeof bytes === 'string' ? Number(bytes) : bytes;
  if (!Number.isFinite(num) || num < 0) return '—';
  if (num < 1024) return `${num} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = num / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value >= 10 ? value.toFixed(1) : value.toFixed(2)} ${units[unitIndex]}`;
}

export function formatDriveDate(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-AU', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Australia/Perth',
  }).format(date);
}

export function extractDriveFolderId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (folderMatch) return folderMatch[1];
  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idParamMatch) return idParamMatch[1];
  if (/^[a-zA-Z0-9_-]{10,}$/.test(trimmed)) return trimmed;
  return null;
}

export function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function friendlyMimeType(mimeType: string): string {
  if (mimeType === FOLDER_MIME_TYPE) return 'Folder';
  if (mimeType === 'application/vnd.google-apps.document') return 'Google Doc';
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'Google Sheet';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'Google Slides';
  if (mimeType === 'application/vnd.google-apps.form') return 'Google Form';
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType.startsWith('image/')) return mimeType.replace('image/', '').toUpperCase() + ' Image';
  if (mimeType.startsWith('video/')) return 'Video';
  if (mimeType.startsWith('audio/')) return 'Audio';
  if (mimeType.startsWith('text/')) return 'Text';
  if (mimeType.includes('zip') || mimeType.includes('compressed')) return 'Archive';
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return 'Spreadsheet';
  if (mimeType.includes('document') || mimeType.includes('word')) return 'Document';
  return 'File';
}

export function buildDriveQuery(options: {
  section: DriveSection;
  folderId: string | null;
  search: string;
}): string {
  const parts: string[] = [];
  const search = options.search.trim();

  if (options.section === 'trash') {
    parts.push('trashed = true');
  } else {
    parts.push('trashed = false');
    if (options.folderId) {
      parts.push(`'${escapeDriveQueryValue(options.folderId)}' in parents`);
    } else if (options.section === 'my-drive') {
      parts.push("'root' in parents");
    } else if (options.section === 'shared') {
      parts.push('sharedWithMe = true');
    } else if (options.section === 'starred') {
      parts.push('starred = true');
    }
  }

  if (search) {
    parts.push(`name contains '${escapeDriveQueryValue(search)}'`);
  }

  return parts.join(' and ');
}

const FILE_FIELDS =
  'id,name,mimeType,size,modifiedTime,viewedByMeTime,createdTime,webViewLink,webContentLink,thumbnailLink,iconLink,starred,trashed,parents,owners(displayName,emailAddress)';

async function driveRequest<T>(url: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(url, { ...init, headers });

  if (!response.ok) {
    let message = `Google Drive request failed (${response.status}).`;
    try {
      const payload = (await response.json()) as { error?: { message?: string } };
      if (payload?.error?.message) message = payload.error.message;
    } catch {
      // Keep fallback message when body is not JSON
    }
    throw new DriveApiError(message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function getDriveAbout(token: string): Promise<DriveAbout> {
  return driveRequest<DriveAbout>(
    `${DRIVE_API_BASE}/about?fields=user(displayName,emailAddress,photoLink),storageQuota`,
    token,
  );
}

export async function getDriveFileMetadata(token: string, fileId: string): Promise<DriveFile> {
  return driveRequest<DriveFile>(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(FILE_FIELDS)}&supportsAllDrives=true`,
    token,
  );
}

export async function listDriveFiles(
  token: string,
  options: {
    section: DriveSection;
    folderId: string | null;
    search: string;
    orderBy?: string;
    pageSize?: number;
    pageToken?: string;
  },
): Promise<{ files: DriveFile[]; nextPageToken?: string }> {
  const q = buildDriveQuery({
    section: options.section,
    folderId: options.folderId,
    search: options.search,
  });
  const orderBy =
    options.orderBy ||
    (options.section === 'recent' ? 'modifiedTime desc' : 'folder,name');
  const params = new URLSearchParams({
    q,
    fields: `nextPageToken,files(${FILE_FIELDS})`,
    pageSize: String(options.pageSize ?? 50),
    orderBy,
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  if (options.pageToken) params.set('pageToken', options.pageToken);
  return driveRequest<{ files: DriveFile[]; nextPageToken?: string }>(
    `${DRIVE_API_BASE}/files?${params.toString()}`,
    token,
  );
}

export async function createDriveFolder(
  token: string,
  name: string,
  parentId?: string | null,
): Promise<DriveFile> {
  const body: Record<string, unknown> = {
    name: name.trim(),
    mimeType: FOLDER_MIME_TYPE,
  };
  if (parentId) body.parents = [parentId];
  return driveRequest<DriveFile>(
    `${DRIVE_API_BASE}/files?fields=${encodeURIComponent(FILE_FIELDS)}&supportsAllDrives=true`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  );
}

export async function uploadDriveFile(
  token: string,
  file: File,
  parentId?: string | null,
): Promise<DriveFile> {
  const metadata: Record<string, unknown> = { name: file.name };
  if (parentId) metadata.parents = [parentId];
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);
  return driveRequest<DriveFile>(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=${encodeURIComponent(FILE_FIELDS)}&supportsAllDrives=true`,
    token,
    { method: 'POST', body: form },
  );
}

export async function renameDriveFile(
  token: string,
  fileId: string,
  newName: string,
): Promise<DriveFile> {
  return driveRequest<DriveFile>(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(FILE_FIELDS)}&supportsAllDrives=true`,
    token,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    },
  );
}

export async function setDriveFileTrashed(
  token: string,
  fileId: string,
  trashed: boolean,
): Promise<DriveFile> {
  return driveRequest<DriveFile>(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=${encodeURIComponent(FILE_FIELDS)}&supportsAllDrives=true`,
    token,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed }),
    },
  );
}

export async function deleteDriveFilePermanently(token: string, fileId: string): Promise<void> {
  await driveRequest<void>(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    token,
    { method: 'DELETE' },
  );
}

export async function downloadDriveFileBlob(
  token: string,
  file: DriveFile,
): Promise<{ blob: Blob; filename: string }> {
  let url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`;
  let filename = file.name;

  if (file.mimeType === 'application/vnd.google-apps.document') {
    url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=application/pdf`;
    filename = file.name.endsWith('.pdf') ? file.name : `${file.name}.pdf`;
  } else if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
    url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=text/csv`;
    filename = file.name.endsWith('.csv') ? file.name : `${file.name}.csv`;
  } else if (file.mimeType === 'application/vnd.google-apps.presentation') {
    url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=application/pdf`;
    filename = file.name.endsWith('.pdf') ? file.name : `${file.name}.pdf`;
  }

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new DriveApiError(`Could not download "${file.name}" (${response.status}).`, response.status);
  }
  return { blob: await response.blob(), filename };
}
