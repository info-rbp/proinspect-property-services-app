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
import { SheetsSyncConfirmModal } from './components/SheetsSyncConfirmModal';
import { StaffAdminView } from './components/StaffAdminView';
import { StripeTestCheckoutView } from './components/StripeTestCheckoutView';
import { TopBar, type ActiveRoute } from './components/TopBar';
import { api, setAccessToken } from './lib/api';
import type { GmailEmailDraft } from './lib/gmailDrafts';
import type { CalendarSyncDraft } from './shared/calendarConfig';
import type { SheetsDbConfig, SheetsSyncDraft } from './shared/sheetsConfig';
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
  const [sheetsConfig, setSheetsConfig] = useState<SheetsDbConfig | null>(null);
  const [pendingSheetsDraft, setPendingSheetsDraft] = useState<SheetsSyncDraft | null>(null);
  const [sheetsSyncTick, setSheetsSyncTick] = useState(0);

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
    Promise.all([api.getServices(), api.getHealth(), api.getSheetsConfig()])
      .then(([catRes, healthRes, sheetsRes]) => {
        setServices(catRes.services);
        setReadiness(healthRes);
        setSheetsConfig(sheetsRes.config);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Unable to connect to ProInspect API.');
      });
  }, []);

  useEffect(() => {
    if (sheetsSyncTick === 0) return;
    api
      .getSheetsConfig()
      .then((res) => setSheetsConfig(res.config))
      .catch(() => {
        // Ignore transient refresh errors
      });
  }, [sheetsSyncTick]);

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
    <div className="min-h-screen flex flex-col bg-[#F5F3EE] text-[#142F38]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#E6BD84] focus:text-[#17323A] focus:font-semibold focus:rounded-lg"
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
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 lg:px-[60px] pt-6 w-full">
          <div className="p-4 rounded-[3px] bg-[#E9EFEC] border border-[#147B79] text-sm text-[#142F38] flex items-center justify-between gap-3">
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="text-xs font-bold text-[#135B60] hover:underline cursor-pointer"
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
            onOpenManage={() => setRoute('manage')}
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
            sheetsConfig={sheetsConfig}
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
            onRequestSheetsSync={(draft) => setPendingSheetsDraft(draft)}
          />
        )}

        {route === 'portal' && (
          <CustomerPortalView
            currentUser={currentUser}
            clients={clients}
            sheetsConfig={sheetsConfig}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onStartNewBooking={() => {
              setWizardPathway(currentUser?.role === 'AGENCY_USER' ? 'AGENCY' : 'SUBSCRIPTION');
              setRoute('wizard');
            }}
            onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
            onRequestCalendarSync={(draft) => setPendingCalendarDraft(draft)}
            onRequestSheetsSync={(draft) => setPendingSheetsDraft(draft)}
          />
        )}

        {route === 'manage' && (
          <GuestManageView
            initialToken={guestTokenParam}
            sheetsConfig={sheetsConfig}
            onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
            onRequestCalendarSync={(draft) => setPendingCalendarDraft(draft)}
            onRequestSheetsSync={(draft) => setPendingSheetsDraft(draft)}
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
            sheetsConfig={sheetsConfig}
            sheetsSyncTick={sheetsSyncTick}
            onSheetsConfigUpdated={(cfg) => setSheetsConfig(cfg)}
            onConnectGoogle={handleConnectGoogleForGmail}
            onGoogleTokenExpired={handleGoogleTokenExpired}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
            onRequestCalendarSync={(draft) => setPendingCalendarDraft(draft)}
            onRequestSheetsSync={(draft) => setPendingSheetsDraft(draft)}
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
            sheetsConfig={sheetsConfig}
            onStartNewBooking={() => setRoute('landing')}
            onOpenManage={() => setRoute('manage')}
            onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
            onRequestCalendarSync={(draft) => setPendingCalendarDraft(draft)}
            onRequestSheetsSync={(draft) => setPendingSheetsDraft(draft)}
          />
        )}
      </div>

      <footer className="bg-[#102E35] text-[#F5F6EF] border-t border-white/10">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 lg:px-[60px] py-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-white/15">
            <div className="space-y-2 max-w-md">
              <div className="flex flex-col items-start">
                <span className="text-lg font-bold tracking-[-0.03em] leading-none text-white">
                  ProInspect
                </span>
                <span className="text-[0.58rem] font-semibold tracking-[0.2em] uppercase text-[#E6BD84] mt-1 leading-none">
                  PROPERTY SERVICES
                </span>
              </div>
              <p className="text-xs text-[#F5F6EF]/80 leading-relaxed pt-1">
                Independent property inspections, condition reporting, and property support services
                across Western Australia.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-[#F5F6EF]/90">
              <button
                type="button"
                onClick={() => setRoute('landing')}
                className="pi-focus-dark hover:text-[#E6BD84] hover:underline cursor-pointer"
              >
                Book Service
              </button>
              <button
                type="button"
                onClick={() => setRoute('manage')}
                className="pi-focus-dark hover:text-[#E6BD84] hover:underline cursor-pointer"
              >
                Guest Booking Lookup
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoute('portal');
                  if (!currentUser) setAuthModalOpen(true);
                }}
                className="pi-focus-dark hover:text-[#E6BD84] hover:underline cursor-pointer"
              >
                Customer Portal
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#F5F6EF]/75">
            <div>
              ProInspect Property Services · Western Australia ·{' '}
              <span className="font-mono text-[#F5F6EF]/90">bookings.proinspect.systems</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <span>Timezone: Australia/Perth (AWST)</span>
              <span aria-hidden="true">·</span>
              <span>Currency: AUD (inc. GST)</span>
            </div>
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

      <SheetsSyncConfirmModal
        draft={pendingSheetsDraft}
        googleEmail={googleEmail}
        googleAccessToken={googleAccessToken}
        onConnectGoogle={handleConnectGoogleForGmail}
        onGoogleTokenExpired={handleGoogleTokenExpired}
        onClose={() => setPendingSheetsDraft(null)}
        onSynced={() => setSheetsSyncTick((t) => t + 1)}
      />
    </div>
  );
}
