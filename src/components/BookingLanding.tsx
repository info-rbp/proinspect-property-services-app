import { ArrowRight, CheckCircle2, ClipboardCheck, KeyRound, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import type {
  BookingPathway,
  ProInspectService,
} from '../shared/types';

interface BookingLandingProps {
  services: ProInspectService[];
  selectedServiceCode: string | null;
  onStartPathway: (pathway: BookingPathway, serviceCode?: string) => void;
  onOpenManage?: () => void;
}

const PROCESS_STEPS = [
  {
    number: '01',
    title: 'Select Type of Service',
    description:
      'Choose Residential, Commercial, Strata, Construction, or Other Services to view only the inspections available in that category.',
  },
  {
    number: '02',
    title: 'Property & Access Details',
    description:
      'Enter the Western Australian property address, bedroom/bathroom/parking counts, property notes, and safe key access arrangements.',
  },
  {
    number: '03',
    title: 'Choose Appointment Time',
    description:
      'Select an available Perth (AWST) inspection date and time window, or submit a tailored commercial scope for formal quotation.',
  },
  {
    number: '04',
    title: 'Confirm & Work Order',
    description:
      'Complete payment via Stripe Checkout, approved account terms, or subscription entitlement to confirm your booking and issue a Work Order.',
  },
] as const;

const COMMITMENTS = [
  {
    icon: ClipboardCheck,
    title: 'Canonical ProInspect Work Orders',
    description:
      'Confirmed bookings generate a canonical work order reference and live Perth AWST scheduling without duplicate appointments.',
  },
  {
    icon: ShieldCheck,
    title: 'Transparent AUD Pricing & Scope',
    description:
      'Approved fixed rates include Australian GST where applicable, while complex commercial or strata scopes receive a clear written quote before proceeding.',
  },
  {
    icon: KeyRound,
    title: 'Protected Property Access & Privacy',
    description:
      'Key safe codes and owner or office collection contacts are encrypted in storage and excluded from external email, calendar, and spreadsheet summaries.',
  },
] as const;

export function BookingLanding({
  services,
  selectedServiceCode,
  onStartPathway,
  onOpenManage,
}: BookingLandingProps) {
  const preselectedService = useMemo(
    () => (selectedServiceCode ? services.find((s) => s.code === selectedServiceCode) || null : null),
    [services, selectedServiceCode]
  );

  return (
    <main id="main-content">
      {/* BAND 1: Warm Stone (#F5F3EE) Editorial Hero */}
      <section className="bg-[#F5F3EE] pt-7 pb-16 sm:pb-20 border-b border-[#DCE5DF]">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 lg:px-[60px]">
          {/* Contextual Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-10 text-[0.78rem] text-[#4A6067]">
            <span>ProInspect Property Services</span>
            <span aria-hidden="true" className="mx-2 text-[#DCE5DF]">
              /
            </span>
            <span className="font-semibold text-[#142F38]">Book a Service</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.06fr] gap-8 lg:gap-16 items-center">
            <div className="space-y-6">
              <div className="space-y-4">
                <p className="pi-eyebrow text-[#147B79]">
                  Western Australia · Perth Metro &amp; Regional
                </p>
                <h1 className="pi-h1 text-[#142F38]">
                  Book a ProInspect Service
                </h1>
                <p className="text-[1.06rem] text-[#425961] max-w-[53ch] leading-[1.8]">
                  Arrange independent residential, commercial, strata, and construction property
                  inspections across Western Australia. Requesting a service or quotation does not
                  confirm an appointment until scope, access, and scheduling are verified.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                <button
                  type="button"
                  onClick={() => onStartPathway('GUEST', selectedServiceCode || undefined)}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-[0.87rem] font-semibold text-[#17323A] bg-[#E6BD84] hover:bg-[#F0CFA0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Start Quick Book
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onStartPathway('SUBSCRIPTION', selectedServiceCode || undefined)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] text-[0.9rem] font-bold text-[#135B60] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  ProInspect Client Sign In
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Right Column Editorial Coverage Panel (white on stone with thin #DCE5DF border) */}
            <div className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 sm:p-8 space-y-5">
              <div className="pb-4 border-b border-[#DCE5DF] flex items-center justify-between gap-4">
                <div>
                  <p className="pi-eyebrow text-[#147B79]">Scheduling &amp; Scope</p>
                  <h2 className="pi-h3 text-[#142F38] mt-1">
                    Western Australian Property Support
                  </h2>
                </div>
                <span className="font-mono text-xs font-medium text-[#4A6067] tabular-nums">
                  AWST (UTC+8)
                </span>
              </div>

              <dl className="divide-y divide-[#DCE5DF] text-sm">
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="font-semibold text-[#142F38]">Residential Services</dt>
                  <dd className="text-xs text-[#4A6067] text-right">
                    Condition, routine &amp; final exit inspections
                  </dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="font-semibold text-[#142F38]">Commercial Services</dt>
                  <dd className="text-xs text-[#4A6067] text-right">
                    Premises &amp; multi-tenancy assessments
                  </dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="font-semibold text-[#142F38]">Strata Services</dt>
                  <dd className="text-xs text-[#4A6067] text-right">
                    Common-property safety &amp; compliance
                  </dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="font-semibold text-[#142F38]">Construction Services</dt>
                  <dd className="text-xs text-[#4A6067] text-right">
                    Practical completion &amp; stage checks
                  </dd>
                </div>
                <div className="py-3 flex items-baseline justify-between gap-4">
                  <dt className="font-semibold text-[#142F38]">Other Services</dt>
                  <dd className="text-xs text-[#4A6067] text-right">
                    Maintenance attendance &amp; key handovers
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {preselectedService && (
            <div className="mt-8 p-5 rounded-[3px] bg-white border border-[#147B79] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-[#147B79]">
                  Preselected service · {preselectedService.code}
                </p>
                <p className="text-base font-semibold text-[#142F38] mt-0.5">
                  {preselectedService.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartPathway('GUEST', preselectedService.code)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-[0.87rem] font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                Continue with Service
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* BAND 2: White (#FFFFFF) Two Customer-Entry Choices */}
      <section aria-labelledby="entry-pathways-heading" className="bg-white py-14 sm:py-20">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 lg:px-[60px]">
          <div className="max-w-[780px] mb-11">
            <p className="pi-eyebrow text-[#147B79]">Booking Pathways</p>
            <h2 id="entry-pathways-heading" className="pi-h2 text-[#142F38] mt-2">
              Choose how you would like to book
            </h2>
            <p className="text-base text-[#4A6067] max-w-[64ch] leading-[1.8] mt-3">
              Select Quick Book for one-off guest bookings or sign in with your ProInspect client
              account to use authorised portfolio properties and account terms.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Pathway A: Quick Book */}
            <div className="bg-[#F5F3EE] border border-[#DCE5DF] rounded-[3px] p-7 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="text-[#147B79]">
                  <KeyRound className="w-9 h-9 stroke-[1.5]" />
                </div>
                <h3 className="pi-h3 text-[#142F38]">Quick Book</h3>
                <p className="text-[0.94rem] text-[#4A6067] leading-[1.8]">
                  Book fast without creating an account. Enter your property and access details,
                  select an approved Perth appointment window, and pay securely via Stripe Checkout.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartPathway('GUEST', selectedServiceCode || undefined)}
                className="mt-7 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-[0.87rem] font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg transition-colors min-h-[44px] cursor-pointer"
              >
                Start Quick Book
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Pathway B: Client Sign In */}
            <div className="bg-white border border-[#DCE5DF] rounded-[3px] p-7 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="text-[#147B79]">
                  <CheckCircle2 className="w-9 h-9 stroke-[1.5]" />
                </div>
                <h3 className="pi-h3 text-[#142F38]">ProInspect Client Sign In</h3>
                <p className="text-[0.94rem] text-[#4A6067] leading-[1.8]">
                  Sign in to book for your authorised properties, view subscription inclusions per
                  your agreed schedule, or arrange agency inspections under approved account terms.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartPathway('SUBSCRIPTION', selectedServiceCode || undefined)}
                className="mt-7 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-[0.87rem] font-semibold text-[#142F38] bg-white border border-[#DCE5DF] hover:border-[#147B79] hover:bg-[#E9EFEC] rounded-lg transition-colors min-h-[44px] cursor-pointer"
              >
                Sign In to ProInspect
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* BAND 3: Warm Stone (#F5F3EE) Numbered Booking Process */}
      <section aria-labelledby="booking-process-heading" className="bg-[#F5F3EE] py-14 sm:py-20 border-t border-[#DCE5DF]">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 lg:px-[60px]">
          <div className="max-w-[780px] mb-11">
            <p className="pi-eyebrow text-[#147B79]">How It Works</p>
            <h2 id="booking-process-heading" className="pi-h2 text-[#142F38] mt-2">
              Structured from category to confirmed inspection
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {PROCESS_STEPS.map((item) => (
              <div key={item.number} className="border-t border-[#DCE5DF] pt-[22px] space-y-3">
                <p className="font-mono text-sm font-bold text-[#147B79] tabular-nums">
                  {item.number}
                </p>
                <h3 className="pi-h3 text-[#142F38]">{item.title}</h3>
                <p className="text-[0.94rem] text-[#4A6067] leading-[1.8]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BAND 4: White (#FFFFFF) Service Commitments */}
      <section aria-labelledby="commitments-heading" className="bg-white py-14 sm:py-20 border-t border-[#DCE5DF]">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 lg:px-[60px]">
          <div className="max-w-[780px] mb-11">
            <p className="pi-eyebrow text-[#147B79]">Our Standards</p>
            <h2 id="commitments-heading" className="pi-h2 text-[#142F38] mt-2">
              Clear governance on every engagement
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {COMMITMENTS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="border-t border-[#DCE5DF] pt-6 space-y-3">
                  <Icon className="w-9 h-9 text-[#147B79] stroke-[1.5]" />
                  <h3 className="pi-h3 text-[#142F38]">{item.title}</h3>
                  <p className="text-[0.94rem] text-[#4A6067] leading-[1.8]">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* BAND 5: Deep Green (#102E35) Editorial Closing CTA */}
      <section className="bg-[#102E35] text-[#F5F6EF] py-14 sm:py-20">
        <div className="max-w-[1320px] mx-auto px-5 sm:px-10 lg:px-[60px] flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-[64ch] space-y-3">
            <p className="pi-eyebrow text-[#E6BD84]">ProInspect Western Australia</p>
            <h2 className="pi-h2 text-[#F5F6EF]">
              Ready to schedule an inspection?
            </h2>
            <p className="text-base text-[#F5F6EF]/85 leading-[1.8]">
              Landlords and managing agencies retain full tenancy, statutory, and maintenance
              decisions. Start a booking request or review an existing guest booking below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onStartPathway('GUEST', selectedServiceCode || undefined)}
              className="pi-focus-dark inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-[0.87rem] font-semibold text-[#17323A] bg-[#E6BD84] hover:bg-[#F0CFA0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Quick Book
              <ArrowRight className="w-4 h-4" />
            </button>
            {onOpenManage && (
              <button
                type="button"
                onClick={onOpenManage}
                className="pi-focus-dark inline-flex items-center justify-center px-5 py-3 min-h-[44px] text-[0.87rem] font-semibold text-[#F5F6EF] border border-white/25 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Manage Existing Booking
              </button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
