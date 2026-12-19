
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Inbox as InboxIcon,
  Search,
  SlidersHorizontal,
  Plus,
  X,
  RefreshCw,
  AlertCircle,
  Send,
} from 'lucide-react';

import { PriorityBadge, StatusBadge } from '../components/ui';
import type { RequestItem, RequestStatus } from '../data/types';
import { supabase } from '../lib/supabase';

const PAGE_SIZE = 10;
const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/requests`;

type Priority = 'urgent' | 'high' | 'medium' | 'low';

type Category =
  | 'Customer Complaint'
  | 'Technical Issue'
  | 'Billing'
  | 'General Inquiry'
  | 'Feature Request'
  | 'Other'
  | 'Invoice Processing'
  | 'Refund Request'
  | 'Order Status'
  | 'HR Leave Request'
  | 'Supplier Enquiry';

const CATEGORY_OPTIONS: { value: Category; label: string }[] = [
  { value: 'Customer Complaint', label: 'Customer Complaint' },
  { value: 'Technical Issue', label: 'Technical Issue' },
  { value: 'Billing', label: 'Billing' },
  { value: 'General Inquiry', label: 'General Inquiry' },
  { value: 'Feature Request', label: 'Feature Request' },
  { value: 'Invoice Processing', label: 'Invoice Processing' },
  { value: 'Refund Request', label: 'Refund Request' },
  { value: 'Order Status', label: 'Order Status' },
  { value: 'HR Leave Request', label: 'HR / Leave Request' },
  { value: 'Supplier Enquiry', label: 'Supplier Enquiry' },
  { value: 'Other', label: 'Other' },
];

type EmployeeProfile = {
  id: string;
  employee_id?: string | null;
  full_name?: string | null;
  email?: string | null;
  auth_user_id?: string | null;
  department?: string | null;
  designation?: string | null;
};

type DatabaseRequest = {
  id?: string | number;
  request_id?: string;
  requester?: string;
  email?: string;
  subject?: string;
  message?: string;
  category?: string;
  priority?: string;
  status?: string;
  created_at?: string;
  ai_summary?: string;
  classification?: string;
  confidence?: number;
  company?: string;
  phone?: string;
  account_number?: string;
  reference_id?: string;
  reference_label?: string;
  urgency?: string;
  suggested_response?: string;
  [key: string]: unknown;
};

function mapDatabaseRequest(row: DatabaseRequest): RequestItem {
  const databaseStatus = String(row.status || 'pending').toLowerCase();

  let frontendStatus: RequestStatus;

  if (databaseStatus === 'resolved') {
    frontendStatus = 'approved';
  } else if (databaseStatus === 'rejected') {
    frontendStatus = 'rejected';
  } else if (databaseStatus === 'processing' || databaseStatus === 'in_progress') {
    frontendStatus = 'processing';
  } else {
    frontendStatus = 'pending';
  }

  return {
    id: String(row.request_id || row.id || ''),
    requesterName: row.requester || '',
    email: row.email || '',
    subject: row.subject || '',
    category: (row.category || 'Other') as Category,
    priority: String(row.priority || 'low').toLowerCase() as Priority,
    receivedDate: row.created_at || new Date().toISOString(),
    status: frontendStatus,
    message: row.message || '',
    aiSummary: row.ai_summary || '',
    classification: row.classification || '',
    confidence: Number(row.confidence || 0),
    customer: {
      name: row.requester || '',
      email: row.email || '',
      company: row.company || '',
      phone: row.phone || '',
      accountNumber: row.account_number || '',
      referenceId: row.reference_id || '',
      referenceLabel: row.reference_label || '',
    },
    urgency: row.urgency || '',
    suggestedResponse: row.suggested_response || '',
  } as RequestItem;
}

function formatDate(date: string) {
  return new Date(date).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Select<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T | 'all';
  onChange: (value: T | 'all') => void;
  options: { value: T; label: string }[];
}) {
  return (
    <label className="flex min-w-[145px] flex-col gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
        {label}
      </span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value as T | 'all')}
        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm outline-none transition hover:border-blue-200 focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
      >
        <option value="all">All</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Inbox({
  onOpenRequest,
  statusById,
  role,
}: {
  onOpenRequest: (request: RequestItem) => void;
  statusById: Record<string, RequestStatus>;
  role: 'admin' | 'employee';
}) {
  const isAdmin = role === 'admin';

  const [employeeProfile, setEmployeeProfile] =
    useState<EmployeeProfile | null>(null);

  const [profileLoading, setProfileLoading] = useState(!isAdmin);
  const [profileError, setProfileError] = useState('');

  const [localRequests, setLocalRequests] = useState<RequestItem[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, RequestStatus>
  >({});

  const [savingStatusIds, setSavingStatusIds] = useState<string[]>([]);

  // Admin filters only
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [priority, setPriority] = useState<Priority | 'all'>('all');
  const [status, setStatus] = useState<RequestStatus | 'all'>('all');
  const [page, setPage] = useState(0);

  // Employee request form
  const [showForm, setShowForm] = useState(false);
  const [newRequestCategory, setNewRequestCategory] =
    useState<Category>('HR Leave Request');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // -----------------------------------------
  // AUTH HEADERS
  // -----------------------------------------

  const getAuthHeaders = useCallback(async () => {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) throw error;

    if (!session?.access_token) {
      throw new Error('Login session expired. Please login again.');
    }

    return {
      Authorization: `Bearer ${session.access_token}`,
    };
  }, []);

  // -----------------------------------------
  // FETCH EMPLOYEE PROFILE
  // -----------------------------------------

  const fetchEmployeeProfile = useCallback(async () => {
    if (isAdmin) {
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    setProfileError('');

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error('Login session not found.');
      if (!user.email) throw new Error('Employee email not found.');

      let profile: EmployeeProfile | null = null;

      const { data: uuidData, error: uuidError } = await supabase
        .from('employees')
        .select(
          'id, employee_id, full_name, email, auth_user_id, department, designation',
        )
        .eq('auth_user_id', user.id)
        .maybeSingle();

      if (uuidError) {
        console.warn('Employee UUID lookup:', uuidError.message);
      } else if (uuidData) {
        profile = uuidData as EmployeeProfile;
      }

      if (!profile) {
        const { data: emailData, error: emailError } = await supabase
          .from('employees')
          .select(
            'id, employee_id, full_name, email, auth_user_id, department, designation',
          )
          .ilike('email', user.email.trim())
          .maybeSingle();

        if (emailError) throw emailError;

        if (emailData) {
          profile = emailData as EmployeeProfile;
        }
      }

      if (!profile) {
        throw new Error(
          `Employee profile not found for ${user.email}. Contact Admin.`,
        );
      }

      setEmployeeProfile(profile);
    } catch (error) {
      console.error('Employee profile loading error:', error);

      setProfileError(
        error instanceof Error
          ? error.message
          : 'Unable to load employee profile.',
      );

      setEmployeeProfile(null);
    } finally {
      setProfileLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchEmployeeProfile();
  }, [fetchEmployeeProfile]);

  // -----------------------------------------
  // FETCH REQUESTS
  // -----------------------------------------

  const fetchRequests = useCallback(
    async (manual = false) => {
      if (manual) {
        setRefreshing(true);
      } else {
        setLoadingRequests(true);
      }

      setLoadError('');

      try {
        const authHeaders = await getAuthHeaders();

        const response = await fetch(API_URL, {
          headers: authHeaders,
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || 'Failed to load requests.');
        }

        const rows: DatabaseRequest[] = Array.isArray(result.data)
          ? result.data
          : [];

        setLocalRequests(rows.map(mapDatabaseRequest));
      } catch (error) {
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load requests.',
        );
      } finally {
        setLoadingRequests(false);
        setRefreshing(false);
      }
    },
    [getAuthHeaders],
  );

  useEffect(() => {
    fetchRequests();

    const timer = window.setInterval(() => {
      fetchRequests(true);
    }, 30000);

    return () => window.clearInterval(timer);
  }, [fetchRequests]);

  // -----------------------------------------
  // ADMIN: ALL REQUESTS
  // EMPLOYEE: OWN REQUESTS ONLY
  // -----------------------------------------

  const visibleRequests = useMemo(() => {
    if (isAdmin) return localRequests;

    const employeeEmail = employeeProfile?.email?.trim().toLowerCase();

    if (!employeeEmail) return [];

    return localRequests.filter(
      (request) =>
        request.email?.trim().toLowerCase() === employeeEmail,
    );
  }, [localRequests, isAdmin, employeeProfile]);

  // -----------------------------------------
  // ADMIN: UPDATE REQUEST STATUS
  // -----------------------------------------

  const handleStatusUpdate = async (
    requestId: string,
    newStatus: RequestStatus,
  ) => {
    if (!isAdmin) return;

    setLoadError('');
    setSuccessMessage('');

    setSavingStatusIds((previous) => [...previous, requestId]);

    try {
      const authHeaders = await getAuthHeaders();

      const backendStatus =
        newStatus === 'approved'
          ? 'Resolved'
          : newStatus === 'processing'
            ? 'Processing'
            : newStatus === 'rejected'
              ? 'Rejected'
              : 'Pending';

      const response = await fetch(
        `${API_URL}/${encodeURIComponent(requestId)}/status`,
        {
          method: 'PATCH',
          headers: {
            ...authHeaders,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            status: backendStatus,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Failed to update request status.',
        );
      }

      setStatusOverrides((previous) => ({
        ...previous,
        [requestId]: newStatus,
      }));

      setLocalRequests((previous) =>
        previous.map((request) =>
          request.id === requestId
            ? { ...request, status: newStatus }
            : request,
        ),
      );

      setSuccessMessage(`Request ${requestId} updated successfully.`);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Status update failed.',
      );
    } finally {
      setSavingStatusIds((previous) =>
        previous.filter((id) => id !== requestId),
      );
    }
  };

  // -----------------------------------------
  // ADMIN FILTERING
  // -----------------------------------------

  const filteredRequests = useMemo(() => {
    if (!isAdmin) return visibleRequests;

    const searchText = query.trim().toLowerCase();

    return visibleRequests.filter((request) => {
      if (category !== 'all' && request.category !== category) {
        return false;
      }

      if (priority !== 'all' && request.priority !== priority) {
        return false;
      }

      const currentStatus =
        statusOverrides[request.id] ??
        statusById[request.id] ??
        request.status;

      if (status !== 'all' && currentStatus !== status) {
        return false;
      }

      if (!searchText) return true;

      return (
        request.id.toLowerCase().includes(searchText) ||
        (request.requesterName || '').toLowerCase().includes(searchText) ||
        request.email.toLowerCase().includes(searchText) ||
        request.subject.toLowerCase().includes(searchText)
      );
    });
  }, [
    visibleRequests,
    isAdmin,
    query,
    category,
    priority,
    status,
    statusById,
    statusOverrides,
  ]);

  const pageCount = Math.max(
    Math.ceil(filteredRequests.length / PAGE_SIZE),
    1,
  );

  const safePage = Math.min(page, pageCount - 1);

  const pageRows = isAdmin
    ? filteredRequests.slice(
        safePage * PAGE_SIZE,
        safePage * PAGE_SIZE + PAGE_SIZE,
      )
    : filteredRequests;

  const hasFilters =
    query !== '' ||
    category !== 'all' ||
    priority !== 'all' ||
    status !== 'all';

  // -----------------------------------------
  // RESET EMPLOYEE FORM
  // -----------------------------------------

  const resetForm = () => {
    setNewRequestCategory('HR Leave Request');
    setSubject('');
    setMessage('');
    setFormError('');
  };

  // -----------------------------------------
  // EMPLOYEE: SUBMIT REQUEST
  // -----------------------------------------

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setFormError('');
    setSuccessMessage('');

    if (isAdmin) {
      setFormError('Admin cannot submit employee requests from this page.');
      return;
    }

    if (!employeeProfile) {
      setFormError('Employee profile is not loaded. Please refresh.');
      return;
    }

    if (!subject.trim() || !message.trim()) {
      setFormError('Subject and description are required.');
      return;
    }

    setSubmitting(true);

    try {
      const authHeaders = await getAuthHeaders();

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requester: employeeProfile.full_name || 'Employee',
          email: employeeProfile.email,
          employee_id: employeeProfile.employee_id,
          department: employeeProfile.department,
          designation: employeeProfile.designation,
          category: newRequestCategory,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Failed to submit request.');
      }

      setSuccessMessage('Your request has been submitted successfully.');

      resetForm();
      setShowForm(false);

      await fetchRequests(true);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Unable to submit request. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  // -----------------------------------------
  // EMPLOYEE PROFILE LOADING
  // -----------------------------------------

  if (!isAdmin && profileLoading) {
    return (
      <div className="rounded-2xl border border-blue-100 bg-white p-7 shadow-sm">
        <div className="animate-pulse space-y-4">
          <div className="h-5 w-48 rounded-lg bg-slate-100" />
          <div className="h-4 w-64 rounded-lg bg-slate-100" />
          <div className="h-20 rounded-xl bg-slate-50" />
        </div>
      </div>
    );
  }

  // -----------------------------------------
  // EMPLOYEE PROFILE ERROR
  // -----------------------------------------

  if (!isAdmin && profileError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50">
            <AlertCircle className="h-5 w-5 text-rose-600" />
          </div>

          <div>
            <h3 className="font-semibold text-slate-900">
              Employee Profile Error
            </h3>

            <p className="mt-1 text-sm leading-6 text-slate-600">
              {profileError}
            </p>

            <button
              type="button"
              onClick={fetchEmployeeProfile}
              className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  // -----------------------------------------
  // MAIN UI
  // -----------------------------------------

  return (
    <div className="space-y-6 pb-6">
      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-1.5 w-7 rounded-full bg-blue-600" />
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-600">
              Nexora Workspace
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isAdmin ? 'Request Inbox' : 'My Requests'}
          </h1>

          <p className="mt-1.5 text-sm text-slate-500">
            {isAdmin
              ? 'Review and manage employee requests in one place.'
              : 'Raise a request and track your submitted requests.'}
          </p>
        </div>

        {!isAdmin && (
          <button
            type="button"
            onClick={() => {
              setShowForm(true);
              setFormError('');
              setSuccessMessage('');
            }}
            className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Raise Request
          </button>
        )}
      </div>

      {/* ADMIN SEARCH AND FILTERS ONLY */}
      {isAdmin && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-800">
                Find requests
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Search and filter employee requests
              </p>
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50">
              <SlidersHorizontal className="h-4 w-4 text-blue-600" />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <label className="relative min-w-56 flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(0);
                }}
                placeholder="Search by ID, name, email or subject..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pl-10 pr-3 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              />
            </label>

            <Select<Category>
              label="Category"
              value={category}
              onChange={(value) => {
                setCategory(value);
                setPage(0);
              }}
              options={CATEGORY_OPTIONS}
            />

            <Select<Priority>
              label="Priority"
              value={priority}
              onChange={(value) => {
                setPriority(value);
                setPage(0);
              }}
              options={[
                { value: 'urgent', label: 'Urgent' },
                { value: 'high', label: 'High' },
                { value: 'medium', label: 'Medium' },
                { value: 'low', label: 'Low' },
              ]}
            />

            <Select<RequestStatus>
              label="Status"
              value={status}
              onChange={(value) => {
                setStatus(value);
                setPage(0);
              }}
              options={[
                { value: 'pending', label: 'Pending' },
                { value: 'processing', label: 'Processing' },
                { value: 'approved', label: 'Resolved' },
                { value: 'rejected', label: 'Rejected' },
              ]}
            />

            <button
              type="button"
              onClick={() => fetchRequests(true)}
              disabled={refreshing}
              className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 hover:bg-blue-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                  setPriority('all');
                  setStatus('all');
                  setPage(0);
                }}
                className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      )}

      {/* EMPLOYEE RAISE REQUEST FORM */}
      {!isAdmin && showForm && (
        <div className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:px-6">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100">
                  <Plus className="h-4 w-4 text-blue-700" />
                </span>

                <h2 className="text-base font-bold text-slate-900">
                  Raise a Request
                </h2>
              </div>

              <p className="mt-1.5 text-xs text-slate-500">
                Select a category and describe your request.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              aria-label="Close form"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
            {/* CATEGORY */}
            <label className="flex flex-col gap-2">
              <span className="text-xs font-bold text-slate-700">
                Request Category
              </span>

              <select
                value={newRequestCategory}
                onChange={(event) =>
                  setNewRequestCategory(event.target.value as Category)
                }
                className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none hover:border-blue-200 focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              >
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            {/* SUBJECT */}
            <label className="flex flex-col gap-2">
              <span className="text-xs font-bold text-slate-700">
                Subject
              </span>

              <input
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="Short title for your request"
                required
                className="h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 hover:border-blue-200 focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              />
            </label>

            {/* DESCRIPTION */}
            <label className="flex flex-col gap-2">
              <span className="text-xs font-bold text-slate-700">
                Describe your request
              </span>

              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={5}
                required
                placeholder="Explain your issue or request in detail..."
                className="resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 hover:border-blue-200 focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              />
            </label>

            {formError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {formError}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
                disabled={submitting}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {submitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LOADING */}
      {loadingRequests && (
        <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3.5 text-sm font-medium text-blue-700">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading requests...
        </div>
      )}

      {/* ERROR */}
      {loadError && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* SUCCESS */}
      {successMessage && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-semibold text-emerald-700">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100">
            ✓
          </span>
          {successMessage}
        </div>
      )}

      {/* REQUEST LIST */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
              <InboxIcon className="h-5 w-5 text-blue-600" />
            </div>

            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {isAdmin ? 'All Requests' : 'My Submitted Requests'}
              </h2>

              <p className="mt-0.5 text-xs text-slate-400">
                {isAdmin
                  ? `${filteredRequests.length} employee request${filteredRequests.length === 1 ? '' : 's'} found`
                  : 'Only requests submitted from your employee account are shown.'}
              </p>
            </div>
          </div>

          {isAdmin && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">
              Page {safePage + 1} of {pageCount}
            </div>
          )}

          {!isAdmin && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">
              {visibleRequests.length} request{visibleRequests.length === 1 ? '' : 's'}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table
            className={`w-full text-left text-sm ${
              isAdmin ? 'min-w-[980px]' : 'min-w-[700px]'
            }`}
          >
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-500">
                <th className="px-5 py-4">Request ID</th>

                {isAdmin && (
                  <>
                    <th className="px-4 py-4">Employee</th>
                    <th className="px-4 py-4">Email</th>
                  </>
                )}

                <th className="px-4 py-4">Subject</th>
                <th className="px-4 py-4">Category</th>

                {isAdmin && <th className="px-4 py-4">AI Priority</th>}

                <th className="px-4 py-4">Created</th>
                <th className="px-4 py-4">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {pageRows.map((request) => {
                const currentStatus =
                  statusOverrides[request.id] ??
                  statusById[request.id] ??
                  request.status;

                return (
                  <tr
                    key={request.id}
                    onClick={() => {
                      if (isAdmin) onOpenRequest(request);
                    }}
                    className={`group transition ${
                      isAdmin
                        ? 'cursor-pointer hover:bg-blue-50/50'
                        : 'cursor-default'
                    }`}
                  >
                    <td className="px-5 py-4">
                      <span className="inline-flex rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700">
                        {request.id}
                      </span>
                    </td>

                    {isAdmin && (
                      <>
                        <td className="px-4 py-4">
                          <span className="font-semibold text-slate-800">
                            {request.requesterName}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-xs text-slate-500">
                          {request.email}
                        </td>
                      </>
                    )}

                    <td className="max-w-64 truncate px-4 py-4 font-medium text-slate-700">
                      {request.subject}
                    </td>

                    <td className="px-4 py-4">
                      <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600">
                        {request.category}
                      </span>
                    </td>

                    {isAdmin && (
                      <td className="px-4 py-4">
                        <PriorityBadge priority={request.priority} />
                      </td>
                    )}

                    <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">
                      {formatDate(request.receivedDate)}
                    </td>

                    <td className="px-4 py-4">
                      {isAdmin ? (
                        <select
                          value={currentStatus}
                          disabled={savingStatusIds.includes(request.id)}
                          onClick={(event) => event.stopPropagation()}
                          onChange={(event) => {
                            event.stopPropagation();

                            handleStatusUpdate(
                              request.id,
                              event.target.value as RequestStatus,
                            );
                          }}
                          className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 disabled:cursor-wait disabled:opacity-60"
                        >
                          <option value="pending">Pending</option>
                          <option value="processing">Processing</option>
                          <option value="approved">Resolved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      ) : (
                        <StatusBadge status={currentStatus} />
                      )}
                    </td>
                  </tr>
                );
              })}

              {pageRows.length === 0 && (
                <tr>
                  <td
                    colSpan={isAdmin ? 8 : 5}
                    className="px-5 py-16 text-center"
                  >
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
                      <InboxIcon className="h-7 w-7 text-slate-400" />
                    </div>

                    <p className="mt-4 text-sm font-bold text-slate-700">
                      {loadingRequests
                        ? 'Loading requests...'
                        : loadError
                          ? 'Unable to load requests'
                          : isAdmin
                            ? 'No employee requests yet'
                            : 'You have not raised any requests yet'}
                    </p>

                    {!loadingRequests && !loadError && (
                      <p className="mt-1.5 text-xs text-slate-400">
                        {isAdmin
                          ? 'Employee requests will appear here when submitted.'
                          : 'Use Raise Request to submit a new request.'}
                      </p>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ADMIN PAGINATION ONLY */}
        {isAdmin && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-4 sm:px-6">
            <p className="text-xs font-medium text-slate-500">
              Showing{' '}
              <span className="font-bold text-slate-800">
                {pageRows.length > 0 ? safePage * PAGE_SIZE + 1 : 0}–
                {safePage * PAGE_SIZE + pageRows.length}
              </span>{' '}
              of{' '}
              <span className="font-bold text-slate-800">
                {filteredRequests.length}
              </span>
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(Math.max(safePage - 1, 0))}
                disabled={safePage === 0}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>

              <button
                type="button"
                onClick={() =>
                  setPage(Math.min(safePage + 1, pageCount - 1))
                }
                disabled={safePage >= pageCount - 1}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
