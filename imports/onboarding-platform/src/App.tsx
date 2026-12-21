import { useCallback, useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { getWorksheetConfig } from './lib/api';
import type { WorksheetConfig } from './types/onboarding';
import { OnboardingWizard } from './components/OnboardingWizard';
import { SubmissionsRegister } from './components/SubmissionsRegister';
import { WorksheetLinkPanel } from './components/WorksheetLinkPanel';

type ActiveView = 'onboarding' | 'submissions' | 'worksheet';

interface ToastItem {
  id: number;
  message: string;
  variant: 'info' | 'success' | 'error';
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.hash === '#admin'
  );
  const [activeView, setActiveView] = useState<ActiveView>('onboarding');
  const [worksheetConfig, setWorksheetConfig] = useState<WorksheetConfig | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const onHashChange = () => {
      const admin = window.location.hash === '#admin';
      setIsAdminRoute(admin);
      if (!admin) {
        setActiveView('onboarding');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const addToast = useCallback(
    (message: string, variant: 'info' | 'success' | 'error' = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3400);
    },
    []
  );

  useEffect(() => {
    getWorksheetConfig()
      .then((cfg) => setWorksheetConfig(cfg))
      .catch(() => {
        // Ignore initial fetch errors
      });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f3ee] text-[#142f38]">
      {/* Toast Notifications */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto px-4 py-3 rounded-[3px] border text-xs sm:text-sm font-medium shadow-md pi-fade-in ${
              toast.variant === 'success'
                ? 'bg-[#102e35] text-white border-[#147b79]'
                : toast.variant === 'error'
                  ? 'bg-[#9b3030] text-white border-[#7f2323]'
                  : 'bg-white text-[#142f38] border-[#cbd8d4]'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>

      {/* Top Navigation Bar (Three-zone contract matching proinspect.systems #102e35) */}
      <header className="bg-[#102e35] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('onboarding');
            }}
            className="text-2xl font-extrabold tracking-[-0.055em] text-white whitespace-nowrap shrink-0"
          >
            ProInspect
          </a>

          {/* Zone 2: Primary Navigation (shown only in #admin mode) */}
          {isAdminRoute && (
            <nav
              aria-label="Primary navigation"
              className="flex items-center gap-6 sm:gap-8 text-xs sm:text-sm font-semibold"
            >
              <button
                type="button"
                onClick={() => setActiveView('onboarding')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeView === 'onboarding'
                    ? 'text-white border-[#f0d2a3]'
                    : 'text-[#c5ded7] border-transparent hover:text-white'
                }`}
              >
                Onboarding
              </button>
              <button
                type="button"
                onClick={() => setActiveView('submissions')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeView === 'submissions'
                    ? 'text-white border-[#f0d2a3]'
                    : 'text-[#c5ded7] border-transparent hover:text-white'
                }`}
              >
                Submissions
              </button>
              <button
                type="button"
                onClick={() => setActiveView('worksheet')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeView === 'worksheet'
                    ? 'text-white border-[#f0d2a3]'
                    : 'text-[#c5ded7] border-transparent hover:text-white'
                }`}
              >
                Worksheet Link
              </button>
            </nav>
          )}

          {/* Zone 3: Primary Action */}
          <div className="hidden sm:flex items-center shrink-0">
            <a
              href="https://proinspect.systems"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[3px] text-xs font-semibold bg-[#e9efec] text-[#142f38] hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              Return to ProInspect <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-10">
        {activeView === 'onboarding' && (
          <OnboardingWizard
            onSubmitted={() => setRefreshTrigger((n) => n + 1)}
            onViewSubmissions={() => setActiveView('submissions')}
            onToast={addToast}
          />
        )}
        {activeView === 'submissions' && (
          <SubmissionsRegister
            worksheetConfig={worksheetConfig}
            refreshTrigger={refreshTrigger}
            onStartOnboarding={() => setActiveView('onboarding')}
            onOpenWorksheetLink={() => setActiveView('worksheet')}
            onToast={addToast}
          />
        )}
        {activeView === 'worksheet' && (
          <WorksheetLinkPanel
            onToast={addToast}
            onConfigSaved={(cfg) => setWorksheetConfig(cfg)}
          />
        )}
      </main>
    </div>
  );
}
