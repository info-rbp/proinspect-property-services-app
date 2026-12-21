import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Building2,
  Check,
  Clock,
  Home,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  ClientType,
  ENGAGEMENT_OPTIONS,
  EngagementModel,
  formatClientTypeLabel,
  formatEngagementLabel,
  FurnishingType,
  LifecycleStatus,
  ONBOARDING_STEPS,
  OnboardingFormData,
  OnboardingProperty,
  PropertyType,
  SubmissionRecord,
} from '../types/onboarding';
import { submitOnboardingForm } from '../lib/api';

const DRAFT_STORAGE_KEY = 'proinspect_onboarding_draft_v1';

interface OnboardingWizardProps {
  onSubmitted: (record: SubmissionRecord) => void;
  onViewSubmissions: () => void;
  onToast: (message: string, variant?: 'info' | 'success' | 'error') => void;
}

function generateId(prefix: string): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

function createEmptyProperty(): OnboardingProperty {
  return {
    id: generateId('PRP'),
    address: '',
    type: 'House',
    bedrooms: 3,
    furnishing: 'Unfurnished',
    managedRooms: 3,
  };
}

function createInitialForm(): OnboardingFormData {
  return {
    accountId: generateId('USR'),
    fullName: '',
    mobile: '',
    email: '',
    emailVerified: false,
    acceptTerms: false,
    clientType: null,
    orgName: '',
    orgAbn: '',
    teamEmails: '',
    engagement: null,
    properties: [createEmptyProperty()],
    notes: '',
  };
}

function loadSavedDraft(): { step: number; form: OnboardingFormData } | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { step?: number; form?: OnboardingFormData };
    if (parsed && parsed.form && Array.isArray(parsed.form.properties)) {
      return {
        step: typeof parsed.step === 'number' ? Math.min(Math.max(parsed.step, 0), 5) : 0,
        form: parsed.form,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  onSubmitted,
  onToast,
}) => {
  const saved = useMemo(() => loadSavedDraft(), []);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [form, setForm] = useState<OnboardingFormData>(
    () => saved?.form || createInitialForm()
  );
  const [lifecycleStatus, setLifecycleStatus] = useState<LifecycleStatus>('DRAFT');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<SubmissionRecord | null>(null);

  const hasResumableDraft = Boolean(saved && saved.step >= 1 && (saved.form.fullName || saved.form.email));
  const isCoLiving = form.engagement === 'CO_LIVING';
  const progressPct = useMemo(() => {
    if (submittedRecord) return 100;
    if (currentStep === 0) return 0;
    return Math.round((currentStep / ONBOARDING_STEPS.length) * 100);
  }, [currentStep, submittedRecord]);

  useEffect(() => {
    if (submittedRecord || currentStep === 0) return;
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ step: currentStep, form })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [currentStep, form, submittedRecord]);

  const handleSaveDraftExplicit = () => {
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ step: currentStep, form })
      );
      onToast(`Progress saved at Step ${currentStep} (${lifecycleStatus}).`, 'info');
    } catch {
      onToast('Unable to save draft in this browser.', 'error');
    }
  };

  const handleUpdateProperty = <K extends keyof OnboardingProperty>(
    index: number,
    field: K,
    value: OnboardingProperty[K]
  ) => {
    setForm((prev) => {
      const next = [...prev.properties];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, properties: next };
    });
  };

  const handleAddProperty = () => {
    setForm((prev) => ({
      ...prev,
      properties: [...prev.properties, createEmptyProperty()],
    }));
    onToast(`Property ${form.properties.length + 1} added.`, 'info');
  };

  const handleRemoveProperty = (index: number) => {
    if (form.properties.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      properties: prev.properties.filter((_, idx) => idx !== index),
    }));
    onToast('Property removed.', 'info');
  };

  const validateStep = (step: number): boolean => {
    setValidationError(null);

    if (step === 1) {
      if (!form.fullName.trim() || !form.mobile.trim()) {
        setValidationError('Please enter your full name and mobile number.');
        return false;
      }
      const trimmedEmail = form.email.trim();
      if (!trimmedEmail || !trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
        setValidationError('Please enter a valid email address.');
        return false;
      }
      if (!form.acceptTerms) {
        setValidationError(
          'You must accept the Platform Terms of Use and Privacy Collection Notice to proceed.'
        );
        return false;
      }
    }

    if (step === 2) {
      if (!form.clientType) {
        setValidationError(
          'Please select whether you are a Private Landlord / Property Investor or a Real Estate Agency.'
        );
        return false;
      }
      if (form.clientType === 'AGENCY') {
        if (!form.orgName.trim() || !form.orgAbn.trim()) {
          setValidationError('Please enter your Agency Name and ABN.');
          return false;
        }
      }
    }

    if (step === 3) {
      if (!form.engagement) {
        setValidationError('Please select how you would like to work with ProInspect.');
        return false;
      }
    }

    if (step === 4) {
      const emptyIndex = form.properties.findIndex((p) => !p.address.trim());
      if (emptyIndex !== -1) {
        setValidationError(`Please enter a street address for Property ${emptyIndex + 1}.`);
        return false;
      }
    }

    return true;
  };

  const handleNext = async () => {
    if (!validateStep(currentStep)) return;

    if (currentStep < 5) {
      setCurrentStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsSubmitting(true);
    setValidationError(null);
    try {
      const record = await submitOnboardingForm(form);
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setLifecycleStatus('SUBMITTED');
      setSubmittedRecord(record);
      onSubmitted(record);
      onToast(
        record.sheetSyncStatus === 'SYNCED'
          ? `Onboarding ${record.submissionRef} submitted and synced to worksheet.`
          : `Onboarding ${record.submissionRef} submitted.`,
        'success'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to submit onboarding details.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    if (currentStep > 0 && !submittedRecord) {
      setValidationError(null);
      setCurrentStep((s) => s - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStartNew = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setForm(createInitialForm());
    setLifecycleStatus('DRAFT');
    setSubmittedRecord(null);
    setValidationError(null);
    setCurrentStep(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentStepMeta = currentStep >= 1 ? ONBOARDING_STEPS[currentStep - 1] : null;

  if (currentStep === 0 && !submittedRecord) {
    return (
      <div className="max-w-5xl mx-auto pi-fade-in">
        <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#dce5df] rounded-[6px] overflow-hidden">
          {/* Left Deep Teal Welcome Column */}
          <div className="lg:col-span-5 bg-[#102e35] text-white p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-[#b9ded3] mb-3">
                Customer Onboarding
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] leading-[1.16] text-white text-balance">
                Property onboarding built around clarity and control.
              </h1>
              <p className="text-sm text-[#e5efed] mt-4 leading-relaxed">
                Complete this short onboarding workflow to register your contact details, preferred service arrangement, and properties with ProInspect Property Services.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-white/15 space-y-4 text-xs text-[#c5ded7]">
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#f0d2a3] shrink-0 mt-0.5" />
                <span>Takes approximately 3–5 minutes to complete, with automatic progress saving.</span>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#f0d2a3] shrink-0 mt-0.5" />
                <span>
                  No upfront payment required. Submitting registers your preferences so our specialist team can confirm scope before activation.
                </span>
              </div>
            </div>
          </div>

          {/* Right Process Overview Column */}
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-[#147b79] mb-2">
                How The Process Works
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-[#142f38] tracking-[-0.025em]">
                Five clear steps before we get started
              </h2>

              <ol className="mt-6 space-y-4">
                {[
                  {
                    num: '01',
                    title: 'Get Started With Onboarding',
                    desc: 'Provide your full name, mobile number, and email address, and acknowledge our Terms of Use and Privacy Collection Notice.',
                  },
                  {
                    num: '02',
                    title: 'Tell Us Who You Are',
                    desc: 'Select whether you are a Private Landlord / Property Investor or a Real Estate Agency (with Agency Name and ABN).',
                  },
                  {
                    num: '03',
                    title: 'Select How We Work Together',
                    desc: 'Choose your preferred arrangement: Outsourced Subscription, Co-Living Arrangement, or On-Demand Services.',
                  },
                  {
                    num: '04',
                    title: 'Add Your Properties',
                    desc: 'Enter the address, property type, bedrooms, and furnishing details for each residential property you want supported.',
                  },
                  {
                    num: '05',
                    title: 'Review, Submit & Specialist Follow-Up',
                    desc: 'Confirm your details and submit. Our team reviews your registration and contacts you to finalise setup and next steps.',
                  },
                ].map((item) => (
                  <li
                    key={item.num}
                    className="flex items-start gap-4 pb-4 border-b border-[#dce5df] last:border-b-0 last:pb-0"
                  >
                    <span className="font-mono text-xs font-bold text-[#147b79] pt-0.5 shrink-0">
                      {item.num}.
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#142f38]">{item.title}</h3>
                      <p className="text-xs sm:text-sm text-[#425961] mt-0.5 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-8 pt-6 border-t border-[#dce5df] flex flex-wrap items-center justify-between gap-4">
              {hasResumableDraft && saved ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep(Math.max(1, saved.step))}
                  className="text-xs font-semibold text-[#135b60] hover:underline"
                >
                  Resume saved progress (Step {Math.max(1, saved.step)})
                </button>
              ) : (
                <span className="text-xs text-[#536875]">
                  Perth &amp; Peel, Western Australia
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  setValidationError(null);
                  setCurrentStep(1);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-[3px] text-sm font-semibold text-white bg-[#086e71] hover:bg-[#065c60] transition-colors whitespace-nowrap"
              >
                Get Started With Onboarding
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Mobile Progress Strip */}
      <div className="lg:hidden bg-white border border-[#dce5df] rounded-[3px] px-4 py-3">
        <div className="flex items-center justify-between text-xs font-semibold text-[#425961] mb-2">
          <span>
            {submittedRecord
              ? 'Onboarding Submitted'
              : currentStepMeta
                ? `Step ${currentStepMeta.id} of ${ONBOARDING_STEPS.length} · ${currentStepMeta.title}`
                : 'Onboarding'}
          </span>
          <span className="font-mono tabular-nums text-[#147b79]">{progressPct}%</span>
        </div>
        <div className="w-full bg-[#e9efec] h-1.5 rounded-[2px] overflow-hidden">
          <div
            className="bg-[#086e71] h-1.5 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Sidebar Progress Rail */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 space-y-4 sticky top-6">
          <div className="bg-white border border-[#dce5df] rounded-[6px] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-[#147b79] mb-5">
              Onboarding Progress
            </p>
            <nav aria-label="Onboarding Steps">
              <ol className="space-y-4">
                {ONBOARDING_STEPS.map((step) => {
                  const isCurrent = step.id === currentStep && !submittedRecord;
                  const isDone = step.id < currentStep || Boolean(submittedRecord);
                  return (
                    <li key={step.id} className="flex items-start gap-3">
                      <button
                        type="button"
                        disabled={!isDone || Boolean(submittedRecord)}
                        onClick={() => isDone && !submittedRecord && setCurrentStep(step.id)}
                        className={`w-7 h-7 rounded-[3px] border text-xs font-mono font-semibold flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                          isDone
                            ? 'bg-[#086e71] text-white border-[#086e71] cursor-pointer'
                            : isCurrent
                              ? 'bg-[#102e35] text-white border-[#102e35]'
                              : 'bg-[#f5f3ee] text-[#536875] border-[#dce5df] cursor-default'
                        }`}
                      >
                        {isDone ? <Check className="w-3.5 h-3.5" /> : step.id}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm leading-tight ${
                            isCurrent
                              ? 'font-bold text-[#142f38]'
                              : isDone
                                ? 'font-semibold text-[#425961]'
                                : 'font-medium text-[#536875]'
                          }`}
                        >
                          {step.title}
                        </p>
                        <p className="text-xs text-[#536875] mt-0.5">{step.subtitle}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {/* Context Summary */}
            <div className="mt-6 pt-5 border-t border-[#dce5df] space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#536875]">Account ID</span>
                <span className="font-mono font-semibold text-[#142f38] tabular-nums">
                  {form.accountId}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#536875]">Status</span>
                <span className="font-mono font-semibold text-[#135b60]">
                  {lifecycleStatus}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#536875]">Client Type</span>
                <span className="font-semibold text-[#142f38] text-right">
                  {form.clientType ? formatClientTypeLabel(form.clientType) : 'Not selected'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#536875]">Engagement</span>
                <span className="font-semibold text-[#142f38] text-right">
                  {form.engagement ? formatEngagementLabel(form.engagement) : 'Not selected'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#536875]">Properties</span>
                <span className="font-mono font-semibold text-[#142f38] tabular-nums">
                  {form.properties.length}
                </span>
              </div>
            </div>

            {!submittedRecord && (
              <button
                type="button"
                onClick={handleSaveDraftExplicit}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-[3px] text-xs font-semibold text-[#142f38] bg-[#f5f3ee] border border-[#cbd8d4] hover:bg-[#e9efec] transition-colors"
              >
                <BookmarkCheck className="w-3.5 h-3.5 text-[#147b79]" />
                Save &amp; Resume Later
              </button>
            )}
          </div>

          <div className="bg-[#e9efec] border border-[#dce5df] rounded-[6px] p-5 text-xs text-[#425961] leading-relaxed">
            <div className="flex items-center gap-2 font-bold text-[#142f38] mb-1.5">
              <ShieldCheck className="w-4 h-4 text-[#147b79] shrink-0" />
              No Upfront Payment Required
            </div>
            Completing onboarding registers your details and preferences. Once submitted, our team will contact you to finalise setup and next steps.
          </div>
        </aside>

        {/* Right Main Wizard Surface */}
        <section className="lg:col-span-8 xl:col-span-9">
          <div className="bg-white border border-[#dce5df] rounded-[6px] overflow-hidden">
            {validationError && (
              <div
                role="alert"
                className="bg-[#fdf6f6] border-b border-[#e5baba] px-6 sm:px-8 py-3.5 text-sm text-[#9b3030]"
              >
                {validationError}
              </div>
            )}

            {/* ==================== STEP 1 ==================== */}
            {currentStep === 1 && !submittedRecord && (
              <div className="p-6 sm:p-8 pi-fade-in">
                <div className="mb-6">
                  <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-[#147b79] mb-2">
                    Step 1 of 5
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#142f38] tracking-[-0.03em] text-balance">
                    Get Started With Onboarding
                  </h1>
                  <p className="text-sm text-[#425961] mt-1.5 max-w-2xl">
                    Enter your contact details to begin onboarding with ProInspect Property Services.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="fullName"
                      className="block text-xs font-semibold text-[#142f38] mb-1.5"
                    >
                      Full Name <span className="text-[#9b3030]">*</span>
                    </label>
                    <input
                      id="fullName"
                      type="text"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="Your first and last name"
                      className="w-full rounded-[3px] border border-[#c3d0d7] px-3.5 py-2.5 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mobile"
                      className="block text-xs font-semibold text-[#142f38] mb-1.5"
                    >
                      Mobile Number <span className="text-[#9b3030]">*</span>
                    </label>
                    <input
                      id="mobile"
                      type="tel"
                      value={form.mobile}
                      onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                      placeholder="04XX XXX XXX"
                      className="w-full rounded-[3px] border border-[#c3d0d7] px-3.5 py-2.5 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
                    />
                  </div>
                </div>

                <div className="mt-5">
                  <label
                    htmlFor="email"
                    className="block text-xs font-semibold text-[#142f38] mb-1.5"
                  >
                    Email Address <span className="text-[#9b3030]">*</span>
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="you@example.com.au"
                    className="w-full rounded-[3px] border border-[#c3d0d7] bg-white px-3.5 py-2.5 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
                  />
                </div>

                {/* Terms & Privacy */}
                <div className="mt-6">
                  <label className="flex items-start gap-3 cursor-pointer p-3.5 rounded-[3px] border border-[#dce5df] hover:bg-[#f5f3ee] transition-colors">
                    <input
                      type="checkbox"
                      checked={form.acceptTerms}
                      onChange={(e) => setForm({ ...form, acceptTerms: e.target.checked })}
                      className="mt-0.5 h-4 w-4 accent-[#086e71]"
                    />
                    <span className="text-xs sm:text-sm text-[#425961] leading-relaxed">
                      I accept the ProInspect{' '}
                      <span className="font-semibold text-[#142f38]">Platform Terms of Use</span>{' '}
                      and acknowledge the{' '}
                      <span className="font-semibold text-[#142f38]">
                        Privacy Collection Notice
                      </span>{' '}
                      (ProInspect Property Services Pty Ltd · ABN 52 703 550 609).
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* ==================== STEP 2 ==================== */}
            {currentStep === 2 && !submittedRecord && (
              <div className="p-6 sm:p-8 pi-fade-in">
                <div className="mb-6">
                  <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-[#147b79] mb-2">
                    Step 2 of 5
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#142f38] tracking-[-0.03em]">
                    Tell Us Who You Are
                  </h1>
                  <p className="text-sm text-[#425961] mt-1.5">
                    Select the option that best describes you so we can tailor your onboarding and support.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {(
                    [
                      {
                        value: 'LANDLORD' as ClientType,
                        title: 'Private Landlord / Property Investor',
                        desc: 'Individual property owners or residential investors looking for outsourced management, co-living arrangements, or flexible on-demand support.',
                        Icon: Home,
                      },
                      {
                        value: 'AGENCY' as ClientType,
                        title: 'Real Estate Agency',
                        desc: 'Real estate agencies and property management firms seeking outsourced inspections, leasing, and operational capacity across a managed portfolio.',
                        Icon: Building2,
                      },
                    ] as const
                  ).map(({ value, title, desc, Icon }) => {
                    const selected = form.clientType === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setForm({ ...form, clientType: value })}
                        className={`text-left flex flex-col p-6 rounded-[3px] border transition-colors ${
                          selected
                            ? 'border-[#147b79] bg-[#e9efec] ring-1 ring-[#147b79]'
                            : 'border-[#dce5df] bg-white hover:border-[#147b79]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-4">
                          <div className="w-10 h-10 rounded-[3px] bg-white border border-[#dce5df] text-[#147b79] flex items-center justify-center">
                            <Icon className="w-5 h-5" />
                          </div>
                          <span
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                              selected ? 'border-[#086e71]' : 'border-[#cbd8d4]'
                            }`}
                          >
                            {selected && (
                              <span className="w-2.5 h-2.5 rounded-full bg-[#086e71]" />
                            )}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#142f38]">{title}</h3>
                        <p className="text-xs sm:text-sm text-[#425961] mt-2 leading-relaxed">
                          {desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {form.clientType === 'AGENCY' && (
                  <div className="mt-6 p-5 rounded-[3px] bg-[#f5f3ee] border border-[#dce5df] space-y-4 pi-fade-in">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#142f38]">
                        Agency &amp; Organisation Details
                      </h3>
                      <span className="text-xs text-[#536875]">
                        Required for Real Estate Agencies
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="orgName"
                          className="block text-xs font-semibold text-[#142f38] mb-1.5"
                        >
                          Agency Name <span className="text-[#9b3030]">*</span>
                        </label>
                        <input
                          id="orgName"
                          type="text"
                          value={form.orgName}
                          onChange={(e) => setForm({ ...form, orgName: e.target.value })}
                          placeholder="e.g. Perth Metro Property Management"
                          className="w-full rounded-[3px] border border-[#c3d0d7] bg-white px-3.5 py-2.5 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="orgAbn"
                          className="block text-xs font-semibold text-[#142f38] mb-1.5"
                        >
                          ABN <span className="text-[#9b3030]">*</span>
                        </label>
                        <input
                          id="orgAbn"
                          type="text"
                          value={form.orgAbn}
                          onChange={(e) => setForm({ ...form, orgAbn: e.target.value })}
                          placeholder="XX XXX XXX XXX"
                          className="w-full rounded-[3px] border border-[#c3d0d7] bg-white px-3.5 py-2.5 text-sm font-mono text-[#142f38] focus:outline-none focus:border-[#147b79]"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="teamEmails"
                        className="block text-xs font-semibold text-[#142f38] mb-1.5"
                      >
                        Additional Team Members (Optional, comma-separated emails)
                      </label>
                      <input
                        id="teamEmails"
                        type="text"
                        value={form.teamEmails}
                        onChange={(e) => setForm({ ...form, teamEmails: e.target.value })}
                        placeholder="pm1@agency.com.au, admin@agency.com.au"
                        className="w-full rounded-[3px] border border-[#c3d0d7] bg-white px-3.5 py-2.5 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== STEP 3 ==================== */}
            {currentStep === 3 && !submittedRecord && (
              <div className="p-6 sm:p-8 pi-fade-in">
                <div className="mb-6">
                  <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-[#147b79] mb-2">
                    Step 3 of 5
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#142f38] tracking-[-0.03em]">
                    Select How We Work Together
                  </h1>
                  <p className="text-sm text-[#425961] mt-1.5">
                    Indicate your preferred service arrangement. Our team will confirm the exact scope and details with you after submission.
                  </p>
                </div>

                <div className="space-y-4">
                  {ENGAGEMENT_OPTIONS.map((opt) => {
                    const selected = form.engagement === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setForm({ ...form, engagement: opt.id as EngagementModel })
                        }
                        className={`w-full text-left p-5 rounded-[3px] border transition-colors ${
                          selected
                            ? 'border-[#147b79] bg-[#e9efec] ring-1 ring-[#147b79]'
                            : 'border-[#dce5df] bg-white hover:border-[#147b79]/50'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-[#147b79] mb-1">
                              {opt.badge}
                            </p>
                            <h3 className="text-base font-bold text-[#142f38]">{opt.title}</h3>
                          </div>
                          <div className="sm:text-right shrink-0">
                            <span className="text-base font-bold font-mono tabular-nums text-[#142f38] block">
                              {opt.price}
                            </span>
                            <span className="text-xs text-[#536875]">{opt.gst}</span>
                          </div>
                        </div>
                        <p className="text-xs sm:text-sm text-[#425961] mt-2.5 leading-relaxed">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6 p-4 rounded-[3px] bg-[#f5f3ee] border border-[#dce5df] text-xs text-[#425961] leading-relaxed">
                  <strong className="text-[#142f38] block mb-1">Good to Know</strong>
                  Fixed monthly subscription fees are independent of rental income increases and cover ProInspect service delivery within defined allowances. Actual property operating costs (utilities, maintenance, insurance, and external advertising) remain separate.
                </div>
              </div>
            )}

            {/* ==================== STEP 4 ==================== */}
            {currentStep === 4 && !submittedRecord && (
              <div className="p-6 sm:p-8 pi-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-[#147b79] mb-2">
                      Step 4 of 5
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[#142f38] tracking-[-0.03em]">
                      Your Properties
                    </h1>
                    <p className="text-sm text-[#425961] mt-1.5">
                      Add one or more residential properties you would like ProInspect to support.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddProperty}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[3px] text-xs sm:text-sm font-semibold bg-[#102e35] text-white hover:bg-[#163f48] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Add Another Property
                  </button>
                </div>

                <div className="space-y-5">
                  {form.properties.map((prop, idx) => (
                    <div
                      key={prop.id}
                      className="p-5 rounded-[3px] border border-[#dce5df] bg-[#f5f3ee] space-y-4"
                    >
                      <div className="flex items-center justify-between border-b border-[#dce5df] pb-3">
                        <div className="flex items-center gap-2.5 text-sm font-bold text-[#142f38]">
                          <span className="font-mono text-xs text-[#147b79]">{prop.id}</span>
                          <span aria-hidden="true">·</span>
                          <span>Property {idx + 1}</span>
                        </div>
                        {form.properties.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveProperty(idx)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9b3030] hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#142f38] mb-1.5">
                          Property Street Address <span className="text-[#9b3030]">*</span>
                        </label>
                        <input
                          type="text"
                          value={prop.address}
                          onChange={(e) => handleUpdateProperty(idx, 'address', e.target.value)}
                          placeholder="e.g. 42 St Georges Terrace, Perth WA 6000"
                          className="w-full rounded-[3px] border border-[#c3d0d7] bg-white px-3.5 py-2.5 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
                        />
                      </div>

                      <div
                        className={`grid grid-cols-1 sm:grid-cols-3 ${
                          isCoLiving ? 'md:grid-cols-4' : ''
                        } gap-4`}
                      >
                        <div>
                          <label className="block text-xs font-semibold text-[#142f38] mb-1.5">
                            Property Type
                          </label>
                          <select
                            value={prop.type}
                            onChange={(e) =>
                              handleUpdateProperty(idx, 'type', e.target.value as PropertyType)
                            }
                            className="w-full rounded-[3px] border border-[#c3d0d7] bg-white px-3 py-2.5 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
                          >
                            <option value="House">House</option>
                            <option value="Townhouse">Townhouse</option>
                            <option value="Apartment / Unit">Apartment / Unit</option>
                            <option value="Villa">Villa</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#142f38] mb-1.5">
                            Bedrooms
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={15}
                            value={prop.bedrooms}
                            onChange={(e) =>
                              handleUpdateProperty(
                                idx,
                                'bedrooms',
                                Math.max(1, parseInt(e.target.value, 10) || 1)
                              )
                            }
                            className="w-full rounded-[3px] border border-[#c3d0d7] bg-white px-3 py-2.5 text-sm font-mono tabular-nums text-[#142f38] focus:outline-none focus:border-[#147b79]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#142f38] mb-1.5">
                            Furnishing
                          </label>
                          <select
                            value={prop.furnishing}
                            onChange={(e) =>
                              handleUpdateProperty(
                                idx,
                                'furnishing',
                                e.target.value as FurnishingType
                              )
                            }
                            className="w-full rounded-[3px] border border-[#c3d0d7] bg-white px-3 py-2.5 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
                          >
                            <option value="Unfurnished">Unfurnished</option>
                            <option value="Fully Furnished">Fully Furnished</option>
                            <option value="Partially Furnished">Partially Furnished</option>
                          </select>
                        </div>
                        {isCoLiving && (
                          <div>
                            <label className="block text-xs font-semibold text-[#135b60] mb-1.5">
                              Rooms for Co-Living
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={15}
                              value={prop.managedRooms}
                              onChange={(e) =>
                                handleUpdateProperty(
                                  idx,
                                  'managedRooms',
                                  Math.max(1, parseInt(e.target.value, 10) || 1)
                                )
                              }
                              className="w-full rounded-[3px] border border-[#147b79] bg-[#e9efec] px-3 py-2.5 text-sm font-mono tabular-nums font-semibold text-[#142f38] focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== STEP 5 ==================== */}
            {currentStep === 5 && !submittedRecord && (
              <div className="p-6 sm:p-8 pi-fade-in">
                <div className="mb-6">
                  <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-[#147b79] mb-2">
                    Step 5 of 5
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#142f38] tracking-[-0.03em]">
                    Review &amp; Submit Your Details
                  </h1>
                  <p className="text-sm text-[#425961] mt-1.5">
                    Please review the information below before submitting. You can jump back to any step to make changes.
                  </p>
                </div>

                <div className="space-y-5">
                  <div className="rounded-[3px] border border-[#dce5df] bg-[#f5f3ee] p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-xs font-bold uppercase tracking-[0.11em] text-[#536875]">
                        01. Contact Information
                      </h2>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(1)}
                        className="text-xs font-semibold text-[#135b60] hover:underline"
                      >
                        Edit
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="text-xs text-[#536875] block">Full Name</span>
                        <span className="font-semibold text-[#142f38]">{form.fullName}</span>
                      </div>
                      <div>
                        <span className="text-xs text-[#536875] block">Email Address</span>
                        <span className="font-semibold text-[#142f38] break-all">
                          {form.email}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-[#536875] block">Mobile Number</span>
                        <span className="font-semibold font-mono text-[#142f38]">
                          {form.mobile}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[3px] border border-[#dce5df] bg-[#f5f3ee] p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-xs font-bold uppercase tracking-[0.11em] text-[#536875]">
                        02. Profile &amp; Preferred Arrangement
                      </h2>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setCurrentStep(2)}
                          className="text-xs font-semibold text-[#135b60] hover:underline"
                        >
                          Edit Type
                        </button>
                        <span className="text-[#cbd8d4]">·</span>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(3)}
                          className="text-xs font-semibold text-[#135b60] hover:underline"
                        >
                          Edit Arrangement
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-xs text-[#536875] block">Client Type</span>
                        <span className="font-semibold text-[#142f38]">
                          {formatClientTypeLabel(form.clientType)}
                        </span>
                        {form.clientType === 'AGENCY' && (
                          <span className="text-xs text-[#425961] block mt-0.5">
                            {form.orgName} · ABN {form.orgAbn}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-xs text-[#536875] block">How We Work Together</span>
                        <span className="font-semibold text-[#142f38]">
                          {formatEngagementLabel(form.engagement)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[3px] border border-[#dce5df] bg-[#f5f3ee] p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-xs font-bold uppercase tracking-[0.11em] text-[#536875]">
                        03. Properties ({form.properties.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(4)}
                        className="text-xs font-semibold text-[#135b60] hover:underline"
                      >
                        Edit Properties
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {form.properties.map((p, idx) => (
                        <div
                          key={p.id}
                          className="p-3.5 rounded-[3px] bg-white border border-[#dce5df] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                        >
                          <div>
                            <span className="font-semibold text-[#142f38] block">
                              {idx + 1}. {p.address}
                            </span>
                            <span className="text-xs text-[#536875]">
                              {p.type} · {p.bedrooms} Bedrooms · {p.furnishing}
                              {isCoLiving ? ` · ${p.managedRooms} Co-Living Rooms` : ''}
                            </span>
                          </div>
                          <span className="text-xs font-mono text-[#536875] shrink-0">
                            {p.id}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="submissionNotes"
                      className="block text-xs font-semibold text-[#142f38] mb-1.5"
                    >
                      Additional Notes or Questions (Optional)
                    </label>
                    <textarea
                      id="submissionNotes"
                      rows={3}
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder="Let us know your preferred contact time, current tenancy status, or anything else we should know..."
                      className="w-full rounded-[3px] border border-[#c3d0d7] px-3.5 py-2.5 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
                    />
                    <p className="text-xs text-[#536875] mt-1.5">
                      Please do not include confidential tenant information, property access codes, or sensitive records.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SUBMITTED CONFIRMATION ==================== */}
            {submittedRecord && (
              <div className="p-8 sm:p-12 text-center max-w-2xl mx-auto pi-fade-in">
                <div className="w-14 h-14 rounded-[3px] bg-[#e9efec] border border-[#cbd8d4] text-[#086e71] flex items-center justify-center mx-auto mb-5">
                  <Check className="w-7 h-7" />
                </div>
                <p className="text-xs font-mono font-semibold text-[#147b79] mb-2">
                  Onboarding Submitted · Ref {submittedRecord.submissionRef} · Account{' '}
                  {submittedRecord.accountId}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#142f38] tracking-[-0.03em]">
                  Thank You — We’ve Received Your Details
                </h1>
                <p className="text-sm sm:text-base text-[#425961] mt-3 leading-relaxed">
                  Our ProInspect Property Services team is reviewing your onboarding submission and will contact you shortly at{' '}
                  <strong className="text-[#142f38]">{submittedRecord.email}</strong> or{' '}
                  <strong className="text-[#142f38]">{submittedRecord.mobile}</strong> with further details and next steps.
                </p>

                <div className="mt-7 p-5 rounded-[3px] bg-[#f5f3ee] border border-[#dce5df] text-left text-xs sm:text-sm text-[#425961] space-y-2.5">
                  <div className="font-bold text-[#142f38]">What happens next?</div>
                  <div>
                    01. A ProInspect onboarding specialist reviews your profile, preferred arrangement, and submitted properties.
                  </div>
                  <div>
                    02. We will reach out to confirm service scope, answer any questions, and walk you through your tailored agreement.
                  </div>
                  <div>
                    03. Once confirmed, we will activate your ProInspect account and property workspace.
                  </div>
                </div>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <a
                    href="https://proinspect.systems"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[3px] text-sm font-semibold text-white bg-[#086e71] hover:bg-[#065c60] transition-colors"
                  >
                    Return to proinspect.systems <ArrowRight className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={handleStartNew}
                    className="px-5 py-2.5 rounded-[3px] text-sm font-semibold text-[#142f38] bg-white border border-[#cbd8d4] hover:bg-[#e9efec] transition-colors"
                  >
                    Start Another Onboarding
                  </button>
                </div>
              </div>
            )}

            {/* Wizard Footer */}
            {!submittedRecord && (
              <div className="bg-[#f5f3ee] border-t border-[#dce5df] px-6 sm:px-8 py-4 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[3px] text-sm font-semibold text-[#142f38] bg-white border border-[#cbd8d4] hover:bg-[#e9efec] transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {currentStep === 1 ? 'Overview' : 'Back'}
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-[3px] text-sm font-semibold text-white bg-[#086e71] hover:bg-[#065c60] disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {currentStep === 5 ? (
                    isSubmitting ? (
                      'Submitting…'
                    ) : (
                      'Submit Onboarding Details'
                    )
                  ) : (
                    <>
                      Continue
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
