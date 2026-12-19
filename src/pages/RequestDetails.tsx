
import { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Mail,
  Pencil,
  Sparkles,
  Tag,
  Undo2,
  X,
  History,
  ArrowRight,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { PriorityBadge } from '../components/ui';
import type { RequestItem, RequestStatus } from '../data/types';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/requests`;

type StatusHistoryItem = {
  id: number;
  request_id: string;
  old_status: string | null;
  new_status: string;
  changed_at: string;
};

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="shrink-0 text-xs font-medium text-slate-500">{label}</dt>
      <dd
        className={`break-all text-right text-xs font-semibold text-slate-800 ${
          mono ? 'font-mono' : ''
        }`}
      >
        {value || '—'}
      </dd>
    </div>
  );
}

function formatStatus(status: string) {
  return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
}

function formatHistoryDate(date: string) {
  return new Date(date).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function RequestDetails({
  request,
  status,
  onClose,
  onDecision,
  role,
}: {
  request: RequestItem;
  status: RequestStatus;
  onClose: () => void;
  onDecision: (id: string, next: RequestStatus) => void;
  role: 'admin' | 'employee';
}) {
  const [response, setResponse] = useState(request.suggestedResponse || '');
  const [editing, setEditing] = useState(false);

  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailSuccess, setEmailSuccess] = useState('');

  const [history, setHistory] = useState<StatusHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  const [statusUpdating, setStatusUpdating] = useState(false);

  const isDatabaseRequest = request.id.startsWith('REQ-');
  const decided = status === 'approved' || status === 'rejected';

  // Reset form state whenever the selected request changes
  useEffect(() => {
    setResponse(request.suggestedResponse || '');
    setEditing(false);
    setEmailError('');
    setEmailSuccess('');
    setSendingEmail(false);
    setStatusUpdating(false);
  }, [request.id, request.suggestedResponse]);

  // Fetch live status history
  useEffect(() => {
    if (!isDatabaseRequest) {
      setHistory([]);
      setHistoryError('');
      setHistoryLoading(false);
      return;
    }

    let cancelled = false;

    const fetchHistory = async () => {
      setHistoryLoading(true);
      setHistoryError('');

      try {
        const res = await fetch(
          `${API_URL}/${encodeURIComponent(request.id)}/history`
        );

        const result = await res.json();

        if (!res.ok || !result.success) {
          throw new Error(
            result.message || 'Failed to load status history.'
          );
        }

        if (!cancelled) {
          const historyData = Array.isArray(result.data)
            ? result.data
            : [];

          setHistory(historyData);
        }
      } catch (error) {
        if (!cancelled) {
          setHistoryError(
            error instanceof Error
              ? error.message
              : 'Unable to load status history.'
          );
        }
      } finally {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      }
    };

    fetchHistory();

    return () => {
      cancelled = true;
    };
  }, [request.id, status, isDatabaseRequest]);

  // Send live customer email
  const handleSendEmail = async () => {
    if (!isDatabaseRequest) {
      setEmailError('Invalid database request.');
      return;
    }

    if (!request.email?.trim()) {
      setEmailError('Customer email address is missing.');
      return;
    }

    if (!response.trim()) {
      setEmailError('Email response cannot be empty.');
      return;
    }

    setSendingEmail(true);
    setEmailError('');
    setEmailSuccess('');

    try {
      const res = await fetch(
        `${API_URL}/${encodeURIComponent(request.id)}/send-email`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: response.trim(),
          }),
        }
      );

      const result = await res.json();

      if (!res.ok || !result.success || !result.emailSent) {
        throw new Error(
          result.message || 'Failed to send customer email.'
        );
      }

      if (result.statusUpdated === false) {
        setEmailSuccess(
          `Email sent successfully to ${request.email}, but request status was not updated.`
        );
      } else {
        setEmailSuccess(
          `Email successfully sent to ${request.email}. Request status updated.`
        );

        // Update parent only when backend confirms status update
        onDecision(request.id, 'approved');
      }
    } catch (error) {
      setEmailError(
        error instanceof Error
          ? error.message
          : 'Something went wrong while sending the email.'
      );
    } finally {
      setSendingEmail(false);
    }
  };

  // Change request status through parent/backend
  const handleStatusChange = async (nextStatus: RequestStatus) => {
    if (statusUpdating || nextStatus === status) return;

    setStatusUpdating(true);
    setEmailError('');

    try {
      await onDecision(request.id, nextStatus);
    } catch (error) {
      setEmailError(
        error instanceof Error
          ? error.message
          : 'Failed to update request status.'
      );
    } finally {
      setStatusUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-950/45 backdrop-blur-[3px]"
        onClick={onClose}
      />

      <div className="relative flex h-full w-full max-w-3xl flex-col border-l border-slate-200/80 bg-[#f7f9fd] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 bg-white px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-blue-700">
                {request.id}
              </span>

              {role === 'admin' && (
                <PriorityBadge priority={request.priority} />
              )}

              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                {request.category}
              </span>
            </div>

            <h2 className="mt-3 truncate text-xl font-semibold tracking-tight text-slate-900">
              {request.subject}
            </h2>

            <p className="mt-1.5 text-xs text-slate-500">
              Received{' '}
              {new Date(request.receivedDate).toLocaleString('en-GB', {
                day: 'numeric',
                month: 'long',
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
              · via Email
            </p>
          </div>

          <button
            onClick={onClose}
            className="shrink-0 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-400 transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700"
            aria-label="Close details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Main Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 md:p-6">
          {/* Request Status */}
          {isDatabaseRequest && !decided && (
            <section className="rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_5px_20px_rgba(15,23,42,0.035)]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <RefreshCw className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Request Status
                    </h3>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Update the status of this request
                  </p>
                </div>

                <select
                  value={status}
                  disabled={statusUpdating}
                  onChange={(e) =>
                    handleStatusChange(e.target.value as RequestStatus)
                  }
                  className="min-w-[145px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10 disabled:opacity-50"
                >
                  <option value="pending">Pending</option>
                  <option value="processing">Processing</option>
                </select>
              </div>

              {statusUpdating && (
                <div className="mt-4 flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  Updating request status...
                </div>
              )}
            </section>
          )}

          {/* Live Status History */}
          {isDatabaseRequest && (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_5px_20px_rgba(15,23,42,0.035)]">
              <div className="mb-5 flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <History className="h-4 w-4" />
                </div>

                <h3 className="text-sm font-semibold text-slate-900">
                  Status History
                </h3>

                {history.length > 0 && (
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                    {history.length} {history.length === 1 ? 'update' : 'updates'}
                  </span>
                )}
              </div>

              {historyLoading ? (
                <div className="flex items-center justify-center gap-2 rounded-xl bg-slate-50 py-6 text-sm text-slate-500">
                  <RefreshCw className="h-4 w-4 animate-spin text-blue-600" />
                  Loading status history...
                </div>
              ) : historyError ? (
                <div className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-sm text-rose-600">
                  {historyError}
                </div>
              ) : history.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-7 text-center text-sm text-slate-500">
                  No status changes recorded yet.
                </div>
              ) : (
                <div className="relative ml-2">
                  <div className="absolute bottom-3 left-[9px] top-3 w-px bg-slate-200" />

                  <div className="space-y-5">
                    {history.map((item, index) => (
                      <div key={item.id} className="relative flex gap-3">
                        <div className="relative z-10 mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-blue-200 bg-white">
                          <div className="h-2 w-2 rounded-full bg-blue-600" />
                        </div>

                        <div className="min-w-0 flex-1 pb-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {item.old_status && (
                              <>
                                <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                                  {formatStatus(item.old_status)}
                                </span>

                                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                              </>
                            )}

                            <span className="rounded-lg border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                              {formatStatus(item.new_status)}
                            </span>
                          </div>

                          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                            <Clock className="h-3.5 w-3.5" />
                            {formatHistoryDate(item.changed_at)}
                          </div>

                          {index === history.length - 1 && (
                            <p className="mt-1.5 text-[11px] font-medium text-blue-600">
                              Latest status update
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Original Message */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_5px_20px_rgba(15,23,42,0.035)]">
            <div className="border-b border-slate-100 px-5 py-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Original Message
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Customer request details
              </p>
            </div>

            <div className="px-5 py-5">
              <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3.5 text-xs text-slate-600">
                <span>
                  From:{' '}
                  <span className="font-semibold text-slate-900">
                    {request.requesterName}
                  </span>
                </span>

                <span className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-blue-500" />
                  {request.email || 'No email'}
                </span>

                <span className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-blue-500" />
                  {request.customer.company || 'No company'}
                </span>
              </div>

              <p className="whitespace-pre-line text-sm leading-7 text-slate-700">
                {request.message}
              </p>
            </div>
          </section>

          {/* AI Analysis */}
          <section className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_5px_20px_rgba(15,23,42,0.035)]">
            <div className="flex items-center justify-between gap-3 border-b border-blue-100 bg-[#f5f8ff] px-5 py-4">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  AI Analysis
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Automatically extracted request insights
                </p>
              </div>

              <span className="shrink-0 rounded-full border border-blue-100 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700">
                {request.confidence}% confidence
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 px-5 py-5 md:grid-cols-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  AI-Generated Summary
                </p>

                <p className="mt-3 text-sm leading-7 text-slate-700">
                  {request.aiSummary || 'No AI summary available.'}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  Extracted Information
                </p>

                <dl className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4">
                  <InfoRow label="Customer" value={request.customer.name} />
                  <InfoRow label="Email" value={request.customer.email} />
                  <InfoRow label="Company" value={request.customer.company} />
                  <InfoRow label="Phone" value={request.customer.phone} mono />
                  <InfoRow
                    label="Account"
                    value={request.customer.accountNumber}
                    mono
                  />
                  <InfoRow
                    label={request.customer.referenceLabel}
                    value={request.customer.referenceId}
                    mono
                  />
                  <InfoRow
                    label="Classification"
                    value={request.classification}
                  />
                </dl>
              </div>
            </div>

            <div className="mx-5 mb-5 flex items-start gap-3 rounded-xl border border-rose-100 bg-rose-50/80 px-4 py-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-rose-500">
                <Tag className="h-4 w-4" />
              </div>

              <p className="pt-1 text-sm leading-6 text-rose-800">
                <span className="font-semibold">Urgency assessment: </span>
                {request.urgency || 'No urgency assessment available.'}
              </p>
            </div>
          </section>

          {/* AI Suggested Response */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_5px_20px_rgba(15,23,42,0.035)]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  AI-Suggested Response
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Review and customize the customer reply
                </p>
              </div>

              {!editing && !decided && (
                <button
                  onClick={() => setEditing(true)}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:border-blue-200 hover:bg-blue-100"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit response
                </button>
              )}

              {decided && (
                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-500">
                  Locked after decision
                </span>
              )}
            </div>

            <div className="px-5 py-5">
              {editing ? (
                <div>
                  <textarea
                    value={response}
                    onChange={(e) => setResponse(e.target.value)}
                    rows={10}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm leading-7 text-slate-800 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      onClick={() => setEditing(false)}
                      className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Save changes
                    </button>

                    <button
                      onClick={() => {
                        setResponse(request.suggestedResponse || '');
                        setEditing(false);
                      }}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      Revert to AI draft
                    </button>
                  </div>
                </div>
              ) : (
                <pre className="whitespace-pre-wrap rounded-xl border border-slate-100 bg-slate-50/70 p-4 font-sans text-sm leading-7 text-slate-700">
                  {response || 'No suggested response available.'}
                </pre>
              )}
            </div>
          </section>

          {/* Email Success */}
          {emailSuccess && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
              <div className="flex items-center gap-2 font-semibold">
                <Check className="h-4 w-4" />
                Email sent successfully
              </div>
              <p className="mt-1.5 leading-6">{emailSuccess}</p>
            </div>
          )}

          {/* Email Error */}
          {emailError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <div className="flex items-center gap-2 font-semibold">
                <X className="h-4 w-4" />
                Action failed
              </div>
              <p className="mt-1.5 leading-6">{emailError}</p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-slate-200/80 bg-white px-5 py-4 md:px-6">
          {decided ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm leading-6 text-slate-600">
                This request has been{' '}
                <span
                  className={
                    status === 'approved'
                      ? 'font-semibold text-emerald-600'
                      : 'font-semibold text-rose-600'
                  }
                >
                  {status}
                </span>
                {status === 'approved' &&
                  ' – the response was sent to the customer.'}
                {status === 'rejected' &&
                  ' – the request was rejected.'}
              </p>

              <button
                onClick={() => handleStatusChange('pending')}
                disabled={statusUpdating}
                className="shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
              >
                Undo decision
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                onClick={() => handleStatusChange('rejected')}
                disabled={sendingEmail || statusUpdating || editing}
                className="flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-4 w-4" />
                Reject
              </button>

              <button
                onClick={handleSendEmail}
                disabled={sendingEmail || statusUpdating || editing}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(5,150,105,0.15)] transition hover:-translate-y-0.5 hover:bg-emerald-700 hover:shadow-[0_7px_16px_rgba(5,150,105,0.2)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {sendingEmail ? (
                  <>
                    <Mail className="h-4 w-4 animate-pulse" />
                    Sending email...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    Approve &amp; Send
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
