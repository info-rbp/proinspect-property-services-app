import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AuthenticatedUser } from '../shared/types';
import type { ActiveRoute } from '../lib/navigation';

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
    { id: 'portal', label: 'Client Portal' },
    { id: 'landing', label: 'Book a Service' },
    { id: 'manage', label: 'Manage Booking' },
    ...(currentUser?.role === 'STAFF' || currentUser?.role === 'ADMIN'
      ? [{ id: 'staff' as ActiveRoute, label: 'Staff Operations' }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#102E35] text-[#F5F6EF] border-b border-white/10">
      <div className="max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-[60px] min-h-[68px] flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark matching ProInspect Property Services identity */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigate(currentUser && currentUser.role !== 'STAFF' && currentUser.role !== 'ADMIN' ? 'portal' : 'landing');
          }}
          className="pi-focus-dark flex flex-col items-start text-left whitespace-nowrap shrink-0 cursor-pointer py-1"
        >
          <span className="text-[1.15rem] font-bold tracking-[-0.03em] leading-none text-white">
            ProInspect
          </span>
          <span className="text-[0.58rem] font-semibold tracking-[0.2em] uppercase text-[#E6BD84] mt-1 leading-none">
            PROPERTY SERVICES
          </span>
          <span className="text-[0.59rem] font-semibold tracking-[0.12em] uppercase text-[#F5F6EF]/80 mt-1 leading-none">
            CLIENT PORTAL
          </span>
        </button>

        {/* Zone 2: Client Portal and booking navigation */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7 text-sm font-semibold">
          {navItems.map((item) => {
            const isActive =
              activeRoute === item.id ||
              (item.id === 'landing' && (activeRoute === 'wizard' || activeRoute === 'confirmation'));
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
                className={`pi-focus-dark whitespace-nowrap shrink-0 py-2 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#E6BD84] text-[#E6BD84]'
                    : 'border-transparent text-[#F5F6EF]/90 hover:text-white hover:border-[#E6BD84]/50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary warm-gold action or account sign-out + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={onSignOut}
              className="pi-focus-dark hidden lg:inline-flex items-center justify-center px-4 py-2 min-h-[44px] text-[0.87rem] font-semibold text-[#F5F6EF] bg-white/10 hover:bg-white/15 border border-white/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="pi-focus-dark hidden lg:inline-flex items-center justify-center px-5 py-2 min-h-[44px] text-[0.87rem] font-semibold text-[#17323A] bg-[#E6BD84] hover:bg-[#F3D29E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Client Sign In
            </button>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="pi-focus-dark lg:hidden inline-flex items-center justify-center w-11 h-11 min-h-[44px] rounded-lg border border-white/20 text-[#F5F6EF] hover:bg-white/10 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#102E35] px-5 py-4 space-y-1.5">
          {navItems.map((item) => {
            const isActive =
              activeRoute === item.id ||
              (item.id === 'landing' && (activeRoute === 'wizard' || activeRoute === 'confirmation'));
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate(item.id);
                }}
                className={`pi-focus-dark w-full text-left px-3.5 py-3 rounded-lg text-sm font-semibold min-h-[44px] transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white/10 text-[#E6BD84]'
                    : 'text-[#F5F6EF] hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-3 mt-2 border-t border-white/10">
            {currentUser ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSignOut();
                }}
                className="pi-focus-dark w-full px-4 py-3 text-sm font-semibold text-[#F5F6EF] bg-white/10 border border-white/20 rounded-lg min-h-[44px] cursor-pointer"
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
                className="pi-focus-dark w-full px-4 py-3 text-sm font-semibold text-[#17323A] bg-[#E6BD84] hover:bg-[#F3D29E] rounded-lg min-h-[44px] cursor-pointer"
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
