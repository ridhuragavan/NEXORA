
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  FileCheck2,
  Flame,
  Server,
  ShieldCheck,
  Inbox,
  RefreshCw,
  Sparkles,
} from 'lucide-react';

import { AreaChart, BarChart } from '../components/charts';
import { Card, CardHeader, PriorityBadge, StatusBadge } from '../components/ui';
import type { RequestItem, RequestStatus } from '../data/types';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/requests`;
const HEALTH_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/health`;

const categoryColors = [
  '#6366F1',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#E11D48',
  '#8B5CF6',
  '#14B8A6',
];

function mapDatabaseRequest(row: any): RequestItem {
  const customerDetails = row.customer_details || {};
  const rawStatus = String(row.status || 'Pending').toLowerCase();

  let status: RequestStatus = 'pending';

  if (rawStatus === 'processing') status = 'processing';
  else if (rawStatus === 'resolved' || rawStatus === 'approved') status = 'approved';
  else if (rawStatus === 'rejected') status = 'rejected';

  return {
    id: String(row.request_id || row.id),
    requesterName: row.requester || customerDetails.name || 'Unknown customer',
    email: row.email || customerDetails.email || '',
    subject: row.subject || 'No subject',
    category: row.classification || row.category || 'Uncategorized',
    priority: String(row.priority || 'medium').toLowerCase() as RequestItem['priority'],
    receivedDate: row.created_at || new Date().toISOString(),
    status,
    message: row.message || '',
    aiSummary: row.ai_summary || 'Waiting for AI analysis.',
    classification: row.classification || row.category || 'Uncategorized',
    confidence: row.confidence ?? 0,
    customer: {
      name: customerDetails.name || row.requester || '',
      email: customerDetails.email || row.email || '',
      company: customerDetails.company || '',
      phone: customerDetails.phone || '',
      accountNumber: customerDetails.accountNumber || '',
      referenceId: customerDetails.referenceId || '',
      referenceLabel: customerDetails.referenceLabel || 'Reference',
    },
    urgency: row.urgency || 'Not assessed',
    suggestedResponse: row.suggested_response || '',
  };
}

/** Generate real request counts for the last 14 days */
function buildRequestTrend(requests: RequestItem[]) {
  const days: { label: string; value: number }[] = [];

  for (let i = 13; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);

    const label = date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
    });

    const count = requests.filter((request) => {
      const requestDate = new Date(request.receivedDate);
      return requestDate.toDateString() === date.toDateString();
    }).length;

    days.push({ label, value: count });
  }

  return days;
}

const cardStyle =
  'rounded-2xl border border-white bg-white shadow-[0_7px_24px_rgba(49,95,203,0.11)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(49,95,203,0.19)]';

const interactiveStyle =
  'transition-all duration-200 active:scale-[0.98]';

function KpiCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  description: string;
  icon: typeof Clock;
  iconBg: string;
}) {
  return (
    <Card className={`group p-5 ${cardStyle}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8995A8]">
            {label}
          </p>

          <p className="mt-3 text-3xl font-bold tracking-tight text-[#263247]">
            {value}
          </p>

          <p className="mt-2 text-xs text-[#8995A8]">
            {description}
          </p>
        </div>

        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EAF0FF] shadow-[0_4px_14px_rgba(49,95,203,0.17)] transition-all duration-300 group-hover:scale-110 group-hover:shadow-[0_6px_18px_rgba(49,95,203,0.25)]">
          <Icon className="h-5 w-5 text-[#315FCB]" />
        </div>
      </div>
    </Card>
  );
}

function RecentActivity({
  items,
  loading,
  error,
  onOpenRequest,
}: {
  items: RequestItem[];
  loading: boolean;
  error: string;
  onOpenRequest: (r: RequestItem) => void;
}) {
  return (
    <Card className={`overflow-hidden ${cardStyle}`}>
      <CardHeader
        title="Recent Requests"
        subtitle="Latest customer requests received"
        action={
          <span className="rounded-lg border border-[#DCE6FF] bg-[#EDF2FF] px-3 py-1.5 text-xs font-semibold text-[#315FCB]">
            {items.length} recent
          </span>
        }
      />

      {loading ? (
        <div className="space-y-3 px-6 py-5">
          {[1, 2, 3].map((item) => (
            <div key={item} className="flex animate-pulse items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-[#EAF0FF]" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-1/2 rounded bg-gray-100" />
                <div className="h-3 w-3/4 rounded bg-gray-100" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-medium text-rose-600">{error}</p>
        </div>
      ) : items.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <Inbox className="mx-auto h-8 w-8 text-[#A5B3CA]" />
          <p className="mt-2 text-sm font-semibold text-[#344054]">
            No requests yet
          </p>
          <p className="mt-1 text-xs text-[#98A2B3]">
            New customer requests will appear here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#EDF0F5]">
          {items.map((r) => (
            <li key={r.id}>
              <button
                onClick={() => onOpenRequest(r)}
                className={`group flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-[#F5F8FF] hover:shadow-[inset_3px_0_0_#315FCB] sm:px-6 ${interactiveStyle}`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-[0_3px_10px_rgba(49,95,203,0.09)] ${
                    r.priority === 'urgent' || r.priority === 'high'
                      ? 'bg-[#FFF0F0] text-rose-600'
                      : 'bg-[#EAF0FF] text-[#315FCB]'
                  }`}
                >
                  {r.priority === 'urgent' || r.priority === 'high' ? (
                    <Flame className="h-4 w-4" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#263247] group-hover:text-[#315FCB]">
                    {r.requesterName}
                  </p>

                  <p className="mt-0.5 truncate text-xs text-[#64748B]">
                    {r.subject}
                  </p>

                  <p className="mt-1 truncate text-[11px] text-[#98A2B3]">
                    {r.id} · {r.category}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <StatusBadge status={r.status} />
                  <p className="mt-1 text-[11px] text-[#98A2B3]">
                    {new Date(r.receivedDate).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function SystemStatus({
  backendHealthy,
  loading,
  totalRequests,
  aiProcessed,
}: {
  backendHealthy: boolean;
  loading: boolean;
  totalRequests: number;
  aiProcessed: number;
}) {
  const services = [
    {
      name: 'Nexora Backend API',
      detail: loading ? 'Checking connection...' : 'Request processing API',
      ok: backendHealthy,
    },
    {
      name: 'AI Request Analysis',
      detail: `${aiProcessed} of ${totalRequests} requests analyzed`,
      ok: totalRequests === 0 || aiProcessed > 0,
    },
    {
      name: 'Request Database',
      detail: loading ? 'Loading requests...' : `${totalRequests} requests available`,
      ok: backendHealthy,
    },
  ];

  return (
    <Card className={`overflow-hidden ${cardStyle}`}>
      <CardHeader title="System Status" subtitle="Nexora services overview" />

      <ul className="divide-y divide-[#EDF0F5]">
        {services.map((s) => (
          <li key={s.name} className="flex items-center gap-3 px-5 py-4 sm:px-6">
            {s.ok ? (
              <BadgeCheck className="h-5 w-5 shrink-0 text-emerald-500" />
            ) : (
              <Clock className="h-5 w-5 shrink-0 text-amber-500" />
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#344054]">
                {s.name}
              </p>
              <p className="text-xs text-[#8995A8]">{s.detail}</p>
            </div>

            <span
              className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                s.ok
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {s.ok ? 'Healthy' : 'Check'}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PendingApprovalsList({
  items,
  loading,
  onOpenRequest,
}: {
  items: RequestItem[];
  loading: boolean;
  onOpenRequest: (r: RequestItem) => void;
}) {
  return (
    <Card className={`overflow-hidden ${cardStyle}`}>
      <CardHeader
        title="Pending Review"
        subtitle="Requests waiting for human review"
        action={
          <span className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
            {items.length} pending
          </span>
        }
      />

      {loading ? (
        <div className="px-6 py-8 text-center text-sm text-[#98A2B3]">
          Loading pending requests...
        </div>
      ) : items.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
          <p className="mt-2 text-sm font-semibold text-[#344054]">
            All caught up!
          </p>
          <p className="mt-1 text-xs text-[#98A2B3]">
            No pending requests to review.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#EDF0F5]">
          {items.slice(0, 6).map((r) => (
            <li key={r.id}>
              <button
                onClick={() => onOpenRequest(r)}
                className={`group flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-[#F5F8FF] hover:shadow-[inset_3px_0_0_#315FCB] sm:px-6 ${interactiveStyle}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-[#263247] group-hover:text-[#315FCB]">
                      {r.requesterName}
                    </p>
                    <PriorityBadge priority={r.priority} />
                  </div>

                  <p className="mt-1 truncate text-xs text-[#64748B]">
                    {r.subject}
                  </p>

                  <p className="mt-1 text-[11px] text-[#98A2B3]">
                    {r.id} · {r.category}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <span className="flex items-center justify-end gap-1 text-xs font-semibold text-amber-600">
                    <Clock className="h-3 w-3" />
                    Pending
                  </span>

                  <p className="mt-1 text-[11px] text-[#98A2B3]">
                    {new Date(r.receivedDate).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function Dashboard({
  onOpenRequest,
}: {
  onOpenRequest: (r: RequestItem) => void;
}) {
  const [databaseRequests, setDatabaseRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [backendHealthy, setBackendHealthy] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setError('');

    try {
      const [requestsResponse, healthResponse] = await Promise.all([
        fetch(API_URL),
        fetch(HEALTH_URL),
      ]);

      const requestsResult = await requestsResponse.json();
      const healthResult = await healthResponse.json();

      if (!requestsResponse.ok || !requestsResult.success) {
        throw new Error(
          requestsResult.message || 'Unable to load dashboard requests.',
        );
      }

      setDatabaseRequests(
        (requestsResult.data || []).map(mapDatabaseRequest),
      );

      setBackendHealthy(
        healthResponse.ok && healthResult?.success !== false,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load dashboard data.',
      );

      setBackendHealthy(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  // Sort requests newest first
  const sortedRequests = useMemo(
    () =>
      [...databaseRequests].sort(
        (a, b) =>
          new Date(b.receivedDate).getTime() -
          new Date(a.receivedDate).getTime(),
      ),
    [databaseRequests],
  );

  // Pending requests
  const pendingRequests = useMemo(
    () => sortedRequests.filter((r) => r.status === 'pending'),
    [sortedRequests],
  );

  // High priority requests
  const urgentRequests = useMemo(
    () =>
      sortedRequests.filter(
        (r) => r.priority === 'urgent' || r.priority === 'high',
      ),
    [sortedRequests],
  );

  // Resolved requests
  const resolvedRequests = useMemo(
    () => sortedRequests.filter((r) => r.status === 'approved'),
    [sortedRequests],
  );

  // Requests analyzed by AI
  const aiProcessed = useMemo(
    () =>
      databaseRequests.filter(
        (r) =>
          r.aiSummary !== 'Waiting for AI analysis.' &&
          Boolean(r.aiSummary),
      ).length,
    [databaseRequests],
  );

  // Requests received today
  const todayRequests = useMemo(() => {
    const today = new Date().toDateString();

    return sortedRequests.filter(
      (r) => new Date(r.receivedDate).toDateString() === today,
    );
  }, [sortedRequests]);

  // Live category distribution
  const categoryData = useMemo(() => {
    const counts: Record<string, number> = {};

    databaseRequests.forEach((r) => {
      const category = r.category || 'Uncategorized';
      counts[category] = (counts[category] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([label, value], index) => ({
        label,
        value,
        color: categoryColors[index % categoryColors.length],
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 7);
  }, [databaseRequests]);

  // Live 14-day request trend
  const requestTrend = useMemo(
    () => buildRequestTrend(databaseRequests),
    [databaseRequests],
  );

  const totalRequests = databaseRequests.length;

  return (
    <div className="min-h-full space-y-6 bg-[#F3F5F9] p-1">
      {/* Dashboard heading */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white bg-white p-5 shadow-[0_6px_22px_rgba(49,95,203,0.10)] sm:p-6">
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#315FCB]">
            NEXORA WORKSPACE
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#263247]">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#8995A8]">
            Monitor your customer support automation at a glance.
          </p>
        </div>

        <button
          onClick={loadDashboard}
          disabled={loading}
          className={`flex items-center gap-2 rounded-xl border border-[#DCE6FF] bg-[#EDF2FF] px-4 py-2.5 text-sm font-semibold text-[#315FCB] shadow-[0_4px_14px_rgba(49,95,203,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#E2EAFF] hover:shadow-[0_7px_18px_rgba(49,95,203,0.20)] active:scale-95 disabled:opacity-50`}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Error banner */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 shadow-[0_4px_14px_rgba(225,29,72,0.07)]">
          <p className="text-sm text-rose-700">{error}</p>
          <button
            onClick={loadDashboard}
            className="shrink-0 text-sm font-semibold text-rose-700 underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Requests"
          value={loading ? '—' : totalRequests}
          description="All requests received"
          icon={FileCheck2}
          iconBg="bg-[#EAF0FF]"
        />

        <KpiCard
          label="Pending Review"
          value={loading ? '—' : pendingRequests.length}
          description="Waiting for approval"
          icon={Clock}
          iconBg="bg-[#EAF0FF]"
        />

        <KpiCard
          label="Urgent Requests"
          value={loading ? '—' : urgentRequests.length}
          description="High or urgent priority"
          icon={Flame}
          iconBg="bg-[#EAF0FF]"
        />

        <KpiCard
          label="Resolved Requests"
          value={loading ? '—' : resolvedRequests.length}
          description="Successfully approved"
          icon={ShieldCheck}
          iconBg="bg-[#EAF0FF]"
        />
      </div>

      {/* Analytics */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className={`overflow-hidden xl:col-span-2 ${cardStyle}`}>
          <CardHeader
            title="Requests Overview"
            subtitle="Real request activity — last 14 days"
            action={
              <span className="rounded-lg border border-[#DCE6FF] bg-[#EDF2FF] px-3 py-1.5 text-xs font-semibold text-[#315FCB]">
                Live Data
              </span>
            }
          />

          <div className="px-5 pb-5 pt-3 sm:px-6">
            <AreaChart data={requestTrend} />
          </div>
        </Card>

        <Card className={`overflow-hidden ${cardStyle}`}>
          <CardHeader
            title="Request Categories"
            subtitle="Distribution by category"
          />

          <div className="px-5 pb-5 pt-3 sm:px-6">
            {loading ? (
              <div className="py-10 text-center text-sm text-[#98A2B3]">
                Loading categories...
              </div>
            ) : categoryData.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#98A2B3]">
                No category data yet.
              </div>
            ) : (
              <BarChart data={categoryData} />
            )}
          </div>
        </Card>
      </div>

      {/* Recent activity and system health */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <RecentActivity
            items={sortedRequests.slice(0, 6)}
            loading={loading}
            error={error}
            onOpenRequest={onOpenRequest}
          />
        </div>

        <SystemStatus
          backendHealthy={backendHealthy}
          loading={loading}
          totalRequests={totalRequests}
          aiProcessed={aiProcessed}
        />
      </div>

      {/* Pending and daily overview */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <PendingApprovalsList
            items={pendingRequests}
            loading={loading}
            onOpenRequest={onOpenRequest}
          />
        </div>

        <Card className={`p-5 sm:p-6 ${cardStyle}`}>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF0FF] shadow-[0_3px_10px_rgba(49,95,203,0.13)]">
              <Server className="h-4 w-4 text-[#315FCB]" />
            </div>

            <h3 className="text-sm font-bold text-[#263247]">
              Today at a Glance
            </h3>
          </div>

          <dl className="mt-5 space-y-4">
            {[
              {
                label: 'Requests received today',
                value: todayRequests.length,
                icon: Inbox,
              },
              {
                label: 'AI analyzed requests',
                value: aiProcessed,
                icon: Sparkles,
              },
              {
                label: 'Awaiting review',
                value: pendingRequests.length,
                icon: Clock,
              },
              {
                label: 'Resolved requests',
                value: resolvedRequests.length,
                icon: CheckCircle2,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#EDF1F8] bg-[#FAFBFE] px-3 py-3 transition-all duration-200 hover:border-[#DCE6FF] hover:bg-[#F3F6FF] hover:shadow-[0_4px_12px_rgba(49,95,203,0.10)]"
              >
                <dt className="flex items-center gap-2 text-sm text-[#64748B]">
                  <row.icon className="h-4 w-4 text-[#5279D4]" />
                  {row.label}
                </dt>

                <dd className="text-sm font-bold text-[#263247]">
                  {loading ? '—' : row.value}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
