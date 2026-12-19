
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Search,
  RefreshCw,
} from 'lucide-react';

type LogStatus = 'success' | 'failed' | 'processing';

interface ActivityLog {
  id: string;
  workflow: string;
  trigger: string;
  status: LogStatus;
  processingTime: string;
  timestamp: string;
  detail: string;
}

interface BackendLog {
  id?: string;
  workflow_id?: string;
  workflow_name?: string;
  trigger?: string;
  status?: string;
  processing_time_ms?: number | null;
  detail?: string | null;
  request_id?: string | null;
  created_at?: string;
}

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/workflow-logs?limit=100`;
const AUTO_REFRESH_MS = 30_000;

function StatusCell({ status }: { status: LogStatus }) {
  const map = {
    success: {
      cls: 'border-emerald-100 bg-emerald-50 text-emerald-700',
      icon: CheckCircle2,
      label: 'Success',
    },
    failed: {
      cls: 'border-rose-100 bg-rose-50 text-rose-700',
      icon: AlertTriangle,
      label: 'Failed',
    },
    processing: {
      cls: 'border-blue-100 bg-blue-50 text-blue-700',
      icon: Loader2,
      label: 'Processing',
    },
  } as const;

  const { cls, icon: Icon, label } = map[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${cls}`}
    >
      <Icon
        className={`h-3.5 w-3.5 ${
          status === 'processing' ? 'animate-spin' : ''
        }`}
      />
      {label}
    </span>
  );
}

function formatProcessingTime(ms?: number | null) {
  if (ms === null || ms === undefined || Number.isNaN(ms)) {
    return '—';
  }

  if (ms < 1000) {
    return `${ms} ms`;
  }

  return `${(ms / 1000).toFixed(2)} s`;
}

function normalizeLog(log: BackendLog): ActivityLog {
  const rawStatus = (log.status || 'processing').toLowerCase();

  const status: LogStatus =
    rawStatus === 'success' || rawStatus === 'completed'
      ? 'success'
      : rawStatus === 'failed' || rawStatus === 'error'
        ? 'failed'
        : 'processing';

  return {
    id: log.id || 'unknown',
    workflow: log.workflow_name || log.workflow_id || 'Unknown Workflow',
    trigger: log.trigger || 'Manual',
    status,
    processingTime: formatProcessingTime(log.processing_time_ms),
    timestamp: log.created_at || new Date().toISOString(),
    detail: log.detail || '',
  };
}

export function ActivityLogs() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LogStatus | 'all'>('all');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchLogs = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError('');

    try {
      const response = await fetch(API_URL);

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const result = await response.json();

      const backendLogs: BackendLog[] = Array.isArray(result)
        ? result
        : Array.isArray(result.data)
          ? result.data
          : Array.isArray(result.logs)
            ? result.logs
            : [];

      const formattedLogs = backendLogs.map(normalizeLog);

      setLogs(formattedLogs);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Activity logs fetch error:', err);

      setError(
        'Unable to load activity logs. Check whether the backend server is running.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial load + automatic refresh every 30 seconds
  useEffect(() => {
    fetchLogs();

    const interval = setInterval(() => {
      fetchLogs(true);
    }, AUTO_REFRESH_MS);

    return () => clearInterval(interval);
  }, [fetchLogs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return logs.filter((log) => {
      if (statusFilter !== 'all' && log.status !== statusFilter) {
        return false;
      }

      if (!q) return true;

      return (
        log.id.toLowerCase().includes(q) ||
        log.workflow.toLowerCase().includes(q) ||
        log.trigger.toLowerCase().includes(q) ||
        log.detail.toLowerCase().includes(q) ||
        log.status.toLowerCase().includes(q)
      );
    });
  }, [logs, query, statusFilter]);

  const exportCSV = () => {
    const headers = [
      'Execution ID',
      'Workflow',
      'Trigger',
      'Status',
      'Processing Time',
      'Timestamp',
      'Details',
    ];

    const rows = filtered.map((log) => [
      log.id,
      log.workflow,
      log.trigger,
      log.status,
      log.processingTime,
      log.timestamp,
      log.detail,
    ]);

    const escapeCSV = (value: unknown) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`;

    const csvContent = [
      headers.map(escapeCSV).join(','),
      ...rows.map((row) => row.map(escapeCSV).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `nexora-activity-logs-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) {
      return timestamp;
    }

    return date.toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Search, filters and actions */}
      <div className="rounded-2xl border border-[#e8eef8] bg-white p-4 shadow-[0_4px_20px_rgba(37,99,235,0.045)] sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-56 flex-1 sm:max-w-sm">
            <span className="sr-only">Search logs</span>

            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors" />

            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search execution ID, workflow or details..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-[#fafcff] py-2 pl-10 pr-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all duration-200 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50"
            />
          </label>

          <div className="flex flex-wrap rounded-xl border border-slate-200 bg-[#f8faff] p-1">
            {(['all', 'success', 'failed', 'processing'] as const).map(
              (status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold capitalize transition-all duration-200 ${
                    statusFilter === status
                      ? 'bg-white text-blue-700 shadow-[0_2px_8px_rgba(37,99,235,0.12)] ring-1 ring-blue-100'
                      : 'text-slate-500 hover:bg-white/70 hover:text-slate-800'
                  }`}
                >
                  {status}
                </button>
              )
            )}
          </div>

          <button
            onClick={() => fetchLogs(true)}
            disabled={refreshing}
            className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 transition-all duration-200 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 hover:shadow-[0_3px_12px_rgba(37,99,235,0.08)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                refreshing ? 'animate-spin' : ''
              }`}
            />
            Refresh
          </button>

          <button
            onClick={exportCSV}
            disabled={filtered.length === 0}
            className="ml-auto flex h-11 items-center gap-2 rounded-xl bg-[#2563eb] px-4 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(37,99,235,0.18)] transition-all duration-200 hover:bg-blue-700 hover:shadow-[0_6px_18px_rgba(37,99,235,0.24)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Last refresh information */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <div className="flex items-center gap-2 text-slate-500">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-40" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-500" />
          </span>
          Auto-refresh: every 30 seconds
        </div>

        <span className="text-slate-400">
          {lastUpdated
            ? `Last updated: ${lastUpdated.toLocaleTimeString()}`
            : 'Waiting for data...'}
        </span>
      </div>

      {/* Logs table */}
      <div className="overflow-hidden rounded-2xl border border-[#e6edf8] bg-white shadow-[0_5px_25px_rgba(37,99,235,0.055)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-sm font-bold tracking-tight text-slate-800">
              Execution History
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Monitor and review your workflow activity
            </p>
          </div>

          <span className="rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-700">
            {filtered.length} Records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-[#f8faff] text-[10px] font-bold uppercase tracking-[0.09em] text-slate-500">
                <th className="px-5 py-4">Execution ID</th>
                <th className="px-4 py-4">Workflow</th>
                <th className="px-4 py-4">Trigger</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-4 py-4">Processing Time</th>
                <th className="px-4 py-4">Timestamp</th>
                <th className="px-4 py-4">Details</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center">
                    <div className="inline-flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/50 px-5 py-3 text-sm font-medium text-blue-700">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading live activity logs...
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center">
                    <div className="mx-auto flex max-w-md flex-col items-center">
                      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                        <AlertTriangle className="h-5 w-5" />
                      </div>

                      <p className="text-sm font-medium text-rose-600">
                        {error}
                      </p>

                      <button
                        onClick={() => fetchLogs()}
                        className="mt-4 rounded-xl bg-[#2563eb] px-5 py-2.5 text-xs font-semibold text-white transition-all duration-200 hover:bg-blue-700 hover:shadow-lg hover:shadow-blue-100 active:scale-95"
                      >
                        Retry
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                <>
                  {filtered.map((log) => (
                    <tr
                      key={log.id}
                      className="group transition-all duration-200 hover:bg-[#f7faff]"
                    >
                      <td className="px-5 py-4">
                        <span className="rounded-md bg-blue-50/70 px-2 py-1 font-mono text-[11px] font-semibold text-blue-700 transition-colors group-hover:bg-blue-100">
                          {log.id}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <span className="font-semibold text-slate-800 transition-colors group-hover:text-blue-700">
                          {log.workflow}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-xs font-medium text-slate-500">
                        {log.trigger}
                      </td>

                      <td className="px-4 py-4">
                        <StatusCell status={log.status} />
                      </td>

                      <td className="px-4 py-4">
                        <span className="rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-600">
                          {log.processingTime}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">
                        {formatDate(log.timestamp)}
                      </td>

                      <td className="max-w-xs px-4 py-4 text-xs leading-5 text-slate-500">
                        <p
                          className="line-clamp-2"
                          title={log.detail || 'No additional details'}
                        >
                          {log.detail || '—'}
                        </p>
                      </td>
                    </tr>
                  ))}

                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-16 text-center"
                      >
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-100 bg-slate-50 text-slate-400">
                            <Search className="h-5 w-5" />
                          </div>

                          <p className="text-sm font-semibold text-slate-700">
                            {logs.length === 0
                              ? 'No activity logs yet'
                              : 'No matching records found'}
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            {logs.length === 0
                              ? 'Workflow executions will appear here when available.'
                              : 'Try changing your search or status filter.'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-[#fcfdff] px-5 py-4 sm:px-6">
          <p className="text-xs text-slate-500">
            Showing{' '}
            <span className="font-bold text-slate-700">{filtered.length}</span>{' '}
            of{' '}
            <span className="font-bold text-slate-700">{logs.length}</span>{' '}
            live database executions
          </p>

          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Nexora Workspace
          </span>
        </div>
      </div>
    </div>
  );
}
