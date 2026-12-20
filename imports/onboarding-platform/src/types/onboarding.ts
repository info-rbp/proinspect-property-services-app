export type ClientType = 'LANDLORD' | 'AGENCY';

export type EngagementModel = 'OUTSOURCED_SUB' | 'CO_LIVING' | 'ON_DEMAND';

export type LifecycleStatus =
  | 'DRAFT'
  | 'EMAIL_VERIFIED'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED';

export type PropertyType = 'House' | 'Townhouse' | 'Apartment / Unit' | 'Villa';

export type FurnishingType = 'Unfurnished' | 'Fully Furnished' | 'Partially Furnished';

export interface OnboardingProperty {
  id: string;
  address: string;
  type: PropertyType;
  bedrooms: number;
  furnishing: FurnishingType;
  managedRooms: number;
}

export interface OnboardingFormData {
  accountId: string;
  fullName: string;
  mobile: string;
  email: string;
  emailVerified: boolean;
  acceptTerms: boolean;
  clientType: ClientType | null;
  orgName: string;
  orgAbn: string;
  teamEmails: string;
  engagement: EngagementModel | null;
  properties: OnboardingProperty[];
  notes: string;
}

export interface WorksheetConfig {
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  accountsTab: string;
  propertiesTab: string;
  appsScriptUrl: string;
  updatedAt?: string;
}

export type SheetSyncStatus = 'SYNCED' | 'NOT_CONFIGURED' | 'SYNC_ERROR';

export interface SubmissionPropertyRecord {
  propertyId: string;
  accountId: string;
  submissionRef: string;
  streetAddress: string;
  propertyType: string;
  bedrooms: number;
  furnishing: string;
  coLivingRooms: number;
  createdAt: string;
}

export interface SubmissionRecord {
  accountId: string;
  submissionRef: string;
  lifecycleStatus: LifecycleStatus;
  submittedAt: string;
  fullName: string;
  email: string;
  emailVerified: boolean;
  mobile: string;
  clientType: ClientType;
  agencyName: string;
  agencyAbn: string;
  teamMembers: string;
  engagementModel: EngagementModel;
  propertyCount: number;
  notes: string;
  termsAccepted: boolean;
  properties: SubmissionPropertyRecord[];
  sheetSyncStatus: SheetSyncStatus;
  sheetSyncMessage?: string;
}

export interface StepDefinition {
  id: number;
  title: string;
  subtitle: string;
}

export const ONBOARDING_STEPS: StepDefinition[] = [
  { id: 1, title: 'Get Started', subtitle: 'Contact details & terms' },
  { id: 2, title: 'Client Type', subtitle: 'Landlord, investor, or agency' },
  { id: 3, title: 'How We Work Together', subtitle: 'Select preferred arrangement' },
  { id: 4, title: 'Your Properties', subtitle: 'Add one or more properties' },
  { id: 5, title: 'Review & Submit', subtitle: 'Confirm details & submit' },
];

export interface EngagementOption {
  id: EngagementModel;
  badge: string;
  title: string;
  price: string;
  gst: string;
  desc: string;
}

export const ENGAGEMENT_OPTIONS: EngagementOption[] = [
  {
    id: 'OUTSOURCED_SUB',
    badge: 'Most Popular · Fixed-Fee',
    title: 'Outsourced Subscription',
    price: '$250 / property',
    gst: 'ex GST ($275 incl. GST) / month',
    desc: 'Comprehensive ongoing residential property support—including inspections, marketing, leasing, maintenance coordination, bond administration, and tenancy forms.',
  },
  {
    id: 'CO_LIVING',
    badge: 'Shared Investment Model',
    title: 'Co-Living Arrangement',
    price: '$250 / property + $50 / room',
    gst: 'ex GST ($275 + $55/room incl. GST) / month',
    desc: 'Establish and manage shared residential investment accommodation with individual room placement, resident administration, and household coordination.',
  },
  {
    id: 'ON_DEMAND',
    badge: 'Pay-As-You-Go',
    title: 'On-Demand Services',
    price: 'Per Service',
    gst: 'No monthly commitment',
    desc: 'Engage individual services from our 45-item Residential catalogue—such as Property Condition Reports, Routine Inspections, Open Homes, or Tenancy Forms—only when you need them.',
  },
];

export const ACCOUNTS_HEADERS = [
  'Account_ID',
  'Submission_Ref',
  'Lifecycle_Status',
  'Submitted_At',
  'Full_Name',
  'Email',
  'Email_Verified',
  'Mobile',
  'Client_Type',
  'Agency_Name',
  'Agency_ABN',
  'Team_Members',
  'Engagement_Model',
  'Property_Count',
  'Notes',
  'Terms_Accepted',
];

export const PROPERTIES_HEADERS = [
  'Property_ID',
  'Account_ID',
  'Submission_Ref',
  'Street_Address',
  'Property_Type',
  'Bedrooms',
  'Furnishing',
  'CoLiving_Rooms',
  'Created_At',
];

export function formatEngagementLabel(id: EngagementModel | string | null): string {
  const found = ENGAGEMENT_OPTIONS.find((opt) => opt.id === id);
  return found ? found.title : id || 'Not selected';
}

export function formatClientTypeLabel(type: ClientType | string | null): string {
  if (type === 'AGENCY') return 'Real Estate Agency';
  if (type === 'LANDLORD') return 'Private Landlord / Property Investor';
  return type || 'Not selected';
}
