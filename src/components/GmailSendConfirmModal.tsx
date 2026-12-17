import { CheckCircle2, Mail, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError } from '../lib/api';
import type { GmailEmailDraft } from '../lib/gmailDrafts';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GmailSendConfirmModalProps {
  draft: GmailEmailDraft | null;
  googleEmail: string | null;
  googleAccessToken: string | null;
  onConnectGoogle: () => Promise<string | null>;
  onGoogleTokenExpired: () => void;
  onClose: () => void;
  onSent: (result: { messageId: string; to: string; subject: string; emailQueueId?: string | null }) => void;
}

export function GmailSendConfirmModal({
  draft,
  googleEmail,
  googleAccessToken,
  onConnectGoogle,
  onGoogleTokenExpired,
  onClose,
  onSent,
}: GmailSendConfirmModalProps) {
  const [recipientEmail, setRecipientEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentInfo, setSentInfo] = useState<{ messageId: string; to: string } | null>(null);

  useEffect(() => {
    if (!draft) return;
    setRecipientEmail(draft.to);
    setSubject(draft.subject);
    setBodyText(draft.bodyText);
    setError(null);
    setSentInfo(null);
  }, [draft]);

  if (!draft) return null;

  async function handleConnect() {
    setConnecting(true);
    setError(null);
    try {
      await onConnectGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect Google account for Gmail.');
    } finally {
      setConnecting(false);
    }
  }

  async function handleConfirmSend() {
    if (!draft) return;
    if (!googleAccessToken) {
      setError('Please sign in with Google first to authorize Gmail sending.');
      return;
    }
    setSending(true);
    setError(null);
    try {
      const res = await api.sendEmailViaGmail(googleAccessToken, {
        to: recipientEmail.trim(),
        subject: subject.trim(),
        bodyText,
        bookingId: draft.bookingId ?? null,
        emailQueueId: draft.emailQueueId ?? null,
        templateKey: draft.templateKey,
      });
      setSentInfo({ messageId: res.messageId, to: res.to });
      onSent({
        messageId: res.messageId,
        to: res.to,
        subject: res.subject,
        emailQueueId: draft.emailQueueId ?? null,
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        onGoogleTokenExpired();
      }
      setError(err instanceof Error ? err.message : 'Unable to send email via Gmail.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gmail-confirm-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 shadow-lg max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#F3F2EE] flex items-center justify-center text-teal-800 shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2 id="gmail-confirm-title" className="text-lg font-semibold text-slate-900">
                Confirm &amp; Send via Gmail
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {draft.label} — Review recipient and content before dispatching through your connected
                Gmail account.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close email confirmation dialog"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
            {error}
          </div>
        )}

        {sentInfo ? (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
            <div className="flex items-center gap-2 text-emerald-950 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              Email sent via Gmail
            </div>
            <p className="text-xs text-emerald-900">
              Delivered to <span className="font-mono font-medium">{sentInfo.to}</span> (Gmail Message ID:{' '}
              <span className="font-mono">{sentInfo.messageId}</span>).
            </p>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            {!googleAccessToken ? (
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Connect Gmail to Send</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Sign in with Google and grant Gmail permission to dispatch this email.
                  </p>
                </div>
                <GoogleSignInButton
                  onClick={handleConnect}
                  disabled={connecting}
                  label={connecting ? 'Connecting...' : 'Sign in with Google'}
                />
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-between gap-3 text-xs text-teal-950">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                  Sending from Gmail account:{' '}
                  <span className="font-mono font-semibold">{googleEmail || 'Connected Google Account'}</span>
                </span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="gmail-to" className="block text-xs font-medium text-slate-700">
                  Recipient Email
                </label>
                <input
                  id="gmail-to"
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label htmlFor="gmail-subject" className="block text-xs font-medium text-slate-700">
                  Subject
                </label>
                <input
                  id="gmail-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label htmlFor="gmail-body" className="block text-xs font-medium text-slate-700">
                  Email Message Preview
                </label>
                <textarea
                  id="gmail-body"
                  rows={8}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-800 bg-[#FAF9F6]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={sending}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sending || !googleAccessToken || !recipientEmail.trim() || !subject.trim() || !bodyText.trim()}
                onClick={handleConfirmSend}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                {sending ? 'Sending via Gmail...' : 'Confirm & Send via Gmail'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
