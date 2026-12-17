export interface SheetsDbConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetTitle: string;
  spreadsheetUrl: string | null;
  updatedAtUtc?: string;
}

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime: string | null;
  webViewLink: string | null;
}

export interface SpreadsheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export type SheetsSyncDraft =
  | {
      kind: 'CREATE_SPREADSHEET';
      label: string;
      title: string;
      sheetTitle: string;
    }
  | {
      kind: 'SYNC_BOOKINGS';
      label: string;
      spreadsheetId: string;
      spreadsheetTitle: string;
      sheetTitle: string;
      spreadsheetUrl?: string | null;
      bookingId?: string | null;
      bookingReference?: string | null;
      guestToken?: string | null;
      syncAll?: boolean;
      summaryPreview: string;
    };

export const SHEETS_DATABASE_COLUMNS = [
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
