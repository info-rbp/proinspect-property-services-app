import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { perthLocalToUtcIso } from '../shared/timezone.js';
import { encryptAccessInstructions } from './crypto.js';

let dbInstance: DatabaseSync | null = null;

function getFuturePerthDateYmd(daysAhead: number): string {
  const now = new Date();
  const target = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Australia/Perth',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(target);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '12';
  const d = parts.find((p) => p.type === 'day')?.value || '18';
  return `${y}-${m}-${d}`;
}

export function initDatabase(dbPath?: string): DatabaseSync {
  const resolvedPath =
    dbPath || process.env.PROINSPECT_DB_PATH || path.resolve(process.cwd(), 'data', 'proinspect.sqlite');

  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);
  const migrationSql = fs.readFileSync(
    path.resolve(process.cwd(), 'migrations', '0001_proinspect_bookings.sql'),
    'utf8'
  );
  db.exec(migrationSql);

  const isProduction = process.env.NODE_ENV === 'production';
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM services').get() as { cnt: number };
  if (countRow.cnt === 0 && !isProduction) {
    seedSyntheticWaCatalogAndFixtures(db);
  }
  if (!isProduction) {
    ensureConstructionServicesSeeded(db);
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS workspace_configs (
      config_key TEXT PRIMARY KEY,
      spreadsheet_id TEXT NOT NULL,
      spreadsheet_title TEXT NOT NULL,
      sheet_title TEXT NOT NULL,
      spreadsheet_url TEXT,
      updated_by TEXT,
      updated_at_utc TEXT NOT NULL
    )
  `);
  dbInstance = db;
  return db;
}

function ensureConstructionServicesSeeded(db: DatabaseSync): void {
  db.prepare(
    `INSERT OR IGNORE INTO service_categories (id, code, name, description, sort_order, is_active)
     VALUES (?, ?, ?, ?, ?, 1)`
  ).run(
    'cat_con',
    'CONSTRUCTION_SERVICES',
    'Construction Services',
    'Practical completion, builder defect and construction stage inspections across WA builds.',
    6
  );

  const constructionServices = [
    {
      id: 'svc_const_pci',
      code: 'PRO-CON-06-001',
      categoryId: 'cat_con',
      serviceGroup: 'Construction Services',
      name: 'Practical Completion Inspection (PCI)',
      shortSummary:
        'Independent pre-handover practical completion inspection identifying builder defects before final settlement.',
      scopeSummary:
        'Comprehensive walkthrough against WA residential and commercial building tolerances, NCC alignment, finishes, joinery, glazing and wet-area checks.',
      durationMinutes: 150,
      bufferMinutes: 30,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['RESIDENTIAL', 'COMMERCIAL', 'STRATA'],
      requirements: [
        { id: 'builderName', label: 'Registered builder name', type: 'text', required: true },
        { id: 'handoverDate', label: 'Scheduled handover / key date', type: 'text', required: true },
      ],
      deliverables: [
        'Practical Completion Defect Schedule with annotated photos (PDF)',
        'Builder rectification checklist for pre-handover sign-off',
      ],
      preparationNotes:
        'Confirm site access with your builder supervisor prior to the inspection window.',
      prices: [
        { id: 'prc_con_pci_res', sector: 'RESIDENTIAL', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 48000, gstClass: 'GST_TAXABLE', gst: 4800, total: 52800, status: 'APPROVED' },
        { id: 'prc_con_pci_com', sector: 'COMMERCIAL', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 65000, gstClass: 'GST_TAXABLE', gst: 6500, total: 71500, status: 'APPROVED' },
        { id: 'prc_con_pci_str', sector: 'STRATA', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 58000, gstClass: 'GST_TAXABLE', gst: 5800, total: 63800, status: 'APPROVED' },
      ],
    },
    {
      id: 'svc_const_defect',
      code: 'PRO-CON-06-002',
      categoryId: 'cat_con',
      serviceGroup: 'Construction Services',
      name: 'Construction Stage & Defect Inspection',
      shortSummary:
        'Stage-by-stage frame, lock-up or 120-day builder warranty defect inspection across active WA builds.',
      scopeSummary:
        'Targeted structural stage or post-handover defect liability period assessment with photographic defect register.',
      durationMinutes: 120,
      bufferMinutes: 30,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['RESIDENTIAL', 'COMMERCIAL', 'STRATA'],
      requirements: [
        {
          id: 'buildStage',
          label: 'Construction stage',
          type: 'select',
          required: true,
          options: ['Slab / Footings', 'Plate Height / Roof Frame', 'Lock-Up', 'Warranty / Defect Liability'],
        },
      ],
      deliverables: [
        'Construction Stage Quality & Defect Report (PDF)',
        'Photo-logged builder action summary',
      ],
      preparationNotes: 'White card and site PPE protocols apply on active construction sites.',
      prices: [
        { id: 'prc_con_def_res', sector: 'RESIDENTIAL', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 42000, gstClass: 'GST_TAXABLE', gst: 4200, total: 46200, status: 'APPROVED' },
        { id: 'prc_con_def_com', sector: 'COMMERCIAL', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 58000, gstClass: 'GST_TAXABLE', gst: 5800, total: 63800, status: 'APPROVED' },
        { id: 'prc_con_def_str', sector: 'STRATA', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 52000, gstClass: 'GST_TAXABLE', gst: 5200, total: 57200, status: 'APPROVED' },
      ],
    },
  ];

  const insertService = db.prepare(
    `INSERT OR IGNORE INTO services (
      id, code, category_id, service_group, name, short_summary, scope_summary,
      duration_minutes, buffer_minutes, requires_quote, direct_scheduling_allowed,
      eligible_sectors_json, requirements_json, deliverables_json, preparation_notes, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const insertPrice = db.prepare(
    `INSERT OR IGNORE INTO service_prices (
      id, service_id, sector, pricing_tier, charging_unit, base_amount_cents,
      gst_classification, gst_amount_cents, total_amount_cents, currency, approval_status, effective_from, effective_to
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'AUD', ?, ?, NULL)`
  );

  for (const s of constructionServices) {
    insertService.run(
      s.id,
      s.code,
      s.categoryId,
      s.serviceGroup,
      s.name,
      s.shortSummary,
      s.scopeSummary,
      s.durationMinutes,
      s.bufferMinutes,
      s.requiresQuote,
      s.directSchedulingAllowed,
      JSON.stringify(s.eligibleSectors),
      JSON.stringify(s.requirements),
      JSON.stringify(s.deliverables),
      s.preparationNotes
    );
    for (const p of s.prices) {
      insertPrice.run(
        p.id,
        s.id,
        p.sector,
        p.tier,
        p.unit,
        p.base,
        p.gstClass,
        p.gst,
        p.total,
        p.status,
        '2026-01-01T00:00:00.000Z'
      );
    }
  }
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    return initDatabase();
  }
  return dbInstance;
}

export function setDbForTests(db: DatabaseSync): void {
  dbInstance = db;
}

function seedSyntheticWaCatalogAndFixtures(db: DatabaseSync): void {
  const nowIso = new Date().toISOString();

  const categories = [
    ['cat_res', 'RESIDENTIAL_INSPECTIONS', 'Residential Inspections', 'Condition, routine, pre-vacate and exit inspections across WA residential homes.', 1],
    ['cat_com', 'COMMERCIAL_INSPECTIONS', 'Commercial Inspections', 'Commercial premises, industrial units and retail tenancy condition assessments.', 2],
    ['cat_str', 'STRATA_COMMON', 'Strata & Common Property', 'Common-area compliance, safety and maintenance inspections for WA strata schemes.', 3],
    ['cat_att', 'PROPERTY_ATTENDANCE', 'Property Attendance & Supervision', 'On-site contractor access, maintenance verification, handovers and meetings.', 4],
    ['cat_ops', 'DOCUMENTS_OPERATIONS', 'Documentation & Ongoing Operations', 'Key custody, reporting packages and ongoing property operational tasks.', 5],
  ] as const;

  const insertCat = db.prepare(
    `INSERT INTO service_categories (id, code, name, description, sort_order, is_active) VALUES (?, ?, ?, ?, ?, 1)`
  );
  for (const c of categories) {
    insertCat.run(...c);
  }

  const servicesData = [
    {
      id: 'svc_pcr',
      code: 'PRO-RES-01-001',
      categoryId: 'cat_res',
      serviceGroup: 'Residential Inspections',
      name: 'Property Condition Report',
      shortSummary: 'Comprehensive ingoing or baseline photographic condition report for residential tenancies.',
      scopeSummary:
        'Room-by-room structural, fixture, appliance, garden and perimeter photographic condition documentation compliant with WA tenancy standards.',
      durationMinutes: 120,
      bufferMinutes: 30,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['RESIDENTIAL'],
      requirements: [
        { id: 'bedrooms', label: 'Number of bedrooms', type: 'number', required: true },
        { id: 'furnished', label: 'Property furnished status', type: 'select', required: true, options: ['Unfurnished', 'Partly Furnished', 'Fully Furnished'] },
        { id: 'occupancy', label: 'Current occupancy', type: 'select', required: true, options: ['Vacant', 'Tenant Occupied', 'Owner Occupied'] },
      ],
      deliverables: [
        'Time-stamped high-resolution photographic condition report (PDF)',
        'Room-by-room itemised fixture & cleanliness schedule',
        'Signed inspector declaration stored in ProInspect Document Vault',
      ],
      preparationNotes:
        'Ensure all rooms, garages, storerooms and meter boxes are unlocked. Confirm keys or lockbox codes in the secure access field.',
      prices: [
        { id: 'prc_pcr_res', sector: 'RESIDENTIAL', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 34000, gstClass: 'GST_TAXABLE', gst: 3400, total: 37400, status: 'APPROVED' },
        { id: 'prc_pcr_res_ag', sector: 'RESIDENTIAL', tier: 'AGENCY_CONTRACT', unit: 'PER_INSPECTION', base: 29500, gstClass: 'GST_TAXABLE', gst: 2950, total: 32450, status: 'APPROVED' },
      ],
    },
    {
      id: 'svc_routine',
      code: 'PRO-RES-01-002',
      categoryId: 'cat_res',
      serviceGroup: 'Residential Inspections',
      name: 'Routine Inspection',
      shortSummary: 'Scheduled mid-tenancy visual inspection reviewing property care, maintenance and compliance.',
      scopeSummary:
        'Internal and external visual assessment, maintenance identification, smoke-alarm check note and tenant care summary.',
      durationMinutes: 60,
      bufferMinutes: 30,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['RESIDENTIAL'],
      requirements: [
        { id: 'bedrooms', label: 'Number of bedrooms', type: 'number', required: true },
        { id: 'pets', label: 'Approved pets on premises', type: 'boolean', required: false },
      ],
      deliverables: [
        'Routine inspection summary report with annotated photos',
        'Maintenance & repair action register',
      ],
      preparationNotes:
        'For tenanted properties, statutory notice of entry under the Residential Tenancies Act 1987 (WA) must be served separately by the landlord or managing agent.',
      prices: [
        { id: 'prc_rtn_res', sector: 'RESIDENTIAL', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 18000, gstClass: 'GST_TAXABLE', gst: 1800, total: 19800, status: 'APPROVED' },
        { id: 'prc_rtn_res_ag', sector: 'RESIDENTIAL', tier: 'AGENCY_CONTRACT', unit: 'PER_INSPECTION', base: 15000, gstClass: 'GST_TAXABLE', gst: 1500, total: 16500, status: 'APPROVED' },
      ],
    },
    {
      id: 'svc_prevacate',
      code: 'PRO-RES-01-003',
      categoryId: 'cat_res',
      serviceGroup: 'Residential Inspections',
      name: 'Pre-Vacate Inspection',
      shortSummary: 'Pre-handover walkthrough identifying rectification items prior to lease expiry.',
      scopeSummary:
        'Targeted pre-exit check comparing property presentation against ingoing benchmarks so tenants or owners can address items early.',
      durationMinutes: 60,
      bufferMinutes: 30,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['RESIDENTIAL'],
      requirements: [
        { id: 'vacateDate', label: 'Scheduled vacate date', type: 'text', required: true },
      ],
      deliverables: ['Pre-vacate checklist & photo schedule', 'Rectification priority notes'],
      preparationNotes: 'Provide reference copy of ingoing PCR if available in your portal.',
      prices: [
        { id: 'prc_prv_res', sector: 'RESIDENTIAL', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 19000, gstClass: 'GST_TAXABLE', gst: 1900, total: 20900, status: 'APPROVED' },
      ],
    },
    {
      id: 'svc_exit',
      code: 'PRO-RES-01-004',
      categoryId: 'cat_res',
      serviceGroup: 'Residential Inspections',
      name: 'Final / Exit Inspection',
      shortSummary: 'Thorough bond-release comparison inspection against the ingoing condition baseline.',
      scopeSummary:
        'Detailed final inspection verifying cleaning, fair wear and tear vs damage, key return verification and meter readings.',
      durationMinutes: 90,
      bufferMinutes: 30,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['RESIDENTIAL'],
      requirements: [
        { id: 'keysReturned', label: 'Have all keys and remotes been returned?', type: 'boolean', required: true },
      ],
      deliverables: ['Final Exit Comparison Report (PDF)', 'Key & meter reconciliation log'],
      preparationNotes: 'Property must be vacant and vacated cleaning completed prior to inspector arrival.',
      prices: [
        { id: 'prc_ext_res', sector: 'RESIDENTIAL', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 26000, gstClass: 'GST_TAXABLE', gst: 2600, total: 28600, status: 'APPROVED' },
        { id: 'prc_ext_res_ag', sector: 'RESIDENTIAL', tier: 'AGENCY_CONTRACT', unit: 'PER_INSPECTION', base: 22000, gstClass: 'GST_TAXABLE', gst: 2200, total: 24200, status: 'APPROVED' },
      ],
    },
    {
      id: 'svc_comm',
      code: 'PRO-COM-02-001',
      categoryId: 'cat_com',
      serviceGroup: 'Commercial Inspections',
      name: 'Commercial Property Inspection',
      shortSummary: 'Scheduled commercial, retail or warehouse premises inspection and make-good review.',
      scopeSummary:
        'Base-building envelope, tenancy fit-out, safety egress observation and lessor maintenance review for WA commercial assets.',
      durationMinutes: 120,
      bufferMinutes: 30,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['COMMERCIAL'],
      requirements: [
        { id: 'floorAreaSqm', label: 'Approximate floor area (sqm)', type: 'number', required: true },
        { id: 'siteContact', label: 'On-site facility manager name', type: 'text', required: false },
      ],
      deliverables: ['Commercial Asset Inspection Report', 'Essential services observation log'],
      preparationNotes: 'Ensure induction or site escort requirements are noted in access instructions.',
      prices: [
        { id: 'prc_com_std', sector: 'COMMERCIAL', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 45000, gstClass: 'GST_TAXABLE', gst: 4500, total: 49500, status: 'APPROVED' },
        { id: 'prc_com_ag', sector: 'COMMERCIAL', tier: 'AGENCY_CONTRACT', unit: 'PER_INSPECTION', base: 39000, gstClass: 'GST_TAXABLE', gst: 3900, total: 42900, status: 'APPROVED' },
      ],
    },
    {
      id: 'svc_comm_quote',
      code: 'PRO-COM-02-002',
      categoryId: 'cat_com',
      serviceGroup: 'Commercial Inspections',
      name: 'Multi-Tenancy Commercial Dilapidation Audit',
      shortSummary: 'Custom-scoped commercial/industrial make-good or multi-tenancy audit requiring quotation.',
      scopeSummary:
        'Tailored technical schedule of condition and dilapidation documentation across complex multi-level commercial assets.',
      durationMinutes: 240,
      bufferMinutes: 60,
      requiresQuote: 1,
      directSchedulingAllowed: 0,
      eligibleSectors: ['COMMERCIAL', 'STRATA'],
      requirements: [
        { id: 'tenancyCount', label: 'Number of tenancies or levels', type: 'number', required: true },
        { id: 'scopeSummary', label: 'Required deliverables & deadline', type: 'text', required: true },
      ],
      deliverables: ['Custom Scoped Dilapidation Report', 'Costed make-good observation matrix'],
      preparationNotes: 'A ProInspect commercial assessor will issue a versioned quotation prior to scheduling.',
      prices: [
        { id: 'prc_com_pending', sector: 'COMMERCIAL', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 120000, gstClass: 'GST_TAXABLE', gst: 12000, total: 132000, status: 'PENDING_APPROVAL' },
      ],
    },
    {
      id: 'svc_strata',
      code: 'PRO-STR-03-001',
      categoryId: 'cat_str',
      serviceGroup: 'Strata & Common Property',
      name: 'Common Property Inspection',
      shortSummary: 'Strata common-area inspection covering lobbies, driveways, lighting, gardens and safety hazards.',
      scopeSummary:
        'Comprehensive common-property walkthrough aligned with Strata Titles Act (WA) governance and preventative maintenance.',
      durationMinutes: 90,
      bufferMinutes: 30,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['STRATA'],
      requirements: [
        { id: 'lotCount', label: 'Number of lots in strata scheme', type: 'number', required: true },
      ],
      deliverables: ['Strata Common Property Report', 'Hazard & Grounds Action List'],
      preparationNotes: 'Include common-gate or lift-fob access details in the encrypted access field.',
      prices: [
        { id: 'prc_str_std', sector: 'STRATA', tier: 'STANDARD', unit: 'PER_INSPECTION', base: 32000, gstClass: 'GST_TAXABLE', gst: 3200, total: 35200, status: 'APPROVED' },
      ],
    },
    {
      id: 'svc_works',
      code: 'PRO-OPS-04-001',
      categoryId: 'cat_att',
      serviceGroup: 'Maintenance & Works Verification',
      name: 'Completed Works Inspection',
      shortSummary: 'Independent on-site verification of completed trade repairs or maintenance works.',
      scopeSummary:
        'Visual verification against trade scope/invoice with dated photographic confirmation before invoice release.',
      durationMinutes: 45,
      bufferMinutes: 15,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['RESIDENTIAL', 'COMMERCIAL', 'STRATA'],
      requirements: [
        { id: 'tradeScope', label: 'Summary of completed trade works to verify', type: 'text', required: true },
      ],
      deliverables: ['Works Verification Sign-Off Sheet', 'Before/After Photo Evidence'],
      preparationNotes: 'Upload or reference the trade work description in your booking answers.',
      prices: [
        { id: 'prc_wrk_res', sector: 'RESIDENTIAL', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 14000, gstClass: 'GST_TAXABLE', gst: 1400, total: 15400, status: 'APPROVED' },
        { id: 'prc_wrk_com', sector: 'COMMERCIAL', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 18000, gstClass: 'GST_TAXABLE', gst: 1800, total: 19800, status: 'APPROVED' },
        { id: 'prc_wrk_str', sector: 'STRATA', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 16000, gstClass: 'GST_TAXABLE', gst: 1600, total: 17600, status: 'APPROVED' },
      ],
    },
    {
      id: 'svc_maint_att',
      code: 'PRO-ATT-04-002',
      categoryId: 'cat_att',
      serviceGroup: 'Property Attendance',
      name: 'Maintenance Attendance',
      shortSummary: 'On-site ProInspect representative attendance for trades, utility checks or deliveries.',
      scopeSummary: 'Attending property to provide supervised access and sign-off for scheduled maintenance trades.',
      durationMinutes: 60,
      bufferMinutes: 15,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['RESIDENTIAL', 'COMMERCIAL', 'STRATA'],
      requirements: [
        { id: 'contractorName', label: 'Attending contractor / company', type: 'text', required: true },
      ],
      deliverables: ['Time-stamped Attendance Log', 'Access & Lock-Up Confirmation'],
      preparationNotes: 'Confirm contractor arrival window matches the selected appointment slot.',
      prices: [
        { id: 'prc_mnt_res', sector: 'RESIDENTIAL', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 13000, gstClass: 'GST_TAXABLE', gst: 1300, total: 14300, status: 'APPROVED' },
        { id: 'prc_mnt_com', sector: 'COMMERCIAL', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 16500, gstClass: 'GST_TAXABLE', gst: 1650, total: 18150, status: 'APPROVED' },
        { id: 'prc_mnt_str', sector: 'STRATA', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 14500, gstClass: 'GST_TAXABLE', gst: 1450, total: 15950, status: 'APPROVED' },
      ],
    },
    {
      id: 'svc_contractor',
      code: 'PRO-ATT-04-003',
      categoryId: 'cat_att',
      serviceGroup: 'Contractor Access & Supervision',
      name: 'Contractor Access Attendance',
      shortSummary: 'Dedicated site unlock, contractor supervision and secure lock-up service.',
      scopeSummary: 'Controlled physical access supervision for specialised contractors or compliance auditors.',
      durationMinutes: 60,
      bufferMinutes: 15,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['RESIDENTIAL', 'COMMERCIAL', 'STRATA'],
      requirements: [
        { id: 'workType', label: 'Type of contractor work', type: 'text', required: true },
      ],
      deliverables: ['Attendance & Supervision Record'],
      preparationNotes: 'Specify key collection point or ProInspect key vault reference.',
      prices: [
        { id: 'prc_con_res', sector: 'RESIDENTIAL', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 13500, gstClass: 'GST_TAXABLE', gst: 1350, total: 14850, status: 'APPROVED' },
        { id: 'prc_con_com', sector: 'COMMERCIAL', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 17000, gstClass: 'GST_TAXABLE', gst: 1700, total: 18700, status: 'APPROVED' },
        { id: 'prc_con_str', sector: 'STRATA', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 15000, gstClass: 'GST_TAXABLE', gst: 1500, total: 16500, status: 'APPROVED' },
      ],
    },
    {
      id: 'svc_meeting',
      code: 'PRO-ATT-04-004',
      categoryId: 'cat_att',
      serviceGroup: 'Property Attendance',
      name: 'Property Meeting Attendance',
      shortSummary: 'Independent on-site representation at handover, builder defect or strata meetings.',
      scopeSummary: 'Neutral site attendance and written meeting notes on behalf of interstate owners or property managers.',
      durationMinutes: 60,
      bufferMinutes: 30,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['RESIDENTIAL', 'COMMERCIAL', 'STRATA'],
      requirements: [
        { id: 'attendees', label: 'Other attendees expected on site', type: 'text', required: true },
      ],
      deliverables: ['Signed Attendance Minutes & Photo Notes'],
      preparationNotes: 'Provide agenda or items to inspect during the meeting.',
      prices: [
        { id: 'prc_mtg_res', sector: 'RESIDENTIAL', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 16000, gstClass: 'GST_TAXABLE', gst: 1600, total: 17600, status: 'APPROVED' },
        { id: 'prc_mtg_com', sector: 'COMMERCIAL', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 19500, gstClass: 'GST_TAXABLE', gst: 1950, total: 21450, status: 'APPROVED' },
        { id: 'prc_mtg_str', sector: 'STRATA', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 18000, gstClass: 'GST_TAXABLE', gst: 1800, total: 19800, status: 'APPROVED' },
      ],
    },
    {
      id: 'svc_key_handover',
      code: 'PRO-OPS-05-001',
      categoryId: 'cat_ops',
      serviceGroup: 'Key & Access-Device Handovers',
      name: 'Key & Access-Device Handover',
      shortSummary: 'Verified on-site or couriered handover and audit of keys, fobs and garage remotes.',
      scopeSummary: 'Itemised key/fob verification, photo receipt and signed recipient acknowledgement.',
      durationMinutes: 30,
      bufferMinutes: 15,
      requiresQuote: 0,
      directSchedulingAllowed: 1,
      eligibleSectors: ['RESIDENTIAL', 'COMMERCIAL', 'STRATA'],
      requirements: [
        { id: 'recipientName', label: 'Authorised recipient full name', type: 'text', required: true },
      ],
      deliverables: ['Signed Key & Access-Device Handover Receipt'],
      preparationNotes: 'Recipient must present photo ID at handover.',
      prices: [
        { id: 'prc_key_res', sector: 'RESIDENTIAL', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 9500, gstClass: 'GST_TAXABLE', gst: 950, total: 10450, status: 'APPROVED' },
        { id: 'prc_key_com', sector: 'COMMERCIAL', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 11500, gstClass: 'GST_TAXABLE', gst: 1150, total: 12650, status: 'APPROVED' },
        { id: 'prc_key_blocked', sector: 'STRATA', tier: 'STANDARD', unit: 'PER_ATTENDANCE', base: 9900, gstClass: 'GST_TAXABLE', gst: 990, total: 10890, status: 'BLOCKED' },
      ],
    },
  ];

  const insertService = db.prepare(
    `INSERT INTO services (
      id, code, category_id, service_group, name, short_summary, scope_summary,
      duration_minutes, buffer_minutes, requires_quote, direct_scheduling_allowed,
      eligible_sectors_json, requirements_json, deliverables_json, preparation_notes, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  const insertPrice = db.prepare(
    `INSERT INTO service_prices (
      id, service_id, sector, pricing_tier, charging_unit, base_amount_cents,
      gst_classification, gst_amount_cents, total_amount_cents, currency, approval_status, effective_from, effective_to
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'AUD', ?, ?, NULL)`
  );

  for (const s of servicesData) {
    insertService.run(
      s.id,
      s.code,
      s.categoryId,
      s.serviceGroup,
      s.name,
      s.shortSummary,
      s.scopeSummary,
      s.durationMinutes,
      s.bufferMinutes,
      s.requiresQuote,
      s.directSchedulingAllowed,
      JSON.stringify(s.eligibleSectors),
      JSON.stringify(s.requirements),
      JSON.stringify(s.deliverables),
      s.preparationNotes
    );
    for (const p of s.prices) {
      insertPrice.run(
        p.id,
        s.id,
        p.sector,
        p.tier,
        p.unit,
        p.base,
        p.gstClass,
        p.gst,
        p.total,
        p.status,
        '2026-01-01T00:00:00.000Z'
      );
    }
  }

  // Synthetic WA users & staff
  const insertUser = db.prepare(
    `INSERT INTO users (id, email, full_name, phone, role, proinspect_subject_id, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`
  );
  insertUser.run('usr_sub_active', 'sarah.mitchell@perthowner.example', 'Sarah Mitchell', '+61 412 340 118', 'CUSTOMER', 'pi_sub_sarah_01');
  insertUser.run('usr_sub_susp', 'david.nguyen@fremantlehold.example', 'David Nguyen', '+61 419 882 304', 'CUSTOMER', 'pi_sub_david_02');
  insertUser.run('usr_agency_a', 'claire.bennett@swanriverpm.example', 'Claire Bennett', '+61 8 9481 2200', 'AGENCY_USER', 'pi_ag_claire_03');
  insertUser.run('usr_agency_b', 'marcus.reed@coastalstrata.example', 'Marcus Reed', '+61 8 9384 5510', 'AGENCY_USER', 'pi_ag_marcus_04');
  insertUser.run('usr_staff_1', 'jordan.blake@proinspect.systems', 'Jordan Blake', '+61 400 710 201', 'STAFF', 'pi_staff_jordan_05');
  insertUser.run('usr_staff_2', 'elena.rossi@proinspect.systems', 'Elena Rossi', '+61 400 710 202', 'STAFF', 'pi_staff_elena_06');
  insertUser.run('usr_admin_1', 'ops.admin@proinspect.systems', 'Liam Mercer (Ops Lead)', '+61 8 6110 9000', 'ADMIN', 'pi_admin_liam_07');

  // Synthetic WA clients
  const insertClient = db.prepare(
    `INSERT INTO clients (
      id, client_code, legal_name, trading_name, client_type, abn, billing_email,
      account_terms_days, account_terms_approved, stripe_customer_id, billing_account_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertClient.run('cli_sarah', 'CL-WA-1001', 'Sarah Mitchell', 'Sarah Mitchell Portfolio', 'INDIVIDUAL', 'N/A', 'sarah.mitchell@perthowner.example', 0, 0, 'cus_test_sarah_wa', 'ba_sarah_1001');
  insertClient.run('cli_david', 'CL-WA-1002', 'David Nguyen', 'Fremantle Holdings WA', 'INDIVIDUAL', 'N/A', 'david.nguyen@fremantlehold.example', 0, 0, 'cus_test_david_wa', 'ba_david_1002');
  insertClient.run('cli_agency_a', 'CL-AG-2001', 'Swan River Property Management Pty Ltd', 'Swan River PM', 'AGENCY', '48 612 904 112', 'accounts@swanriverpm.example', 14, 1, 'cus_test_swanriver', 'ba_agency_a_2001');
  insertClient.run('cli_agency_a_trust', 'CL-AG-2002', 'Swan River Landlord Recoveries Pty Ltd', 'Swan River Billing Entity', 'COMPANY', '52 618 331 004', 'landlord-billing@swanriverpm.example', 14, 1, 'cus_test_swanriver_bill', 'ba_agency_a_2002');
  insertClient.run('cli_agency_b', 'CL-AG-3001', 'Coastal Strata & Commercial Pty Ltd', 'Coastal Strata WA', 'STRATA', '79 601 445 890', 'finance@coastalstrata.example', 30, 1, 'cus_test_coastal', 'ba_agency_b_3001');

  const insertMem = db.prepare(
    `INSERT INTO client_memberships (id, user_id, client_id, role, can_book, can_approve_spend, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`
  );
  insertMem.run('mem_1', 'usr_sub_active', 'cli_sarah', 'OWNER', 1, 1);
  insertMem.run('mem_2', 'usr_sub_susp', 'cli_david', 'OWNER', 1, 1);
  insertMem.run('mem_3', 'usr_agency_a', 'cli_agency_a', 'MANAGER', 1, 1);
  insertMem.run('mem_4', 'usr_agency_a', 'cli_agency_a_trust', 'COORDINATOR', 1, 1);
  insertMem.run('mem_5', 'usr_agency_b', 'cli_agency_b', 'MANAGER', 1, 1);

  // Synthetic WA properties
  const insertProp = db.prepare(
    `INSERT INTO properties (
      id, client_id, address_line_1, suburb, state, postcode, country, sector,
      bedrooms, lot_or_unit, strata_plan_ref, access_notes_encrypted, key_reference, is_active
    ) VALUES (?, ?, ?, ?, 'WA', ?, 'AU', ?, ?, ?, ?, ?, ?, 1)`
  );
  insertProp.run('prop_sarah_1', 'cli_sarah', '14 Richardson Street', 'West Perth', '6005', 'RESIDENTIAL', 3, 'Unit 4', 'SP 41209', encryptAccessInstructions('Lockbox at front meter box, key set #14'), 'KEY-WP-014');
  insertProp.run('prop_sarah_2', 'cli_sarah', '88 Angelo Street', 'South Perth', '6151', 'RESIDENTIAL', 4, null, null, encryptAccessInstructions('Collect key from ProInspect Subiaco vault'), 'KEY-SP-088');
  insertProp.run('prop_david_1', 'cli_david', '29 South Terrace', 'Fremantle', '6160', 'RESIDENTIAL', 2, null, null, encryptAccessInstructions('Side gate latch code held in vault'), 'KEY-FR-029');
  insertProp.run('prop_ag_a_1', 'cli_agency_a', '210 Beaufort Street', 'Highgate', '6003', 'RESIDENTIAL', 2, 'Apt 12', 'SP 58810', encryptAccessInstructions('Agency key tag #SR-210A'), 'SR-210A');
  insertProp.run('prop_ag_a_2', 'cli_agency_a', '47 Rokeby Road', 'Subiaco', '6008', 'RESIDENTIAL', 3, null, null, encryptAccessInstructions('Agency key tag #SR-047'), 'SR-047');
  insertProp.run('prop_ag_a_3', 'cli_agency_a', '128 St Georges Terrace', 'Perth', '6000', 'COMMERCIAL', null, 'Suite 702', null, encryptAccessInstructions('Concierge desk sign-in'), 'SR-128C');
  insertProp.run('prop_ag_b_1', 'cli_agency_b', '19 Marine Parade', 'Cottesloe', '6011', 'STRATA', null, 'Common Area', 'SP 33904', encryptAccessInstructions('Strata common gate fob #CS-019'), 'CS-019');

  // Subscriptions & entitlements
  const insertSubProd = db.prepare(
    `INSERT INTO subscription_products (id, code, name, stripe_product_id, is_active) VALUES (?, ?, ?, ?, 1)`
  );
  insertSubProd.run('subp_res_care', 'PI-CARE-RES-ANNUAL', 'ProInspect Residential Portfolio Care', 'prod_test_pi_care_res');

  const insertSub = db.prepare(
    `INSERT INTO client_subscriptions (
      id, client_id, subscription_product_id, status, stripe_subscription_id,
      period_start_utc, period_end_utc, restrictions_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertSub.run(
    'csub_sarah_active',
    'cli_sarah',
    'subp_res_care',
    'ACTIVE',
    'sub_test_sarah_active',
    '2026-01-01T00:00:00.000Z',
    '2027-12-31T23:59:59.000Z',
    JSON.stringify(['Residential properties in Perth Metro only', 'Excludes commercial & strata common property'])
  );
  insertSub.run(
    'csub_david_susp',
    'cli_david',
    'subp_res_care',
    'SUSPENDED',
    'sub_test_david_susp',
    '2026-01-01T00:00:00.000Z',
    '2027-12-31T23:59:59.000Z',
    JSON.stringify(['Account payment overdue — entitlements suspended until billing regularised'])
  );

  const insertEnt = db.prepare(
    `INSERT INTO subscription_entitlements (
      id, client_subscription_id, service_id, allowance_total, allowance_used,
      is_excluded, overage_discount_pct, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertEnt.run('ent_sarah_rtn', 'csub_sarah_active', 'svc_routine', 4, 1, 0, 20, '4 Routine Inspections included per year');
  insertEnt.run('ent_sarah_prv', 'csub_sarah_active', 'svc_prevacate', 1, 0, 0, 15, '1 Pre-Vacate Inspection included per year');
  insertEnt.run('ent_sarah_pcr', 'csub_sarah_active', 'svc_pcr', 0, 0, 1, 0, 'Ingoing PCR attracts standard approved fee');
  insertEnt.run('ent_david_rtn', 'csub_david_susp', 'svc_routine', 4, 0, 0, 0, 'Entitlement inactive while subscription is SUSPENDED');

  // Availability slots for next 14 days in Australia/Perth
  const insertSlot = db.prepare(
    `INSERT INTO availability_slots (
      id, slot_date_perth, start_time_utc, end_time_utc, capacity_total,
      capacity_reserved, capacity_booked, assigned_staff_id, is_blocked, notes
    ) VALUES (?, ?, ?, ?, ?, 0, 0, ?, 0, ?)`
  );
  const slotHours = [
    { hour: 8, minute: 30, durMin: 90, staff: 'usr_staff_1', cap: 2 },
    { hour: 10, minute: 30, durMin: 90, staff: 'usr_staff_2', cap: 2 },
    { hour: 13, minute: 0, durMin: 90, staff: 'usr_staff_1', cap: 2 },
    { hour: 15, minute: 0, durMin: 90, staff: 'usr_staff_2', cap: 1 },
  ];
  for (let day = 1; day <= 14; day += 1) {
    const ymd = getFuturePerthDateYmd(day);
    for (let idx = 0; idx < slotHours.length; idx += 1) {
      const sh = slotHours[idx];
      const startIso = perthLocalToUtcIso(ymd, sh.hour, sh.minute);
      const endIso = new Date(new Date(startIso).getTime() + sh.durMin * 60000).toISOString();
      insertSlot.run(
        `slot_${ymd}_${sh.hour}${sh.minute}`,
        ymd,
        startIso,
        endIso,
        sh.cap,
        sh.staff,
        'Perth Metro Inspector Window'
      );
    }
  }

  // Seed one completed/scheduled operational booking & work order for Staff Administration visibility
  const sampleSlotDate = getFuturePerthDateYmd(2);
  const sampleSlotId = `slot_${sampleSlotDate}_830`;
  const sampleStart = perthLocalToUtcIso(sampleSlotDate, 8, 30);
  const sampleEnd = new Date(new Date(sampleStart).getTime() + 90 * 60000).toISOString();

  db.prepare(
    `INSERT INTO service_orders (
      id, order_number, pathway, ordering_user_id, authorising_client_id, legal_payer_client_id,
      invoice_recipient_name, invoice_recipient_email, payment_method_type, currency,
      subtotal_cents, gst_cents, total_cents, pricing_authority_type, pricing_authority_id,
      stripe_mode, idempotency_key, created_at_utc
    ) VALUES (?, ?, 'AGENCY', 'usr_agency_a', 'cli_agency_a', 'cli_agency_a_trust',
      'Swan River Landlord Recoveries', 'landlord-billing@swanriverpm.example', 'ACCOUNT_TERMS', 'AUD',
      29500, 2950, 32450, 'AGENCY_AGREEMENT', 'prc_pcr_res_ag', 'test', 'seed_order_001', ?)`
  ).run('ord_seed_001', 'SO-WA-2026-0001', nowIso);

  db.prepare(
    `INSERT INTO bookings (
      id, booking_reference, service_order_id, service_id, property_id, client_id, pathway, sector,
      customer_name, customer_email, customer_phone, authority_to_arrange, statutory_notice_acknowledged,
      terms_version, terms_accepted_at_utc, privacy_version, privacy_accepted_at_utc, marketing_opt_in,
      access_instructions_encrypted, service_answers_json, booking_status, payment_status,
      scheduling_status, work_order_status, slot_id, scheduled_start_utc, scheduled_end_utc,
      assigned_staff_id, google_calendar_event_id, calendar_sync_status, email_verified,
      created_at_utc, updated_at_utc
    ) VALUES (?, ?, ?, 'svc_pcr', 'prop_ag_a_1', 'cli_agency_a', 'AGENCY', 'RESIDENTIAL',
      'Claire Bennett', 'claire.bennett@swanriverpm.example', '+61 8 9481 2200', 'MANAGING_AGENT', 1,
      'PI-TERMS-2026.1', ?, 'PI-PRIVACY-2026.1', ?, 0,
      ?, ?, 'SCHEDULED', 'ACCOUNT_TERMS',
      'SCHEDULED', 'ASSIGNED', ?, ?, ?, 'usr_staff_1', 'gcal_dev_PI-WA-20260001', 'MOCKED_DEV', 1,
      ?, ?)`
  ).run(
    'bkg_seed_001',
    'PI-WA-20260001',
    'ord_seed_001',
    nowIso,
    nowIso,
    encryptAccessInstructions('Collect agency key tag #SR-210A from Highgate reception'),
    JSON.stringify({ bedrooms: 2, furnished: 'Unfurnished', occupancy: 'Vacant' }),
    sampleSlotId,
    sampleStart,
    sampleEnd,
    nowIso,
    nowIso
  );

  db.prepare(`UPDATE availability_slots SET capacity_booked = capacity_booked + 1 WHERE id = ?`).run(sampleSlotId);

  db.prepare(
    `INSERT INTO work_orders (
      id, work_order_number, booking_id, client_id, property_id, service_id, assigned_staff_id,
      status, scope_summary, access_summary_redacted, reporting_requirements,
      scheduled_start_utc, scheduled_end_utc, created_at_utc, updated_at_utc
    ) VALUES (?, ?, ?, 'cli_agency_a', 'prop_ag_a_1', 'svc_pcr', 'usr_staff_1',
      'ASSIGNED', 'Property Condition Report (2 Bed Apt 12, Highgate)',
      'Agency key reference #SR-210A on file in ProInspect Staff Portal',
      'Time-stamped high-resolution photographic condition report (PDF)',
      ?, ?, ?, ?)`
  ).run('wo_seed_001', 'WO-WA-2026-0001', 'bkg_seed_001', sampleStart, sampleEnd, nowIso, nowIso);

  db.prepare(
    `INSERT INTO invoices (
      id, invoice_number, service_order_id, booking_id, legal_payer_client_id,
      recipient_name, recipient_email, status, subtotal_cents, gst_cents, total_cents,
      due_at_utc, created_at_utc
    ) VALUES (?, ?, 'ord_seed_001', 'bkg_seed_001', 'cli_agency_a_trust',
      'Swan River Landlord Recoveries', 'landlord-billing@swanriverpm.example', 'ISSUED',
      29500, 2950, 32450, ?, ?)`
  ).run(
    'inv_seed_001',
    'INV-WA-2026-0001',
    new Date(Date.now() + 14 * 86400000).toISOString(),
    nowIso
  );

  db.prepare(
    `INSERT INTO reports (
      id, booking_id, work_order_id, property_id, title, r2_object_key, issued_to_guest, issued_at_utc
    ) VALUES (?, 'bkg_seed_001', 'wo_seed_001', 'prop_ag_a_1',
      'Draft Pre-Inspection Checklist — 210 Beaufort St, Highgate',
      'r2://proinspect-reports/2026/PI-WA-20260001-checklist.pdf', 0, ?)`
  ).run('rep_seed_001', nowIso);
}
