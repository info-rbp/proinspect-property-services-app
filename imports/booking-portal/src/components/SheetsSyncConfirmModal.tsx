import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  ShieldCheck,
  TableProperties,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError } from '../lib/api';
import {
  SHEETS_DATABASE_COLUMNS,
  type SheetsSyncDraft,
} from '../shared/sheetsConfig';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SheetsSyncConfirmModalProps {
  draft: SheetsSyncDraft | null;
  googleEmail: string | null;
  googleAccessToken: string | null;
  onConnectGoogle: () => Promise<string | null>;
  onGoogleTokenExpired: () => void;
  onClose: () => void;
  onSynced: () => void;
}

export function SheetsSyncConfirmModal({
  draft,
  googleEmail,
  googleAccessToken,
  onConnectGoogle,
  onGoogleTokenExpired,
  onClose,
  onSynced,
}: SheetsSyncConfirmModalProps) {
  const [createTitle, setCreateTitle] = useState('ProInspect Bookings Database');
  const [createTabTitle, setCreateTabTitle] = useState('Bookings');
  const [connecting, setConnecting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<{
    headline: string;
    detail: string;
    spreadsheetUrl: string | null;
  } | null>(null);

  useEffect(() => {
    if (!draft) return;
    if (draft.kind === 'CREATE_SPREADSHEET') {
      setCreateTitle(draft.title || 'ProInspect Bookings Database');
      setCreateTabTitle(draft.sheetTitle || 'Bookings');
    }
    setError(null);
    setCompleted(null);
  }, [draft]);

  if (!draft) return null;

  async function handleConnect() {
    setConnecting(true);
    setError(null);
    try {
      await onConnectGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect Google Drive & Sheets.');
    } finally {
      setConnecting(false);
    }
  }

  async function handleConfirm() {
    if (!draft) return;
    if (!googleAccessToken) {
      setError('Please sign in with Google first to authorise Google Sheets.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      if (draft.kind === 'CREATE_SPREADSHEET') {
        const res = await api.createBookingsSpreadsheet(googleAccessToken, {
          title: createTitle.trim() || 'ProInspect Bookings Database',
          sheetTitle: createTabTitle.trim() || 'Bookings',
        });
        setCompleted({
          headline: `Created Google Sheet "${res.title}"`,
          detail: `Initialised tab "${res.sheetTitle}" with 15 ProInspect booking columns and linked it as the active database.`,
          spreadsheetUrl: res.spreadsheetUrl,
        });
      } else {
        const res = await api.syncBookingsToSheet(googleAccessToken, draft.spreadsheetId, {
          sheetTitle: draft.sheetTitle,
          bookingId: draft.bookingId ?? null,
          bookingReference: draft.bookingReference ?? null,
          guestToken: draft.guestToken ?? null,
          syncAll: Boolean(draft.syncAll),
        });
        setCompleted({
          headline: `Synced ${res.totalProcessed} booking record${res.totalProcessed === 1 ? '' : 's'} to Google Sheets`,
          detail: `Sheet "${draft.spreadsheetTitle}" · Tab "${res.sheetTitle}" — ${res.inserted} appended, ${res.updated} updated.`,
          spreadsheetUrl:
            draft.spreadsheetUrl ||
            `https://docs.google.com/spreadsheets/d/${res.spreadsheetId}/edit`,
        });
      }
      onSynced();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        if (err.code === 'SHEETS_TOKEN_EXPIRED' || err.code === 'SHEETS_AUTH_REQUIRED') {
          onGoogleTokenExpired();
        }
      }
      setError(err instanceof Error ? err.message : 'Unable to write to Google Sheets.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gsheets-confirm-title"
    >
      <div className="bg-white border border-[#DCE5DF] rounded-xl max-w-2xl w-full p-6 shadow-lg max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DCE5DF]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#E9EFEC] flex items-center justify-center text-[#147B79] shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 id="gsheets-confirm-title" className="text-lg font-semibold text-[#142F38]">
                {draft.kind === 'CREATE_SPREADSHEET'
                  ? 'Confirm New Google Sheets Database'
                  : 'Confirm Write to Google Sheets'}
              </h2>
              <p className="text-xs text-[#4A6067] mt-0.5">
                {draft.label} — Review the target spreadsheet and fields before writing to Google
                Drive &amp; Sheets.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Sheets confirmation dialog"
            className="p-2 rounded-lg text-[#4A6067] hover:text-[#142F38] hover:bg-[#E9EFEC] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
            {error}
          </div>
        )}

        {completed ? (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
            <div className="flex items-center gap-2 text-emerald-950 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              {completed.headline}
            </div>
            <p className="text-xs text-emerald-900 leading-relaxed">{completed.detail}</p>
            <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
              {completed.spreadsheetUrl && (
                <a
                  href={completed.spreadsheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-semibold text-[#135B60] bg-white border border-[#147B79] rounded-lg hover:bg-[#E9EFEC]"
                >
                  Open in Google Sheets
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 min-h-[44px] text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            {!googleAccessToken ? (
              <div className="p-4 rounded-xl bg-[#F5F3EE] border border-[#DCE5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#142F38]">Connect Google Sheets &amp; Drive</p>
                  <p className="text-xs text-[#4A6067] mt-0.5">
                    Sign in with Google to authorise creating and updating your booking spreadsheet.
                  </p>
                </div>
                <GoogleSignInButton
                  onClick={handleConnect}
                  disabled={connecting}
                  label={connecting ? 'Connecting...' : 'Sign in with Google'}
                />
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-[#E9EFEC] border border-[#147B79] flex items-center gap-2 text-xs text-[#142F38]">
                <ShieldCheck className="w-4 h-4 text-[#147B79] shrink-0" />
                <span>
                  Authorised as{' '}
                  <span className="font-mono font-semibold">{googleEmail || 'Google Account'}</span>
                </span>
              </div>
            )}

            {draft.kind === 'CREATE_SPREADSHEET' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="gsheet-new-title" className="block text-xs font-medium text-[#142F38]">
                      Spreadsheet Name
                    </label>
                    <input
                      id="gsheet-new-title"
                      type="text"
                      value={createTitle}
                      onChange={(e) => setCreateTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm bg-white text-[#142F38]"
                    />
                  </div>
                  <div>
                    <label htmlFor="gsheet-new-tab" className="block text-xs font-medium text-[#142F38]">
                      Sheet Tab Title
                    </label>
                    <input
                      id="gsheet-new-tab"
                      type="text"
                      value={createTabTitle}
                      onChange={(e) => setCreateTabTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm bg-white text-[#142F38]"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F5F3EE] border border-[#DCE5DF] space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#142F38]">
                    <TableProperties className="w-4 h-4 text-[#147B79]" />
                    Header Columns Written (Confidential Access Codes Excluded)
                  </div>
                  <p className="text-xs font-mono text-[#4A6067] leading-relaxed">
                    {SHEETS_DATABASE_COLUMNS.join(' · ')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-[#F5F3EE] border border-[#DCE5DF] text-xs space-y-1.5">
                  <div className="text-[#4A6067]">Target Google Spreadsheet</div>
                  <div className="font-semibold text-[#142F38]">{draft.spreadsheetTitle}</div>
                  <div className="font-mono text-[#4A6067] break-all">
                    ID: {draft.spreadsheetId} · Tab: {draft.sheetTitle}
                  </div>
                  <div className="text-[#4A6067] pt-1.5">Records to Sync</div>
                  <div className="font-medium text-[#142F38]">{draft.summaryPreview}</div>
                </div>
                <p className="text-xs text-[#4A6067]">
                  Existing rows matching Booking Reference are updated in place; new bookings are
                  appended safely. Confidential property access codes and lockbox PINs are never
                  written to Google Sheets.
                </p>
              </div>
            )}

            <div className="pt-3 border-t border-[#DCE5DF] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 min-h-[44px] text-sm font-semibold text-[#142F38] bg-white border border-[#DCE5DF] hover:bg-[#F5F3EE] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  submitting ||
                  !googleAccessToken ||
                  (draft.kind === 'CREATE_SPREADSHEET' && (!createTitle.trim() || !createTabTitle.trim()))
                }
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 px-5 py-2 min-h-[44px] text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                {submitting
                  ? 'Writing to Google Sheets...'
                  : draft.kind === 'CREATE_SPREADSHEET'
                  ? 'Confirm & Create Sheet'
                  : 'Confirm & Sync to Sheet'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
