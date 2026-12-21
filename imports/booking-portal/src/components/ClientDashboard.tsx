import { Building2, CalendarDays, CreditCard, Layers3 } from 'lucide-react';
import type { BookingSummary, ClientSubscriptionSummary } from '../shared/types';
import { formatPerthTimeRange } from '../shared/timezone';
import type { ClientSection } from './ClientPortalLayout';

interface Props {
  propertyCount: number;
  bookings: BookingSummary[];
  invoiceCount: number;
  subscription: ClientSubscriptionSummary | null;
  onSectionChange: (section: ClientSection) => void;
  onStartNewBooking: () => void;
}

export function ClientDashboard({ propertyCount, bookings, invoiceCount, subscription, onSectionChange, onStartNewBooking }: Props) {
  const upcoming = bookings.filter(b => b.scheduledStartUtc && Date.parse(b.scheduledStartUtc) >= Date.now() &&
    !['CANCELLED', 'COMPLETED'].includes(b.bookingStatus))
    .sort((a, b) => Date.parse(a.scheduledStartUtc!) - Date.parse(b.scheduledStartUtc!));
  const recent = [...bookings].sort((a, b) => Date.parse(b.createdAtUtc) - Date.parse(a.createdAtUtc)).slice(0, 5);
  const metrics = [
    { label: 'Authorised properties', value: propertyCount, icon: Building2, section: 'properties' as const },
    { label: 'Upcoming appointments', value: upcoming.length, icon: CalendarDays, section: 'bookings' as const },
    { label: 'Subscription', value: subscription?.status.replaceAll('_', ' ') || 'No subscription', icon: Layers3, section: 'subscription' as const },
    { label: 'Invoices issued', value: invoiceCount, icon: CreditCard, section: 'billing' as const },
  ];
  const next = upcoming[0];
  return (
    <div className="space-y-6">
      <section aria-label="Account summary" className="grid grid-cols-2 xl:grid-cols-4 border border-[#DCE5DF] bg-white divide-x divide-[#DCE5DF]">
        {metrics.map(({ label, value, icon: Icon, section }) => (
          <button key={label} type="button" onClick={() => onSectionChange(section)} className="min-w-0 p-4 sm:p-5 text-left hover:bg-[#E9EFEC] border-b border-[#DCE5DF] xl:border-b-0">
            <Icon aria-hidden="true" className="h-5 w-5 text-[#147B79] mb-3" />
            <p className="text-xs text-[#4A6067]">{label}</p>
            <p className="mt-1 text-lg font-semibold break-words text-[#142F38]">{value}</p>
          </button>
        ))}
      </section>
      <section className="bg-[#102E35] text-[#F5F6EF] p-6 sm:p-8 rounded-[3px]">
        <h2 className="text-lg font-semibold text-[#E6BD84]">Next scheduled service</h2>
        {next ? <div className="mt-4 space-y-2">
          <p className="text-2xl font-semibold">{next.serviceName}</p>
          <p>{next.propertyAddress}</p>
          <p className="text-sm">{formatPerthTimeRange(next.scheduledStartUtc, next.scheduledEndUtc)}</p>
          <button type="button" onClick={() => onSectionChange('bookings')} className="pi-focus-dark mt-3 min-h-[44px] underline text-[#E6BD84]">View bookings</button>
        </div> : <div className="mt-4 space-y-3">
          <p>No upcoming appointments recorded.</p>
          <button type="button" onClick={onStartNewBooking} className="pi-focus-dark min-h-[44px] px-4 bg-[#E6BD84] text-[#17323A] font-semibold rounded-lg">Book a service</button>
        </div>}
      </section>
      <section className="bg-white border border-[#DCE5DF] rounded-[3px] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="pi-h3">Recent bookings</h2>
          <button type="button" onClick={() => onSectionChange('bookings')} className="min-h-[44px] text-sm font-semibold text-[#135B60] underline">View all bookings</button>
        </div>
        {recent.length ? <ul className="divide-y divide-[#DCE5DF]">
          {recent.map(b => <li key={b.id} className="py-4 flex flex-wrap justify-between gap-2">
            <div className="min-w-0"><p className="font-semibold text-sm">{b.serviceName}</p><p className="text-xs text-[#4A6067] mt-1">{b.propertyAddress}</p><p className="text-xs text-[#4A6067] mt-1">{b.bookingReference}</p></div>
            <span className="text-xs font-medium text-[#135B60]">{b.bookingStatus.replaceAll('_', ' ')}</span>
          </li>)}
        </ul> : <p className="py-4 text-sm text-[#4A6067]">No bookings recorded for this account.</p>}
      </section>
    </div>
  );
}
