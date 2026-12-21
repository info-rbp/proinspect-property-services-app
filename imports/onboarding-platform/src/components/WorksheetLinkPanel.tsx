import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, FileSpreadsheet, Play } from 'lucide-react';
import {
  ACCOUNTS_HEADERS,
  PROPERTIES_HEADERS,
  WorksheetConfig,
} from '../types/onboarding';
import {
  getWorksheetConfig,
  saveWorksheetConfig,
  testWorksheetConnection,
} from '../lib/api';

interface WorksheetLinkPanelProps {
  onToast: (message: string, variant?: 'info' | 'success' | 'error') => void;
  onConfigSaved: (config: WorksheetConfig) => void;
}

export const WorksheetLinkPanel: React.FC<WorksheetLinkPanelProps> = ({
  onToast,
  onConfigSaved,
}) => {
  const [config, setConfig] = useState<WorksheetConfig>({
    spreadsheetUrl: '',
    spreadsheetTitle: 'ProInspect_Database',
    accountsTab: 'Accounts_Onboarding',
    propertiesTab: 'Properties_Register',
    appsScriptUrl: '',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    getWorksheetConfig()
      .then((data) => setConfig(data))
      .catch(() => {
        // Use defaults
      })
      .finally(() => setIsLoading(false));
  }, []);

  const generatedAppsScript = useMemo(() => {
    const accountsTab = (config.accountsTab || 'Accounts_Onboarding').replace(/'/g, "\\'");
    const propertiesTab = (config.propertiesTab || 'Properties_Register').replace(/'/g, "\\'");

    return `/**
 * ProInspect Onboarding -> Existing Worksheet Bridge
 * Paste into Extensions > Apps Script inside your ProInspect Google Sheet.
 * Deploy as Web App: Execute as "Me", Who has access: "Anyone".
 */
const ACCOUNTS_HEADERS = ${JSON.stringify(ACCOUNTS_HEADERS)};
const PROPERTIES_HEADERS = ${JSON.stringify(PROPERTIES_HEADERS)};

function getOrCreateSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const payload = JSON.parse(e.postData.contents || '{}');
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (payload.action === 'ping') {
      return jsonResponse({ ok: true, message: 'Connected to ' + ss.getName() });
    }

    if (payload.action === 'append_onboarding') {
      const accountsSheet = getOrCreateSheet(
        ss,
        payload.accountsTab || '${accountsTab}',
        ACCOUNTS_HEADERS
      );
      const propertiesSheet = getOrCreateSheet(
        ss,
        payload.propertiesTab || '${propertiesTab}',
        PROPERTIES_HEADERS
      );

      // Idempotency check on Submission_Ref (column B)
      const lastAccRow = accountsSheet.getLastRow();
      if (lastAccRow > 1) {
        const refs = accountsSheet.getRange(2, 2, lastAccRow - 1, 1).getValues().flat();
        if (refs.indexOf(payload.submissionRef) !== -1) {
          return jsonResponse({ ok: true, message: 'Already synced (' + payload.submissionRef + ')' });
        }
      }

      accountsSheet.appendRow(payload.accountRow);
      if (Array.isArray(payload.propertyRows)) {
        payload.propertyRows.forEach(function (row) {
          propertiesSheet.appendRow(row);
        });
      }
      return jsonResponse({ ok: true, message: 'Appended ' + payload.submissionRef });
    }

    if (payload.action === 'update_status') {
      const accountsSheet = ss.getSheetByName(payload.accountsTab || '${accountsTab}');
      if (!accountsSheet) {
        return jsonResponse({ ok: false, error: 'Accounts tab not found' });
      }
      const lastRow = accountsSheet.getLastRow();
      if (lastRow > 1) {
        const refs = accountsSheet.getRange(2, 2, lastRow - 1, 1).getValues().flat();
        const idx = refs.indexOf(payload.submissionRef);
        if (idx !== -1) {
          accountsSheet.getRange(idx + 2, 3).setValue(payload.lifecycleStatus);
          return jsonResponse({ ok: true, message: 'Updated status to ' + payload.lifecycleStatus });
        }
      }
      return jsonResponse({ ok: false, error: 'Submission reference not found' });
    }

    return jsonResponse({ ok: false, error: 'Unsupported action' });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}`;
  }, [config.accountsTab, config.propertiesTab]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setStatusMessage(null);
    try {
      const saved = await saveWorksheetConfig(config);
      setConfig(saved);
      onConfigSaved(saved);
      setStatusMessage({
        type: 'success',
        text: 'Worksheet settings saved.',
      });
      onToast('Worksheet link settings saved.', 'success');
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save worksheet settings.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTest = async () => {
    if (!config.appsScriptUrl.trim()) {
      setStatusMessage({
        type: 'error',
        text: 'Paste your Google Apps Script Web App URL before testing.',
      });
      return;
    }
    setIsTesting(true);
    setStatusMessage(null);
    try {
      const res = await testWorksheetConnection(config.appsScriptUrl.trim());
      setStatusMessage({ type: 'success', text: res.message });
      onToast(res.message, 'success');
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Connection test failed.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(generatedAppsScript);
      setCopiedScript(true);
      onToast('Apps Script copied to clipboard.', 'success');
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      onToast('Unable to copy automatically. Select and copy the script text manually.', 'error');
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-[#dce5df] rounded-[6px] p-8 text-sm text-[#536875]">
        Loading worksheet configuration…
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Existing Worksheet Configuration */}
      <section className="lg:col-span-6 bg-white border border-[#dce5df] rounded-[6px] overflow-hidden">
        <div className="px-6 py-5 bg-[#102e35] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#f0d2a3] shrink-0" />
            <div>
              <h1 className="text-base font-bold tracking-[-0.015em]">
                Link Your Existing Google Sheet
              </h1>
              <p className="text-xs text-[#c5ded7] mt-0.5">
                Customers never need to sign in — submissions post directly to your workbook.
              </p>
            </div>
          </div>
          {config.spreadsheetUrl && (
            <a
              href={config.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-semibold bg-[#e9efec] text-[#142f38] hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              Open Sheet <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5">
          {statusMessage && (
            <div
              role="status"
              className={`p-3.5 rounded-[3px] border text-xs sm:text-sm ${
                statusMessage.type === 'success'
                  ? 'bg-[#e9efec] border-[#cbd8d4] text-[#135b60]'
                  : 'bg-[#fdf6f6] border-[#e5baba] text-[#9b3030]'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          <div>
            <label
              htmlFor="wsTitle"
              className="block text-xs font-semibold text-[#142f38] mb-1.5"
            >
              Workbook Name
            </label>
            <input
              id="wsTitle"
              type="text"
              value={config.spreadsheetTitle}
              onChange={(e) => setConfig({ ...config, spreadsheetTitle: e.target.value })}
              placeholder="ProInspect_Database"
              className="w-full rounded-[3px] border border-[#c3d0d7] px-3.5 py-2.5 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
            />
          </div>

          <div>
            <label
              htmlFor="wsUrl"
              className="block text-xs font-semibold text-[#142f38] mb-1.5"
            >
              Existing Google Sheet URL (for quick access)
            </label>
            <input
              id="wsUrl"
              type="url"
              value={config.spreadsheetUrl}
              onChange={(e) => setConfig({ ...config, spreadsheetUrl: e.target.value })}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="w-full rounded-[3px] border border-[#c3d0d7] px-3.5 py-2.5 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="accountsTab"
                className="block text-xs font-semibold text-[#142f38] mb-1.5"
              >
                Onboarding Accounts Tab
              </label>
              <input
                id="accountsTab"
                type="text"
                value={config.accountsTab}
                onChange={(e) => setConfig({ ...config, accountsTab: e.target.value })}
                className="w-full rounded-[3px] border border-[#c3d0d7] px-3.5 py-2.5 text-sm font-mono text-[#142f38] focus:outline-none focus:border-[#147b79]"
              />
            </div>
            <div>
              <label
                htmlFor="propertiesTab"
                className="block text-xs font-semibold text-[#142f38] mb-1.5"
              >
                Properties Register Tab
              </label>
              <input
                id="propertiesTab"
                type="text"
                value={config.propertiesTab}
                onChange={(e) => setConfig({ ...config, propertiesTab: e.target.value })}
                className="w-full rounded-[3px] border border-[#c3d0d7] px-3.5 py-2.5 text-sm font-mono text-[#142f38] focus:outline-none focus:border-[#147b79]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="appsScriptUrl"
              className="block text-xs font-semibold text-[#142f38] mb-1.5"
            >
              Google Apps Script Web App URL
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="appsScriptUrl"
                type="url"
                value={config.appsScriptUrl}
                onChange={(e) => setConfig({ ...config, appsScriptUrl: e.target.value })}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="flex-1 rounded-[3px] border border-[#c3d0d7] px-3.5 py-2.5 text-sm font-mono text-[#142f38] focus:outline-none focus:border-[#147b79]"
              />
              <button
                type="button"
                onClick={handleTest}
                disabled={isTesting}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[3px] text-xs font-semibold bg-[#e9efec] text-[#135b60] border border-[#cbd8d4] hover:bg-[#dce5df] transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                {isTesting ? 'Testing…' : 'Test Link'}
              </button>
            </div>
            <p className="text-xs text-[#536875] mt-1.5">
              Deploy the Apps Script snippet on the right inside your existing Google Sheet to get this URL.
            </p>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-[3px] text-sm font-semibold text-white bg-[#086e71] hover:bg-[#065c60] disabled:opacity-60 transition-colors"
            >
              {isSaving ? 'Saving…' : 'Save Worksheet Link'}
            </button>
          </div>
        </form>
      </section>

      {/* Right: Ready-to-Use Apps Script Connector */}
      <section className="lg:col-span-6 bg-white border border-[#dce5df] rounded-[6px] overflow-hidden">
        <div className="px-6 py-4 bg-[#f5f3ee] border-b border-[#dce5df] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#142f38]">
              Apps Script Bridge for Your Existing Workbook
            </h2>
            <p className="text-xs text-[#536875] mt-0.5">
              Writes Account_ID, Submission_Ref, and Property_ID rows with lock &amp; idempotency.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyScript}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[3px] text-xs font-semibold bg-[#102e35] text-white hover:bg-[#163f48] transition-colors whitespace-nowrap shrink-0"
          >
            {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedScript ? 'Copied' : 'Copy Code'}
          </button>
        </div>

        <div className="p-6 space-y-4">
          <ol className="text-xs text-[#425961] space-y-1.5 list-decimal list-inside">
            <li>
              Open your existing <strong className="text-[#142f38]">ProInspect_Database</strong> Google Sheet.
            </li>
            <li>
              Go to <strong className="text-[#142f38]">Extensions → Apps Script</strong> and paste the code below.
            </li>
            <li>
              Click <strong className="text-[#142f38]">Deploy → New deployment → Web app</strong> (Execute as <em>Me</em>, Who has access: <em>Anyone</em>).
            </li>
            <li>
              Copy the Web App URL ending in <span className="font-mono">/exec</span> and paste it into the form on the left.
            </li>
          </ol>

          <pre className="p-4 rounded-[3px] bg-[#102e35] text-[#e5efed] text-[11px] font-mono overflow-x-auto max-h-[380px] leading-relaxed">
            {generatedAppsScript}
          </pre>
        </div>
      </section>
    </div>
  );
};
