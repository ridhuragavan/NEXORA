
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  BrainCircuit,
  CheckCircle2,
  FileText,
  Flame,
  Play,
  Settings2,
  Workflow as WorkflowIcon,
  Zap,
  RefreshCw,
  Power,
} from 'lucide-react';

import { Card, CardHeader } from '../components/ui';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

type WorkflowStatus = 'active' | 'paused' | 'error';

type WorkflowStep = {
  name: string;
  type: string;
  detail: string;
};

type DBWorkflow = {
  id: string;
  name: string;
  enabled: boolean;
  description?: string | null;
  trigger?: string | null;
  steps?: WorkflowStep[] | null;
  updated_at?: string | null;
};

type WorkflowLog = {
  id: string;
  workflow_id: string;
  workflow_name?: string;
  trigger?: string;
  status: 'success' | 'failed' | 'processing';
  processing_time_ms: number | null;
  detail: string | null;
  request_id: string | null;
  created_at: string;
};

type Workflow = {
  id: string;
  name: string;
  description: string;
  status: WorkflowStatus;
  executions: number;
  successRate: number;
  avgProcessingTime: string;
  lastExecuted: string;
  trigger: string;
  steps: WorkflowStep[];
};

type WorkflowStats = {
  executions: number;
  successRate: number;
  avgProcessingTime: string;
  lastExecuted: string;
};

const icons = [BrainCircuit, FileText, Bot, Flame];

function StatusPill({ status }: { status: WorkflowStatus }) {
  const map = {
    active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    paused: 'bg-amber-50 text-amber-700 ring-amber-200',
    error: 'bg-rose-50 text-rose-700 ring-rose-200',
  };

  const label = {
    active: 'Active',
    paused: 'Paused',
    error: 'Error',
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${map[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label[status]}
    </span>
  );
}

function formatDate(date?: string | null) {
  if (!date) return 'Never';

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return 'Never';

  return parsed.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(ms?: number | null) {
  if (ms == null || !Number.isFinite(ms)) return '—';

  if (ms < 1000) return `${Math.round(ms)} ms`;

  return `${(ms / 1000).toFixed(2)} s`;
}

function calculateStats(logs: WorkflowLog[]): WorkflowStats {
  const total = logs.length;

  const successful = logs.filter(
    (log) => log.status === 'success',
  ).length;

  const validTimes = logs
    .map((log) => log.processing_time_ms)
    .filter((time): time is number => typeof time === 'number');

  const averageTime =
    validTimes.length > 0
      ? validTimes.reduce((sum, time) => sum + time, 0) /
        validTimes.length
      : null;

  const lastLog = logs.length > 0 ? logs[0] : null;

  return {
    executions: total,
    successRate:
      total > 0 ? Math.round((successful / total) * 100) : 0,
    avgProcessingTime:
      averageTime == null ? '—' : formatDuration(averageTime),
    lastExecuted: lastLog?.created_at || '',
  };
}

function WorkflowDetail({
  workflow,
  stats,
  logs,
  onBack,
  onRun,
  isRunning,
}: {
  workflow: Workflow;
  stats: WorkflowStats;
  logs: WorkflowLog[];
  onBack: () => void;
  onRun: (id: string) => void;
  isRunning: boolean;
}) {
  const workflowLogs = logs
    .filter((log) => log.workflow_id === workflow.id)
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime(),
    );

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="group inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-slate-500 transition-all duration-200 hover:bg-blue-50 hover:text-blue-700"
      >
        <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1" />
        Back to all workflows
      </button>

      <Card className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-0 shadow-sm">
        <div className="border-b border-slate-100 bg-gradient-to-r from-blue-50/70 via-white to-white p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-blue-100 bg-white text-blue-600 shadow-sm">
                <WorkflowIcon className="h-7 w-7" />
              </div>

              <div className="min-w-0 pt-0.5">
                <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  {workflow.name}
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                  {workflow.description || 'No description available in database.'}
                </p>
              </div>
            </div>

            <StatusPill status={workflow.status} />
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4 sm:p-6">
          {[
            {
              label: 'Total Executions',
              value: stats.executions.toLocaleString(),
            },
            {
              label: 'Success Rate',
              value: `${stats.successRate}%`,
            },
            {
              label: 'Avg. Processing Time',
              value: stats.avgProcessingTime,
            },
            {
              label: 'Last Executed',
              value: formatDate(stats.lastExecuted),
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-4 transition-colors duration-200 hover:border-blue-100 hover:bg-blue-50/40"
            >
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {stat.label}
              </dt>

              <dd className="mt-2 break-words text-lg font-bold tracking-tight text-slate-800">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <CardHeader
          title="Pipeline Steps"
          subtitle={`Trigger: ${workflow.trigger || 'Not configured'}`}
        />

        <ol className="px-5 py-5 sm:px-6">
          {workflow.steps.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">
              No pipeline steps available in database.
            </p>
          ) : (
            workflow.steps.map((step, i) => (
              <li
                key={`${step.name}-${i}`}
                className="relative flex gap-4 pb-7 last:pb-0"
              >
                {i < workflow.steps.length - 1 && (
                  <span className="absolute bottom-0 left-[17px] top-9 w-px bg-blue-100" />
                )}

                <span className="z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-xs font-bold text-blue-700">
                  {i + 1}
                </span>

                <div className="min-w-0 flex-1 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-800">
                      {step.name}
                    </p>

                    {step.type && (
                      <span className="rounded-md border border-violet-100 bg-violet-50 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-violet-600">
                        {step.type}
                      </span>
                    )}
                  </div>

                  {step.detail && (
                    <p className="mt-1.5 text-xs leading-5 text-slate-500">
                      {step.detail}
                    </p>
                  )}
                </div>
              </li>
            ))
          )}
        </ol>
      </Card>

      <Card className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <CardHeader
          title="Recent Executions"
          subtitle="Execution history from backend database"
        />

        <div className="divide-y divide-slate-100">
          {workflowLogs.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-slate-500">
              No executions recorded in database yet.
            </p>
          ) : (
            workflowLogs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors duration-200 hover:bg-slate-50/70 sm:px-6"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800">
                    {log.trigger || 'Workflow run'}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    {formatDate(log.created_at)}
                  </p>

                  {log.detail && (
                    <p className="mt-1.5 max-w-xl text-xs leading-5 text-slate-500">
                      {log.detail}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-xs font-medium text-slate-500">
                    {formatDuration(log.processing_time_ms)}
                  </span>

                  <span
                    className={`rounded-full px-3 py-1.5 text-[11px] font-bold capitalize ${
                      log.status === 'success'
                        ? 'bg-emerald-50 text-emerald-700'
                        : log.status === 'failed'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {log.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <div className="flex justify-end">
        <button
          onClick={() => onRun(workflow.id)}
          disabled={isRunning}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
        >
          {isRunning ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}

          {isRunning ? 'Running test...' : 'Test run workflow'}
        </button>
      </div>
    </div>
  );
}

export function Workflows() {
  const [dbWorkflows, setDbWorkflows] = useState<DBWorkflow[]>([]);
  const [logs, setLogs] = useState<WorkflowLog[]>([]);
  const [selected, setSelected] = useState<Workflow | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async (showLoader = false) => {
    if (showLoader) {
      setRefreshing(true);
    }

    try {
      setError('');

      const [workflowResponse, logResponse] = await Promise.all([
        fetch(`${API}/workflows`),
        fetch(`${API}/workflow-logs?limit=100`),
      ]);

      if (!workflowResponse.ok) {
        throw new Error('Failed to fetch workflows from backend.');
      }

      if (!logResponse.ok) {
        throw new Error('Failed to fetch workflow execution logs.');
      }

      const workflowJson = await workflowResponse.json();
      const logJson = await logResponse.json();

      if (!workflowJson.success) {
        throw new Error(
          workflowJson.message || 'Workflow fetch failed.',
        );
      }

      if (!logJson.success) {
        throw new Error(
          logJson.message || 'Workflow logs fetch failed.',
        );
      }

      setDbWorkflows(
        Array.isArray(workflowJson.data) ? workflowJson.data : [],
      );

      setLogs(
        Array.isArray(logJson.data) ? logJson.data : [],
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load workflow information.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      loadData();
    }, 15000);

    return () => window.clearInterval(interval);
  }, [loadData]);

  const liveWorkflows = useMemo(() => {
    return dbWorkflows.map((dbWorkflow) => {
      const workflowLogs = logs
        .filter((log) => log.workflow_id === dbWorkflow.id)
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime(),
        );

      const stats = calculateStats(workflowLogs);

      const workflow: Workflow = {
        id: dbWorkflow.id,
        name: dbWorkflow.name,
        description: dbWorkflow.description || '',
        status: dbWorkflow.enabled ? 'active' : 'paused',
        executions: stats.executions,
        successRate: stats.successRate,
        avgProcessingTime: stats.avgProcessingTime,
        lastExecuted: stats.lastExecuted,
        trigger: dbWorkflow.trigger || '',
        steps: Array.isArray(dbWorkflow.steps) ? dbWorkflow.steps : [],
      };

      return {
        workflow,
        stats,
      };
    });
  }, [dbWorkflows, logs]);

  const activeCount = liveWorkflows.filter(
    (item) => item.workflow.status === 'active',
  ).length;

  const totalExecutions = liveWorkflows.reduce(
    (total, item) => total + item.stats.executions,
    0,
  );

  const totalSuccesses = logs.filter(
    (log) => log.status === 'success',
  ).length;

  const overallSuccessRate =
    logs.length > 0
      ? Math.round((totalSuccesses / logs.length) * 100)
      : 0;

  const toggleWorkflow = async (id: string, enabled: boolean) => {
    setBusyId(id);
    setActionMessage('');
    setError('');

    try {
      const response = await fetch(`${API}/workflows/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ enabled }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Workflow update failed.',
        );
      }

      setActionMessage(
        result.message || 'Workflow status updated successfully.',
      );

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to update workflow status.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const runWorkflow = async (id: string) => {
    setBusyId(id);
    setActionMessage('');
    setError('');

    try {
      const response = await fetch(`${API}/workflows/${id}/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Workflow test run failed.',
        );
      }

      setActionMessage(
        result.message || 'Workflow test completed successfully.',
      );

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Workflow test run failed.',
      );

      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const selectedItem = selected
    ? liveWorkflows.find(
        (item) => item.workflow.id === selected.id,
      )
    : null;

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 text-sm font-medium text-slate-500 shadow-sm">
          <RefreshCw className="h-5 w-5 animate-spin text-blue-600" />
          Loading workflows from database...
        </div>
      </div>
    );
  }

  if (selected && selectedItem) {
    return (
      <WorkflowDetail
        workflow={selectedItem.workflow}
        stats={selectedItem.stats}
        logs={logs}
        onBack={() => setSelected(null)}
        onRun={runWorkflow}
        isRunning={busyId === selected.id}
      />
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-700">
          <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" />
          {error}
        </div>
      )}

      {actionMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {actionMessage}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm">
        <div>
          <p className="text-sm font-semibold text-slate-800">
            Workflow overview
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {liveWorkflows.length} workflows loaded from database
          </p>
        </div>

        <button
          onClick={() => loadData(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-200 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
          />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {liveWorkflows.length === 0 ? (
        <Card className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-500">
            <WorkflowIcon className="h-7 w-7" />
          </div>

          <p className="mt-4 font-semibold text-slate-800">
            No workflows found
          </p>

          <p className="mt-1 text-sm text-slate-500">
            No workflow records were returned from the database.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {liveWorkflows.map(({ workflow: wf, stats }, i) => {
            const Icon = icons[i % icons.length];
            const isBusy = busyId === wf.id;

            return (
              <Card
                key={wf.id}
                className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-950/[0.04] sm:p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600 transition-colors duration-200 group-hover:bg-blue-100">
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 pt-0.5">
                      <h3 className="text-base font-bold tracking-tight text-slate-800">
                        {wf.name}
                      </h3>

                      <p className="mt-1.5 line-clamp-2 max-w-md text-sm leading-5 text-slate-500">
                        {wf.description || 'Description not configured in database.'}
                      </p>
                    </div>
                  </div>

                  <StatusPill status={wf.status} />
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Executions
                    </p>

                    <p className="mt-1.5 text-base font-bold text-slate-800">
                      {stats.executions.toLocaleString()}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Success Rate
                    </p>

                    <p className="mt-1.5 text-base font-bold text-emerald-600">
                      {stats.successRate}%
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Avg. Time
                    </p>

                    <p className="mt-1.5 text-base font-bold text-slate-800">
                      {stats.avgProcessingTime}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Last Run
                    </p>

                    <p className="mt-1.5 text-sm font-bold text-slate-800">
                      {formatDate(stats.lastExecuted)}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
                  <p className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-500">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                      <Zap className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate">
                      Trigger: {wf.trigger || 'Not configured'}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() =>
                        toggleWorkflow(
                          wf.id,
                          wf.status !== 'active',
                        )
                      }
                      disabled={isBusy}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
                        wf.status === 'active'
                          ? 'border-amber-200 bg-amber-50 text-amber-700 hover:border-amber-300 hover:bg-amber-100'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-100'
                      }`}
                    >
                      {isBusy ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Power className="h-3.5 w-3.5" />
                      )}

                      {wf.status === 'active' ? 'Pause' : 'Enable'}
                    </button>

                    <button
                      onClick={() => setSelected(wf)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition-all duration-200 hover:border-blue-200 hover:bg-blue-100"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      View details
                    </button>

                    <button
                      onClick={() => runWorkflow(wf.id)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/15 transition-all duration-200 hover:bg-blue-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isBusy ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}

                      Test Run
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>

            <p className="text-sm leading-6 text-slate-600">
              <span className="font-bold text-slate-800">
                {activeCount} of {liveWorkflows.length} workflows active
              </span>
              {' · '}
              {totalExecutions.toLocaleString()} total recorded executions
              {' · '}
              {overallSuccessRate}% success rate from recorded logs
            </p>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
              error
                ? 'bg-rose-50 text-rose-700'
                : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {error ? 'Connection issue' : 'Database connected'}
          </span>
        </div>
      </Card>
    </div>
  );
}
