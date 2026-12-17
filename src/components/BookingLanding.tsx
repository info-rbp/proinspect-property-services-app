import { ArrowRight, CheckCircle2, KeyRound } from 'lucide-react';
import { useMemo } from 'react';
import type {
  BookingPathway,
  ProInspectService,
} from '../shared/types';

interface BookingLandingProps {
  services: ProInspectService[];
  selectedServiceCode: string | null;
  onStartPathway: (pathway: BookingPathway, serviceCode?: string) => void;
}

export function BookingLanding({
  services,
  selectedServiceCode,
  onStartPathway,
}: BookingLandingProps) {
  const preselectedService = useMemo(
    () => (selectedServiceCode ? services.find((s) => s.code === selectedServiceCode) || null : null),
    [services, selectedServiceCode]
  );

  return (
    <main id="main-content" className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-14">
      {/* Hero Section */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <p className="text-sm font-medium text-teal-800">
              Western Australia · Perth Metro &amp; Regional Services · Australia/Perth (AWST)
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12]">
              Book a ProInspect Service
            </h1>
            <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              Arrange professional property inspections and property services across Western Australia.
            </p>
          </div>

          {preselectedService && (
            <div className="p-4 rounded-xl bg-white border border-teal-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-teal-800">
                  Preselected service · {preselectedService.code}
                </p>
                <p className="text-base font-semibold text-slate-900 mt-0.5">
                  {preselectedService.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartPathway('GUEST', preselectedService.code)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                Continue with Service
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 border-t border-slate-200">
            <span>Canonical ProInspect Work Orders</span>
            <span aria-hidden="true">·</span>
            <span>Australian GST Compliant Pricing (AUD)</span>
            <span aria-hidden="true">·</span>
            <span>Stripe Checkout &amp; Approved Account Terms</span>
          </div>
        </div>
      </section>

      {/* Two Customer-Entry Choices */}
      <section aria-labelledby="entry-pathways-heading" className="space-y-5">
        <div>
          <h2 id="entry-pathways-heading" className="text-2xl font-bold text-slate-900">
            Choose how you would like to book
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Select Quick Book or sign in with your ProInspect client account.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Pathway A */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[#F3F2EE] flex items-center justify-center text-teal-800">
                <KeyRound className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900">Quick Book</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Book fast without creating an account. Verify your email, select an approved Perth
                appointment window, and pay securely via Stripe Checkout.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onStartPathway('GUEST', selectedServiceCode || undefined)}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors min-h-[44px] cursor-pointer"
            >
              Start Quick Book
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Pathway B */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[#F3F2EE] flex items-center justify-center text-teal-800">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900">ProInspect Client Sign In</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Sign in to book for your authorised properties, check subscription entitlements, or
                arrange portfolio and agency inspections under approved account terms.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onStartPathway('SUBSCRIPTION', selectedServiceCode || undefined)}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:border-teal-700 hover:bg-slate-50 rounded-lg transition-colors min-h-[44px] cursor-pointer"
            >
              Sign In to ProInspect
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
