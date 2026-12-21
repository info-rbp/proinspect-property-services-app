import type { BookingSummary } from '../shared/types.js';
import { formatAudCents, formatPerthTimeRange } from '../shared/timezone.js';

export class SheetsAuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const SHEETS_BOOKING_HEADERS = [
  'Booking Reference',
  'Pathway',
  'Service Name',
  'Sector',
  'Property Address',
  'Client Name',
  'Client Email',
  'Client Phone',
  'Appointment (AWST)',
  'Booking Status',
  'Payment Status',
  'Total (AUD)',
  'Work Order #',
  'Calendar Sync',
  'Updated At (UTC)',
] as const;

export function sanitizeSheetFormulaCell(value: string): string {
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, cr)
  const str = String(value ?? '').replace(/[\r\n]+/g, ' ');
  if (/^[=+\-@\t]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function bookingToSheetRow(booking: BookingSummary): string[] {
  return [
    sanitizeSheetFormulaCell(booking.bookingReference),
    sanitizeSheetFormulaCell(booking.pathway),
    sanitizeSheetFormulaCell(booking.serviceName),
    sanitizeSheetFormulaCell(booking.sector),
    sanitizeSheetFormulaCell(booking.propertyAddress),
    sanitizeSheetFormulaCell(booking.customerName),
    sanitizeSheetFormulaCell(booking.customerEmail),
    sanitizeSheetFormulaCell(booking.customerPhone),
    sanitizeSheetFormulaCell(
      formatPerthTimeRange(booking.scheduledStartUtc, booking.scheduledEndUtc)
    ),
    sanitizeSheetFormulaCell(booking.bookingStatus),
    sanitizeSheetFormulaCell(booking.paymentStatus),
    sanitizeSheetFormulaCell(formatAudCents(booking.totalCents)),
    sanitizeSheetFormulaCell(booking.workOrderNumber || 'Pending'),
    sanitizeSheetFormulaCell(booking.calendarSyncStatus),
    sanitizeSheetFormulaCell(new Date().toISOString()),
  ];
}

export function validateSpreadsheetId(raw: string): string | null {
  const trimmed = raw.trim();
  // Accept full Google Sheets URL and extract ID safely
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,128})/);
  const candidate = urlMatch ? urlMatch[1] : trimmed;
  if (/^[a-zA-Z0-9_-]{10,128}$/.test(candidate)) {
    return candidate;
  }
  return null;
}

export function formatA1SheetPrefix(sheetTitle: string): string {
  const escaped = sheetTitle.replace(/'/g, "''");
  return `'${escaped}'`;
}

export async function listDriveSpreadsheets(accessToken: string): Promise<
  Array<{ id: string; name: string; modifiedTime: string | null; webViewLink: string | null }>
> {
  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set(
    'q',
    "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false"
  );
  url.searchParams.set('orderBy', 'modifiedTime desc');
  url.searchParams.set('pageSize', '50');
  url.searchParams.set('fields', 'files(id,name,modifiedTime,webViewLink)');
  url.searchParams.set('supportsAllDrives', 'true');
  url.searchParams.set('includeItemsFromAllDrives', 'true');

  const resp = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (resp.status === 401 || resp.status === 403) {
    throw new SheetsAuthError(
      resp.status,
      'Google Drive/Sheets authorization expired or missing permission. Please reconnect Google.'
    );
  }
  if (!resp.ok) {
    const err = (await resp.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(err.error?.message || `Google Drive query failed (${resp.status})`);
  }
  const data = (await resp.json()) as {
    files?: Array<{
      id: string;
      name: string;
      modifiedTime?: string;
      webViewLink?: string;
    }>;
  };
  return (data.files || []).map((f) => ({
    id: f.id,
    name: f.name,
    modifiedTime: f.modifiedTime || null,
    webViewLink: f.webViewLink || null,
  }));
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: Array<{ sheetId: number; title: string; rowCount: number; columnCount: number }>;
}> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (resp.status === 401 || resp.status === 403) {
    throw new SheetsAuthError(
      resp.status,
      'Google Sheets authorization expired or missing permission. Please reconnect Google.'
    );
  }
  if (!resp.ok) {
    const err = (await resp.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(err.error?.message || `Unable to read spreadsheet metadata (${resp.status})`);
  }
  const data = (await resp.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  };
  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheets: (data.sheets || []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title || 'Sheet1',
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function createBookingsSpreadsheet(
  accessToken: string,
  title: string,
  sheetTitle: string
): Promise<{
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheetTitle: string;
}> {
  const createResp = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title,
        locale: 'en_AU',
        timeZone: 'Australia/Perth',
      },
      sheets: [
        {
          properties: {
            title: sheetTitle,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  if (createResp.status === 401 || createResp.status === 403) {
    throw new SheetsAuthError(
      createResp.status,
      'Google Sheets authorization expired or missing permission. Please reconnect Google.'
    );
  }
  if (!createResp.ok) {
    const err = (await createResp.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(err.error?.message || `Unable to create spreadsheet (${createResp.status})`);
  }

  const created = (await createResp.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const createdTab = created.sheets?.[0]?.properties?.title || sheetTitle;
  const headerRange = `${formatA1SheetPrefix(createdTab)}!A1:O1`;
  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      created.spreadsheetId
    )}/values/${encodeURIComponent(headerRange)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: headerRange,
        values: [[...SHEETS_BOOKING_HEADERS]],
      }),
    }
  );

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title || title,
    spreadsheetUrl:
      created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    sheetTitle: createdTab,
  };
}

export async function readSheetRows(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<{ headers: string[]; rows: string[][] }> {
  const range = `${formatA1SheetPrefix(sheetTitle)}!A1:O500`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (resp.status === 401 || resp.status === 403) {
    throw new SheetsAuthError(
      resp.status,
      'Google Sheets authorization expired or missing permission. Please reconnect Google.'
    );
  }
  if (!resp.ok) {
    const err = (await resp.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(err.error?.message || `Unable to read Google Sheet rows (${resp.status})`);
  }
  const data = (await resp.json()) as { values?: string[][] };
  const allRows = data.values || [];
  if (allRows.length === 0) {
    return { headers: [], rows: [] };
  }
  return {
    headers: allRows[0] || [],
    rows: allRows.slice(1),
  };
}

export async function upsertBookingsIntoSheet(options: {
  accessToken: string;
  spreadsheetId: string;
  sheetTitle: string;
  bookings: BookingSummary[];
}): Promise<{ inserted: number; updated: number; totalProcessed: number }> {
  const { accessToken, spreadsheetId, sheetTitle, bookings } = options;
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const resolvedSheet =
    meta.sheets.find((s) => s.title === sheetTitle)?.title || meta.sheets[0]?.title;
  if (!resolvedSheet) {
    throw new Error('Selected spreadsheet contains no tabs.');
  }

  const prefix = formatA1SheetPrefix(resolvedSheet);
  const existing = await readSheetRows(accessToken, spreadsheetId, resolvedSheet);
  const hasHeader =
    existing.headers.length > 0 &&
    String(existing.headers[0]).trim().toLowerCase() === 'booking reference';

  if (!hasHeader && existing.headers.length === 0) {
    const headerRange = `${prefix}!A1:O1`;
    const hdrResp = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(headerRange)}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          range: headerRange,
          values: [[...SHEETS_BOOKING_HEADERS]],
        }),
      }
    );
    if (!hdrResp.ok) {
      throw new Error('Failed to write column headers to Google Sheet.');
    }
  }

  // Map existing Booking Reference -> 1-based row number in Google Sheet
  const rowByRef = new Map<string, number>();
  const existingRows = hasHeader ? existing.rows : existing.headers.length > 0 ? [existing.headers, ...existing.rows] : [];
  const rowOffset = hasHeader ? 2 : 1;
  existingRows.forEach((r, idx) => {
    const ref = String(r[0] || '').trim();
    if (ref) {
      rowByRef.set(ref, idx + rowOffset);
    }
  });

  const batchData: Array<{ range: string; values: string[][] }> = [];
  const appendRows: string[][] = [];
  let updated = 0;
  let inserted = 0;

  for (const b of bookings) {
    const rowValues = bookingToSheetRow(b);
    const existingRowNum = rowByRef.get(b.bookingReference);
    if (existingRowNum) {
      batchData.push({
        range: `${prefix}!A${existingRowNum}:O${existingRowNum}`,
        values: [rowValues],
      });
      updated += 1;
    } else {
      appendRows.push(rowValues);
      inserted += 1;
    }
  }

  if (batchData.length > 0) {
    const batchResp = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: batchData,
        }),
      }
    );
    if (batchResp.status === 401 || batchResp.status === 403) {
      throw new SheetsAuthError(
        batchResp.status,
        'Google Sheets authorization expired or lacking edit permission.'
      );
    }
    if (!batchResp.ok) {
      const err = (await batchResp.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(err.error?.message || 'Google Sheets batch update failed.');
    }
  }

  if (appendRows.length > 0) {
    const appendRange = `${prefix}!A:O`;
    const appResp = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(appendRange)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: appendRows,
        }),
      }
    );
    if (appResp.status === 401 || appResp.status === 403) {
      throw new SheetsAuthError(
        appResp.status,
        'Google Sheets authorization expired or lacking edit permission.'
      );
    }
    if (!appResp.ok) {
      const err = (await appResp.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(err.error?.message || 'Google Sheets append failed.');
    }
  }

  return { inserted, updated, totalProcessed: bookings.length };
}
