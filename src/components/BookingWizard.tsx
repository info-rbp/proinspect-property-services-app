import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileSpreadsheet,
  Hammer,
  Home,
  Layers,
  Lock,
  Mail,
  Plus,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useFirebase } from '../context/FirebaseContext';
import { ApiError, api } from '../lib/api';
import { buildBookingCalendarDraft } from '../lib/calendarDrafts';
import { buildBookingConfirmationDraft, type GmailEmailDraft } from '../lib/gmailDrafts';
import { buildSingleBookingSheetsDraft } from '../lib/sheetsDrafts';
import type { CalendarEventItem, CalendarSyncDraft } from '../shared/calendarConfig';
import type { SheetsDbConfig, SheetsSyncDraft } from '../shared/sheetsConfig';
import { formatAudCents, formatPerthTimeRange } from '../shared/timezone';
import type {
  AuthenticatedUser,
  AuthorityRole,
  AvailabilitySlot,
  BookingPathway,
  BookingSummary,
  ClientAccount,
  ClientSubscriptionSummary,
  PropertyRecord,
  ProInspectService,
  SectorType,
} from '../shared/types';

interface BookingWizardProps {
  initialPathway: BookingPathway;
  initialServiceCode: string | null;
  services: ProInspectService[];
  currentUser: AuthenticatedUser | null;
  clients: ClientAccount[];
  googleAccessToken: string | null;
  sheetsConfig: SheetsDbConfig | null;
  onOpenAuthModal: () => void;
  onNavigateToManage: (guestToken: string) => void;
  onNavigateToPortal: () => void;
  onRedirectToTestCheckout: (sessionId: string, bookingRef: string) => void;
  onRequestSendGmailDraft: (draft: GmailEmailDraft) => void;
  onRequestCalendarSync: (draft: CalendarSyncDraft) => void;
  onRequestSheetsSync: (draft: SheetsSyncDraft) => void;
}

type ServiceTypeCategoryKey =
  | 'RESIDENTIAL'
  | 'COMMERCIAL'
  | 'STRATA'
  | 'CONSTRUCTION'
  | 'OTHER';

const SERVICE_TYPE_OPTIONS: Array<{
  key: ServiceTypeCategoryKey;
  label: string;
  description: string;
}> = [
  {
    key: 'RESIDENTIAL',
    label: 'Residential Services',
    description:
      'Condition reports, routine inspections, pre-vacate and final exit inspections for residential homes.',
  },
  {
    key: 'COMMERCIAL',
    label: 'Commercial Services',
    description:
      'Commercial, retail and industrial premises assessments and multi-tenancy dilapidation audits.',
  },
  {
    key: 'STRATA',
    label: 'Strata Services',
    description:
      'Common-property compliance, safety and maintenance inspections for WA strata schemes.',
  },
  {
    key: 'CONSTRUCTION',
    label: 'Construction Services',
    description:
      'Practical completion (PCI), construction stage and builder defect liability inspections.',
  },
  {
    key: 'OTHER',
    label: 'Other Services',
    description:
      'Completed works verification, maintenance and contractor attendance, meetings and key handovers.',
  },
];

function getServiceTypeCategory(svc: ProInspectService): ServiceTypeCategoryKey {
  if (svc.categoryId === 'cat_res') return 'RESIDENTIAL';
  if (svc.categoryId === 'cat_com') return 'COMMERCIAL';
  if (svc.categoryId === 'cat_str') return 'STRATA';
  if (svc.categoryId === 'cat_con') return 'CONSTRUCTION';
  return 'OTHER';
}

const STEPS = [
  'Type of service',
  'Services',
  'Property',
  'Your details',
  'Appointment',
  'Review and payment',
  'Confirmation',
] as const;

export function BookingWizard({
  initialPathway,
  initialServiceCode,
  services,
  currentUser,
  clients,
  googleAccessToken,
  sheetsConfig,
  onOpenAuthModal,
  onNavigateToManage,
  onNavigateToPortal,
  onRedirectToTestCheckout,
  onRequestSendGmailDraft,
  onRequestCalendarSync,
  onRequestSheetsSync,
}: BookingWizardProps) {
  const { firebaseUser, syncCloudBooking, saveCloudProperty } = useFirebase();
  const [pathway, setPathway] = useState<BookingPathway>(initialPathway);
  const initialMatchedService = initialServiceCode
    ? services.find((s) => s.code === initialServiceCode) || null
    : null;
  const [step, setStep] = useState<number>(initialMatchedService ? 1 : 0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Step 1: Type of Service -> Step 2: Services
  const [selectedServiceType, setSelectedServiceType] = useState<ServiceTypeCategoryKey | null>(
    initialMatchedService ? getServiceTypeCategory(initialMatchedService) : null
  );
  const categoryServices = useMemo(() => {
    if (!selectedServiceType) return [];
    return services.filter((s) => getServiceTypeCategory(s) === selectedServiceType);
  }, [services, selectedServiceType]);

  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    initialMatchedService?.id || ''
  );
  const selectedService = useMemo(
    () => categoryServices.find((s) => s.id === selectedServiceId) || categoryServices[0] || null,
    [categoryServices, selectedServiceId]
  );
  const [sector, setSector] = useState<SectorType>(
    initialMatchedService?.eligibleSectors[0] || 'RESIDENTIAL'
  );

  // Client / Subscription / Agency state
  const [selectedClientId, setSelectedClientId] = useState<string>(clients[0]?.id || '');
  const [legalPayerClientId, setLegalPayerClientId] = useState<string>(clients[0]?.id || '');
  const [invoiceRecipientName, setInvoiceRecipientName] = useState<string>('');
  const [invoiceRecipientEmail, setInvoiceRecipientEmail] = useState<string>('');
  const [clientProperties, setClientProperties] = useState<PropertyRecord[]>([]);
  const [subscription, setSubscription] = useState<ClientSubscriptionSummary | null>(null);
  const [entitlementCheck, setEntitlementCheck] = useState<{
    eligibleForIncluded: boolean;
    entitlementId: string | null;
    reason: string;
    subscriptionStatus: string | null;
  } | null>(null);

  // Step 2: Property, Property Details & Access Details
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>('');
  const [bulkPropertyIds, setBulkPropertyIds] = useState<string[]>([]);
  const [useNewPropertyForm, setUseNewPropertyForm] = useState<boolean>(
    initialPathway === 'GUEST'
  );
  const [addressLine1, setAddressLine1] = useState('');
  const [suburb, setSuburb] = useState('');
  const [postcode, setPostcode] = useState('6000');
  const [bedrooms, setBedrooms] = useState('3');
  const [bathrooms, setBathrooms] = useState('2');
  const [parking, setParking] = useState('2');
  const [propertyNotes, setPropertyNotes] = useState('');
  const [accessType, setAccessType] = useState<'KEY_SAFE' | 'COLLECT_OFFICE' | 'COLLECT_OWNER'>(
    'KEY_SAFE'
  );
  const [keySafeCode, setKeySafeCode] = useState('');
  const [accessContactName, setAccessContactName] = useState('');
  const [accessContactPhone, setAccessContactPhone] = useState('');
  const [accessCollectAddress, setAccessCollectAddress] = useState('');

  // Step 3: Details, Authority, Occupancy/Tenancy, Terms
  const [customerName, setCustomerName] = useState(currentUser?.fullName || '');
  const [customerEmail, setCustomerEmail] = useState(currentUser?.email || '');
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone || '');
  const [authorityToArrange, setAuthorityToArrange] = useState<AuthorityRole>('OWNER');
  const [serviceAnswers, setServiceAnswers] = useState<Record<string, string | number | boolean>>({});
  const [leaseStartDate, setLeaseStartDate] = useState('');
  const [leaseEndDate, setLeaseEndDate] = useState('');
  const [proposedTenancyStartDate, setProposedTenancyStartDate] = useState('');
  const [tenantCount, setTenantCount] = useState<number>(0);
  const [tenants, setTenants] = useState<Array<{ fullName: string; email: string; phone: string }>>([]);
  const [statutoryNoticeAcknowledged, setStatutoryNoticeAcknowledged] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  // Step 4: Appointment & Reservation Hold
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [calendarChecked, setCalendarChecked] = useState(false);
  const [selectedDatePerth, setSelectedDatePerth] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [holdInfo, setHoldInfo] = useState<{
    holdId: string;
    slotId: string;
    expiresAtUtc: string;
  } | null>(null);
  const [holdSessionToken] = useState(() => `sess_${Math.random().toString(36).slice(2, 14)}`);
  const [recurringFrequency, setRecurringFrequency] = useState<
    'NONE' | 'QUARTERLY' | 'BIANNUAL' | 'ANNUAL'
  >('NONE');

  // Step 5: Payment choice
  const [paymentMethodChoice, setPaymentMethodChoice] = useState<
    'STRIPE_CHECKOUT' | 'SUBSCRIPTION_ENTITLEMENT' | 'ACCOUNT_TERMS' | 'QUOTATION_REQUEST'
  >('STRIPE_CHECKOUT');
  const [idempotencyKey] = useState(() => `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

  // Step 6: Confirmation
  const [confirmedBookings, setConfirmedBookings] = useState<BookingSummary[]>([]);
  const [guestManagementToken, setGuestManagementToken] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Preserve preselected service when props change
  useEffect(() => {
    if (initialServiceCode) {
      const match = services.find((s) => s.code === initialServiceCode);
      if (match) {
        setSelectedServiceType(getServiceTypeCategory(match));
        setSelectedServiceId(match.id);
        if (!match.eligibleSectors.includes(sector)) {
          setSector(match.eligibleSectors[0]);
        }
        setStep(1);
      }
    }
  }, [initialServiceCode, services]);

  // Populate user & client defaults upon sign-in
  useEffect(() => {
    if (currentUser) {
      if (!customerName) setCustomerName(currentUser.fullName);
      if (!customerEmail) setCustomerEmail(currentUser.email);
      if (!customerPhone) setCustomerPhone(currentUser.phone);
    }
    if (clients.length > 0 && !selectedClientId) {
      setSelectedClientId(clients[0].id);
      setLegalPayerClientId(clients[0].id);
      setInvoiceRecipientName(clients[0].legalName);
      setInvoiceRecipientEmail(clients[0].billingEmail);
    }
  }, [currentUser, clients]);

  // Load client properties & subscription
  useEffect(() => {
    if (!currentUser || !selectedClientId || pathway === 'GUEST') return;
    api
      .getClientProperties(selectedClientId)
      .then((res) => {
        setClientProperties(res.properties);
        if (res.properties.length > 0 && !selectedPropertyId) {
          setSelectedPropertyId(res.properties[0].id);
          setUseNewPropertyForm(false);
        }
      })
      .catch(() => setClientProperties([]));

    api
      .getClientSubscription(selectedClientId)
      .then((res) => setSubscription(res.subscription))
      .catch(() => setSubscription(null));
  }, [currentUser, selectedClientId, pathway]);

  // Live server-side entitlement check
  useEffect(() => {
    if (!currentUser || !selectedClientId || !selectedService || pathway !== 'SUBSCRIPTION') {
      setEntitlementCheck(null);
      return;
    }
    api
      .checkEntitlement(selectedClientId, selectedService.id, sector)
      .then((res) => {
        setEntitlementCheck(res);
        if (res.eligibleForIncluded) {
          setPaymentMethodChoice('SUBSCRIPTION_ENTITLEMENT');
        } else if (!selectedService.requiresQuote) {
          setPaymentMethodChoice('STRIPE_CHECKOUT');
        }
      })
      .catch(() => setEntitlementCheck(null));
  }, [currentUser, selectedClientId, selectedService, sector, pathway]);

  // Load availability slots + Google Calendar busy events when reaching Appointment step
  useEffect(() => {
    if (step === 4 && selectedService && !selectedService.requiresQuote) {
      Promise.all([
        api.getAvailability(),
        api.getCalendarEvents(googleAccessToken).catch(() => null),
      ])
        .then(([availRes, calRes]) => {
          setSlots(availRes.slots);
          if (calRes) {
            setCalendarEvents(calRes.events);
            setCalendarChecked(true);
          } else {
            setCalendarEvents([]);
            setCalendarChecked(false);
          }
        })
        .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load availability'));
    }
  }, [step, selectedService, googleAccessToken]);

  function hasGoogleCalendarConflict(slot: AvailabilitySlot): boolean {
    const sStart = Date.parse(slot.startTimeUtc);
    const sEnd = Date.parse(slot.endTimeUtc);
    return calendarEvents.some((ev) => {
      if (ev.status === 'CANCELLED') return false;
      const eStart = Date.parse(ev.startUtc);
      const eEnd = Date.parse(ev.endUtc);
      return sStart < eEnd && sEnd > eStart;
    });
  }

  const activeClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  const selectedPrice = useMemo(() => {
    if (!selectedService) return null;
    const tier = pathway === 'AGENCY' ? 'AGENCY_CONTRACT' : 'STANDARD';
    const candidates = selectedService.prices.filter((p) => p.sector === sector);
    return candidates.find((p) => p.pricingTier === tier) || candidates[0] || null;
  }, [selectedService, sector, pathway]);

  const priceIsBlockedOrPending =
    selectedPrice && selectedPrice.approvalStatus !== 'APPROVED' && !selectedService?.requiresQuote;

  function handleTenantCountChange(nextCount: number) {
    setTenantCount(nextCount);
    setTenants((prev) => {
      const updated = [...prev];
      while (updated.length < nextCount) {
        updated.push({ fullName: '', email: '', phone: '' });
      }
      return updated.slice(0, nextCount);
    });
  }

  function updateTenantField(
    index: number,
    field: 'fullName' | 'email' | 'phone',
    value: string
  ) {
    setTenants((prev) =>
      prev.map((t, idx) => (idx === index ? { ...t, [field]: value } : t))
    );
  }

  async function handleSelectSlot(slotId: string) {
    if (!selectedService) return;
    setError(null);
    setSelectedSlotId(slotId);
    try {
      const qty = pathway === 'AGENCY' && bulkPropertyIds.length > 1 ? bulkPropertyIds.length : 1;
      const hold = await api.createHold({
        slotId,
        serviceId: selectedService.id,
        sessionToken: holdSessionToken,
        quantity: qty,
      });
      setHoldInfo({ holdId: hold.holdId, slotId: hold.slotId, expiresAtUtc: hold.expiresAtUtc });
    } catch (err) {
      setSelectedSlotId('');
      setHoldInfo(null);
      setError(err instanceof Error ? err.message : 'Could not reserve this slot.');
      const refreshed = await api.getAvailability();
      setSlots(refreshed.slots);
    }
  }

  function resolveDefaultSectorForService(
    svc: ProInspectService,
    preferredType?: ServiceTypeCategoryKey | null
  ): SectorType {
    if (
      preferredType &&
      (preferredType === 'RESIDENTIAL' || preferredType === 'COMMERCIAL' || preferredType === 'STRATA') &&
      svc.eligibleSectors.includes(preferredType)
    ) {
      return preferredType;
    }
    const approvedPrice = svc.prices.find(
      (p) => p.approvalStatus === 'APPROVED' && svc.eligibleSectors.includes(p.sector)
    );
    return approvedPrice?.sector || svc.eligibleSectors[0] || 'RESIDENTIAL';
  }

  function handleSelectServiceType(typeKey: ServiceTypeCategoryKey) {
    setError(null);
    setSelectedServiceType(typeKey);
    const matching = services.filter((s) => getServiceTypeCategory(s) === typeKey);
    const firstSvc = matching[0] || null;
    setSelectedServiceId(firstSvc?.id || '');
    if (firstSvc) {
      setSector(resolveDefaultSectorForService(firstSvc, typeKey));
    }
    setStep(1);
  }

  function validateStepAndAdvance() {
    setError(null);

    if (step === 0) {
      if (!selectedServiceType) {
        setError('Please select a type of service to view available services.');
        return;
      }
      setStep(1);
      return;
    }

    if (step === 1) {
      if (!selectedService) {
        setError('Please select a service.');
        return;
      }
      if (pathway !== 'GUEST' && !currentUser) {
        onOpenAuthModal();
        return;
      }
      if (priceIsBlockedOrPending) {
        setError(
          `The price for ${selectedService.name} (${sector}) is ${selectedPrice?.approvalStatus} and cannot be booked directly.`
        );
        return;
      }
      if (pathway === 'AGENCY' && activeClient?.accountTermsApproved && !selectedService.requiresQuote) {
        setPaymentMethodChoice('ACCOUNT_TERMS');
      } else if (selectedService.requiresQuote) {
        setPaymentMethodChoice('QUOTATION_REQUEST');
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (pathway !== 'GUEST' && !useNewPropertyForm) {
        if (pathway === 'AGENCY' && bulkPropertyIds.length > 0) {
          // validate access details below before advancing
        } else if (!selectedPropertyId) {
          setError('Select an authorised property or add a new property.');
          return;
        }
      } else {
        if (addressLine1.trim().length < 5 || suburb.trim().length < 2) {
          setError('Enter a valid Western Australian street address and suburb.');
          return;
        }
        if (!/^6\d{3}$/.test(postcode.trim())) {
          setError('Enter a valid Western Australian postcode (6xxx).');
          return;
        }
      }

      if (accessType === 'KEY_SAFE') {
        if (keySafeCode.trim().length < 1) {
          setError('Please enter the on-site key safe code.');
          return;
        }
      } else {
        if (
          accessContactName.trim().length < 2 ||
          accessContactPhone.trim().length < 8 ||
          accessCollectAddress.trim().length < 5
        ) {
          setError(
            'Please provide the contact name, contact number, and collection address for key pickup.'
          );
          return;
        }
      }

      setStep(3);
      return;
    }

    if (step === 3) {
      if (customerName.trim().length < 2 || !customerEmail.includes('@') || customerPhone.trim().length < 8) {
        setError('Enter a valid full name, email address, and Australian phone number.');
        return;
      }

      const hasOccupancy = Boolean(selectedService?.requirements.some((q) => q.id === 'occupancy'));
      if (hasOccupancy) {
        const currentOccupancy = String(serviceAnswers['occupancy'] || 'Vacant');
        if (currentOccupancy === 'Tenant Occupied') {
          if (!leaseStartDate || !leaseEndDate) {
            setError('Please enter the lease start and end dates.');
            return;
          }
          if (tenantCount < 1) {
            setError('Please select at least 1 tenant for a tenanted property.');
            return;
          }
        }
        if (
          (currentOccupancy === 'Tenant Occupied' || currentOccupancy === 'Vacant') &&
          tenantCount > 0
        ) {
          for (let i = 0; i < tenantCount; i++) {
            const t = tenants[i];
            if (
              !t ||
              t.fullName.trim().length < 2 ||
              !t.email.includes('@') ||
              t.phone.trim().length < 8
            ) {
              setError(
                `Please enter full name, valid email address, and phone number for Tenant ${i + 1}.`
              );
              return;
            }
          }
        }
      }

      if (!statutoryNoticeAcknowledged) {
        setError(
          'Please acknowledge that ProInspect confirmations do not satisfy statutory notice-of-entry obligations.'
        );
        return;
      }
      if (!termsAccepted || !privacyAccepted) {
        setError('You must accept the ProInspect Terms of Service and Privacy Policy.');
        return;
      }
      if (selectedService?.requiresQuote) {
        // Quotation requests skip slot selection and proceed straight to review
        setStep(5);
      } else {
        setStep(4);
      }
      return;
    }

    if (step === 4) {
      if (!selectedService?.requiresQuote) {
        if (!selectedDatePerth) {
          setError('Please select an available date first.');
          return;
        }
        if (!selectedSlotId) {
          setError('Select an available appointment time.');
          return;
        }
      }
      setStep(5);
    }
  }

  function buildAccessSummary(): string {
    return accessType === 'KEY_SAFE'
      ? `On-Site Key Safe · Code: ${keySafeCode.trim()}`
      : `${
          accessType === 'COLLECT_OFFICE' ? 'Collect from Office' : 'Collect from Owner'
        } · Contact: ${accessContactName.trim()} (${accessContactPhone.trim()}) · Address: ${accessCollectAddress.trim()}`;
  }

  async function handleSubmitOrder() {
    if (!selectedService) return;
    setError(null);
    setSubmitting(true);

    const composedAccess = buildAccessSummary();

    try {
      // Agency bulk multi-property booking path
      if (pathway === 'AGENCY' && !useNewPropertyForm && bulkPropertyIds.length > 1) {
        const res = await api.createAgencyBulkBookings({
          idempotencyKey,
          clientId: selectedClientId,
          legalPayerClientId: legalPayerClientId || selectedClientId,
          invoiceRecipientName: invoiceRecipientName || activeClient?.legalName || customerName,
          invoiceRecipientEmail: invoiceRecipientEmail || activeClient?.billingEmail || customerEmail,
          serviceId: selectedService.id,
          propertyIds: bulkPropertyIds,
          slotId: selectedSlotId,
          authorityToArrange,
          statutoryNoticeAcknowledged: true,
          termsAccepted: true,
          termsVersion: 'PI-TERMS-2026.1',
          privacyAccepted: true,
          privacyVersion: 'PI-PRIVACY-2026.1',
          accessInstructions: composedAccess,
          paymentTerms: paymentMethodChoice === 'ACCOUNT_TERMS' ? 'ACCOUNT_TERMS' : 'STRIPE_CHECKOUT',
          recurringFrequency,
        });
        setConfirmedBookings(res.bookings);
        if (firebaseUser?.emailVerified) {
          for (const b of res.bookings) {
            await syncCloudBooking(b);
          }
        }
        setStep(6);
        return;
      }

      const chosenProperty = !useNewPropertyForm
        ? clientProperties.find((p) => p.id === selectedPropertyId)
        : null;

      const propertyPayload = chosenProperty
        ? {
            propertyId: chosenProperty.id,
            addressLine1: chosenProperty.addressLine1,
            suburb: chosenProperty.suburb,
            state: 'WA' as const,
            postcode: chosenProperty.postcode,
            sector: chosenProperty.sector,
          }
        : {
            addressLine1: addressLine1.trim(),
            suburb: suburb.trim(),
            state: 'WA' as const,
            postcode: postcode.trim(),
            sector,
            bedrooms: bedrooms ? Number(bedrooms) : null,
            keyReference: accessType === 'KEY_SAFE' ? keySafeCode.trim() : null,
          };

      const res = await api.createBooking({
        idempotencyKey,
        pathway,
        serviceId: selectedService.id,
        sector: propertyPayload.sector,
        clientId: pathway !== 'GUEST' ? selectedClientId : undefined,
        legalPayerClientId: pathway === 'AGENCY' ? legalPayerClientId : undefined,
        invoiceRecipientName: pathway === 'AGENCY' ? invoiceRecipientName : undefined,
        invoiceRecipientEmail: pathway === 'AGENCY' ? invoiceRecipientEmail : undefined,
        property: propertyPayload,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        authorityToArrange,
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        marketingOptIn,
        accessInstructions: composedAccess,
        serviceAnswers: {
          ...serviceAnswers,
          bedrooms: bedrooms ? Number(bedrooms) : 0,
          bathrooms: bathrooms ? Number(bathrooms) : 0,
          parking: parking ? Number(parking) : 0,
          ...(propertyNotes.trim() ? { propertyNotes: propertyNotes.trim() } : {}),
          accessType,
          ...(selectedService.requirements.some((q) => q.id === 'occupancy')
            ? {
                occupancy: String(serviceAnswers['occupancy'] || 'Vacant'),
                ...(String(serviceAnswers['occupancy'] || 'Vacant') === 'Tenant Occupied'
                  ? {
                      leaseStartDate,
                      leaseEndDate,
                      tenantCount,
                      tenantsSummary: JSON.stringify(tenants.slice(0, tenantCount)),
                    }
                  : String(serviceAnswers['occupancy'] || 'Vacant') === 'Vacant'
                  ? {
                      ...(proposedTenancyStartDate ? { proposedTenancyStartDate } : {}),
                      tenantCount,
                      ...(tenantCount > 0
                        ? { tenantsSummary: JSON.stringify(tenants.slice(0, tenantCount)) }
                        : {}),
                    }
                  : {}),
              }
            : {}),
        },
        holdId: holdInfo?.holdId,
        slotId: selectedSlotId || undefined,
        paymentMethodChoice,
        recurringFrequency,
      });

      if (res.guestManagementToken) {
        setGuestManagementToken(res.guestManagementToken);
      }
      setConfirmedBookings([res.booking]);

      if (firebaseUser?.emailVerified) {
        await syncCloudBooking(res.booking);
        if (useNewPropertyForm) {
          await saveCloudProperty({
            addressLine1: propertyPayload.addressLine1,
            suburb: propertyPayload.suburb,
            postcode: propertyPayload.postcode,
            sector: propertyPayload.sector,
            bedrooms: bedrooms ? Number(bedrooms) : 0,
            bathrooms: bathrooms ? Number(bathrooms) : 0,
            parking: parking ? Number(parking) : 0,
            propertyNotes,
          });
        }
      }

      // If Stripe Checkout is required:
      if (res.checkoutUrl && res.stripeSessionId) {
        if (res.checkoutUrl.includes('view=stripe-test-checkout')) {
          onRedirectToTestCheckout(res.stripeSessionId, res.booking.bookingReference);
          return;
        }
        // Live/Stripe-hosted Checkout URL redirect
        window.location.assign(res.checkoutUrl);
        return;
      }

      setStep(6);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Booking submission failed. Your data has been preserved so you can retry safely.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const slotGroupedByDate = useMemo(() => {
    const groups = new Map<string, AvailabilitySlot[]>();
    for (const s of slots) {
      const arr = groups.get(s.slotDatePerth) || [];
      arr.push(s);
      groups.set(s.slotDatePerth, arr);
    }
    return Array.from(groups.entries()).slice(0, 7);
  }, [slots]);

  const guestLink =
    guestManagementToken && typeof window !== 'undefined'
      ? `${window.location.origin}/?view=manage&token=${encodeURIComponent(guestManagementToken)}`
      : '';

  return (
    <main id="main-content" className="max-w-[1040px] mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-6">
      {/* Pathway Switcher */}
      {step < 6 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#DCE5DF]">
          <div>
            <p className="pi-eyebrow text-[#147B79]">PROINSPECT BOOKING WIZARD</p>
            <h1 className="pi-h2 text-[#142F38] mt-1">
              {pathway === 'GUEST'
                ? 'Quick Book'
                : pathway === 'SUBSCRIPTION'
                ? 'Subscription Customer Booking'
                : 'Agency & Portfolio Booking'}
            </h1>
          </div>

          <div
            role="group"
            aria-label="Booking pathway"
            className="inline-flex items-center gap-1 p-1 bg-[#E9EFEC] rounded-[3px] border border-[#DCE5DF] self-start"
          >
            {(['GUEST', 'SUBSCRIPTION', 'AGENCY'] as BookingPathway[]).map((pw) => (
              <button
                key={pw}
                type="button"
                onClick={() => {
                  setPathway(pw);
                  setError(null);
                  if (pw !== 'GUEST' && !currentUser) {
                    onOpenAuthModal();
                  }
                }}
                className={`px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-[3px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  pathway === pw
                    ? 'bg-white text-[#142F38] shadow-xs'
                    : 'text-[#4A6067] hover:text-[#142F38]'
                }`}
              >
                {pw === 'GUEST' ? 'Quick Book' : pw === 'SUBSCRIPTION' ? 'Subscription' : 'Agency'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Stepped Progress Indicator */}
      <nav aria-label="Booking steps" className="overflow-x-auto pb-1">
        <ol className="flex items-center gap-2 min-w-max">
          {STEPS.map((label, idx) => {
            const isCurrent = idx === step;
            const isDone = idx < step;
            return (
              <li key={label} className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={idx > step || step === 6}
                  onClick={() => idx < step && setStep(idx)}
                  className={`inline-flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    isCurrent
                      ? 'bg-[#086E71] text-white'
                      : isDone
                      ? 'bg-white border border-[#DCE5DF] text-[#142F38] hover:border-[#147B79] hover:bg-[#E9EFEC] cursor-pointer'
                      : 'bg-[#E9EFEC] text-[#4A6067] cursor-default'
                  }`}
                >
                  <span className="font-mono tabular-nums">{idx + 1}</span>
                  <span>{label}</span>
                </button>
                {idx < STEPS.length - 1 && (
                  <span aria-hidden="true" className="text-[#DCE5DF]">
                    /
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Live Error Region */}
      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded-[3px] bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-900"
        >
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      {/* STEP 1: TYPE OF SERVICE */}
      {step === 0 && (
        <section
          aria-labelledby="service-type-heading"
          className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 sm:p-8 space-y-6"
        >
          <div>
            <p className="pi-eyebrow text-[#147B79]">STEP 1 OF 7</p>
            <h2 id="service-type-heading" className="pi-h3 text-[#142F38] mt-1">
              Select Type of Service
            </h2>
            <p className="text-[0.94rem] leading-[1.8] text-[#4A6067] mt-1">
              Choose a service category below to view the services available to book in that category.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SERVICE_TYPE_OPTIONS.map((opt) => {
              const count = services.filter((s) => getServiceTypeCategory(s) === opt.key).length;
              const isSelected = selectedServiceType === opt.key;
              const Icon =
                opt.key === 'RESIDENTIAL'
                  ? Home
                  : opt.key === 'COMMERCIAL'
                  ? Building2
                  : opt.key === 'STRATA'
                  ? Layers
                  : opt.key === 'CONSTRUCTION'
                  ? Hammer
                  : Wrench;

              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleSelectServiceType(opt.key)}
                  className={`text-left p-5 rounded-[3px] border transition-colors flex flex-col justify-between gap-4 cursor-pointer min-h-[172px] ${
                    isSelected
                      ? 'border-[#147B79] bg-[#E9EFEC]/60'
                      : 'border-[#DCE5DF] bg-white hover:border-[#147B79] hover:bg-[#F5F3EE]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="w-10 h-10 rounded-[3px] bg-[#E9EFEC] flex items-center justify-center text-[#147B79]">
                      <Icon className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-[#142F38]">{opt.label}</h3>
                      <p className="text-xs text-[#4A6067] mt-1.5 leading-relaxed">
                        {opt.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold text-[#135B60] pt-3 border-t border-[#DCE5DF]">
                    <span className="tabular-nums">
                      {count} service{count === 1 ? '' : 's'} available
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* STEP 2: SERVICES (Filtered by selected category) */}
      {step === 1 && (
        <section
          aria-labelledby="services-page-heading"
          className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DCE5DF]">
            <div>
              <p className="pi-eyebrow text-[#147B79]">
                {SERVICE_TYPE_OPTIONS.find((o) => o.key === selectedServiceType)?.label ||
                  'Selected Category'}
              </p>
              <h2 id="services-page-heading" className="pi-h3 text-[#142F38] mt-1">
                Services
              </h2>
              <p className="text-xs text-[#4A6067] mt-1">
                Showing only services available to book in this category.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep(0);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-semibold text-[#142F38] bg-white border border-[#DCE5DF] hover:border-[#147B79] hover:bg-[#E9EFEC] rounded-lg self-start transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#147B79]" />
              Change Type of Service
            </button>
          </div>

          {pathway !== 'GUEST' && !currentUser && (
            <div className="p-4 rounded-[3px] bg-[#E9EFEC] border border-[#DCE5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#142F38]">
                  Sign in with your ProInspect account
                </p>
                <p className="text-xs text-[#4A6067] mt-0.5">
                  Your selected service remains preserved across authentication.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                ProInspect Sign In
              </button>
            </div>
          )}

          {pathway !== 'GUEST' && currentUser && clients.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-[#DCE5DF]">
              <div>
                <label htmlFor="client-select" className="block text-sm font-semibold text-[#142F38]">
                  Authorising Client Account
                </label>
                <select
                  id="client-select"
                  value={selectedClientId}
                  onChange={(e) => {
                    setSelectedClientId(e.target.value);
                    setSelectedPropertyId('');
                    setBulkPropertyIds([]);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2.5 text-sm text-[#142F38]"
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.tradingName} ({c.clientCode})
                    </option>
                  ))}
                </select>
              </div>

              {pathway === 'AGENCY' && (
                <div>
                  <label htmlFor="payer-select" className="block text-sm font-semibold text-[#142F38]">
                    Legal Entity Responsible for Payment
                  </label>
                  <select
                    id="payer-select"
                    value={legalPayerClientId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setLegalPayerClientId(id);
                      const c = clients.find((x) => x.id === id);
                      if (c) {
                        setInvoiceRecipientName(c.legalName);
                        setInvoiceRecipientEmail(c.billingEmail);
                      }
                    }}
                    className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2.5 text-sm text-[#142F38]"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.legalName} {c.accountTermsApproved ? `(${c.accountTermsDays}d Terms)` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="space-y-4">
            <div className="space-y-2.5">
              <span className="block text-sm font-semibold text-[#142F38]">
                Select Service ({categoryServices.length} available)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {categoryServices.map((svc) => {
                  const isActive = selectedService?.id === svc.id;
                  const approvedPrices = svc.prices.filter(
                    (p) => p.approvalStatus === 'APPROVED' && p.pricingTier === 'STANDARD'
                  );
                  const lowestPrice = [...approvedPrices].sort(
                    (a, b) => a.totalAmountCents - b.totalAmountCents
                  )[0];

                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => {
                        setSelectedServiceId(svc.id);
                        const currentAllowed = svc.eligibleSectors.includes(sector);
                        const currentBlocked =
                          !svc.requiresQuote &&
                          svc.prices.some(
                            (p) => p.sector === sector && p.approvalStatus !== 'APPROVED'
                          ) &&
                          !svc.prices.some(
                            (p) => p.sector === sector && p.approvalStatus === 'APPROVED'
                          );
                        if (!currentAllowed || currentBlocked) {
                          setSector(resolveDefaultSectorForService(svc, selectedServiceType));
                        }
                      }}
                      className={`text-left p-5 rounded-[3px] border transition-colors flex flex-col justify-between gap-3 cursor-pointer ${
                        isActive
                          ? 'border-[#147B79] bg-[#E9EFEC]/60'
                          : 'border-[#DCE5DF] bg-white hover:border-[#147B79] hover:bg-[#F5F3EE]/50'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#4A6067]">
                          <span className="font-mono">{svc.code}</span>
                          <span className="tabular-nums">{svc.durationMinutes} min</span>
                        </div>
                        <p className="text-sm font-semibold text-[#142F38]">{svc.name}</p>
                        <p className="text-xs text-[#4A6067] leading-relaxed">{svc.shortSummary}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2.5 border-t border-[#DCE5DF] text-xs">
                        {svc.requiresQuote ? (
                          <span className="text-amber-700 font-semibold">Quotation required</span>
                        ) : lowestPrice ? (
                          <span className="font-mono font-semibold text-[#142F38] tabular-nums">
                            From {formatAudCents(lowestPrice.totalAmountCents)} inc. GST
                          </span>
                        ) : (
                          <span className="text-[#4A6067]">Pricing pending approval</span>
                        )}
                        {isActive && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#147B79]">
                            <Check className="w-3.5 h-3.5" />
                            Selected
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedService && (
              <div className="p-4 rounded-[3px] bg-[#F5F3EE] border border-[#DCE5DF] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#4A6067]">
                    {selectedService.categoryName} · {selectedService.code}
                  </span>
                  <span className="text-xs font-mono text-[#142F38] tabular-nums">
                    Duration {selectedService.durationMinutes} min (+{selectedService.bufferMinutes} min buffer)
                  </span>
                </div>
                <p className="text-sm text-[#4A6067] leading-relaxed">{selectedService.scopeSummary}</p>
                <div className="text-xs text-[#4A6067]">
                  <span className="font-semibold text-[#142F38]">Deliverables: </span>
                  {selectedService.deliverables.join(' · ')}
                </div>
              </div>
            )}

            {/* Live Pricing or Subscription Entitlement Readout */}
            {pathway === 'SUBSCRIPTION' && entitlementCheck && (
              <div
                className={`p-4 rounded-[3px] border text-sm ${
                  entitlementCheck.eligibleForIncluded
                    ? 'bg-[#E9EFEC] border-[#147B79]/40 text-[#142F38]'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <p className="font-semibold">
                  {entitlementCheck.eligibleForIncluded
                    ? 'Included in Subscription — $0.00 Additional Charge'
                    : `Additional Approved Charge Applies (Subscription: ${
                        entitlementCheck.subscriptionStatus || 'None'
                      })`}
                </p>
                <p className="text-xs mt-1">{entitlementCheck.reason}</p>
              </div>
            )}

            {selectedService?.requiresQuote ? (
              <div className="p-4 rounded-[3px] bg-amber-50 border border-amber-200 text-sm text-amber-950">
                <p className="font-semibold">Quotation Pathway Required</p>
                <p className="text-xs mt-1">
                  This commercial service cannot be booked at a fixed online rate. Submitting this
                  request records an official quotation request for staff review (not a confirmed booking).
                </p>
              </div>
            ) : selectedPrice ? (
              <div className="p-4 rounded-[3px] bg-white border border-[#DCE5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-[#4A6067]">
                    Approved Price · {selectedPrice.pricingTier.replace('_', ' ')} ·{' '}
                    {selectedPrice.gstClassification}
                  </p>
                  <p className="text-sm font-semibold text-[#142F38] mt-0.5">
                    {selectedPrice.approvalStatus === 'APPROVED'
                      ? 'Approved for immediate booking'
                      : `Status: ${selectedPrice.approvalStatus} (blocked from charging)`}
                  </p>
                </div>
                <div className="text-right">
                  {entitlementCheck?.eligibleForIncluded ? (
                    <span className="text-lg font-bold font-mono text-[#147B79] tabular-nums">
                      $0.00 AUD
                    </span>
                  ) : (
                    <span className="text-lg font-bold font-mono text-[#142F38] tabular-nums">
                      {formatAudCents(selectedPrice.totalAmountCents)} inc. GST
                    </span>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      )}

      {/* STEP 3: PROPERTY */}
      {step === 2 && (
        <section className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 sm:p-8 space-y-5">
          {pathway !== 'GUEST' && clientProperties.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="pi-h3 text-[#142F38]">
                  Authorised Portfolio Properties ({activeClient?.tradingName})
                </h2>
                <button
                  type="button"
                  onClick={() => setUseNewPropertyForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#135B60] hover:underline cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {useNewPropertyForm ? 'Select Existing Property' : 'Onboard New Property'}
                </button>
              </div>

              {!useNewPropertyForm && (
                <div className="space-y-2">
                  {clientProperties.map((prop) => {
                    const isSingleSelected = selectedPropertyId === prop.id;
                    const isBulkChecked = bulkPropertyIds.includes(prop.id);
                    return (
                      <div
                        key={prop.id}
                        className={`p-4 rounded-[3px] border transition-colors flex items-center justify-between gap-4 ${
                          isSingleSelected || isBulkChecked
                            ? 'border-[#147B79] bg-[#E9EFEC]/60'
                            : 'border-[#DCE5DF] hover:border-[#147B79]'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#142F38]">
                            {prop.lotOrUnit ? `${prop.lotOrUnit}, ` : ''}
                            {prop.addressLine1}
                          </p>
                          <p className="text-xs text-[#4A6067] mt-0.5">
                            {prop.suburb} WA {prop.postcode} · {prop.sector}
                            {prop.keyReference ? ` · Key ${prop.keyReference}` : ''}
                          </p>
                        </div>

                        {pathway === 'AGENCY' ? (
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#142F38] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isBulkChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setBulkPropertyIds((prev) => [...prev, prop.id]);
                                  setSelectedPropertyId(prop.id);
                                } else {
                                  setBulkPropertyIds((prev) => prev.filter((id) => id !== prop.id));
                                }
                              }}
                              className="w-4 h-4 accent-[#086E71]"
                            />
                            Include in order
                          </label>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedPropertyId(prop.id)}
                            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                              isSingleSelected
                                ? 'bg-[#086E71] text-white border-[#086E71]'
                                : 'bg-white text-[#142F38] border-[#DCE5DF] hover:border-[#147B79]'
                            }`}
                          >
                            {isSingleSelected ? 'Selected' : 'Select'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {(pathway === 'GUEST' || useNewPropertyForm || clientProperties.length === 0) && (
            <div className="space-y-4">
              <h2 className="pi-h3 text-[#142F38]">Enter Property Address</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="prop-address" className="block text-sm font-semibold text-[#142F38]">
                    Street Address
                  </label>
                  <input
                    id="prop-address"
                    type="text"
                    value={addressLine1}
                    onChange={(e) => setAddressLine1(e.target.value)}
                    placeholder="e.g. 42 St Georges Terrace"
                    className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="prop-suburb" className="block text-sm font-semibold text-[#142F38]">
                    Suburb
                  </label>
                  <input
                    id="prop-suburb"
                    type="text"
                    value={suburb}
                    onChange={(e) => setSuburb(e.target.value)}
                    placeholder="e.g. Subiaco"
                    className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="prop-state" className="block text-sm font-semibold text-[#142F38]">
                      State
                    </label>
                    <input
                      id="prop-state"
                      type="text"
                      value="WA"
                      readOnly
                      className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] bg-[#F5F3EE] px-3 py-2.5 text-sm text-[#4A6067]"
                    />
                  </div>
                  <div>
                    <label htmlFor="prop-postcode" className="block text-sm font-semibold text-[#142F38]">
                      Postcode
                    </label>
                    <input
                      id="prop-postcode"
                      type="text"
                      value={postcode}
                      onChange={(e) => setPostcode(e.target.value)}
                      placeholder="6008"
                      className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm font-mono text-[#142F38] bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Property Details */}
          <div className="pt-5 border-t border-[#DCE5DF] space-y-4">
            <h2 className="text-lg font-semibold text-[#142F38]">Property Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="prop-beds" className="block text-sm font-semibold text-[#142F38]">
                  Bedrooms
                </label>
                <input
                  id="prop-beds"
                  type="number"
                  min={0}
                  max={30}
                  value={bedrooms}
                  onChange={(e) => setBedrooms(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm font-mono text-[#142F38] bg-white"
                />
              </div>
              <div>
                <label htmlFor="prop-baths" className="block text-sm font-semibold text-[#142F38]">
                  Bathrooms
                </label>
                <input
                  id="prop-baths"
                  type="number"
                  min={0}
                  max={30}
                  value={bathrooms}
                  onChange={(e) => setBathrooms(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm font-mono text-[#142F38] bg-white"
                />
              </div>
              <div>
                <label htmlFor="prop-parking" className="block text-sm font-semibold text-[#142F38]">
                  Parking
                </label>
                <input
                  id="prop-parking"
                  type="number"
                  min={0}
                  max={30}
                  value={parking}
                  onChange={(e) => setParking(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm font-mono text-[#142F38] bg-white"
                />
              </div>
            </div>
            <div>
              <label htmlFor="prop-notes" className="block text-sm font-semibold text-[#142F38]">
                Property Notes (optional)
              </label>
              <textarea
                id="prop-notes"
                rows={3}
                value={propertyNotes}
                onChange={(e) => setPropertyNotes(e.target.value)}
                placeholder="Any property notes for the inspector (e.g. pets on site, security alarm, shed or pool access)."
                className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
              />
            </div>
          </div>

          {/* Access Details */}
          <div className="pt-5 border-t border-[#DCE5DF] space-y-4">
            <h2 className="text-lg font-semibold text-[#142F38]">Access Details</h2>
            <div>
              <span className="block text-sm font-semibold text-[#142F38] mb-2">
                Type of Access
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { key: 'KEY_SAFE', label: 'On-Site Key Safe' },
                    { key: 'COLLECT_OFFICE', label: 'Collect from Office' },
                    { key: 'COLLECT_OWNER', label: 'Collect from Owner' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setAccessType(opt.key)}
                    className={`px-4 py-2.5 text-sm font-semibold rounded-lg border transition-colors min-h-[44px] cursor-pointer ${
                      accessType === opt.key
                        ? 'bg-[#086E71] text-white border-[#086E71]'
                        : 'bg-white text-[#142F38] border-[#DCE5DF] hover:border-[#147B79]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {accessType === 'KEY_SAFE' ? (
              <div>
                <label
                  htmlFor="access-keysafe-code"
                  className="block text-sm font-semibold text-[#142F38]"
                >
                  Key Safe Code
                </label>
                <input
                  id="access-keysafe-code"
                  type="text"
                  value={keySafeCode}
                  onChange={(e) => setKeySafeCode(e.target.value)}
                  placeholder="Enter key safe code (e.g. 4821)"
                  className="mt-1.5 w-full sm:w-72 rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm font-mono text-[#142F38] bg-white"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="access-contact-name"
                    className="block text-sm font-semibold text-[#142F38]"
                  >
                    Contact Name
                  </label>
                  <input
                    id="access-contact-name"
                    type="text"
                    value={accessContactName}
                    onChange={(e) => setAccessContactName(e.target.value)}
                    placeholder="Full name of key holder"
                    className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="access-contact-phone"
                    className="block text-sm font-semibold text-[#142F38]"
                  >
                    Contact Number
                  </label>
                  <input
                    id="access-contact-phone"
                    type="tel"
                    value={accessContactPhone}
                    onChange={(e) => setAccessContactPhone(e.target.value)}
                    placeholder="+61 412 000 000"
                    className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="access-collect-address"
                    className="block text-sm font-semibold text-[#142F38]"
                  >
                    Address
                  </label>
                  <input
                    id="access-collect-address"
                    type="text"
                    value={accessCollectAddress}
                    onChange={(e) => setAccessCollectAddress(e.target.value)}
                    placeholder="Street address for key collection"
                    className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* STEP 4: YOUR DETAILS */}
      {step === 3 && (
        <section className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cust-name" className="block text-sm font-semibold text-[#142F38]">
                Contact Full Name
              </label>
              <input
                id="cust-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
              />
            </div>
            <div>
              <label htmlFor="cust-phone" className="block text-sm font-semibold text-[#142F38]">
                Australian Phone
              </label>
              <input
                id="cust-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+61 412 000 000"
                className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="cust-email" className="block text-sm font-semibold text-[#142F38]">
                Email Address
              </label>
              <input
                id="cust-email"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
              />
            </div>
          </div>

          {/* Service-specific questions (omitting bedrooms & furnished which are handled in Property Details) */}
          {selectedService &&
            selectedService.requirements.some(
              (q) => q.id !== 'bedrooms' && q.id !== 'furnished'
            ) && (
              <div className="pt-5 border-t border-[#DCE5DF] space-y-4">
                <h2 className="text-base font-semibold text-[#142F38]">Service Scope Questions</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedService.requirements
                    .filter((q) => q.id !== 'bedrooms' && q.id !== 'furnished')
                    .map((q) => (
                      <div key={q.id} className={q.id === 'occupancy' ? 'sm:col-span-2 space-y-4' : ''}>
                        <div>
                          <label htmlFor={`q-${q.id}`} className="block text-sm font-semibold text-[#142F38]">
                            {q.label}
                          </label>
                          {q.type === 'select' && q.options ? (
                            <select
                              id={`q-${q.id}`}
                              value={String(serviceAnswers[q.id] || q.options[0])}
                              onChange={(e) => {
                                const val = e.target.value;
                                setServiceAnswers((prev) => ({ ...prev, [q.id]: val }));
                                if (q.id === 'occupancy') {
                                  if (val === 'Tenant Occupied' && tenantCount < 1) {
                                    handleTenantCountChange(1);
                                  } else if (val === 'Owner Occupied') {
                                    handleTenantCountChange(0);
                                  }
                                }
                              }}
                              className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
                            >
                              {q.options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt === 'Tenant Occupied' ? 'Tenanted (Tenant Occupied)' : opt}
                                </option>
                              ))}
                            </select>
                          ) : q.type === 'boolean' ? (
                            <select
                              id={`q-${q.id}`}
                              value={String(serviceAnswers[q.id] ?? 'false')}
                              onChange={(e) =>
                                setServiceAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: e.target.value === 'true',
                                }))
                              }
                              className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
                            >
                              <option value="false">No</option>
                              <option value="true">Yes</option>
                            </select>
                          ) : (
                            <input
                              id={`q-${q.id}`}
                              type={q.type === 'number' ? 'number' : 'text'}
                              value={String(serviceAnswers[q.id] || '')}
                              onChange={(e) =>
                                setServiceAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: q.type === 'number' ? Number(e.target.value) : e.target.value,
                                }))
                              }
                              className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
                            />
                          )}
                        </div>

                        {/* Dynamic Occupancy Subfields */}
                        {q.id === 'occupancy' &&
                          (String(serviceAnswers['occupancy'] || 'Vacant') === 'Tenant Occupied' ||
                            String(serviceAnswers['occupancy'] || 'Vacant') === 'Vacant') && (
                            <div className="p-4 rounded-[3px] bg-[#F5F3EE] border border-[#DCE5DF] space-y-4">
                              {String(serviceAnswers['occupancy'] || 'Vacant') === 'Tenant Occupied' ? (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                  <div>
                                    <label
                                      htmlFor="lease-start-date"
                                      className="block text-sm font-semibold text-[#142F38]"
                                    >
                                      Lease Start Date
                                    </label>
                                    <input
                                      id="lease-start-date"
                                      type="date"
                                      value={leaseStartDate}
                                      onChange={(e) => setLeaseStartDate(e.target.value)}
                                      className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2.5 text-sm text-[#142F38]"
                                    />
                                  </div>
                                  <div>
                                    <label
                                      htmlFor="lease-end-date"
                                      className="block text-sm font-semibold text-[#142F38]"
                                    >
                                      Lease End Date
                                    </label>
                                    <input
                                      id="lease-end-date"
                                      type="date"
                                      value={leaseEndDate}
                                      onChange={(e) => setLeaseEndDate(e.target.value)}
                                      className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2.5 text-sm text-[#142F38]"
                                    />
                                  </div>
                                  <div>
                                    <label
                                      htmlFor="tenant-count-select"
                                      className="block text-sm font-semibold text-[#142F38]"
                                    >
                                      Number of Tenants
                                    </label>
                                    <select
                                      id="tenant-count-select"
                                      value={tenantCount < 1 ? 1 : tenantCount}
                                      onChange={(e) =>
                                        handleTenantCountChange(Number(e.target.value))
                                      }
                                      className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2.5 text-sm text-[#142F38]"
                                    >
                                      {[1, 2, 3, 4, 5, 6].map((n) => (
                                        <option key={n} value={n}>
                                          {n} {n === 1 ? 'Tenant' : 'Tenants'}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                  <div>
                                    <label
                                      htmlFor="proposed-tenancy-start"
                                      className="block text-sm font-semibold text-[#142F38]"
                                    >
                                      Proposed Start Date of Tenancy
                                    </label>
                                    <input
                                      id="proposed-tenancy-start"
                                      type="date"
                                      value={proposedTenancyStartDate}
                                      onChange={(e) => setProposedTenancyStartDate(e.target.value)}
                                      className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2.5 text-sm text-[#142F38]"
                                    />
                                  </div>
                                  <div>
                                    <label
                                      htmlFor="vacant-tenant-count-select"
                                      className="block text-sm font-semibold text-[#142F38]"
                                    >
                                      Number of Tenants
                                    </label>
                                    <select
                                      id="vacant-tenant-count-select"
                                      value={tenantCount}
                                      onChange={(e) =>
                                        handleTenantCountChange(Number(e.target.value))
                                      }
                                      className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2.5 text-sm text-[#142F38]"
                                    >
                                      <option value={0}>0 (No incoming tenants)</option>
                                      {[1, 2, 3, 4, 5, 6].map((n) => (
                                        <option key={n} value={n}>
                                          {n} {n === 1 ? 'Tenant' : 'Tenants'}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              )}

                              {tenantCount > 0 && (
                                <div className="space-y-3 pt-2 border-t border-[#DCE5DF]">
                                  {tenants.slice(0, tenantCount).map((tenant, idx) => (
                                    <div
                                      key={idx}
                                      className="p-3.5 rounded-[3px] bg-white border border-[#DCE5DF] space-y-3"
                                    >
                                      <p className="text-xs font-semibold text-[#142F38]">
                                        Tenant {idx + 1} Details
                                      </p>
                                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                          <label
                                            htmlFor={`tenant-name-${idx}`}
                                            className="block text-xs font-semibold text-[#4A6067]"
                                          >
                                            Full Name
                                          </label>
                                          <input
                                            id={`tenant-name-${idx}`}
                                            type="text"
                                            value={tenant.fullName}
                                            onChange={(e) =>
                                              updateTenantField(idx, 'fullName', e.target.value)
                                            }
                                            placeholder="Full name"
                                            className="mt-1 w-full rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm text-[#142F38]"
                                          />
                                        </div>
                                        <div>
                                          <label
                                            htmlFor={`tenant-email-${idx}`}
                                            className="block text-xs font-semibold text-[#4A6067]"
                                          >
                                            Email Address
                                          </label>
                                          <input
                                            id={`tenant-email-${idx}`}
                                            type="email"
                                            value={tenant.email}
                                            onChange={(e) =>
                                              updateTenantField(idx, 'email', e.target.value)
                                            }
                                            placeholder="tenant@example.com"
                                            className="mt-1 w-full rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm text-[#142F38]"
                                          />
                                        </div>
                                        <div>
                                          <label
                                            htmlFor={`tenant-phone-${idx}`}
                                            className="block text-xs font-semibold text-[#4A6067]"
                                          >
                                            Phone Number
                                          </label>
                                          <input
                                            id={`tenant-phone-${idx}`}
                                            type="tel"
                                            value={tenant.phone}
                                            onChange={(e) =>
                                              updateTenantField(idx, 'phone', e.target.value)
                                            }
                                            placeholder="+61 412 000 000"
                                            className="mt-1 w-full rounded-lg border border-[#DCE5DF] px-3 py-2 text-sm text-[#142F38]"
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                      </div>
                    ))}
                </div>
              </div>
            )}

          {/* Authority & Legal Terms */}
          <div className="pt-5 border-t border-[#DCE5DF] space-y-4">
            <div>
              <label htmlFor="authority-select" className="block text-sm font-semibold text-[#142F38]">
                Your Authority to Arrange Property Access
              </label>
              <select
                id="authority-select"
                value={authorityToArrange}
                onChange={(e) => setAuthorityToArrange(e.target.value as AuthorityRole)}
                className="mt-1.5 w-full rounded-lg border border-[#DCE5DF] px-3 py-2.5 text-sm text-[#142F38] bg-white"
              >
                <option value="OWNER">Property Owner / Lessor</option>
                <option value="MANAGING_AGENT">Licensed Managing Agent (WA)</option>
                <option value="STRATA_MANAGER">Strata Manager / Council Representative</option>
                <option value="AUTHORISED_REPRESENTATIVE">Authorised Representative</option>
              </select>
            </div>

            {/* Statutory Notice & Legal Terms */}
            <div className="p-4 rounded-[3px] bg-[#F5F3EE] border border-[#DCE5DF] space-y-3 text-xs text-[#4A6067]">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={statutoryNoticeAcknowledged}
                  onChange={(e) => setStatutoryNoticeAcknowledged(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#086E71]"
                />
                <span>
                  I confirm I hold valid authority to arrange this service and acknowledge that a
                  ProInspect appointment confirmation does <strong className="text-[#142F38]">not</strong> constitute statutory
                  notice of entry under the Residential Tenancies Act 1987 (WA).
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#086E71]"
                />
                <span>
                  I accept the ProInspect Terms of Service (<span className="font-mono text-[#142F38]">PI-TERMS-2026.1</span>)
                  and cancellation policy (free changes &gt;24 hours before appointment; 50% fee within 24 hours).
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyAccepted}
                  onChange={(e) => setPrivacyAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#086E71]"
                />
                <span>
                  I acknowledge the ProInspect Australian Privacy Policy (<span className="font-mono text-[#142F38]">PI-PRIVACY-2026.1</span>)
                  under the Privacy Act 1988 (Cth).
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer pt-2 border-t border-[#DCE5DF]">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#086E71]"
                />
                <span>
                  Optional: Send seasonal WA property maintenance reminders (kept separate from transactional booking notices).
                </span>
              </label>
            </div>
          </div>
        </section>
      )}

      {/* STEP 5: APPOINTMENT */}
      {step === 4 && (
        <section className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="pi-h3 text-[#142F38]">
                Select Your Appointment Time
              </h2>
              <p className="text-xs text-[#4A6067] mt-1">
                {selectedDatePerth
                  ? 'Step 2 of 2 · Choose an available Perth appointment time (AWST).'
                  : 'Step 1 of 2 · Choose an available date to view appointment times (AWST).'}
              </p>
            </div>
            {holdInfo && (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#142F38] bg-[#E9EFEC] border border-[#147B79]/30 px-3 py-1.5 rounded-[3px]">
                <Clock className="w-3.5 h-3.5 text-[#147B79]" />
                <span>Temporary hold active (10 min lock)</span>
              </div>
            )}
          </div>

          {pathway === 'AGENCY' && (
            <div className="p-4 rounded-[3px] bg-[#F5F3EE] border border-[#DCE5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#142F38]">Recurring Inspection Schedule</p>
                <p className="text-xs text-[#4A6067]">
                  Optionally establish a recurring operational plan after this booking.
                </p>
              </div>
              <select
                aria-label="Recurring frequency"
                value={recurringFrequency}
                onChange={(e) =>
                  setRecurringFrequency(e.target.value as typeof recurringFrequency)
                }
                className="rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm text-[#142F38]"
              >
                <option value="NONE">One-off appointment</option>
                <option value="QUARTERLY">Quarterly (every 3 months)</option>
                <option value="BIANNUAL">Bi-annual (every 6 months)</option>
                <option value="ANNUAL">Annual</option>
              </select>
            </div>
          )}

          {calendarChecked && (
            <div className="p-3.5 rounded-[3px] bg-[#F5F3EE] border border-[#DCE5DF] flex items-center justify-between gap-3 text-xs text-[#4A6067]">
              <span className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#147B79] shrink-0" />
                Checked availability against the ProInspect Google Calendar ({calendarEvents.length}{' '}
                scheduled event{calendarEvents.length === 1 ? '' : 's'} checked)
              </span>
            </div>
          )}

          {!selectedDatePerth ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {slotGroupedByDate.map(([dateYmd, daySlots]) => {
                const availableCount = daySlots.filter(
                  (s) => !s.isBlocked && s.capacityAvailable > 0 && !hasGoogleCalendarConflict(s)
                ).length;
                const formattedDate = new Intl.DateTimeFormat('en-AU', {
                  timeZone: 'Australia/Perth',
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                }).format(new Date(`${dateYmd}T09:00:00+08:00`));

                return (
                  <button
                    key={dateYmd}
                    type="button"
                    disabled={availableCount === 0}
                    onClick={() => {
                      setError(null);
                      if (selectedSlotId) {
                        const existingSlot = slots.find((s) => s.id === selectedSlotId);
                        if (existingSlot && existingSlot.slotDatePerth !== dateYmd) {
                          setSelectedSlotId('');
                          setHoldInfo(null);
                        }
                      }
                      setSelectedDatePerth(dateYmd);
                    }}
                    className={`p-4 rounded-[3px] border text-left transition-colors flex flex-col justify-between gap-3 min-h-[104px] ${
                      availableCount === 0
                        ? 'border-[#DCE5DF] bg-[#F5F3EE] text-[#4A6067]/60 cursor-not-allowed'
                        : 'border-[#DCE5DF] bg-white hover:border-[#147B79] hover:bg-[#E9EFEC]/50 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#142F38]">{formattedDate}</p>
                        <p className="text-xs font-mono text-[#4A6067] mt-0.5">{dateYmd}</p>
                      </div>
                      <Calendar className="w-4 h-4 text-[#147B79] shrink-0 mt-0.5" />
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#DCE5DF] text-xs">
                      <span
                        className={`font-semibold tabular-nums ${
                          availableCount > 0 ? 'text-[#135B60]' : 'text-[#4A6067]/60'
                        }`}
                      >
                        {availableCount === 0
                          ? 'No appointments available'
                          : `${availableCount} appointment${availableCount === 1 ? '' : 's'} available`}
                      </span>
                      {availableCount > 0 && <ArrowRight className="w-3.5 h-3.5 text-[#135B60]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE5DF]">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#142F38]">
                  <Calendar className="w-4 h-4 text-[#147B79]" />
                  <span>
                    {new Intl.DateTimeFormat('en-AU', {
                      timeZone: 'Australia/Perth',
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    }).format(new Date(`${selectedDatePerth}T09:00:00+08:00`))}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSelectedDatePerth(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#142F38] bg-white border border-[#DCE5DF] hover:border-[#147B79] hover:bg-[#E9EFEC] rounded-lg self-start transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#147B79]" />
                  Change Date
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(slotGroupedByDate.find(([d]) => d === selectedDatePerth)?.[1] || []).map(
                  (slot) => {
                    const isSelected = selectedSlotId === slot.id;
                    const calBusy = hasGoogleCalendarConflict(slot);
                    const disabled = slot.capacityAvailable < 1 || slot.isBlocked || calBusy;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSelectSlot(slot.id)}
                        className={`p-3 rounded-lg border text-left transition-colors min-h-[56px] ${
                          isSelected
                            ? 'border-[#086E71] bg-[#086E71] text-white'
                            : disabled
                            ? 'border-[#DCE5DF] bg-[#F5F3EE] text-[#4A6067]/60 cursor-not-allowed'
                            : 'border-[#DCE5DF] bg-white text-[#142F38] hover:border-[#147B79] hover:bg-[#E9EFEC]/50 cursor-pointer'
                        }`}
                      >
                        <div className="text-xs font-mono font-semibold tabular-nums">
                          {new Intl.DateTimeFormat('en-AU', {
                            timeZone: 'Australia/Perth',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          }).format(new Date(slot.startTimeUtc))}
                        </div>
                        <div
                          className={`text-xs mt-1 tabular-nums ${
                            isSelected ? 'text-[#E9EFEC]' : 'text-[#4A6067]'
                          }`}
                        >
                          {calBusy
                            ? 'Busy on Google Calendar'
                            : disabled
                            ? 'Full / Blocked'
                            : `${slot.capacityAvailable} slot${slot.capacityAvailable > 1 ? 's' : ''} left`}
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* STEP 6: REVIEW AND PAYMENT */}
      {step === 5 && selectedService && (
        <section className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 sm:p-8 space-y-6">
          <h2 className="pi-h3 text-[#142F38]">Review Booking &amp; Payment</h2>

          <div className="divide-y divide-[#DCE5DF] border border-[#DCE5DF] rounded-[3px] overflow-hidden text-sm">
            <div className="p-4 flex justify-between gap-4 bg-[#F5F3EE]">
              <span className="text-[#4A6067]">Service</span>
              <span className="font-semibold text-[#142F38] text-right">
                {selectedService.name} ({selectedService.code})
              </span>
            </div>
            <div className="p-4 flex justify-between gap-4">
              <span className="text-[#4A6067]">Property</span>
              <span className="font-medium text-[#142F38] text-right">
                {pathway === 'AGENCY' && !useNewPropertyForm && bulkPropertyIds.length > 1
                  ? `${bulkPropertyIds.length} selected portfolio properties`
                  : !useNewPropertyForm && selectedPropertyId
                  ? (() => {
                      const p = clientProperties.find((x) => x.id === selectedPropertyId);
                      return p ? `${p.addressLine1}, ${p.suburb} WA ${p.postcode}` : addressLine1;
                    })()
                  : `${addressLine1}, ${suburb} WA ${postcode}`}
              </span>
            </div>
            <div className="p-4 flex justify-between gap-4">
              <span className="text-[#4A6067]">Appointment (Perth AWST)</span>
              <span className="font-medium text-[#142F38] text-right font-mono text-xs sm:text-sm tabular-nums">
                {selectedService.requiresQuote
                  ? 'Scheduled after quotation acceptance'
                  : (() => {
                      const s = slots.find((x) => x.id === selectedSlotId);
                      return s ? formatPerthTimeRange(s.startTimeUtc, s.endTimeUtc) : 'Selected';
                    })()}
              </span>
            </div>
            <div className="p-4 flex justify-between gap-4">
              <span className="text-[#4A6067]">Ordering Contact</span>
              <span className="font-medium text-[#142F38] text-right">
                {customerName} ({customerEmail})
              </span>
            </div>
            {pathway === 'AGENCY' && (
              <div className="p-4 flex justify-between gap-4">
                <span className="text-[#4A6067]">Legal Payer &amp; Invoice Recipient</span>
                <span className="font-medium text-[#142F38] text-right">
                  {invoiceRecipientName || activeClient?.legalName} ·{' '}
                  {invoiceRecipientEmail || activeClient?.billingEmail}
                </span>
              </div>
            )}
          </div>

          {/* Commercial / Payment Choice */}
          {!selectedService.requiresQuote && (
            <div className="p-4 rounded-[3px] bg-[#F5F3EE] border border-[#DCE5DF] space-y-3">
              <p className="text-sm font-semibold text-[#142F38]">Payment Method</p>

              {entitlementCheck?.eligibleForIncluded && (
                <label className="flex items-center justify-between p-3.5 rounded-[3px] bg-white border border-[#147B79] cursor-pointer">
                  <span className="text-sm font-semibold text-[#142F38]">
                    Use Included Subscription Entitlement ($0.00 AUD)
                  </span>
                  <input
                    type="radio"
                    name="paymentChoice"
                    checked={paymentMethodChoice === 'SUBSCRIPTION_ENTITLEMENT'}
                    onChange={() => setPaymentMethodChoice('SUBSCRIPTION_ENTITLEMENT')}
                    className="accent-[#086E71]"
                  />
                </label>
              )}

              {pathway === 'AGENCY' && activeClient?.accountTermsApproved && (
                <label className="flex items-center justify-between p-3.5 rounded-[3px] bg-white border border-[#DCE5DF] cursor-pointer">
                  <span className="text-sm font-semibold text-[#142F38]">
                    Invoice on Approved {activeClient.accountTermsDays}-Day Account Terms
                  </span>
                  <input
                    type="radio"
                    name="paymentChoice"
                    checked={paymentMethodChoice === 'ACCOUNT_TERMS'}
                    onChange={() => setPaymentMethodChoice('ACCOUNT_TERMS')}
                    className="accent-[#086E71]"
                  />
                </label>
              )}

              {!entitlementCheck?.eligibleForIncluded && (
                <label className="flex items-center justify-between p-3.5 rounded-[3px] bg-white border border-[#DCE5DF] cursor-pointer">
                  <span className="text-sm font-semibold text-[#142F38]">
                    Pay Securely via Stripe Checkout (AUD inc. GST)
                  </span>
                  <input
                    type="radio"
                    name="paymentChoice"
                    checked={paymentMethodChoice === 'STRIPE_CHECKOUT'}
                    onChange={() => setPaymentMethodChoice('STRIPE_CHECKOUT')}
                    className="accent-[#086E71]"
                  />
                </label>
              )}

              <div className="pt-3 border-t border-[#DCE5DF] flex items-center justify-between text-sm">
                <span className="text-[#4A6067]">Total Payable (AUD, inc. 10% GST)</span>
                <span className="text-xl font-bold font-mono text-[#142F38] tabular-nums">
                  {paymentMethodChoice === 'SUBSCRIPTION_ENTITLEMENT'
                    ? '$0.00'
                    : selectedPrice
                    ? formatAudCents(
                        selectedPrice.totalAmountCents *
                          (pathway === 'AGENCY' && bulkPropertyIds.length > 1
                            ? bulkPropertyIds.length
                            : 1)
                      )
                    : '$0.00'}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-[#4A6067]">
            <Lock className="w-4 h-4 text-[#147B79] shrink-0" />
            <span>
              Payments are processed by Stripe on the server. Final booking confirmation is issued
              only after verified payment settlement, account-terms approval, or subscription validation.
            </span>
          </div>
        </section>
      )}

      {/* STEP 7: CONFIRMATION */}
      {step === 6 && confirmedBookings.length > 0 && (
        <section className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 sm:p-8 space-y-6">
          {confirmedBookings.map((bkg) => (
            <div key={bkg.id} className="space-y-5">
              <div className="flex items-start gap-3 pb-4 border-b border-[#DCE5DF]">
                <CheckCircle2 className="w-7 h-7 text-[#147B79] shrink-0 mt-0.5" />
                <div>
                  <p className="pi-eyebrow text-[#147B79]">
                    Booking Reference · {bkg.bookingReference}
                  </p>
                  <h2 className="pi-h2 text-[#142F38] mt-1">
                    {bkg.bookingStatus === 'AWAITING_QUOTE'
                      ? 'Quotation Request Recorded'
                      : 'Booking Confirmed & Work Order Issued'}
                  </h2>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-[#4A6067]">Service</dt>
                  <dd className="font-semibold text-[#142F38] mt-0.5">{bkg.serviceName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#4A6067]">Property Address</dt>
                  <dd className="font-medium text-[#142F38] mt-0.5">{bkg.propertyAddress}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#4A6067]">Appointment Time (Perth)</dt>
                  <dd className="font-mono text-[#142F38] mt-0.5 tabular-nums">
                    {formatPerthTimeRange(bkg.scheduledStartUtc, bkg.scheduledEndUtc)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#4A6067]">Customer Name</dt>
                  <dd className="font-medium text-[#142F38] mt-0.5">{bkg.customerName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#4A6067]">Confirmation &amp; Scheduling Status</dt>
                  <dd className="font-mono text-[#142F38] mt-0.5">
                    {bkg.bookingStatus} / {bkg.schedulingStatus}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#4A6067]">Payment &amp; Work Order Status</dt>
                  <dd className="font-mono text-[#142F38] mt-0.5">
                    {bkg.paymentStatus} ·{' '}
                    {bkg.workOrderNumber ? `${bkg.workOrderNumber} (${bkg.workOrderStatus})` : 'Pending'}
                  </dd>
                </div>
              </dl>

              <div className="p-4 rounded-[3px] bg-[#F5F3EE] border border-[#DCE5DF] text-sm text-[#4A6067]">
                <p className="font-semibold text-[#142F38]">Preparation Instructions</p>
                <p className="mt-1 text-xs leading-relaxed">{bkg.preparationNotes}</p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onRequestSendGmailDraft(
                      buildBookingConfirmationDraft(bkg, {
                        guestManagementLink: guestManagementToken ? guestLink : null,
                      })
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg transition-colors cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                  {bkg.bookingStatus === 'AWAITING_QUOTE'
                    ? 'Send Quotation Confirmation via Gmail'
                    : 'Send Confirmation via Gmail'}
                </button>
                {bkg.scheduledStartUtc && bkg.scheduledEndUtc && (
                  <button
                    type="button"
                    onClick={() => onRequestCalendarSync(buildBookingCalendarDraft(bkg, 'CREATE'))}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#142F38] bg-[#E9EFEC] border border-[#DCE5DF] hover:border-[#147B79] rounded-lg transition-colors cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 text-[#147B79]" />
                    Add to Google Calendar
                  </button>
                )}
                {sheetsConfig && (
                  <button
                    type="button"
                    onClick={() =>
                      onRequestSheetsSync(
                        buildSingleBookingSheetsDraft(bkg, sheetsConfig, {
                          guestToken: guestManagementToken,
                        })
                      )
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#142F38] bg-white border border-[#DCE5DF] hover:border-[#147B79] rounded-lg transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#147B79]" />
                    Save to Google Sheet
                  </button>
                )}
              </div>
            </div>
          ))}

          {guestManagementToken && (
            <div className="p-4 rounded-[3px] bg-[#E9EFEC] border border-[#147B79]/30 space-y-3">
              <p className="text-sm font-semibold text-[#142F38]">
                Restricted Guest Management Link (expires in 30 days)
              </p>
              <p className="text-xs text-[#4A6067]">
                Save this single-purpose link to reschedule, cancel, view receipts, or download
                issued reports without creating a portal account.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  aria-label="Guest management link"
                  value={guestLink}
                  className="flex-1 rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-xs font-mono text-[#142F38]"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(guestLink);
                    setCopiedLink(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-[#DCE5DF] hover:border-[#147B79] rounded-lg text-[#142F38] cursor-pointer"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-[#147B79]" /> : <Copy className="w-4 h-4 text-[#147B79]" />}
                  {copiedLink ? 'Copied' : 'Copy Link'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToManage(guestManagementToken)}
                  className="px-4 py-2 text-xs font-semibold bg-[#086E71] text-white rounded-lg hover:bg-[#102E35] transition-colors cursor-pointer"
                >
                  Open Management View
                </button>
              </div>
            </div>
          )}

          {pathway !== 'GUEST' && (
            <button
              type="button"
              onClick={onNavigateToPortal}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg transition-colors cursor-pointer"
            >
              View in ProInspect Customer Portal
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </section>
      )}

      {/* Navigation Footer Controls */}
      {step < 6 && (
        <div className="flex items-center justify-between gap-4 pt-2">
          <button
            type="button"
            disabled={step === 0 || submitting}
            onClick={() => {
              setError(null);
              if (step === 5 && selectedService?.requiresQuote) {
                setStep(3);
              } else {
                setStep((s) => Math.max(0, s - 1));
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#142F38] bg-white border border-[#DCE5DF] hover:border-[#147B79] hover:bg-[#E9EFEC] rounded-lg disabled:opacity-40 min-h-[44px] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          {step < 5 ? (
            <button
              type="button"
              disabled={step === 0 && !selectedServiceType}
              onClick={validateStepAndAdvance}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg disabled:opacity-40 min-h-[44px] transition-colors cursor-pointer"
            >
              Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitOrder}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg disabled:opacity-60 min-h-[44px] transition-colors cursor-pointer"
            >
              {submitting
                ? 'Processing...'
                : selectedService?.requiresQuote
                ? 'Submit Quotation Request'
                : paymentMethodChoice === 'STRIPE_CHECKOUT'
                ? 'Proceed to Stripe Checkout'
                : 'Confirm Booking'}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </main>
  );
}
