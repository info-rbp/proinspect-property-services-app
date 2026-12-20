import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  ACCOUNTS_HEADERS,
  formatClientTypeLabel,
  formatEngagementLabel,
  LifecycleStatus,
  PROPERTIES_HEADERS,
  SubmissionRecord,
  WorksheetConfig,
} from '../types/onboarding';
import {
  fetchSubmissions,
  retrySubmissionSync,
  updateSubmissionStatus,
} from '../lib/api';

interface SubmissionsRegisterProps {
  worksheetConfig: WorksheetConfig | null;
  refreshTrigger: number;
  onStartOnboarding: () => void;
  onOpenWorksheetLink: () => void;
  onToast: (message: string, variant?: 'info' | 'success' | 'error') => void;
}

const STATUS_OPTIONS: Array<{ value: 'ALL' | LifecycleStatus; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'APPROVED', label: 'Approved' },
];

function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((r) => r.map(csvEscape).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const SubmissionsRegister: React.FC<SubmissionsRegisterProps> = ({
  worksheetConfig,
  refreshTrigger,
  onStartOnboarding,
  onOpenWorksheetLink,
  onToast,
}) => {
  const [records, setRecords] = useState<SubmissionRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | LifecycleStatus>('ALL');
  const [expandedRef, setExpandedRef] = useState<string | null>(null);
  const [busyRef, setBusyRef] = useState<string | null>(null);

  const loadRecords = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchSubmissions();
      setRecords(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load submissions.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [refreshTrigger, loadRecords]);

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.lifecycleStatus !== statusFilter) {
        return false;
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      const propMatch = rec.properties.some((p) =>
        p.streetAddress.toLowerCase().includes(q)
      );
      return (
        rec.fullName.toLowerCase().includes(q) ||
        rec.email.toLowerCase().includes(q) ||
        rec.accountId.toLowerCase().includes(q) ||
        rec.submissionRef.toLowerCase().includes(q) ||
        rec.agencyName.toLowerCase().includes(q) ||
        propMatch
      );
    });
  }, [records, searchQuery, statusFilter]);

  const handleStatusChange = async (
    submissionRef: string,
    newStatus: LifecycleStatus
  ) => {
    setBusyRef(submissionRef);
    try {
      const updated = await updateSubmissionStatus(submissionRef, newStatus);
      setRecords((prev) =>
        prev.map((r) => (r.submissionRef === submissionRef ? updated : r))
      );
      onToast(`Updated ${submissionRef} to ${newStatus}.`, 'success');
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Unable to update status.',
        'error'
      );
    } finally {
      setBusyRef(null);
    }
  };

  const handleRetrySync = async (submissionRef: string) => {
    setBusyRef(submissionRef);
    try {
      const updated = await retrySubmissionSync(submissionRef);
      setRecords((prev) =>
        prev.map((r) => (r.submissionRef === submissionRef ? updated : r))
      );
      onToast(`Synced ${submissionRef} to Google Sheet.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Sync failed.', 'error');
    } finally {
      setBusyRef(null);
    }
  };

  const handleExportAccountsCsv = () => {
    const rows = records.map((r) => [
      r.accountId,
      r.submissionRef,
      r.lifecycleStatus,
      r.submittedAt,
      r.fullName,
      r.email,
      r.emailVerified ? 'YES' : 'NO',
      r.mobile,
      r.clientType,
      r.agencyName,
      r.agencyAbn,
      r.teamMembers,
      r.engagementModel,
      r.propertyCount,
      r.notes,
      r.termsAccepted ? 'YES' : 'NO',
    ]);
    downloadCsv('Accounts_Onboarding.csv', ACCOUNTS_HEADERS, rows);
  };

  const handleExportPropertiesCsv = () => {
    const rows = records.flatMap((r) =>
      r.properties.map((p) => [
        p.propertyId,
        p.accountId,
        p.submissionRef,
        p.streetAddress,
        p.propertyType,
        p.bedrooms,
        p.furnishing,
        p.coLivingRooms,
        p.createdAt,
      ])
    );
    downloadCsv('Properties_Register.csv', PROPERTIES_HEADERS, rows);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls Bar */}
      <div className="bg-white border border-[#dce5df] rounded-[6px] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-[#147b79] mb-1">
              Onboarding Register
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-[#142f38] tracking-[-0.025em]">
              {worksheetConfig?.spreadsheetTitle || 'ProInspect_Database'} Submissions
            </h1>
            <p className="text-xs text-[#536875] mt-1">
              {worksheetConfig?.appsScriptUrl ? (
                <>
                  Linked to{' '}
                  <span className="font-mono">
                    {worksheetConfig.accountsTab} / {worksheetConfig.propertiesTab}
                  </span>
                </>
              ) : (
                <>
                  Apps Script webhook not linked yet —{' '}
                  <button
                    type="button"
                    onClick={onOpenWorksheetLink}
                    className="font-semibold text-[#135b60] underline"
                  >
                    configure Worksheet Link
                  </button>{' '}
                  to sync automatically.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadRecords}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[3px] text-xs font-semibold text-[#142f38] bg-[#f5f3ee] border border-[#cbd8d4] hover:bg-[#e9efec] transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {records.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportAccountsCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[3px] text-xs font-semibold text-[#142f38] bg-white border border-[#cbd8d4] hover:bg-[#e9efec] transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Accounts CSV
                </button>
                <button
                  type="button"
                  onClick={handleExportPropertiesCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[3px] text-xs font-semibold text-[#142f38] bg-white border border-[#cbd8d4] hover:bg-[#e9efec] transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Properties CSV
                </button>
              </>
            )}
            {worksheetConfig?.spreadsheetUrl && (
              <a
                href={worksheetConfig.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[3px] text-xs font-semibold text-white bg-[#086e71] hover:bg-[#065c60] transition-colors whitespace-nowrap"
              >
                Open Google Sheet <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Search & Filter */}
        <div className="mt-6 pt-5 border-t border-[#dce5df] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#536875] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, Account ID, or address..."
              className="w-full rounded-[3px] border border-[#c3d0d7] pl-9 pr-3.5 py-2 text-sm text-[#142f38] focus:outline-none focus:border-[#147b79]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#e9efec] border border-[#dce5df] rounded-[3px] self-start md:self-auto overflow-x-auto">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-[2px] transition-colors whitespace-nowrap ${
                  statusFilter === opt.value
                    ? 'bg-white text-[#142f38] shadow-xs'
                    : 'text-[#425961] hover:text-[#142f38]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-[#fdf6f6] border border-[#e5baba] rounded-[3px] px-5 py-3.5 text-sm text-[#9b3030]"
        >
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-[#dce5df] rounded-[6px] overflow-hidden">
        {isLoading ? (
          <div className="divide-y divide-[#dce5df]">
            {[1, 2, 3].map((row) => (
              <div key={row} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-48 bg-[#e9efec] rounded-[2px]" />
                  <div className="h-3 w-72 bg-[#f5f3ee] rounded-[2px]" />
                </div>
                <div className="h-4 w-24 bg-[#e9efec] rounded-[2px]" />
              </div>
            ))}
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-10 text-center">
            <h3 className="text-base font-bold text-[#142f38]">
              {records.length === 0
                ? 'No Onboarding Submissions Yet'
                : 'No Matching Submissions'}
            </h3>
            <p className="text-sm text-[#425961] mt-1.5 max-w-md mx-auto">
              {records.length === 0
                ? 'Complete the 5-step customer onboarding workflow to log the first client profile and property rows.'
                : 'Adjust your search query or lifecycle status filter.'}
            </p>
            {records.length === 0 && (
              <button
                type="button"
                onClick={onStartOnboarding}
                className="mt-5 px-5 py-2.5 rounded-[3px] text-sm font-semibold text-white bg-[#086e71] hover:bg-[#065c60] transition-colors"
              >
                Go to Onboarding Workflow
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f5f3ee] border-b border-[#dce5df] text-[11px] font-bold uppercase tracking-[0.08em] text-[#536875]">
                  <th className="py-3 px-4 w-10" aria-label="Expand" />
                  <th className="py-3 px-4">Reference / ID</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Arrangement</th>
                  <th className="py-3 px-4 text-right">Properties</th>
                  <th className="py-3 px-4">Lifecycle Status</th>
                  <th className="py-3 px-4">Worksheet Sync</th>
                  <th className="py-3 px-4 text-right">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce5df] text-sm">
                {filteredRecords.map((rec) => {
                  const isExpanded = expandedRef === rec.submissionRef;
                  const isBusy = busyRef === rec.submissionRef;
                  return (
                    <React.Fragment key={rec.submissionRef}>
                      <tr className="hover:bg-[#f5f3ee]/60 transition-colors">
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRef(isExpanded ? null : rec.submissionRef)
                            }
                            aria-label="Toggle property details"
                            className="p-1 text-[#536875] hover:text-[#142f38]"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-mono text-xs font-semibold text-[#142f38] block tabular-nums">
                            {rec.submissionRef}
                          </span>
                          <span className="font-mono text-xs text-[#536875] tabular-nums">
                            {rec.accountId}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-[#142f38] block">
                            {rec.fullName}
                          </span>
                          <span className="text-xs text-[#536875]">
                            {rec.email} · {formatClientTypeLabel(rec.clientType)}
                            {rec.agencyName ? ` (${rec.agencyName})` : ''}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium text-[#425961]">
                          {formatEngagementLabel(rec.engagementModel)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#142f38]">
                          {rec.propertyCount}
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            aria-label={`Lifecycle status for ${rec.submissionRef}`}
                            value={rec.lifecycleStatus}
                            disabled={isBusy}
                            onChange={(e) =>
                              handleStatusChange(
                                rec.submissionRef,
                                e.target.value as LifecycleStatus
                              )
                            }
                            className="rounded-[3px] border border-[#cbd8d4] bg-white px-2.5 py-1.5 text-xs font-mono font-semibold text-[#135b60] focus:outline-none focus:border-[#147b79]"
                          >
                            <option value="SUBMITTED">SUBMITTED</option>
                            <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                            <option value="APPROVED">APPROVED</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          {rec.sheetSyncStatus === 'SYNCED' ? (
                            <span className="font-semibold text-[#135b60]">Synced</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span
                                className={
                                  rec.sheetSyncStatus === 'SYNC_ERROR'
                                    ? 'text-[#9b3030] font-semibold'
                                    : 'text-[#536875]'
                                }
                              >
                                {rec.sheetSyncStatus === 'SYNC_ERROR'
                                  ? 'Sync Error'
                                  : 'Not Linked'}
                              </span>
                              {worksheetConfig?.appsScriptUrl && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleRetrySync(rec.submissionRef)}
                                  className="font-semibold text-[#135b60] underline"
                                >
                                  Sync
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right text-xs font-mono tabular-nums text-[#536875]">
                          {new Date(rec.submittedAt).toLocaleDateString('en-AU', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[#f5f3ee]">
                          <td colSpan={8} className="px-6 py-4">
                            <div className="space-y-3 text-xs">
                              <div className="flex flex-wrap gap-x-6 gap-y-1 text-[#425961]">
                                <span>
                                  Mobile: <strong className="font-mono">{rec.mobile}</strong>
                                </span>
                                {rec.agencyAbn && (
                                  <span>
                                    ABN: <strong className="font-mono">{rec.agencyAbn}</strong>
                                  </span>
                                )}
                                {rec.teamMembers && <span>Team: {rec.teamMembers}</span>}
                                {rec.notes && <span>Notes: {rec.notes}</span>}
                                {rec.sheetSyncMessage && (
                                  <span>Sync note: {rec.sheetSyncMessage}</span>
                                )}
                              </div>

                              <div className="font-bold text-[#142f38] pt-1">
                                Linked Properties ({rec.properties.length})
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                {rec.properties.map((p) => (
                                  <div
                                    key={p.propertyId}
                                    className="p-3 rounded-[3px] bg-white border border-[#dce5df] flex items-center justify-between gap-3"
                                  >
                                    <div>
                                      <span className="font-semibold text-[#142f38] block">
                                        {p.streetAddress}
                                      </span>
                                      <span className="text-[#536875]">
                                        {p.propertyType} · {p.bedrooms} Bedrooms · {p.furnishing}
                                        {p.coLivingRooms > 0
                                          ? ` · ${p.coLivingRooms} Co-Living Rooms`
                                          : ''}
                                      </span>
                                    </div>
                                    <span className="font-mono text-[#536875] shrink-0">
                                      {p.propertyId}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
