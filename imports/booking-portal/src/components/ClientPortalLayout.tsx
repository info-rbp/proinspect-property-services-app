import { Building2, CalendarDays, CreditCard, LayoutDashboard, Layers3, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { AuthenticatedUser } from '../shared/types';

export type ClientSection = 'overview' | 'properties' | 'bookings' | 'subscription' | 'billing';

interface ClientPortalLayoutProps {
  currentUser: AuthenticatedUser | null;
  activeSection: ClientSection;
  onSectionChange: (section: ClientSection) => void;
  children: ReactNode;
}

const navigation: Array<{ id: ClientSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'properties', label: 'My Properties', icon: Building2 },
  { id: 'bookings', label: 'Services & Bookings', icon: CalendarDays },
  { id: 'subscription', label: 'My Subscription', icon: Layers3 },
  { id: 'billing', label: 'Invoices & Payments', icon: CreditCard },
];

export function ClientPortalLayout({
  currentUser,
  activeSection,
  onSectionChange,
  children,
}: ClientPortalLayoutProps) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col lg:flex-row">
      <aside
        className={`shrink-0 border-b border-[#DCE5DF] bg-white lg:sticky lg:top-[68px] lg:self-start lg:border-b-0 lg:border-r lg:max-h-[calc(100vh-68px)] lg:overflow-y-auto ${expanded ? 'lg:w-[245px]' : 'lg:w-[76px]'}`}
        aria-label="Client workspace navigation"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-4 lg:px-3">
          {expanded && <div className="hidden lg:block">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[#147B79]">Client workspace</p>
            <p className="mt-1 truncate text-xs text-[#4A6067]">{currentUser?.fullName || 'Sign in to continue'}</p>
          </div>}
          <p className="text-xs font-bold uppercase tracking-widest text-[#147B79] lg:hidden">Client workspace</p>
          <button
            type="button"
            className="pi-focus-dark hidden rounded-lg p-2 text-[#142F38] hover:bg-[#E9EFEC] lg:inline-flex"
            aria-label={expanded ? 'Collapse client navigation' : 'Expand client navigation'}
            onClick={() => setExpanded(value => !value)}
          >
            {expanded ? <PanelLeftClose className="h-5 w-5" /> : <PanelLeftOpen className="h-5 w-5" />}
          </button>
        </div>
        <nav aria-label="Client Portal sections" className="flex gap-2 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {navigation.map(({ id, label, icon: Icon }) => {
            const isActive = id === activeSection;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                title={!expanded ? label : undefined}
                onClick={() => onSectionChange(id)}
                className={`flex min-h-[44px] shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors lg:w-full ${isActive ? 'bg-[#E9EFEC] text-[#135B60]' : 'text-[#4A6067] hover:bg-[#F5F3EE] hover:text-[#142F38]'}`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span className={expanded ? '' : 'lg:sr-only'}>{label}</span>
              </button>
            );
          })}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
