import { Calendar, CheckCircle2, ExternalLink, ShieldCheck, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError } from '../lib/api';
import type { CalendarSyncDraft } from '../shared/calendarConfig';
import { formatPerthTimeRange } from '../shared/timezone';
import { GoogleSignInButton } from './GoogleSignInButton';

interface CalendarSyncConfirmModalProps {
  draft: CalendarSyncDraft | null;
  googleEmail: string | null;
  googleAccessToken: string | null;
  onConnectGoogle: () => Promise<string | null>;
  onGoogleTokenExpired: () => void;
  onClose: () => void;
  onSynced: (result: {
    action: 'CREATE' | 'UPDATE' | 'DELETE';
    calendarId: string;
    eventId: string | null;
    htmlLink: string | null;
  }) => void;
}

export function CalendarSyncConfirmModal({
  draft,
  googleEmail,
  googleAccessToken,
  onConnectGoogle,
  onGoogleTokenExpired,
  onClose,
  onSynced,
}: CalendarSyncConfirmModalProps) {
  const [summary, setSummary] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncedInfo, setSyncedInfo] = useState<{
    action: 'CREATE' | 'UPDATE' | 'DELETE';
    eventId: string | null;
    htmlLink: string | null;
  } | null>(null);

  useEffect(() => {
    if (!draft) return;
    setSummary(draft.summary);
    setLocation(draft.location);
    setDescription(draft.description);
    setError(null);
    setSyncedInfo(null);
  }, [draft]);

  if (!draft) return null;

  async function handleConnect() {
    setConnecting(true);
    setError(null);
    try {
      await onConnectGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect Google Calendar.');
    } finally {
      setConnecting(false);
    }
  }

  async function handleConfirmSync() {
    if (!draft) return;
    if (!googleAccessToken) {
      setError('Please sign in with Google first to authorize Google Calendar.');
      return;
    }
    setSyncing(true);
    setError(null);
    try {
      const res = await api.syncCalendarEvent(googleAccessToken, {
        action: draft.action,
        calendarId: draft.calendarId,
        bookingId: draft.bookingId ?? null,
        existingEventId: draft.existingEventId ?? null,
        summary: summary.trim(),
        location: location.trim(),
        description: description.trim(),
        startUtc: draft.startUtc,
        endUtc: draft.endUtc,
      });
      setSyncedInfo({
        action: res.action,
        eventId: res.eventId,
        htmlLink: res.htmlLink,
      });
      onSynced({
        action: res.action,
        calendarId: res.calendarId,
        eventId: res.eventId,
        htmlLink: res.htmlLink,
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        onGoogleTokenExpired();
      }
      setError(err instanceof Error ? err.message : 'Unable to update Google Calendar.');
    } finally {
      setSyncing(false);
    }
  }

  const isDelete = draft.action === 'DELETE';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gcal-confirm-title"
    >
      <div className="bg-white border border-[#DCE5DF] rounded-xl max-w-2xl w-full p-6 shadow-lg max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DCE5DF]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#E9EFEC] flex items-center justify-center text-[#147B79] shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 id="gcal-confirm-title" className="text-lg font-semibold text-[#142F38]">
                {isDelete ? 'Confirm Remove from Google Calendar' : 'Confirm Google Calendar Sync'}
              </h2>
              <p className="text-xs text-[#4A6067] mt-0.5">
                {draft.label} — Review the event details below before updating the shared ProInspect
                Google Calendar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calendar confirmation dialog"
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

        {syncedInfo ? (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
            <div className="flex items-center gap-2 text-emerald-950 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              {syncedInfo.action === 'DELETE'
                ? 'Event removed from Google Calendar'
                : syncedInfo.action === 'UPDATE'
                ? 'Google Calendar event updated'
                : 'Event added to Google Calendar'}
            </div>
            {syncedInfo.eventId && (
              <p className="text-xs text-emerald-900">
                Event ID: <span className="font-mono font-medium">{syncedInfo.eventId}</span>
              </p>
            )}
            <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
              {syncedInfo.htmlLink && (
                <a
                  href={syncedInfo.htmlLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-semibold text-[#135B60] bg-white border border-[#147B79] rounded-lg hover:bg-[#E9EFEC]"
                >
                  Open in Google Calendar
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
                  <p className="text-sm font-semibold text-[#142F38]">Connect Google Calendar</p>
                  <p className="text-xs text-[#4A6067] mt-0.5">
                    Sign in with Google and grant Calendar permissions to update events on this calendar.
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

            <div className="p-3 rounded-lg bg-[#F5F3EE] border border-[#DCE5DF] text-xs space-y-1">
              <div className="text-[#4A6067]">Target Calendar ID</div>
              <div className="font-mono text-[#142F38] break-all">{draft.calendarId}</div>
              <div className="text-[#4A6067] pt-1.5">Appointment Window (Perth AWST)</div>
              <div className="font-mono font-semibold text-[#142F38]">
                {formatPerthTimeRange(draft.startUtc, draft.endUtc)}
              </div>
            </div>

            {!isDelete ? (
              <div className="space-y-4">
                <div>
                  <label htmlFor="gcal-summary" className="block text-xs font-medium text-[#142F38]">
                    Event Title
                  </label>
                  <input
                    id="gcal-summary"
                    type="text"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm bg-white text-[#142F38]"
                  />
                </div>

                <div>
                  <label htmlFor="gcal-location" className="block text-xs font-medium text-[#142F38]">
                    Location
                  </label>
                  <input
                    id="gcal-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm bg-white text-[#142F38]"
                  />
                </div>

                <div>
                  <label htmlFor="gcal-description" className="block text-xs font-medium text-[#142F38]">
                    Event Notes (Confidential Access Codes Excluded)
                  </label>
                  <textarea
                    id="gcal-description"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] px-3 py-2 text-xs font-mono text-[#142F38] bg-[#F5F3EE]"
                  />
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
                <p className="font-semibold">Event to be permanently removed from Google Calendar:</p>
                <p className="font-medium">{draft.summary}</p>
                {draft.location && <p>{draft.location}</p>}
              </div>
            )}

            <div className="pt-3 border-t border-[#DCE5DF] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={syncing}
                className="px-4 py-2 min-h-[44px] text-sm font-semibold text-[#142F38] bg-white border border-[#DCE5DF] hover:bg-[#F5F3EE] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={syncing || !googleAccessToken || (!isDelete && !summary.trim())}
                onClick={handleConfirmSync}
                className={`inline-flex items-center gap-2 px-5 py-2 min-h-[44px] text-sm font-semibold text-white rounded-lg disabled:opacity-50 cursor-pointer ${
                  isDelete ? 'bg-red-700 hover:bg-red-800' : 'bg-[#086E71] hover:bg-[#102E35]'
                }`}
              >
                {isDelete ? <Trash2 className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
                {syncing
                  ? 'Updating Calendar...'
                  : isDelete
                  ? 'Confirm & Remove Event'
                  : draft.action === 'UPDATE'
                  ? 'Confirm & Update Calendar'
                  : 'Confirm & Add to Calendar'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
