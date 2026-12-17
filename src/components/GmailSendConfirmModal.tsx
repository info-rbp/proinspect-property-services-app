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
      <div className="bg-white border border-[#DCE5DF] rounded-xl max-w-2xl w-full p-6 shadow-lg max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DCE5DF]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#E9EFEC] flex items-center justify-center text-[#147B79] shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2 id="gmail-confirm-title" className="text-lg font-semibold text-[#142F38]">
                Confirm &amp; Send via Gmail
              </h2>
              <p className="text-xs text-[#4A6067] mt-0.5">
                {draft.label} — Review recipient and content before dispatching through your connected
                Gmail account.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close email confirmation dialog"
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
                  <p className="text-sm font-semibold text-[#142F38]">Connect Gmail to Send</p>
                  <p className="text-xs text-[#4A6067] mt-0.5">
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
              <div className="p-3 rounded-lg bg-[#E9EFEC] border border-[#147B79] flex items-center justify-between gap-3 text-xs text-[#142F38]">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#147B79] shrink-0" />
                  Sending from Gmail account:{' '}
                  <span className="font-mono font-semibold">{googleEmail || 'Connected Google Account'}</span>
                </span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="gmail-to" className="block text-xs font-medium text-[#142F38]">
                  Recipient Email
                </label>
                <input
                  id="gmail-to"
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm bg-white text-[#142F38]"
                />
              </div>

              <div>
                <label htmlFor="gmail-subject" className="block text-xs font-medium text-[#142F38]">
                  Subject
                </label>
                <input
                  id="gmail-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm bg-white text-[#142F38]"
                />
              </div>

              <div>
                <label htmlFor="gmail-body" className="block text-xs font-medium text-[#142F38]">
                  Email Message Preview
                </label>
                <textarea
                  id="gmail-body"
                  rows={8}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCE5DF] px-3 py-2 text-xs font-mono text-[#142F38] bg-[#F5F3EE]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#DCE5DF] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={sending}
                className="px-4 py-2 min-h-[44px] text-sm font-semibold text-[#142F38] bg-white border border-[#DCE5DF] hover:bg-[#F5F3EE] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sending || !googleAccessToken || !recipientEmail.trim() || !subject.trim() || !bodyText.trim()}
                onClick={handleConfirmSend}
                className="inline-flex items-center gap-2 px-5 py-2 min-h-[44px] text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg disabled:opacity-50 cursor-pointer"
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
