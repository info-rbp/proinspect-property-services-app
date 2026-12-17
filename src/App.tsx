/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { BookingLanding } from './components/BookingLanding';
import { BookingWizard } from './components/BookingWizard';
import { CalendarSyncConfirmModal } from './components/CalendarSyncConfirmModal';
import { ConfirmationView } from './components/ConfirmationView';
import { CustomerPortalView } from './components/CustomerPortalView';
import { GmailSendConfirmModal } from './components/GmailSendConfirmModal';
import { GuestManageView } from './components/GuestManageView';
import { IdentityHandoffModal } from './components/IdentityHandoffModal';
import { StaffAdminView } from './components/StaffAdminView';
import { StripeTestCheckoutView } from './components/StripeTestCheckoutView';
import { TopBar, type ActiveRoute } from './components/TopBar';
import { api, setAccessToken } from './lib/api';
import type { GmailEmailDraft } from './lib/gmailDrafts';
import type { CalendarSyncDraft } from './shared/calendarConfig';
import {
  clearGoogleAccessToken,
  signInWithGoogleForGmail,
  signOutGoogle,
  subscribeGoogleAuth,
} from './lib/googleAuth';
import type {
  AuthenticatedUser,
  BookingPathway,
  ClientAccount,
  IntegrationReadiness,
  ProInspectService,
} from './shared/types';

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>('landing');
  const [wizardPathway, setWizardPathway] = useState<BookingPathway>('GUEST');
  const [selectedServiceCode, setSelectedServiceCode] = useState<string | null>(null);
  const [guestTokenParam, setGuestTokenParam] = useState<string | null>(null);
  const [testCheckoutParams, setTestCheckoutParams] = useState<{
    sessionId: string;
    bookingRef: string;
  } | null>(null);
  const [confirmationRef, setConfirmationRef] = useState<string>('');

  const [services, setServices] = useState<ProInspectService[]>([]);
  const [readiness, setReadiness] = useState<IntegrationReadiness | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Authenticated state (in-memory only)
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [clients, setClients] = useState<ClientAccount[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Firebase Google OAuth / Gmail + Calendar state (token held strictly in memory)
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [pendingGmailDraft, setPendingGmailDraft] = useState<GmailEmailDraft | null>(null);
  const [gmailSentTick, setGmailSentTick] = useState(0);
  const [pendingCalendarDraft, setPendingCalendarDraft] = useState<CalendarSyncDraft | null>(null);
  const [calendarSyncTick, setCalendarSyncTick] = useState(0);

  useEffect(() => {
    const unsubscribe = subscribeGoogleAuth((fbUser, token) => {
      setGoogleEmail(fbUser?.email || null);
      setGoogleAccessToken(token);
    });
    return () => unsubscribe();
  }, []);

  // Parse initial deep-link URL parameters (/book?service=PRO-RES-01-001, ?view=gmail-signin&auth_token=..., etc.)
  useEffect(() => {
    const url = new URL(window.location.href);
    const serviceParam = url.searchParams.get('service');
    const viewParam = url.searchParams.get('view');
    const tokenParam = url.searchParams.get('token');
    const authTokenParam = url.searchParams.get('auth_token');
    const sessionParam = url.searchParams.get('session_id');
    const refParam = url.searchParams.get('ref');

    if (serviceParam) {
      setSelectedServiceCode(serviceParam);
      if (url.pathname.startsWith('/book')) {
        setRoute('wizard');
      }
    }

    if (viewParam === 'gmail-signin' && authTokenParam) {
      // Strip sensitive sign-in token from the browser URL immediately
      window.history.replaceState({}, document.title, window.location.pathname);
      api
        .signInWithEmailLink(authTokenParam)
        .then((res) => {
          setAccessToken(res.accessToken);
          setCurrentUser(res.user);
          setClients(res.clients);
          setAuthNotice(`Signed in as ${res.user.fullName} (${res.user.email}) via Gmail sign-in link.`);
          if (res.user.role === 'STAFF' || res.user.role === 'ADMIN') {
            setRoute('staff');
          } else {
            setRoute('portal');
          }
        })
        .catch((err) => {
          setLoadError(err instanceof Error ? err.message : 'Unable to verify Gmail sign-in link.');
        });
      return;
    }

    if (viewParam === 'manage') {
      setGuestTokenParam(tokenParam);
      setRoute('manage');
    } else if (viewParam === 'portal') {
      setRoute('portal');
    } else if (viewParam === 'staff') {
      setRoute('staff');
    } else if (viewParam === 'stripe-test-checkout' && sessionParam && refParam) {
      setTestCheckoutParams({ sessionId: sessionParam, bookingRef: refParam });
      setRoute('test-checkout');
    } else if (viewParam === 'confirmation' && refParam) {
      setConfirmationRef(refParam);
      setRoute('confirmation');
    } else if (url.pathname.startsWith('/book')) {
      setRoute('wizard');
    }
  }, []);

  useEffect(() => {
    Promise.all([api.getServices(), api.getHealth()])
      .then(([catRes, healthRes]) => {
        setServices(catRes.services);
        setReadiness(healthRes);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Unable to connect to ProInspect API.');
      });
  }, []);

  function handleStartPathway(pathway: BookingPathway, serviceCode?: string) {
    if (serviceCode) setSelectedServiceCode(serviceCode);
    setWizardPathway(pathway);
    if (pathway !== 'GUEST' && !currentUser) {
      setAuthModalOpen(true);
    }
    setRoute('wizard');
  }

  function handleAuthenticated(result: {
    accessToken: string;
    user: AuthenticatedUser;
    clients: ClientAccount[];
  }) {
    setAuthNotice(null);
    setAccessToken(result.accessToken);
    setCurrentUser(result.user);
    setClients(result.clients);
    if (result.user.role === 'STAFF' || result.user.role === 'ADMIN') {
      setRoute('staff');
    } else if (result.user.role === 'AGENCY_USER' && route === 'wizard') {
      setWizardPathway('AGENCY');
    }
  }

  async function handleConnectGoogleForGmail(): Promise<string | null> {
    const { user, accessToken } = await signInWithGoogleForGmail();
    setGoogleEmail(user.email || null);
    setGoogleAccessToken(accessToken);
    return accessToken;
  }

  async function handleGoogleIdentitySignIn() {
    const { user, accessToken } = await signInWithGoogleForGmail();
    setGoogleEmail(user.email || null);
    setGoogleAccessToken(accessToken);
    const result = await api.signInWithGoogleToken(accessToken);
    handleAuthenticated(result);
    return result;
  }

  function handleGoogleTokenExpired() {
    clearGoogleAccessToken();
    setGoogleAccessToken(null);
  }

  async function handleSignOut() {
    setAccessToken(null);
    setCurrentUser(null);
    setClients([]);
    setAuthNotice(null);
    clearGoogleAccessToken();
    setGoogleAccessToken(null);
    setGoogleEmail(null);
    try {
      await signOutGoogle();
    } catch {
      // Ignore if Google session was not active
    }
    setRoute('landing');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-teal-700 focus:text-white focus:rounded-lg"
      >
        Skip to main content
      </a>

      <TopBar
        activeRoute={route}
        currentUser={currentUser}
        onNavigate={(next) => {
          setRoute(next);
          if (next === 'portal' && !currentUser) setAuthModalOpen(true);
          if (next === 'staff' && (!currentUser || (currentUser.role !== 'STAFF' && currentUser.role !== 'ADMIN'))) {
            setAuthModalOpen(true);
          }
        }}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
      />

      {loadError && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 w-full">
          <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900">
            {loadError}
          </div>
        </div>
      )}

      {authNotice && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 w-full">
          <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-950 flex items-center justify-between gap-3">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="text-xs font-medium text-teal-800 hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="flex-1">
        {route === 'landing' && (
          <BookingLanding
            services={services}
            selectedServiceCode={selectedServiceCode}
            onStartPathway={handleStartPathway}
          />
        )}

        {route === 'wizard' && services.length > 0 && (
          <BookingWizard
            initialPathway={wizardPathway}
            initialServiceCode={selectedServiceCode}
            services={services}
            currentUser={currentUser}
            clients={clients}
            googleAccessToken={googleAccessToken}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onNavigateToManage={(tok) => {
              setGuestTokenParam(tok);
              setRoute('manage');
            }}
            onNavigateToPortal={() => setRoute('portal')}
            onRedirectToTestCheckout={(sessionId, bookingRef) => {
              setTestCheckoutParams({ sessionId, bookingRef });
              setRoute('test-checkout');
            }}
            onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
            onRequestCalendarSync={(draft) => setPendingCalendarDraft(draft)}
          />
        )}

        {route === 'portal' && (
          <CustomerPortalView
            currentUser={currentUser}
            clients={clients}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onStartNewBooking={() => {
              setWizardPathway(currentUser?.role === 'AGENCY_USER' ? 'AGENCY' : 'SUBSCRIPTION');
              setRoute('wizard');
            }}
            onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
            onRequestCalendarSync={(draft) => setPendingCalendarDraft(draft)}
          />
        )}

        {route === 'manage' && (
          <GuestManageView
            initialToken={guestTokenParam}
            onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
            onRequestCalendarSync={(draft) => setPendingCalendarDraft(draft)}
          />
        )}

        {route === 'staff' && (
          <StaffAdminView
            currentUser={currentUser}
            readiness={readiness}
            googleEmail={googleEmail}
            googleAccessToken={googleAccessToken}
            gmailSentTick={gmailSentTick}
            calendarSyncTick={calendarSyncTick}
            onConnectGoogle={handleConnectGoogleForGmail}
            onGoogleTokenExpired={handleGoogleTokenExpired}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
            onRequestCalendarSync={(draft) => setPendingCalendarDraft(draft)}
          />
        )}

        {route === 'test-checkout' && testCheckoutParams && (
          <StripeTestCheckoutView
            sessionId={testCheckoutParams.sessionId}
            bookingRef={testCheckoutParams.bookingRef}
            onCompleted={(bkg) => {
              setConfirmationRef(bkg.bookingReference);
              setRoute('confirmation');
            }}
            onBackToBooking={() => setRoute('landing')}
          />
        )}

        {route === 'confirmation' && (
          <ConfirmationView
            bookingRef={confirmationRef}
            onStartNewBooking={() => setRoute('landing')}
            onOpenManage={() => setRoute('manage')}
            onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
            onRequestCalendarSync={(draft) => setPendingCalendarDraft(draft)}
          />
        )}
      </div>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            ProInspect Property Services · Western Australia ·{' '}
            <span className="font-mono">bookings.proinspect.systems</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>Timezone: Australia/Perth (AWST)</span>
            <span aria-hidden="true">·</span>
            <span>Currency: AUD (inc. GST)</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setRoute('manage')}
              className="text-slate-700 hover:text-slate-900 underline cursor-pointer"
            >
              Guest Booking Lookup
            </button>
          </div>
        </div>
      </footer>

      <IdentityHandoffModal
        open={authModalOpen}
        preservedServiceCode={selectedServiceCode}
        googleEmail={googleEmail}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
        onGoogleSignIn={handleGoogleIdentitySignIn}
        onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
      />

      <GmailSendConfirmModal
        draft={pendingGmailDraft}
        googleEmail={googleEmail}
        googleAccessToken={googleAccessToken}
        onConnectGoogle={handleConnectGoogleForGmail}
        onGoogleTokenExpired={handleGoogleTokenExpired}
        onClose={() => setPendingGmailDraft(null)}
        onSent={() => setGmailSentTick((t) => t + 1)}
      />

      <CalendarSyncConfirmModal
        draft={pendingCalendarDraft}
        googleEmail={googleEmail}
        googleAccessToken={googleAccessToken}
        onConnectGoogle={handleConnectGoogleForGmail}
        onGoogleTokenExpired={handleGoogleTokenExpired}
        onClose={() => setPendingCalendarDraft(null)}
        onSynced={() => setCalendarSyncTick((t) => t + 1)}
      />
    </div>
  );
}
