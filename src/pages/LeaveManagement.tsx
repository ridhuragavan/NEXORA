import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  Clock3,
  RefreshCw,
  Search,
  X,
  FileText,
  CircleAlert,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Employee {
  id: string;
  full_name: string;
  email: string;
}

interface LeaveRequest {
  id: string;
  employee_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: string;
  created_at: string;
  reviewed_at?: string | null;
  reviewer_note?: string | null;
}

interface LeaveRow extends LeaveRequest {
  employee: Employee;
}

function formatDate(value: string | null | undefined) {
  if (!value) return '—';

  return new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(
    'en-IN',
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    },
  );
}

function formatAppliedDate(value: string | null | undefined) {
  if (!value) return '—';

  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function LeaveManagement() {
  const [rows, setRows] = useState<LeaveRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadLeaves = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError('');

    try {
      const [employeeResult, leaveResult] = await Promise.all([
        supabase
          .from('employees')
          .select('id, full_name, email'),

        supabase
          .from('leave_requests')
          .select(
            'id, employee_id, leave_type, start_date, end_date, reason, status, created_at, reviewed_at, reviewer_note',
          )
          .order('created_at', { ascending: false }),
      ]);

      if (employeeResult.error) throw employeeResult.error;
      if (leaveResult.error) throw leaveResult.error;

      const employees = (employeeResult.data ?? []) as Employee[];
      const requests = (leaveResult.data ?? []) as LeaveRequest[];

      const employeeMap = new Map(
        employees.map((employee) => [employee.id, employee]),
      );

      const mappedRows = requests
        .map((request) => {
          const employee = employeeMap.get(request.employee_id);

          if (!employee) return null;

          return {
            ...request,
            employee,
          };
        })
        .filter((row): row is LeaveRow => row !== null)
        .sort((a, b) => {
          const aPending = a.status?.toLowerCase() === 'pending' ? 0 : 1;
          const bPending = b.status?.toLowerCase() === 'pending' ? 0 : 1;

          if (aPending !== bPending) return aPending - bPending;

          return (
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()
          );
        });

      setRows(mappedRows);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load leave requests.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadLeaves();

    const channel = supabase
      .channel('admin-leave-requests-live')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'leave_requests',
        },
        () => {
          loadLeaves(false);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadLeaves]);

  const pendingCount = rows.filter(
    (row) => row.status?.toLowerCase() === 'pending',
  ).length;

  const approvedCount = rows.filter(
    (row) => row.status?.toLowerCase() === 'approved',
  ).length;

  const rejectedCount = rows.filter(
    (row) => row.status?.toLowerCase() === 'rejected',
  ).length;

  const filteredRows = useMemo(() => {
    const value = search.trim().toLowerCase();

    return rows.filter((row) => {
      const matchesSearch =
        !value ||
        row.employee.full_name.toLowerCase().includes(value) ||
        row.employee.email.toLowerCase().includes(value) ||
        row.leave_type.toLowerCase().includes(value);

      const matchesFilter =
        filter === 'all' || row.status?.toLowerCase() === filter;

      return matchesSearch && matchesFilter;
    });
  }, [rows, search, filter]);

  const updateStatus = async (
    id: string,
    status: 'approved' | 'rejected',
  ) => {
    setUpdatingId(id);
    setError('');
    setSuccess('');

    try {
      const now = new Date().toISOString();

      const { error: updateError } = await supabase
        .from('leave_requests')
        .update({
          status,
          reviewed_at: now,
          updated_at: now,
        })
        .eq('id', id);

      if (updateError) throw updateError;

      setSuccess(
        status === 'approved'
          ? 'Leave request approved successfully.'
          : 'Leave request rejected successfully.',
      );

      await loadLeaves(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update this leave request.',
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadLeaves(false);
  };

  return (
    <div className="min-h-full space-y-6 bg-slate-50/70 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Workforce / Leave
          </p>

          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Leave Requests
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Review employee leave applications and manage decisions.
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
        >
          <RefreshCw
            size={15}
            className={refreshing ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <CircleAlert size={17} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <Check size={17} />
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <LeaveSummary
          label="Pending Requests"
          value={pendingCount}
          icon={<Clock3 size={19} />}
        />

        <LeaveSummary
          label="Approved"
          value={approvedCount}
          icon={<Check size={19} />}
        />

        <LeaveSummary
          label="Rejected"
          value={rejectedCount}
          icon={<X size={19} />}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Employee Applications
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Review the reason and requested dates before making a decision.
              </p>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search employee..."
                className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-slate-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { value: 'all', label: 'All Requests' },
              { value: 'pending', label: 'Pending' },
              { value: 'approved', label: 'Approved' },
              { value: 'rejected', label: 'Rejected' },
            ].map((item) => (
              <button
                key={item.value}
                onClick={() => setFilter(item.value)}
                className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                  filter === item.value
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading leave requests...
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-10 text-center">
            <FileText
              className="mx-auto mb-3 text-slate-300"
              size={28}
            />

            <p className="text-sm font-medium text-slate-700">
              No leave requests found
            </p>

            <p className="mt-1 text-sm text-slate-500">
              New employee applications will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredRows.map((row) => {
              const isPending = row.status?.toLowerCase() === 'pending';
              const isUpdating = updatingId === row.id;

              return (
                <div
                  key={row.id}
                  className="flex flex-col gap-4 p-4 transition hover:bg-slate-50/60 sm:p-5"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {row.employee.full_name}
                        </h3>

                        <LeaveStatus status={row.status} />
                      </div>

                      <p className="mt-1 break-all text-xs text-slate-500">
                        {row.employee.email}
                      </p>
                    </div>

                    <p className="shrink-0 text-xs text-slate-500">
                      Applied {formatAppliedDate(row.created_at)}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-slate-500">Leave Type</p>

                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {row.leave_type}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Start Date</p>

                      <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-800">
                        <CalendarDays
                          size={14}
                          className="text-slate-400"
                        />
                        {formatDate(row.start_date)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">End Date</p>

                      <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-800">
                        <CalendarDays
                          size={14}
                          className="text-slate-400"
                        />
                        {formatDate(row.end_date)}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      Reason
                    </p>

                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                      {row.reason || 'No reason provided.'}
                    </p>
                  </div>

                  {row.reviewer_note && (
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs font-medium text-slate-500">
                        Reviewer Note
                      </p>

                      <p className="mt-1 text-sm text-slate-700">
                        {row.reviewer_note}
                      </p>
                    </div>
                  )}

                  {isPending && (
                    <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                      <button
                        onClick={() => updateStatus(row.id, 'rejected')}
                        disabled={isUpdating}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                      >
                        <X size={15} />
                        Reject
                      </button>

                      <button
                        onClick={() => updateStatus(row.id, 'approved')}
                        disabled={isUpdating}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-sm font-medium text-white transition hover:bg-slate-700 disabled:opacity-50"
                      >
                        <Check size={15} />
                        {isUpdating ? 'Updating...' : 'Approve'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function LeaveSummary({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>

        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
          {icon}
        </div>
      </div>

      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
        {value}
      </p>
    </div>
  );
}

function LeaveStatus({ status }: { status: string }) {
  const normalized = (status || 'pending').toLowerCase();

  const styles =
    normalized === 'approved'
      ? 'bg-emerald-50 text-emerald-700'
      : normalized === 'rejected'
        ? 'bg-red-50 text-red-700'
        : 'bg-amber-50 text-amber-700';

  const label =
    normalized.charAt(0).toUpperCase() + normalized.slice(1);

  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}>
      {label}
    </span>
  );
}