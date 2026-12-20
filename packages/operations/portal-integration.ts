export interface PortalIntegrationInput {
  appEnv: string;
  rentalApplicationsEnabled: boolean;
  tenancyHandoverEnabled: boolean;
  coLivingOnboardingReady: boolean;
  guestBookingsEnabled: boolean;
  stripePaymentsEnabled: boolean;
  stripeTestMode: boolean;
  gcpProjectId?: string;
  gcsBucket?: string;
  cloudSqlConfigured: boolean;
  recaptchaConfigured: boolean;
  googleCalendarEnabled: boolean;
  emailProvider?: string;
}

export interface PortalIntegrationStatus {
  id: 'residential_applications' | 'onboarding_platform' | 'booking_portal' | 'shared_services';
  label: string;
  status: 'integrated' | 'partial' | 'config_required';
  capabilities: Array<{ name: string; ready: boolean; note: string }>;
}

export function evaluatePortalIntegrations(input: PortalIntegrationInput): {
  overall: 'ready_for_staging' | 'action_required';
  portals: PortalIntegrationStatus[];
  missingForStaging: string[];
} {
  const portals: PortalIntegrationStatus[] = [
    {
      id: 'residential_applications',
      label: 'Residential Application Portal',
      status: input.rentalApplicationsEnabled && input.tenancyHandoverEnabled ? 'integrated' : 'partial',
      capabilities: [
        {
          name: 'Applicant intake & encrypted records',
          ready: input.rentalApplicationsEnabled,
          note: input.rentalApplicationsEnabled ? 'Enabled on master database' : 'Set RENTAL_APPLICATIONS_ENABLED=true',
        },
        {
          name: 'Document uploads & private storage',
          ready: Boolean(input.gcsBucket) || input.appEnv === 'local',
          note: input.gcsBucket ? 'Cloud Storage bucket configured' : 'Configure GCS_DOCUMENTS_BUCKET for staging',
        },
        {
          name: 'Approved application to tenancy handover',
          ready: input.tenancyHandoverEnabled,
          note: input.tenancyHandoverEnabled ? 'Linked to Form 1AA & invitations' : 'Set RENTAL_TENANCY_HANDOVER_ENABLED=true',
        },
      ],
    },
    {
      id: 'onboarding_platform',
      label: 'Onboarding Platform',
      status: input.coLivingOnboardingReady ? 'integrated' : 'partial',
      capabilities: [
        {
          name: 'Customer, organisation & property onboarding',
          ready: true,
          note: 'Connected to shared identity and client entitlements',
        },
        {
          name: 'Co-living & tenancy migration workflows',
          ready: input.coLivingOnboardingReady,
          note: input.coLivingOnboardingReady ? 'Migrations and workflows active' : 'Apply co-living onboarding migration',
        },
        {
          name: 'Lease documentation & payment setup',
          ready: input.stripePaymentsEnabled || input.appEnv === 'local',
          note: input.stripePaymentsEnabled
            ? input.stripeTestMode
              ? 'Stripe test mode configured'
              : 'Stripe live mode configured'
            : 'Configure Stripe test-mode billing keys',
        },
      ],
    },
    {
      id: 'booking_portal',
      label: 'Booking Portal',
      status: input.guestBookingsEnabled && input.stripePaymentsEnabled ? 'integrated' : 'partial',
      capabilities: [
        {
          name: 'Guest & registered customer booking flow',
          ready: input.guestBookingsEnabled,
          note: input.guestBookingsEnabled ? 'Unified service catalogue & availability active' : 'Set GUEST_BOOKINGS_ENABLED=true',
        },
        {
          name: 'Stripe test-mode checkout & reconciliation',
          ready: input.stripePaymentsEnabled && input.stripeTestMode,
          note: input.stripePaymentsEnabled && input.stripeTestMode
            ? 'Safe test-mode Stripe payments active'
            : 'Verify STRIPE_SECRET_KEY uses test mode in staging',
        },
        {
          name: 'Google Calendar sync & work orders',
          ready: input.googleCalendarEnabled,
          note: input.googleCalendarEnabled ? 'Calendar sync enabled' : 'Optional: enable GOOGLE_CALENDAR_ENABLED',
        },
      ],
    },
    {
      id: 'shared_services',
      label: 'Google Cloud & Shared Infrastructure',
      status:
        input.cloudSqlConfigured && Boolean(input.gcsBucket) && input.recaptchaConfigured
          ? 'integrated'
          : 'config_required',
      capabilities: [
        {
          name: 'Cloud SQL PostgreSQL 17 connectivity',
          ready: input.cloudSqlConfigured,
          note: input.cloudSqlConfigured ? 'Connection configured' : 'Set CLOUD_SQL_CONNECTION_NAME or DATABASE_URL',
        },
        {
          name: 'Cloud Storage document buckets',
          ready: Boolean(input.gcsBucket),
          note: input.gcsBucket ? 'Bucket configured' : 'Set GCS_DOCUMENTS_BUCKET',
        },
        {
          name: 'reCAPTCHA Enterprise bot protection',
          ready: input.recaptchaConfigured,
          note: input.recaptchaConfigured ? 'Site key configured' : 'Set RECAPTCHA_ENTERPRISE_SITE_KEY',
        },
        {
          name: 'Transactional email notifications',
          ready: input.emailProvider === 'resend' || input.appEnv === 'local',
          note: input.emailProvider ? `Provider: ${input.emailProvider}` : 'Configure EMAIL_PROVIDER',
        },
      ],
    },
  ];

  const missingForStaging: string[] = [];
  if (!input.cloudSqlConfigured) missingForStaging.push('Cloud SQL PostgreSQL 17 connection (DATABASE_URL / CLOUD_SQL_CONNECTION_NAME)');
  if (!input.gcsBucket) missingForStaging.push('Cloud Storage bucket (GCS_DOCUMENTS_BUCKET)');
  if (!input.recaptchaConfigured) missingForStaging.push('reCAPTCHA Enterprise site key (RECAPTCHA_ENTERPRISE_SITE_KEY)');
  if (!input.stripePaymentsEnabled) missingForStaging.push('Stripe test-mode credentials (STRIPE_SECRET_KEY)');

  return {
    overall: missingForStaging.length === 0 ? 'ready_for_staging' : 'action_required',
    portals,
    missingForStaging,
  };
}
