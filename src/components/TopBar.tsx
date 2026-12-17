import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AuthenticatedUser } from '../shared/types';

export type ActiveRoute = 'landing' | 'wizard' | 'portal' | 'manage' | 'staff' | 'test-checkout' | 'confirmation';

interface TopBarProps {
  activeRoute: ActiveRoute;
  currentUser: AuthenticatedUser | null;
  onNavigate: (route: ActiveRoute) => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
}

export function TopBar({
  activeRoute,
  currentUser,
  onNavigate,
  onOpenAuthModal,
  onSignOut,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: ActiveRoute; label: string }> = [
    { id: 'landing', label: 'Book Service' },
    { id: 'portal', label: 'Customer Portal' },
    { id: 'manage', label: 'Manage Booking' },
    { id: 'staff', label: 'Staff Operations' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigate('landing');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left cursor-pointer"
        >
          ProInspect Bookings
        </button>

        {/* Zone 2: 4 concise single-line text links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => {
            const isActive =
              activeRoute === item.id ||
              (item.id === 'landing' && (activeRoute === 'wizard' || activeRoute === 'confirmation'));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-teal-700 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={onSignOut}
              className="hidden md:inline-flex items-center px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="hidden md:inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate(item.id);
              }}
              className="w-full text-left px-3 py-3 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-100 min-h-[44px]"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-slate-100">
            {currentUser ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSignOut();
                }}
                className="w-full px-4 py-3 text-sm font-medium text-slate-900 bg-slate-100 rounded-lg min-h-[44px]"
              >
                Sign Out ({currentUser.fullName})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuthModal();
                }}
                className="w-full px-4 py-3 text-sm font-medium text-white bg-teal-700 rounded-lg min-h-[44px]"
              >
                Sign In to ProInspect
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
