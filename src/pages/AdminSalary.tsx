
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Wallet, Plus, Search, RefreshCw, X, Save, IndianRupee,
  Users, CalendarDays, CheckCircle2, Clock, AlertCircle,
  Pencil, Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

type Employee = {
  id: string;
  employee_id?: string;
  full_name: string;
  email: string;
  designation?: string;
  department?: string;
};

type SalaryRecord = {
  id: string;
  employee_id: string;
  salary_month: string;
  basic_salary: number;
  allowances: number;
  deductions: number;
  bonus: number;
  net_salary: number;
  currency: string;
  payment_status: string;
  paid_at?: string | null;
  notes?: string | null;
  created_at?: string;
  employee_approval_status?: 'pending' | 'accepted' | 'rejected' | null;
  employee_approved_at?: string | null;
  employee_rejection_reason?: string | null;
};

const initialForm = {
  employee_id: '',
  salary_month: new Date().toISOString().slice(0, 7),
  basic_salary: '',
  allowances: '0',
  bonus: '0',
  deductions: '0',
  currency: 'INR',
  payment_status: 'Pending',
  notes: '',
};

const formatMoney = (amount: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount || 0);

const formatMonth = (value: string) => {
  if (!value) return '-';

  const date = new Date(`${value.slice(0, 7)}-01T00:00:00`);

  return date.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
};

const isPaid = (status?: string) =>
  String(status || '').toLowerCase() === 'paid';

const getApprovalStatus = (status?: string | null) => {
  const value = String(status || 'pending').toLowerCase();

  if (value === 'accepted') return 'accepted';
  if (value === 'rejected') return 'rejected';

  return 'pending';
};

export function AdminSalary() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<SalaryRecord[]>([]);
  const [form, setForm] = useState(initialForm);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState<SalaryRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const basic = Number(form.basic_salary) || 0;
  const allowances = Number(form.allowances) || 0;
  const bonus = Number(form.bonus) || 0;
  const deductions = Number(form.deductions) || 0;
  const netSalary = basic + allowances + bonus - deductions;

  const getAuthHeaders = useCallback(async () => {
    const { data, error: authError } = await supabase.auth.getSession();

    if (authError || !data.session?.access_token) {
      throw new Error('Session expired. Please login again.');
    }

    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.session.access_token}`,
    };
  }, []);

  const loadData = useCallback(async (showLoader = true) => {
    if (showLoader) {
      setLoading(true);
    }

    try {
      const headers = await getAuthHeaders();

      const [employeeResponse, salaryResponse] = await Promise.all([
        fetch(`${API_URL}/employees`, { headers }),
        fetch(`${API_URL}/salary`, { headers }),
      ]);

      const employeeData = await employeeResponse.json();
      const salaryData = await salaryResponse.json();

      if (!employeeResponse.ok) {
        throw new Error(employeeData.message || 'Unable to load employees.');
      }

      if (!salaryResponse.ok) {
        throw new Error(salaryData.message || 'Unable to load salary records.');
      }

      const employeeList = Array.isArray(employeeData)
        ? employeeData
        : employeeData.employees || employeeData.data || [];

      const salaryList = Array.isArray(salaryData)
        ? salaryData
        : salaryData.records || salaryData.salaryRecords || salaryData.data || [];

      setEmployees(employeeList);
      setRecords(salaryList);
      setError('');
    } catch (err) {
      if (showLoader) {
        setError(
          err instanceof Error
            ? err.message
            : 'Something went wrong while loading data.',
        );
      }
    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  }, [getAuthHeaders]);

  // Initial load
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Automatically refresh salary approval status every 5 seconds.
  useEffect(() => {
    const interval = window.setInterval(() => {
      loadData(false);
    }, 5000);

    return () => window.clearInterval(interval);
  }, [loadData]);

  // Supabase Realtime: immediately update the relevant salary record
  // when an employee accepts or rejects their salary.
  useEffect(() => {
    const channel = supabase
      .channel('admin-salary-approval-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'salary_records',
        },
        (payload) => {
          const updated = payload.new as Partial<SalaryRecord>;

          if (!updated.id) return;

          setRecords((previous) =>
            previous.map((record) =>
              record.id === updated.id
                ? {
                    ...record,
                    ...updated,
                  }
                : record,
            ),
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return records;

    return records.filter((record) => {
      const employee = employees.find(
        (item) => item.id === record.employee_id,
      );

      return (
        employee?.full_name?.toLowerCase().includes(term) ||
        employee?.email?.toLowerCase().includes(term) ||
        employee?.employee_id?.toLowerCase().includes(term) ||
        formatMonth(record.salary_month).toLowerCase().includes(term)
      );
    });
  }, [records, employees, search]);

  const totalPaid = records
    .filter((record) => isPaid(record.payment_status))
    .reduce((sum, record) => sum + Number(record.net_salary || 0), 0);

  const totalPending = records
    .filter((record) => !isPaid(record.payment_status))
    .reduce((sum, record) => sum + Number(record.net_salary || 0), 0);

  const openCreateForm = () => {
    setEditingRecord(null);
    setForm(initialForm);
    setError('');
    setSuccess('');
    setShowForm(true);
  };

  const openEditForm = (record: SalaryRecord) => {
    setEditingRecord(record);

    setForm({
      employee_id: record.employee_id,
      salary_month: record.salary_month.slice(0, 7),
      basic_salary: String(record.basic_salary ?? 0),
      allowances: String(record.allowances ?? 0),
      bonus: String(record.bonus ?? 0),
      deductions: String(record.deductions ?? 0),
      currency: record.currency || 'INR',
      payment_status: isPaid(record.payment_status) ? 'Paid' : 'Pending',
      notes: record.notes || '',
    });

    setError('');
    setSuccess('');
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingRecord(null);
    setForm(initialForm);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!form.employee_id) {
      setError('Please select an employee.');
      return;
    }

    if (!form.salary_month || basic <= 0) {
      setError('Please enter a valid salary month and basic salary.');
      return;
    }

    if (
      [basic, allowances, bonus, deductions].some(
        (amount) => !Number.isFinite(amount) || amount < 0,
      )
    ) {
      setError('Please enter valid salary amounts.');
      return;
    }

    if (netSalary < 0) {
      setError('Deductions cannot be greater than total earnings.');
      return;
    }

    setSaving(true);

    try {
      const headers = await getAuthHeaders();

      const response = await fetch(`${API_URL}/salary`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          employee_id: form.employee_id,
          salary_month: `${form.salary_month}-01`,
          basic_salary: basic,
          allowances,
          bonus,
          deductions,
          net_salary: netSalary,
          currency: form.currency,
          payment_status: form.payment_status,
          notes: form.notes.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to save salary record.');
      }

      setSuccess(
        editingRecord
          ? 'Salary record updated successfully.'
          : 'Salary record created successfully.',
      );

      setShowForm(false);
      setEditingRecord(null);
      setForm(initialForm);

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save salary record.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record: SalaryRecord) => {
    const employee = employees.find(
      (item) => item.id === record.employee_id,
    );

    const confirmed = window.confirm(
      `Delete salary record for ${employee?.full_name || 'this employee'} - ${formatMonth(record.salary_month)}? This action cannot be undone.`,
    );

    if (!confirmed) return;

    setError('');
    setSuccess('');
    setDeletingId(record.id);

    try {
      const headers = await getAuthHeaders();

      const response = await fetch(
        `${API_URL}/salary/${record.id}`,
        {
          method: 'DELETE',
          headers,
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to delete salary record.');
      }

      setSuccess('Salary record deleted successfully.');
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete salary record.',
      );
    } finally {
      setDeletingId('');
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-[#fafcff] px-3.5 py-2.5 text-sm text-slate-800 outline-none transition-all duration-200 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500';

  const labelClass =
    'mb-2 block text-xs font-semibold tracking-wide text-slate-600';

  return (
    <div className="space-y-6 animate-in fade-in duration-500">

      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600 shadow-[0_3px_10px_rgba(37,99,235,0.07)]">
            <Wallet className="h-5 w-5" />
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Salary Management
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Manage employee salaries and monthly payment records.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => loadData()}
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            onClick={openCreateForm}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563eb] px-4 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(37,99,235,0.18)] transition-all hover:bg-blue-700 active:scale-95"
          >
            <Plus className="h-4 w-4" />
            Create Salary
          </button>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-100 bg-rose-50/70 p-4 text-sm text-rose-700 shadow-sm">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 text-sm text-emerald-700 shadow-sm">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="group relative overflow-hidden rounded-2xl border border-[#e6edf8] bg-white p-5 shadow-[0_4px_20px_rgba(37,99,235,0.045)]">
          <div className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-blue-50/80" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Total Employees</p>
              <p className="mt-3 text-2xl font-bold text-slate-900">{employees.length}</p>
              <p className="mt-1 text-[11px] text-slate-400">Registered employees</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-[#e6edf8] bg-white p-5 shadow-[0_4px_20px_rgba(37,99,235,0.045)]">
          <div className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-emerald-50/80" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Total Paid</p>
              <p className="mt-3 break-all text-xl font-bold text-slate-900 sm:text-2xl">
                {formatMoney(totalPaid)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Successfully paid salaries</p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-[#e6edf8] bg-white p-5 shadow-[0_4px_20px_rgba(37,99,235,0.045)]">
          <div className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-amber-50/80" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Total Pending</p>
              <p className="mt-3 break-all text-xl font-bold text-slate-900 sm:text-2xl">
                {formatMoney(totalPending)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Awaiting payment</p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-100 bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Salary Records */}
      <div className="overflow-hidden rounded-2xl border border-[#e6edf8] bg-white shadow-[0_5px_25px_rgba(37,99,235,0.055)]">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-sm font-bold text-slate-800">Salary Records</h2>
            <p className="mt-1 text-xs text-slate-400">
              Monthly salary details for all employees
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search employee or month..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-[#fafcff] py-2 pl-10 pr-3 text-xs text-slate-800 outline-none focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-50"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-500">
            <RefreshCw className="h-4 w-4 animate-spin text-blue-600" />
            Loading salary records...
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center p-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-500">
              <Wallet className="h-6 w-6" />
            </div>
            <p className="mt-4 text-sm font-semibold text-slate-800">
              No salary records found
            </p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-slate-400">
              Create a salary record to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-[#f8faff] text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                  <th className="px-5 py-4 sm:px-6">Employee</th>
                  <th className="px-5 py-4">Salary Month</th>
                  <th className="px-5 py-4">Basic Salary</th>
                  <th className="px-5 py-4">Net Salary</th>
                  <th className="px-5 py-4">Payment Status</th>
                  <th className="px-5 py-4">Employee Approval</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((record) => {
                  const employee = employees.find(
                    (item) => item.id === record.employee_id,
                  );

                  const paid = isPaid(record.payment_status);
                  const approvalStatus = getApprovalStatus(
                    record.employee_approval_status,
                  );

                  const approvalLabel =
                    approvalStatus === 'accepted'
                      ? 'Approved'
                      : approvalStatus === 'rejected'
                        ? 'Rejected'
                        : 'Pending';

                  return (
                    <tr key={record.id} className="group transition-all hover:bg-[#f7faff]">
                      <td className="px-5 py-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-xs font-bold text-blue-700">
                            {employee?.full_name?.charAt(0)?.toUpperCase() || 'E'}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-800">
                              {employee?.full_name || 'Employee'}
                            </p>
                            <p className="mt-1 truncate text-[11px] text-slate-400">
                              {employee?.employee_id || employee?.email || ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                          <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                          {formatMonth(record.salary_month)}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-xs font-medium text-slate-600">
                        {formatMoney(Number(record.basic_salary), record.currency)}
                      </td>

                      <td className="px-5 py-4">
                        <span className="font-bold text-slate-800">
                          {formatMoney(Number(record.net_salary), record.currency)}
                        </span>
                      </td>

                      {/* Payment Status */}
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                            paid
                              ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                              : 'border-amber-100 bg-amber-50 text-amber-700'
                          }`}
                        >
                          {paid ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {paid ? 'Paid' : 'Pending'}
                        </span>
                      </td>

                      {/* Employee Approval Status */}
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                            approvalStatus === 'accepted'
                              ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                              : approvalStatus === 'rejected'
                                ? 'border-rose-100 bg-rose-50 text-rose-700'
                                : 'border-amber-100 bg-amber-50 text-amber-700'
                          }`}
                        >
                          {approvalStatus === 'accepted' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : approvalStatus === 'rejected' ? (
                            <AlertCircle className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {approvalLabel}
                        </span>

                        {approvalStatus === 'rejected' &&
                          record.employee_rejection_reason && (
                            <p
                              className="mt-1 max-w-[180px] text-[10px] text-rose-500"
                              title={record.employee_rejection_reason}
                            >
                              {record.employee_rejection_reason}
                            </p>
                          )}

                        {approvalStatus === 'accepted' &&
                          record.employee_approved_at && (
                            <p className="mt-1 text-[10px] text-slate-400">
                              {new Date(record.employee_approved_at).toLocaleDateString('en-IN')}
                            </p>
                          )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openEditForm(record)}
                            title="Edit salary"
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-100 bg-blue-50 px-3 text-xs font-semibold text-blue-700 transition-all hover:border-blue-200 hover:bg-blue-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>

                          <button
                            onClick={() => handleDelete(record)}
                            disabled={deletingId === record.id}
                            title="Delete salary"
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-100 bg-rose-50 px-3 text-xs font-semibold text-rose-600 transition-all hover:border-rose-200 hover:bg-rose-100 disabled:opacity-50"
                          >
                            {deletingId === record.id ? (
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-[#fcfdff] px-5 py-4 sm:px-6">
          <p className="text-xs text-slate-500">
            Showing <span className="font-semibold text-slate-700">{filteredRecords.length}</span>
            {' '}of <span className="font-semibold text-slate-700">{records.length}</span>
            {' '}salary records
          </p>
          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Nexora Workspace
          </span>
        </div>
      </div>

      {/* Create / Edit Salary Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3 backdrop-blur-[3px] sm:p-5">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/70 bg-white shadow-[0_20px_70px_rgba(15,23,42,0.20)] animate-in fade-in zoom-in-95 duration-200">

            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 p-5 backdrop-blur-md sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600">
                  {editingRecord ? (
                    <Pencil className="h-5 w-5" />
                  ) : (
                    <Wallet className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {editingRecord ? 'Edit Salary Record' : 'Create Salary Record'}
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    {editingRecord
                      ? 'Update the employee monthly salary details.'
                      : "Enter the employee's monthly salary details."}
                  </p>
                </div>
              </div>

              <button
                onClick={closeForm}
                disabled={saving}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-100 text-slate-400 transition-all hover:border-rose-100 hover:bg-rose-50 hover:text-rose-600"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-6 p-5 sm:p-6">
              <div>
                <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.12em] text-blue-600">
                  Employee Information
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Select Employee *</label>
                    <select
                      required
                      disabled={!!editingRecord}
                      value={form.employee_id}
                      onChange={(event) =>
                        setForm({ ...form, employee_id: event.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="">Choose an employee</option>
                      {employees.map((employee) => (
                        <option key={employee.id} value={employee.id}>
                          {employee.full_name} — {employee.employee_id || employee.email}
                        </option>
                      ))}
                    </select>
                    {editingRecord && (
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        Employee cannot be changed while editing a salary record.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={labelClass}>Salary Month *</label>
                    <div className="relative">
                      <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        required
                        type="month"
                        disabled={!!editingRecord}
                        value={form.salary_month}
                        onChange={(event) =>
                          setForm({ ...form, salary_month: event.target.value })
                        }
                        className={`${inputClass} pl-10`}
                      />
                    </div>
                    {editingRecord && (
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        Salary month cannot be changed while editing.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className={labelClass}>Currency</label>
                    <select
                      value={form.currency}
                      onChange={(event) =>
                        setForm({ ...form, currency: event.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                      <option value="AED">AED</option>
                      <option value="EUR">EUR (€)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.12em] text-blue-600">
                  Salary Breakdown
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>Basic Salary *</label>
                    <input
                      required
                      min="0"
                      type="number"
                      step="0.01"
                      value={form.basic_salary}
                      onChange={(event) =>
                        setForm({ ...form, basic_salary: event.target.value })
                      }
                      placeholder="Enter basic salary"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Allowances</label>
                    <input
                      min="0"
                      type="number"
                      step="0.01"
                      value={form.allowances}
                      onChange={(event) =>
                        setForm({ ...form, allowances: event.target.value })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Bonus</label>
                    <input
                      min="0"
                      type="number"
                      step="0.01"
                      value={form.bonus}
                      onChange={(event) =>
                        setForm({ ...form, bonus: event.target.value })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Deductions</label>
                    <input
                      min="0"
                      type="number"
                      step="0.01"
                      value={form.deductions}
                      onChange={(event) =>
                        setForm({ ...form, deductions: event.target.value })
                      }
                      className={inputClass}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={labelClass}>Payment Status</label>
                    <select
                      value={form.payment_status}
                      onChange={(event) =>
                        setForm({ ...form, payment_status: event.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.12em] text-blue-600">
                  Additional Information
                </p>
                <label className={labelClass}>Notes</label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(event) =>
                    setForm({ ...form, notes: event.target.value })
                  }
                  placeholder="Optional salary notes..."
                  className={`${inputClass} resize-none`}
                />
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-[#f0f6ff] to-[#f8faff] p-5">
                <div className="relative">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                      <Wallet className="h-4 w-4" />
                      Net Salary
                    </div>
                    <IndianRupee className="h-5 w-5 text-blue-400" />
                  </div>
                  <p className="mt-3 break-all text-2xl font-bold text-blue-800 sm:text-3xl">
                    {formatMoney(netSalary, form.currency)}
                  </p>
                  <div className="mt-4 rounded-lg border border-blue-100/80 bg-white/70 px-3 py-2">
                    <p className="text-[10px] leading-5 text-slate-500">
                      Basic + Allowances + Bonus − Deductions
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:gap-3">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-600 transition-all hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || employees.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-6 py-2.5 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(37,99,235,0.18)] transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {saving
                    ? 'Saving...'
                    : editingRecord
                      ? 'Update Salary'
                      : 'Save Salary'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
