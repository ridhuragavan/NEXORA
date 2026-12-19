
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  FileText,
  Printer,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Check,
  X,
  Building2,
  CalendarDays,
  User,
  BriefcaseBusiness,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const COMPANY_NAME = 'Nexora';

type ApprovalStatus = 'pending' | 'accepted' | 'rejected';

interface SalaryRecord {
  id: string;
  employee_id: string;
  month: string;
  basic: number;
  hra: number;
  allowances: number;
  bonus: number;
  deductions: number;
  netSalary: number;
  currency: string;
  status: 'Paid' | 'Pending';
  paidDate: string;
  approvalStatus: ApprovalStatus;
  approvalDate: string;
  rejectionReason: string;
}

interface Employee {
  id: string;
  employee_id: string;
  full_name: string;
  email: string;
  designation: string;
  department: string;
}

const formatCurrency = (amount: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount || 0);

const formatMonth = (value: string) => {
  if (!value) return 'Unknown Month';

  const date = new Date(`${value}T00:00:00`);

  if (!Number.isNaN(date.getTime()) && /^\d{4}-\d{2}/.test(value)) {
    return date.toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });
  }

  return value;
};

const getMonthSortValue = (month: string) => {
  const date = new Date(`${month}T00:00:00`);

  if (!Number.isNaN(date.getTime())) return date.getTime();

  const parsed = Date.parse(`1 ${month}`);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const normalizeSalary = (row: any): SalaryRecord => {
  const basic = Number(row.basic_salary ?? 0);
  const hra = Number(row.hra ?? 0);
  const allowances = Number(row.allowances ?? 0);
  const bonus = Number(row.bonus ?? 0);
  const deductions = Number(row.deductions ?? 0);

  const calculatedNet = basic + hra + allowances + bonus - deductions;
  const paymentStatus = String(row.payment_status ?? 'pending').toLowerCase();

  const rawApproval = String(
    row.employee_approval_status ?? 'pending'
  ).toLowerCase();

  const approvalStatus: ApprovalStatus =
    rawApproval === 'accepted' || rawApproval === 'rejected'
      ? rawApproval
      : 'pending';

  return {
    id: String(row.id),
    employee_id: String(row.employee_id ?? ''),
    month: String(row.salary_month ?? ''),
    basic,
    hra,
    allowances,
    bonus,
    deductions,
    netSalary: Number(row.net_salary ?? calculatedNet),
    currency: String(row.currency ?? 'INR'),
    status: paymentStatus === 'paid' ? 'Paid' : 'Pending',
    paidDate: row.paid_at
      ? new Date(row.paid_at).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : 'Not paid yet',
    approvalStatus,
    approvalDate: row.employee_approved_at
      ? new Date(row.employee_approved_at).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '',
    rejectionReason: String(row.employee_rejection_reason ?? ''),
  };
};

export function Salary() {
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [salaryRecords, setSalaryRecords] = useState<SalaryRecord[]>([]);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [showPayslip, setShowPayslip] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const [actionLoading, setActionLoading] = useState('');
  const [rejectingId, setRejectingId] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [notification, setNotification] = useState('');
  const [actionError, setActionError] = useState('');

  const fetchSalaryData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      setError('');

      const {
        data: { session },
        error: authError,
      } = await supabase.auth.getSession();

      if (authError) throw authError;

      if (!session?.access_token) {
        throw new Error('Please login to view your salary details.');
      }

      const response = await fetch(`${API_URL}/employee/salary`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to load salary records.');
      }

      if (!result.employee) {
        throw new Error('Employee profile not found.');
      }

      const employeeData = result.employee;

      setEmployee({
        id: String(employeeData.id),
        employee_id: String(employeeData.employee_id ?? ''),
        full_name: String(employeeData.full_name ?? 'Employee'),
        email: String(employeeData.email ?? session.user.email ?? ''),
        designation: String(employeeData.designation ?? 'Employee'),
        department: String(employeeData.department ?? ''),
      });

      const records: SalaryRecord[] = (result.data ?? []).map(normalizeSalary);

      records.sort(
        (a, b) => getMonthSortValue(b.month) - getMonthSortValue(a.month)
      );

      setSalaryRecords(records);

      setSelectedMonth((previousMonth) => {
        if (previousMonth && records.some((r) => r.month === previousMonth)) {
          return previousMonth;
        }
        return records[0]?.month ?? '';
      });
    } catch (err) {
      console.error('Salary fetch error:', err);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load salary information.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSalaryData();
  }, [fetchSalaryData]);

  const sortedRecords = useMemo(
    () =>
      [...salaryRecords].sort(
        (a, b) => getMonthSortValue(b.month) - getMonthSortValue(a.month)
      ),
    [salaryRecords]
  );

  const salary = useMemo(
    () => salaryRecords.find((record) => record.month === selectedMonth),
    [salaryRecords, selectedMonth]
  );

  const totalEarnings = salary
    ? salary.basic + salary.hra + salary.allowances + salary.bonus
    : 0;

  const handleApproval = async (
    record: SalaryRecord,
    status: 'accepted' | 'rejected'
  ) => {
    try {
      setActionError('');
      setNotification('');

      if (status === 'rejected' && !rejectionReason.trim()) {
        setActionError('Please enter a reason before rejecting this salary.');
        return;
      }

      setActionLoading(record.id);

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error('Your login session has expired. Please login again.');
      }

      const response = await fetch(
        `${API_URL}/employee/salary/${record.id}/approval`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            status,
            rejection_reason:
              status === 'rejected' ? rejectionReason.trim() : null,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to update salary approval.');
      }

      const approvalDate = new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

      setSalaryRecords((previous) =>
        previous.map((item) =>
          item.id === record.id
            ? {
                ...item,
                approvalStatus: status,
                approvalDate,
                rejectionReason:
                  status === 'rejected' ? rejectionReason.trim() : '',
              }
            : item
        )
      );

      setRejectingId('');
      setRejectionReason('');

      setNotification(
        status === 'accepted'
          ? `Your ${formatMonth(record.month)} salary details have been accepted successfully.`
          : `Your ${formatMonth(record.month)} salary details have been rejected.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Something went wrong.'
      );
    } finally {
      setActionLoading('');
    }
  };

  const handlePrint = () => window.print();

  const approvalLabel = (status: ApprovalStatus) => {
    if (status === 'accepted') return 'Accepted';
    if (status === 'rejected') return 'Rejected';
    return 'Awaiting Acceptance';
  };

  const approvalStyle = (status: ApprovalStatus) => {
    if (status === 'accepted') return 'bg-emerald-50 text-emerald-700';
    if (status === 'rejected') return 'bg-rose-50 text-rose-700';
    return 'bg-amber-50 text-amber-700';
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50">
            <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
          </div>
          <p className="mt-4 text-sm font-medium text-slate-600">
            Loading your salary details...
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Please wait while we retrieve your payslips
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">
            Employee workspace
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Salary & Payslip
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View your monthly salary details.
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-white p-6">
          <div className="flex items-start gap-4">
            <AlertCircle className="h-5 w-5 text-rose-600" />
            <div>
              <p className="font-semibold text-slate-900">
                Unable to load salary details
              </p>
              <p className="mt-1 text-sm text-slate-500">{error}</p>
              <button
                onClick={() => fetchSalaryData()}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white"
              >
                <RefreshCw size={15} /> Retry
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (salaryRecords.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">
            Employee workspace
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Salary & Payslip
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View your monthly salary details.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <Wallet className="mx-auto h-12 w-12 text-blue-500" />
          <h2 className="mt-5 text-lg font-semibold text-slate-900">
            No salary records found
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Salary records will appear here once the administrator adds them.
          </p>
          <button
            onClick={() => fetchSalaryData(true)}
            disabled={refreshing}
            className="mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">
            Employee workspace
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Salary & Payslip
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review your monthly salary and confirm the salary details.
          </p>
        </div>

        <button
          onClick={() => fetchSalaryData(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-600"
        >
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Notifications */}
      {notification && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
          <div className="flex-1">{notification}</div>
          <button onClick={() => setNotification('')} aria-label="Close">
            <X size={17} />
          </button>
        </div>
      )}

      {actionError && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span className="flex-1">{actionError}</span>
          <button onClick={() => setActionError('')} aria-label="Close">
            <X size={17} />
          </button>
        </div>
      )}

      {/* Monthly Salary Cards */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Your Monthly Salary
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Review each month's payslip and accept or reject the salary details.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {sortedRecords.map((record) => (
            <div
              key={record.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_5px_20px_rgba(15,23,42,0.035)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <FileText size={20} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900">
                      {formatMonth(record.month)}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Employee ID: {employee?.employee_id ?? '—'}
                    </p>
                  </div>
                </div>

                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${approvalStyle(record.approvalStatus)}`}
                >
                  {approvalLabel(record.approvalStatus)}
                </span>
              </div>

              <div className="mt-5 rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">
                  Net Salary
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {formatCurrency(record.netSalary, record.currency)}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                  <span className="text-slate-500">
                    Payment:{' '}
                    <strong
                      className={
                        record.status === 'Paid'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }
                    >
                      {record.status}
                    </strong>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="text-slate-500">
                    Approval:{' '}
                    <strong className="text-slate-700">
                      {approvalLabel(record.approvalStatus)}
                    </strong>
                  </span>
                </div>
              </div>

              {record.approvalStatus === 'rejected' &&
                record.rejectionReason && (
                  <div className="mt-3 rounded-lg border border-rose-100 bg-rose-50 p-3 text-xs text-rose-700">
                    <strong>Rejection reason:</strong>{' '}
                    {record.rejectionReason}
                  </div>
                )}

              {record.approvalStatus === 'accepted' && (
                <p className="mt-3 flex items-center gap-1.5 text-xs text-emerald-700">
                  <CheckCircle2 size={14} />
                  Accepted {record.approvalDate ? `on ${record.approvalDate}` : ''}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    setSelectedMonth(record.month);
                    setShowPayslip(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
                >
                  <FileText size={15} />
                  View Payslip
                </button>

                {record.approvalStatus === 'pending' && (
                  <>
                    <button
                      onClick={() => handleApproval(record, 'accepted')}
                      disabled={actionLoading === record.id}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {actionLoading === record.id ? (
                        <RefreshCw size={15} className="animate-spin" />
                      ) : (
                        <Check size={15} />
                      )}
                      Accept
                    </button>

                    <button
                      onClick={() => {
                        setRejectingId(
                          rejectingId === record.id ? '' : record.id
                        );
                        setRejectionReason('');
                        setActionError('');
                      }}
                      disabled={actionLoading === record.id}
                      className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                    >
                      <X size={15} />
                      Reject
                    </button>
                  </>
                )}
              </div>

              {rejectingId === record.id && (
                <div className="mt-4 space-y-3 rounded-xl border border-rose-100 bg-rose-50/60 p-4">
                  <label className="block text-sm font-semibold text-slate-800">
                    Reason for rejecting this salary
                  </label>
                  <textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    rows={3}
                    placeholder="Explain why you are rejecting these salary details..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-rose-300 focus:ring-4 focus:ring-rose-500/10"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleApproval(record, 'rejected')}
                      disabled={actionLoading === record.id}
                      className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      {actionLoading === record.id
                        ? 'Submitting...'
                        : 'Confirm Rejection'}
                    </button>
                    <button
                      onClick={() => {
                        setRejectingId('');
                        setRejectionReason('');
                      }}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {record.approvalStatus !== 'pending' && (
                <p className="mt-3 text-xs text-slate-400">
                  Your response for this month's salary has been submitted.
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Professional Payslip Modal */}
      {showPayslip && salary && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPayslip(false);
          }}
        >
          <div className="relative flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-8">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Salary Payslip
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {formatMonth(salary.month)}
                </p>
              </div>
              <button
                onClick={() => setShowPayslip(false)}
                className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100"
                aria-label="Close payslip"
              >
                <X size={19} />
              </button>
            </div>

            {/* Payslip Content */}
            <div className="overflow-y-auto p-4 sm:p-8">
              <div
                id="payslip-document"
                className="mx-auto max-w-3xl border border-slate-200 bg-white p-5 sm:p-9"
              >
                {/* Company and Payslip Title */}
                <div className="flex flex-col justify-between gap-5 border-b-2 border-slate-800 pb-6 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-700 text-white">
                        <Building2 size={25} />
                      </div>
                      <div>
                        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                          {COMPANY_NAME}
                        </h1>
                        <p className="mt-0.5 text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
                          Employee Salary Statement
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                      Payslip for
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-slate-900">
                      {formatMonth(salary.month)}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Generated on{' '}
                      {new Date().toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                </div>

                {/* Employee Information */}
                <div className="mt-7">
                  <div className="mb-3 flex items-center gap-2">
                    <User size={16} className="text-blue-700" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800">
                      Employee Information
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-x-8 gap-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 sm:p-5">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Employee Name
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {employee?.full_name || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Employee ID
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {employee?.employee_id || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Designation
                      </p>
                      <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <BriefcaseBusiness size={14} className="text-slate-400" />
                        {employee?.designation || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Department
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">
                        {employee?.department || '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Salary Period and Payment */}
                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center gap-2 text-slate-500">
                      <CalendarDays size={15} />
                      <p className="text-xs font-semibold uppercase tracking-wider">
                        Salary Period
                      </p>
                    </div>
                    <p className="mt-2 text-sm font-bold text-slate-900">
                      {formatMonth(salary.month)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center gap-2 text-slate-500">
                      <Wallet size={15} />
                      <p className="text-xs font-semibold uppercase tracking-wider">
                        Payment Status
                      </p>
                    </div>
                    <p
                      className={`mt-2 text-sm font-bold ${
                        salary.status === 'Paid'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {salary.status}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Payment date: {salary.paidDate}
                    </p>
                  </div>
                </div>

                {/* Earnings Table */}
                <div className="mt-7">
                  <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-800">
                    Earnings
                  </h3>
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="flex justify-between bg-slate-100 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <span>Salary Component</span>
                      <span>Amount</span>
                    </div>
                    {[
                      ['Basic Salary', salary.basic],
                      ['House Rent Allowance (HRA)', salary.hra],
                      ['Other Allowances', salary.allowances],
                      ['Bonus', salary.bonus],
                    ].map(([label, amount]) => (
                      <div
                        key={String(label)}
                        className="flex justify-between border-t border-slate-100 px-4 py-3"
                      >
                        <span className="text-sm text-slate-700">
                          {String(label)}
                        </span>
                        <span className="text-sm font-semibold tabular-nums text-slate-900">
                          {formatCurrency(Number(amount), salary.currency)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-slate-200 bg-slate-50 px-4 py-3.5">
                      <span className="text-sm font-bold text-slate-900">
                        Total Earnings
                      </span>
                      <span className="text-sm font-bold tabular-nums text-slate-900">
                        {formatCurrency(totalEarnings, salary.currency)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Deductions Table */}
                <div className="mt-6">
                  <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-800">
                    Deductions
                  </h3>
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="flex justify-between bg-slate-100 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <span>Deduction Component</span>
                      <span>Amount</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-100 px-4 py-3">
                      <span className="text-sm text-slate-700">
                        PF / Other Deductions
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-rose-600">
                        -{formatCurrency(salary.deductions, salary.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 bg-slate-50 px-4 py-3.5">
                      <span className="text-sm font-bold text-slate-900">
                        Total Deductions
                      </span>
                      <span className="text-sm font-bold tabular-nums text-rose-600">
                        -{formatCurrency(salary.deductions, salary.currency)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Net Salary */}
                <div className="mt-7 rounded-xl border-2 border-blue-700 bg-blue-50/70 p-5">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-blue-800">
                        Net Salary Payable
                      </p>
                      <p className="mt-1 text-xs text-blue-700">
                        Total earnings minus deductions
                      </p>
                    </div>
                    <p className="text-2xl font-extrabold tabular-nums text-blue-900">
                      {formatCurrency(salary.netSalary, salary.currency)}
                    </p>
                  </div>
                </div>

                {/* Employee Acknowledgement */}
                <div className="mt-6 rounded-xl border border-slate-200 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Employee Acknowledgement
                  </h3>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <span
                      className={`inline-flex rounded-full px-3 py-1.5 text-xs font-bold ${approvalStyle(salary.approvalStatus)}`}
                    >
                      {approvalLabel(salary.approvalStatus)}
                    </span>
                    {salary.approvalDate && (
                      <span className="text-xs text-slate-500">
                        Response date: {salary.approvalDate}
                      </span>
                    )}
                  </div>
                  {salary.rejectionReason && (
                    <p className="mt-3 text-xs text-rose-700">
                      Rejection reason: {salary.rejectionReason}
                    </p>
                  )}
                </div>

                {/* Footer */}
                <div className="mt-8 border-t border-slate-300 pt-5">
                  <p className="text-center text-xs leading-5 text-slate-500">
                    This is a computer-generated salary statement issued by{' '}
                    {COMPANY_NAME}. No physical signature is required.
                  </p>
                  <p className="mt-2 text-center text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                    {COMPANY_NAME} • Confidential Employee Document
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-8">
              <button
                onClick={() => setShowPayslip(false)}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
              <button
                onClick={handlePrint}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Printer size={16} />
                Print Payslip
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }

          #payslip-document,
          #payslip-document * {
            visibility: visible !important;
          }

          #payslip-document {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            border: none !important;
            padding: 12mm !important;
            box-shadow: none !important;
          }

          @page {
            size: A4;
            margin: 8mm;
          }
        }
      `}</style>
    </div>
  );
}
