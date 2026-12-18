/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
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
import { TopBar } from './components/TopBar';
import { ClientPortalLayout, type ClientSection } from './components/ClientPortalLayout';
import { readRouteLocation, routeUrl, type ActiveRoute } from './lib/navigation';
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
  const [route, setRoute] = useState<ActiveRoute>(() => readRouteLocation(new URL(window.location.href)).route);
  const [portalSection, setPortalSection] = useState<ClientSection>(() => (
    readRouteLocation(new URL(window.location.href)).section as ClientSection | null
  ) || 'overview');

  const navigate = useCallback((
    next: ActiveRoute,
    options: {
      section?: ClientSection;
      serviceCode?: string | null;
      guestToken?: string | null;
      checkoutSessionId?: string | null;
      bookingRef?: string | null;
      replace?: boolean;
    } = {},
  ) => {
    const pathname = routeUrl(next, options);
    if (options.replace) window.history.replaceState({}, '', pathname);
    else if (window.location.pathname + window.location.search !== pathname) window.history.pushState({}, '', pathname);
    setRoute(next);
    if (next === 'portal') setPortalSection(options.section || 'overview');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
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

  // Session restored from HttpOnly cookie
  const [sessionLoading, setSessionLoading] = useState(true);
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

  useEffect(() => {
    let active = true;
    api.getSession().then(result => {
      if (active) { setCurrentUser(result.user); setClients(result.clients); }
    }).catch(() => {}).finally(() => { if (active) setSessionLoading(false); });
    return () => { active = false; };
  }, []);

  // Support direct URLs, browser back/forward and legacy Google AI Studio query links.
  useEffect(() => {
    let cancelled = false;

    function applyLocation() {
      const location = readRouteLocation(new URL(window.location.href));
      if (location.emailSignInToken) {
        const token = location.emailSignInToken;
        window.history.replaceState({}, '', routeUrl('portal'));
        api.signInWithEmailLink(token)
          .then((res) => {
            if (cancelled) return;
            setAccessToken(res.accessToken);
            setCurrentUser(res.user);
            setClients(res.clients);
            setAuthNotice(`Signed in as ${res.user.fullName} (${res.user.email}) via Gmail sign-in link.`);
            navigate(res.user.role === 'STAFF' || res.user.role === 'ADMIN' ? 'staff' : 'portal', { replace: true });
          })
          .catch((err) => {
            if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Unable to verify Gmail sign-in link.');
          });
        return;
      }

      if (location.serviceCode) setSelectedServiceCode(location.serviceCode);
      setGuestTokenParam(location.guestToken);
      if (location.checkoutSessionId && location.bookingRef) {
        setTestCheckoutParams({ sessionId: location.checkoutSessionId, bookingRef: location.bookingRef });
      }
      if (location.bookingRef) setConfirmationRef(location.bookingRef);
      setRoute(location.route);
      setPortalSection((location.section as ClientSection | null) || 'overview');
    }

    applyLocation();
    window.addEventListener('popstate', applyLocation);
    return () => {
      cancelled = true;
      window.removeEventListener('popstate', applyLocation);
    };
  }, [navigate]);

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
    navigate('wizard', { serviceCode: serviceCode || selectedServiceCode });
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
      navigate('staff');
    } else if (result.user.role === 'AGENCY_USER' && route === 'wizard') {
      setWizardPathway('AGENCY');
    } else if (route !== 'wizard') {
      navigate('portal');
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
    try { await api.logout(); } catch { setLoadError('Unable to sign out. Please retry.'); return; }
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
    navigate('landing');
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
          navigate(next);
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
            onOpenManage={() => navigate('manage')}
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
              navigate('manage', { guestToken: tok });
            }}
            onNavigateToPortal={() => navigate('portal')}
            onRedirectToTestCheckout={(sessionId, bookingRef) => {
              setTestCheckoutParams({ sessionId, bookingRef });
              navigate('test-checkout', { checkoutSessionId: sessionId, bookingRef });
            }}
            onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
            onRequestCalendarSync={(draft) => setPendingCalendarDraft(draft)}
            onRequestSheetsSync={(draft) => setPendingSheetsDraft(draft)}
          />
        )}

        {route === 'portal' && sessionLoading && <p role="status" className="p-6">Restoring your session…</p>}
        {route === 'portal' && !sessionLoading && (
          <ClientPortalLayout
            currentUser={currentUser}
            activeSection={portalSection}
            onSectionChange={(section) => navigate('portal', { section })}
          >
          <CustomerPortalView
            key={currentUser?.id || 'signed-out'}
            currentUser={currentUser}
            clients={clients}
            sheetsConfig={sheetsConfig}
            activeSection={portalSection}
            onSectionChange={(section) => navigate('portal', { section })}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onStartNewBooking={() => {
              setWizardPathway(currentUser?.role === 'AGENCY_USER' ? 'AGENCY' : 'SUBSCRIPTION');
              navigate('wizard');
            }}
            onRequestSendGmailDraft={(draft) => setPendingGmailDraft(draft)}
            onRequestCalendarSync={(draft) => setPendingCalendarDraft(draft)}
            onRequestSheetsSync={(draft) => setPendingSheetsDraft(draft)}
          />
          </ClientPortalLayout>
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

        {route === 'staff' && !sessionLoading && currentUser && !['STAFF', 'ADMIN'].includes(currentUser.role) && <p role="alert" className="p-6">Staff access required.</p>}
        {route === 'staff' && !sessionLoading && (!currentUser || ['STAFF', 'ADMIN'].includes(currentUser.role)) && (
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
              navigate('confirmation', { bookingRef: bkg.bookingReference });
            }}
            onBackToBooking={() => navigate('landing')}
          />
        )}

        {route === 'confirmation' && (
          <ConfirmationView
            bookingRef={confirmationRef}
            sheetsConfig={sheetsConfig}
            onStartNewBooking={() => navigate('landing')}
            onOpenManage={() => navigate('manage')}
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
                onClick={() => navigate('landing')}
                className="pi-focus-dark hover:text-[#E6BD84] hover:underline cursor-pointer"
              >
                Book Service
              </button>
              <button
                type="button"
                onClick={() => navigate('manage')}
                className="pi-focus-dark hover:text-[#E6BD84] hover:underline cursor-pointer"
              >
                Guest Booking Lookup
              </button>
              <button
                type="button"
                onClick={() => {
                  navigate('portal');
                  if (!currentUser) setAuthModalOpen(true);
                }}
                className="pi-focus-dark hover:text-[#E6BD84] hover:underline cursor-pointer"
              >
                Client Portal
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#F5F6EF]/75">
            <div>
              ProInspect Property Services · Western Australia ·{' '}
              <span className="font-mono text-[#F5F6EF]/90">ProInspect Client Portal</span>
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
