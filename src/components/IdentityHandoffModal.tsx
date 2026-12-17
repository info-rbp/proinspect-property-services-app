import { Mail, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { GmailEmailDraft } from '../lib/gmailDrafts';
import type { AuthenticatedUser, ClientAccount } from '../shared/types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface IdentityHandoffModalProps {
  open: boolean;
  preservedServiceCode: string | null;
  googleEmail: string | null;
  onClose: () => void;
  onAuthenticated: (result: {
    accessToken: string;
    user: AuthenticatedUser;
    clients: ClientAccount[];
  }) => void;
  onGoogleSignIn: () => Promise<{
    accessToken: string;
    user: AuthenticatedUser;
    clients: ClientAccount[];
  } | null>;
  onRequestSendGmailDraft: (draft: GmailEmailDraft) => void;
}

export function IdentityHandoffModal({
  open,
  preservedServiceCode,
  googleEmail,
  onClose,
  onAuthenticated,
  onGoogleSignIn,
  onRequestSendGmailDraft,
}: IdentityHandoffModalProps) {
  const [personas, setPersonas] = useState<
    Array<{ id: string; email: string; fullName: string; role: string }>
  >([]);
  const [signInEmailInput, setSignInEmailInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    api
      .getHandoffPersonas()
      .then((res) => setPersonas(res.personas))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load accounts'));
  }, [open]);

  if (!open) return null;

  async function handleSelectUser(userId: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await api.signInHandoff({ userId });
      onAuthenticated(res);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleAuth() {
    setLoading(true);
    setError(null);
    try {
      const res = await onGoogleSignIn();
      if (res) {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google authentication failed');
    } finally {
      setLoading(false);
    }
  }

  async function handlePrepareEmailSignInLink(e: React.FormEvent) {
    e.preventDefault();
    if (!signInEmailInput.trim()) return;
    setSendingLink(true);
    setError(null);
    try {
      const res = await api.requestEmailSignInLink(signInEmailInput.trim());
      onClose();
      onRequestSendGmailDraft({
        label: 'Email Sign-In Link (via Gmail)',
        to: res.recipientEmail,
        subject: res.subject,
        bodyText: res.bodyText,
        templateKey: 'GMAIL_SIGNIN_LINK',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate sign-in link');
    } finally {
      setSendingLink(false);
    }
  }

  const describePersona = (email: string, role: string) => {
    if (email.includes('sarah')) return 'Active Subscription Customer · Perth Metro Portfolio';
    if (email.includes('david')) return 'Suspended Subscription Customer · Fremantle';
    if (email.includes('claire')) return 'Agency Coordinator · Swan River PM (14-day Terms)';
    if (email.includes('marcus')) return 'Strata & Commercial Agency · Coastal Strata WA';
    if (role === 'STAFF' || role === 'ADMIN') return 'ProInspect Operations & Staff Administration';
    return role;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-handoff-title"
    >
      <div className="bg-white border border-[#DCE5DF] rounded-xl max-w-lg w-full p-6 shadow-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DCE5DF]">
          <div>
            <h2 id="auth-handoff-title" className="text-xl font-semibold text-[#142F38]">
              Sign In to ProInspect
            </h2>
            <p className="mt-1 text-sm text-[#4A6067]">
              Sign in with Google to authorize Gmail sending, send a sign-in link via Gmail, or pick a
              ProInspect portal account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-2 rounded-lg text-[#4A6067] hover:text-[#142F38] hover:bg-[#E9EFEC] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {preservedServiceCode && (
          <div className="mt-4 p-3 rounded-lg bg-[#E9EFEC] border border-[#147B79] text-xs text-[#142F38]">
            Selected service <span className="font-mono font-medium">{preservedServiceCode}</span> will
            be preserved after sign-in.
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}

        {/* Google Sign-In & Gmail Authorization */}
        <div className="mt-4 p-4 rounded-xl bg-[#F5F3EE] border border-[#DCE5DF] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#142F38]">Google Account &amp; Gmail</p>
              <p className="text-xs text-[#4A6067] mt-0.5">
                {googleEmail
                  ? `Connected as ${googleEmail}`
                  : 'Sign in with Google and connect Gmail for sending confirmations & sign-ins.'}
              </p>
            </div>
            <GoogleSignInButton onClick={handleGoogleAuth} disabled={loading} />
          </div>
        </div>

        {/* Send Sign-In Link via Gmail */}
        <form
          onSubmit={handlePrepareEmailSignInLink}
          className="mt-4 p-4 rounded-xl bg-white border border-[#DCE5DF] space-y-2.5"
        >
          <p className="text-sm font-semibold text-[#142F38]">Send Sign-In Link via Gmail</p>
          <p className="text-xs text-[#4A6067]">
            Generate a single-use 15-minute sign-in link and review it before sending through Gmail.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              required
              aria-label="Client email for Gmail sign-in link"
              placeholder="client@example.com.au"
              value={signInEmailInput}
              onChange={(e) => setSignInEmailInput(e.target.value)}
              className="flex-1 rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm bg-white text-[#142F38]"
            />
            <button
              type="submit"
              disabled={sendingLink || !signInEmailInput.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] text-xs font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Mail className="w-3.5 h-3.5" />
              {sendingLink ? 'Preparing...' : 'Send Sign-In via Gmail'}
            </button>
          </div>
        </form>

        {/* ProInspect Role Personas */}
        {personas.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="pi-eyebrow text-[#4A6067]">
              ProInspect Portal Accounts
            </p>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {personas.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSelectUser(p.id)}
                  className="w-full text-left p-3.5 rounded-lg border border-[#DCE5DF] hover:border-[#147B79] hover:bg-[#E9EFEC]/60 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#142F38]">{p.fullName}</span>
                    <span className="text-xs font-mono text-[#4A6067]">{p.role}</span>
                  </div>
                  <p className="text-xs text-[#4A6067] mt-0.5">{p.email}</p>
                  <p className="text-xs text-[#135B60] mt-1 font-medium">{describePersona(p.email, p.role)}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-[#DCE5DF] flex items-center gap-2 text-xs text-[#4A6067]">
          <ShieldCheck className="w-4 h-4 text-[#147B79] shrink-0" />
          <span>
            Google OAuth tokens are held strictly in memory and never stored in browser storage.
          </span>
        </div>
      </div>
    </div>
  );
}
