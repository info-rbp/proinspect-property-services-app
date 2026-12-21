import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_FILE = path.join(DATA_DIR, 'onboarding-store.json');

interface WorksheetConfig {
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  accountsTab: string;
  propertiesTab: string;
  appsScriptUrl: string;
  updatedAt?: string;
}

interface StoredProperty {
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

interface StoredSubmission {
  accountId: string;
  submissionRef: string;
  lifecycleStatus: string;
  submittedAt: string;
  fullName: string;
  email: string;
  emailVerified: boolean;
  mobile: string;
  clientType: string;
  agencyName: string;
  agencyAbn: string;
  teamMembers: string;
  engagementModel: string;
  propertyCount: number;
  notes: string;
  termsAccepted: boolean;
  properties: StoredProperty[];
  sheetSyncStatus: 'SYNCED' | 'NOT_CONFIGURED' | 'SYNC_ERROR';
  sheetSyncMessage?: string;
}

interface StoreData {
  worksheetConfig: WorksheetConfig;
  submissions: StoredSubmission[];
}

function defaultStore(): StoreData {
  return {
    worksheetConfig: {
      spreadsheetUrl: process.env.GOOGLE_SHEET_URL || '',
      spreadsheetTitle: 'ProInspect_Database',
      accountsTab: 'Accounts_Onboarding',
      propertiesTab: 'Properties_Register',
      appsScriptUrl: process.env.APPS_SCRIPT_WEBHOOK_URL || '',
    },
    submissions: [],
  };
}

function readStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      return defaultStore();
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const defaults = defaultStore();
    return {
      worksheetConfig: {
        ...defaults.worksheetConfig,
        ...(parsed.worksheetConfig || {}),
      },
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
    };
  } catch {
    return defaultStore();
  }
}

function writeStore(store: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

function buildAppsScriptSubmissionPayload(
  submission: StoredSubmission,
  config: WorksheetConfig
) {
  const accountRow = [
    submission.accountId,
    submission.submissionRef,
    submission.lifecycleStatus,
    submission.submittedAt,
    submission.fullName,
    submission.email,
    submission.emailVerified ? 'YES' : 'NO',
    submission.mobile,
    submission.clientType,
    submission.agencyName,
    submission.agencyAbn,
    submission.teamMembers,
    submission.engagementModel,
    String(submission.propertyCount),
    submission.notes,
    submission.termsAccepted ? 'YES' : 'NO',
  ];

  const propertyRows = submission.properties.map((p) => [
    p.propertyId,
    p.accountId,
    p.submissionRef,
    p.streetAddress,
    p.propertyType,
    String(p.bedrooms),
    p.furnishing,
    String(p.coLivingRooms),
    p.createdAt,
  ]);

  return {
    action: 'append_onboarding',
    accountsTab: config.accountsTab,
    propertiesTab: config.propertiesTab,
    submissionRef: submission.submissionRef,
    accountId: submission.accountId,
    accountRow,
    propertyRows,
    record: submission,
  };
}

async function postToAppsScript(
  appsScriptUrl: string,
  payload: unknown
): Promise<{ ok: boolean; message: string }> {
  const res = await fetch(appsScriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'follow',
    body: JSON.stringify(payload),
  });

  const text = await res.text();
  if (!res.ok) {
    return {
      ok: false,
      message: `Worksheet endpoint returned HTTP ${res.status}`,
    };
  }

  try {
    const json = JSON.parse(text) as { ok?: boolean; error?: string; message?: string };
    if (json.ok === false) {
      return { ok: false, message: json.error || json.message || 'Apps Script returned an error' };
    }
    return { ok: true, message: json.message || 'Synced to Google Sheet' };
  } catch {
    return { ok: true, message: 'Synced to Google Sheet' };
  }
}

function isValidHttpUrl(value: string): boolean {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/worksheet-config', (_req, res) => {
    const store = readStore();
    res.json(store.worksheetConfig);
  });

  app.put('/api/worksheet-config', (req, res) => {
    const body = req.body as Partial<WorksheetConfig>;
    const spreadsheetUrl = String(body.spreadsheetUrl || '').trim();
    const spreadsheetTitle = String(body.spreadsheetTitle || 'ProInspect_Database').trim();
    const accountsTab = String(body.accountsTab || 'Accounts_Onboarding').trim();
    const propertiesTab = String(body.propertiesTab || 'Properties_Register').trim();
    const appsScriptUrl = String(body.appsScriptUrl || '').trim();

    if (!isValidHttpUrl(spreadsheetUrl) || !isValidHttpUrl(appsScriptUrl)) {
      res.status(400).json({ error: 'Please enter valid https:// URLs for your worksheet and Apps Script endpoint.' });
      return;
    }

    const store = readStore();
    store.worksheetConfig = {
      spreadsheetUrl,
      spreadsheetTitle: spreadsheetTitle || 'ProInspect_Database',
      accountsTab: accountsTab || 'Accounts_Onboarding',
      propertiesTab: propertiesTab || 'Properties_Register',
      appsScriptUrl,
      updatedAt: new Date().toISOString(),
    };
    writeStore(store);
    res.json(store.worksheetConfig);
  });

  app.post('/api/worksheet-config/test', async (req, res) => {
    const appsScriptUrl = String(req.body?.appsScriptUrl || '').trim();
    if (!appsScriptUrl || !isValidHttpUrl(appsScriptUrl)) {
      res.status(400).json({ error: 'Enter a valid Google Apps Script Web App URL first.' });
      return;
    }

    try {
      const result = await postToAppsScript(appsScriptUrl, { action: 'ping' });
      if (!result.ok) {
        res.status(502).json({ error: result.message });
        return;
      }
      res.json({ ok: true, message: result.message || 'Worksheet endpoint responded cleanly.' });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach the Apps Script URL.',
      });
    }
  });

  app.get('/api/submissions', (_req, res) => {
    const store = readStore();
    res.json(store.submissions);
  });

  app.post('/api/submissions', async (req, res) => {
    const body = req.body || {};
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim();
    const mobile = String(body.mobile || '').trim();
    const clientType = String(body.clientType || '').trim();
    const engagementModel = String(body.engagement || '').trim();
    const rawProps = Array.isArray(body.properties) ? body.properties : [];

    if (!fullName || !email || !mobile || !clientType || !engagementModel || rawProps.length === 0) {
      res.status(400).json({ error: 'Required onboarding fields are missing.' });
      return;
    }

    const now = new Date().toISOString();
    const accountId = String(body.accountId || `USR-${Math.floor(1000 + Math.random() * 9000)}`);
    const submissionRef = `ONB-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const properties: StoredProperty[] = rawProps.map((p: Record<string, unknown>, idx: number) => ({
      propertyId: String(p.id || `PRP-${idx + 1}`),
      accountId,
      submissionRef,
      streetAddress: String(p.address || '').trim(),
      propertyType: String(p.type || 'House'),
      bedrooms: Number(p.bedrooms) || 1,
      furnishing: String(p.furnishing || 'Unfurnished'),
      coLivingRooms:
        engagementModel === 'CO_LIVING'
          ? Number(p.managedRooms) || Number(p.bedrooms) || 1
          : 0,
      createdAt: now,
    }));

    const store = readStore();
    const submission: StoredSubmission = {
      accountId,
      submissionRef,
      lifecycleStatus: 'SUBMITTED',
      submittedAt: now,
      fullName,
      email,
      emailVerified: Boolean(body.emailVerified),
      mobile,
      clientType,
      agencyName: clientType === 'AGENCY' ? String(body.orgName || '').trim() : '',
      agencyAbn: clientType === 'AGENCY' ? String(body.orgAbn || '').trim() : '',
      teamMembers: clientType === 'AGENCY' ? String(body.teamEmails || '').trim() : '',
      engagementModel,
      propertyCount: properties.length,
      notes: String(body.notes || '').trim(),
      termsAccepted: Boolean(body.acceptTerms),
      properties,
      sheetSyncStatus: 'NOT_CONFIGURED',
    };

    if (store.worksheetConfig.appsScriptUrl) {
      try {
        const payload = buildAppsScriptSubmissionPayload(submission, store.worksheetConfig);
        const syncResult = await postToAppsScript(store.worksheetConfig.appsScriptUrl, payload);
        submission.sheetSyncStatus = syncResult.ok ? 'SYNCED' : 'SYNC_ERROR';
        submission.sheetSyncMessage = syncResult.message;
      } catch (err) {
        submission.sheetSyncStatus = 'SYNC_ERROR';
        submission.sheetSyncMessage =
          err instanceof Error ? err.message : 'Unable to reach worksheet endpoint';
      }
    } else {
      submission.sheetSyncMessage = 'No Apps Script Web App URL configured yet';
    }

    store.submissions.unshift(submission);
    writeStore(store);

    res.status(201).json(submission);
  });

  app.post('/api/submissions/:ref/retry-sync', async (req, res) => {
    const ref = req.params.ref;
    const store = readStore();
    const target = store.submissions.find((s) => s.submissionRef === ref);
    if (!target) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }
    if (!store.worksheetConfig.appsScriptUrl) {
      res.status(400).json({ error: 'Configure your Google Apps Script Web App URL in Worksheet Link first.' });
      return;
    }

    try {
      const payload = buildAppsScriptSubmissionPayload(target, store.worksheetConfig);
      const syncResult = await postToAppsScript(store.worksheetConfig.appsScriptUrl, payload);
      target.sheetSyncStatus = syncResult.ok ? 'SYNCED' : 'SYNC_ERROR';
      target.sheetSyncMessage = syncResult.message;
      writeStore(store);
      res.json(target);
    } catch (err) {
      target.sheetSyncStatus = 'SYNC_ERROR';
      target.sheetSyncMessage =
        err instanceof Error ? err.message : 'Unable to reach worksheet endpoint';
      writeStore(store);
      res.status(502).json({ error: target.sheetSyncMessage });
    }
  });

  app.patch('/api/submissions/:ref/status', async (req, res) => {
    const ref = req.params.ref;
    const lifecycleStatus = String(req.body?.lifecycleStatus || '').trim();
    if (!['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'].includes(lifecycleStatus)) {
      res.status(400).json({ error: 'Invalid lifecycle status.' });
      return;
    }

    const store = readStore();
    const target = store.submissions.find((s) => s.submissionRef === ref);
    if (!target) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }

    target.lifecycleStatus = lifecycleStatus;

    if (store.worksheetConfig.appsScriptUrl) {
      try {
        const syncResult = await postToAppsScript(store.worksheetConfig.appsScriptUrl, {
          action: 'update_status',
          accountsTab: store.worksheetConfig.accountsTab,
          submissionRef: target.submissionRef,
          lifecycleStatus,
        });
        target.sheetSyncStatus = syncResult.ok ? 'SYNCED' : 'SYNC_ERROR';
        target.sheetSyncMessage = syncResult.message;
      } catch (err) {
        target.sheetSyncStatus = 'SYNC_ERROR';
        target.sheetSyncMessage =
          err instanceof Error ? err.message : 'Unable to update worksheet status';
      }
    }

    writeStore(store);
    res.json(target);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ProInspect Onboarding server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
