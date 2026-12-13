
import { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  Clock,
  CheckCircle2,
  LogIn,
  LogOut,
  RefreshCw,
  Send,
  FileText,
  AlertCircle,
  Loader2,
  History,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface AttendanceRecord {
  id: string;
  employee_id: string;
  attendance_date: string;
  check_in: string | null;
  check_out: string | null;
  status: string;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

interface LeaveRecord {
  id: string;
  employee_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  reviewer_note?: string | null;
  created_at?: string;
  updated_at?: string;
}

const getToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const formatTime = (value: string | null) => {
  if (!value) return '--';

  return new Date(value).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDate = (value: string) => {
  if (!value) return '--';

  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const calculateHours = (
  checkIn: string | null,
  checkOut: string | null,
) => {
  if (!checkIn || !checkOut) return '--';

  const diff = new Date(checkOut).getTime() - new Date(checkIn).getTime();

  if (diff <= 0) return '0h 0m';

  const totalMinutes = Math.floor(diff / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours}h ${minutes}m`;
};

const statusStyle = (status: string) => {
  const value = status?.toLowerCase();

  if (value === 'approved' || value === 'present') {
    return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100';
  }

  if (value === 'rejected' || value === 'absent') {
    return 'bg-rose-50 text-rose-700 ring-1 ring-rose-100';
  }

  if (value === 'late') {
    return 'bg-orange-50 text-orange-700 ring-1 ring-orange-100';
  }

  return 'bg-amber-50 text-amber-700 ring-1 ring-amber-100';
};

const cardStyle =
  'rounded-2xl border border-[#e7edf7] bg-white shadow-[0_3px_14px_rgba(37,99,235,0.045)] transition-all duration-300 hover:border-blue-200 hover:shadow-[0_8px_24px_rgba(37,99,235,0.08)]';

const inputStyle =
  'w-full rounded-xl border border-[#dce4f0] bg-[#fbfcff] px-3.5 py-3 text-sm text-gray-800 outline-none transition-all duration-200 placeholder:text-gray-400 hover:border-blue-200 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50';

export default function Attendance() {
  const [employeeId, setEmployeeId] = useState('');
  const [employeeName, setEmployeeName] = useState('');

  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [leaveRecords, setLeaveRecords] = useState<LeaveRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [currentTime, setCurrentTime] = useState(new Date());

 const [leaveType, setLeaveType] = useState('casual');
  const [leaveFrom, setLeaveFrom] = useState('');
  const [leaveTo, setLeaveTo] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  const today = getToday();

  // Live clock
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Get employee ID using logged-in email
  const resolveEmployee = useCallback(async () => {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) throw authError;

    if (!user?.email) {
      throw new Error('User login not found.');
    }

    const { data: employee, error: employeeError } = await supabase
      .from('employees')
      .select('id, full_name, email')
      .eq('email', user.email)
      .maybeSingle();

    if (employeeError) throw employeeError;

    if (!employee) {
      throw new Error(`Employee not found for ${user.email}`);
    }

    setEmployeeId(employee.id);
    setEmployeeName(employee.full_name || user.email);

    return employee.id as string;
  }, []);

  // Fetch attendance records
  const fetchAttendance = useCallback(async (empId: string) => {
    const { data, error: fetchError } = await supabase
      .from('attendance')
      .select('*')
      .eq('employee_id', empId)
      .order('attendance_date', { ascending: false });

    if (fetchError) {
      console.error('FETCH ATTENDANCE ERROR:', fetchError);
      throw fetchError;
    }

    setAttendanceRecords((data || []) as AttendanceRecord[]);
  }, []);

  // Fetch leave requests
  const fetchLeaves = useCallback(async (empId: string) => {
    const { data, error: fetchError } = await supabase
      .from('leave_requests')
      .select('*')
      .eq('employee_id', empId)
      .order('created_at', { ascending: false });

    if (fetchError) {
      console.error('FETCH LEAVE ERROR:', fetchError);
      throw fetchError;
    }

    setLeaveRecords((data || []) as LeaveRecord[]);
  }, []);

  // Load page data
  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const empId = employeeId || (await resolveEmployee());

      await Promise.all([
        fetchAttendance(empId),
        fetchLeaves(empId),
      ]);
    } catch (err: any) {
      console.error('ATTENDANCE LOAD ERROR:', err);
      setError(err?.message || 'Unable to load attendance data.');
    } finally {
      setLoading(false);
    }
  }, [employeeId, resolveEmployee, fetchAttendance, fetchLeaves]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Realtime updates
  useEffect(() => {
    if (!employeeId) return;

    const attendanceChannel = supabase
      .channel(`attendance-${employeeId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'attendance',
          filter: `employee_id=eq.${employeeId}`,
        },
        () => fetchAttendance(employeeId),
      )
      .subscribe();

    const leaveChannel = supabase
      .channel(`leave-${employeeId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'leave_requests',
          filter: `employee_id=eq.${employeeId}`,
        },
        () => fetchLeaves(employeeId),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(attendanceChannel);
      supabase.removeChannel(leaveChannel);
    };
  }, [employeeId, fetchAttendance, fetchLeaves]);

  // Today's attendance
  const todayRecord =
    attendanceRecords.find((record) => record.attendance_date === today) || null;

  const checkedIn = Boolean(todayRecord?.check_in);
  const checkedOut = Boolean(todayRecord?.check_out);

  // Check In
  const handleCheckIn = async () => {
    if (!employeeId) {
      setError('Employee ID not found.');
      return;
    }

    if (checkedIn) {
      setError('You have already checked in today.');
      return;
    }

    setActionLoading(true);
    setError('');
    setSuccess('');

    try {
      const { data: existing, error: checkError } = await supabase
        .from('attendance')
        .select('id, check_in')
        .eq('employee_id', employeeId)
        .eq('attendance_date', today)
        .maybeSingle();

      if (checkError) throw checkError;

      if (existing?.check_in) {
        await fetchAttendance(employeeId);
        throw new Error('Already checked in today. Duplicate check-in is not allowed.');
      }

      const now = new Date().toISOString();

      const { data, error: insertError } = await supabase
        .from('attendance')
        .insert({
          employee_id: employeeId,
          attendance_date: today,
          check_in: now,
          check_out: null,
          status: 'present',
        })
        .select()
        .single();

      if (insertError) throw insertError;

      setAttendanceRecords((previous) => [
        data as AttendanceRecord,
        ...previous.filter((record) => record.attendance_date !== today),
      ]);

      setSuccess('Check-in successful. Attendance saved!');
    } catch (err: any) {
      console.error('CHECK-IN ERROR:', err);
      setError(err?.message || 'Unable to check in.');
    } finally {
      setActionLoading(false);
    }
  };

  // Check Out
  const handleCheckOut = async () => {
    if (!employeeId || !todayRecord?.id) {
      setError('Please check in first.');
      return;
    }

    if (checkedOut) {
      setError('You have already checked out today.');
      return;
    }

    setActionLoading(true);
    setError('');
    setSuccess('');

    try {
      const now = new Date().toISOString();

      const { data, error: updateError } = await supabase
        .from('attendance')
        .update({
          check_out: now,
          updated_at: now,
        })
        .eq('id', todayRecord.id)
        .eq('employee_id', employeeId)
        .is('check_out', null)
        .select()
        .single();

      if (updateError) throw updateError;

      setAttendanceRecords((previous) =>
        previous.map((record) =>
          record.id === todayRecord.id ? (data as AttendanceRecord) : record,
        ),
      );

      setSuccess('Check-out successful. Attendance updated!');
    } catch (err: any) {
      console.error('CHECK-OUT ERROR:', err);
      setError(err?.message || 'Unable to check out.');
    } finally {
      setActionLoading(false);
    }
  };

  // Submit Leave Application
  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!employeeId) {
      setError('Employee ID not found.');
      return;
    }

    if (!leaveFrom || !leaveTo || !leaveReason.trim()) {
      setError('Please fill all leave application fields.');
      return;
    }

    if (leaveTo < leaveFrom) {
      setError('Leave end date cannot be before start date.');
      return;
    }

    setActionLoading(true);
    setError('');
    setSuccess('');

  try {
  const { data, error: leaveError } = await supabase
    .from('leave_requests')
    .insert({
      employee_id: employeeId,
      leave_type: leaveType.toLowerCase().trim(),
      start_date: leaveFrom,
      end_date: leaveTo,
      reason: leaveReason.trim(),
      status: 'pending',
    })
    .select()
    .single();

  if (leaveError) throw leaveError;

  setLeaveRecords((previous) => [
    data as LeaveRecord,
    ...previous,
  ]);

  setLeaveFrom('');
  setLeaveTo('');
  setLeaveReason('');
  setLeaveType('casual');

  setSuccess('Leave application submitted successfully!');
} catch (err: any) {
  console.error('LEAVE APPLICATION ERROR:', err);
  setError(err?.message || 'Unable to submit leave application.');
} finally {
  setActionLoading(false);
}
  };
  // Refresh
  const handleRefresh = async () => {
    setError('');
    setSuccess('');
    await loadData();
  };

  // Calculate work duration for today's attendance
  const workingHours = (() => {
    if (!todayRecord?.check_in) return '--';

    const start = new Date(todayRecord.check_in).getTime();

    const end = todayRecord.check_out
      ? new Date(todayRecord.check_out).getTime()
      : currentTime.getTime();

    const diff = Math.max(0, end - start);
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);

    return `${hours}h ${minutes}m`;
  })();

  return (
    <div className="min-h-screen bg-[#f7f9fd] p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
              Employee Workspace
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 md:text-3xl">
              Attendance
            </h1>
            <p className="mt-1.5 text-sm text-gray-500">
              Manage your daily attendance and leave applications.
            </p>
          </div>

          <button
            onClick={handleRefresh}
            disabled={loading || actionLoading}
            className="flex items-center gap-2 rounded-xl border border-[#dce5f2] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-700 shadow-sm">
            <AlertCircle size={20} className="mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="font-semibold">Error</p>
              <p className="mt-1 break-words text-sm">{error}</p>
            </div>
            <button
              onClick={() => setError('')}
              className="rounded-lg px-2 text-lg leading-none transition hover:bg-rose-100"
            >
              ×
            </button>
          </div>
        )}

        {/* Success */}
        {success && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700 shadow-sm">
            <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
            <p className="flex-1 text-sm font-medium">{success}</p>
            <button
              onClick={() => setSuccess('')}
              className="rounded-lg px-2 text-lg leading-none transition hover:bg-emerald-100"
            >
              ×
            </button>
          </div>
        )}

        {/* Clock card */}
        <div className="relative overflow-hidden rounded-2xl border border-blue-400/20 bg-gradient-to-br from-[#173d78] via-[#2456a0] to-[#3676c9] p-6 text-white shadow-[0_12px_32px_rgba(37,99,235,0.16)] md:p-8">
          <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-5 -top-12 h-52 w-52 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-28 right-1/4 h-56 w-56 rounded-full bg-white/[0.04] blur-2xl" />

          <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <p className="text-sm font-medium text-blue-100">
                Welcome{employeeName ? `, ${employeeName}` : ''}
              </p>

              <div className="mt-3 text-4xl font-bold tracking-tight tabular-nums md:text-5xl">
                {currentTime.toLocaleTimeString('en-IN')}
              </div>

              <div className="mt-4 flex items-center gap-2 text-sm text-blue-100">
                <CalendarDays size={16} />
                {formatDate(today)}
              </div>
            </div>

            <div className="min-w-[190px] rounded-2xl border border-white/15 bg-white/10 p-5 shadow-inner backdrop-blur-sm">
              <div className="flex items-center gap-2 text-sm text-blue-100">
                <span className="h-2 w-2 rounded-full bg-blue-200" />
                Today's Status
              </div>
              <div className="mt-3 text-xl font-bold">
                {checkedOut
                  ? 'Completed'
                  : checkedIn
                  ? 'Working'
                  : 'Not Checked In'}
              </div>
              <p className="mt-1 text-xs text-blue-100/80">
                Attendance overview
              </p>
            </div>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className={`${cardStyle} p-5`}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-500">Check-in</p>
              <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                <LogIn size={20} />
              </div>
            </div>
            <p className="mt-4 text-2xl font-bold tracking-tight text-gray-900">
              {formatTime(todayRecord?.check_in || null)}
            </p>
            <p className="mt-1 text-xs text-gray-400">Today's arrival time</p>
          </div>

          <div className={`${cardStyle} p-5`}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-500">Check-out</p>
              <div className="rounded-xl bg-orange-50 p-2.5 text-orange-600">
                <LogOut size={20} />
              </div>
            </div>
            <p className="mt-4 text-2xl font-bold tracking-tight text-gray-900">
              {formatTime(todayRecord?.check_out || null)}
            </p>
            <p className="mt-1 text-xs text-gray-400">Today's departure time</p>
          </div>

          <div className={`${cardStyle} p-5`}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-500">Working Hours</p>
              <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                <Clock size={20} />
              </div>
            </div>
            <p className="mt-4 text-2xl font-bold tracking-tight text-gray-900">
              {workingHours}
            </p>
            <p className="mt-1 text-xs text-gray-400">Total time worked today</p>
          </div>
        </div>

        {/* Check-in and Check-out */}
        <div className={`${cardStyle} p-6`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Today's Attendance
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Record your workday activity.
              </p>
            </div>
            <div className="hidden rounded-xl bg-blue-50 p-2.5 text-blue-600 sm:block">
              <Clock size={21} />
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="animate-spin text-blue-600" size={28} />
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <button
                onClick={handleCheckIn}
                disabled={actionLoading || checkedIn || !employeeId}
                className="group flex min-h-36 flex-col items-center justify-center rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 text-emerald-700 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-[0_10px_25px_rgba(16,185,129,0.10)] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none"
              >
                <div className="rounded-2xl bg-white p-3.5 text-emerald-600 shadow-sm ring-1 ring-emerald-100 transition-transform duration-300 group-hover:scale-110">
                  {actionLoading ? (
                    <Loader2 className="animate-spin" size={27} />
                  ) : checkedIn ? (
                    <CheckCircle2 size={27} />
                  ) : (
                    <LogIn size={27} />
                  )}
                </div>

                <span className="mt-3 text-lg font-bold">
                  {checkedIn ? 'Already Checked In' : 'Check In'}
                </span>

                <span className="mt-1 text-sm text-emerald-700/75">
                  {checkedIn
                    ? formatTime(todayRecord?.check_in || null)
                    : 'Start your workday'}
                </span>
              </button>

              <button
                onClick={handleCheckOut}
                disabled={actionLoading || !checkedIn || checkedOut || !employeeId}
                className="group flex min-h-36 flex-col items-center justify-center rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-6 text-orange-700 transition-all duration-300 hover:-translate-y-1 hover:border-orange-300 hover:shadow-[0_10px_25px_rgba(249,115,22,0.10)] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none"
              >
                <div className="rounded-2xl bg-white p-3.5 text-orange-600 shadow-sm ring-1 ring-orange-100 transition-transform duration-300 group-hover:scale-110">
                  {actionLoading ? (
                    <Loader2 className="animate-spin" size={27} />
                  ) : checkedOut ? (
                    <CheckCircle2 size={27} />
                  ) : (
                    <LogOut size={27} />
                  )}
                </div>

                <span className="mt-3 text-lg font-bold">
                  {checkedOut ? 'Already Checked Out' : 'Check Out'}
                </span>

                <span className="mt-1 text-sm text-orange-700/75">
                  {checkedOut
                    ? formatTime(todayRecord?.check_out || null)
                    : checkedIn
                    ? 'End your workday'
                    : 'Check in first'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Attendance History */}
        <div className={`${cardStyle} overflow-hidden p-6`}>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
              <History size={21} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Attendance History
              </h2>
              <p className="text-sm text-gray-500">
                Your previous attendance records
              </p>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto rounded-xl border border-[#e8edf5]">
            <table className="w-full min-w-[650px] text-left">
              <thead className="bg-[#f7f9fd]">
                <tr className="border-b border-[#e8edf5] text-xs font-semibold uppercase tracking-wider text-gray-500">
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Check In</th>
                  <th className="px-4 py-3.5">Check Out</th>
                  <th className="px-4 py-3.5">Hours</th>
                  <th className="px-4 py-3.5">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#edf1f7]">
                {attendanceRecords.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-gray-400">
                      No attendance records found.
                    </td>
                  </tr>
                ) : (
                  attendanceRecords.map((record) => (
                    <tr
                      key={record.id}
                      className="transition-colors duration-200 hover:bg-blue-50/40"
                    >
                      <td className="px-4 py-4 text-sm font-semibold text-gray-800">
                        {formatDate(record.attendance_date)}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600">
                        {formatTime(record.check_in)}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600">
                        {formatTime(record.check_out)}
                      </td>
                      <td className="px-4 py-4 text-sm font-medium text-gray-700">
                        {calculateHours(record.check_in, record.check_out)}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyle(record.status)}`}>
                          {record.status || 'Unknown'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Leave Application */}
        <div className={`${cardStyle} p-6`}>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
              <FileText size={21} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Leave Application
              </h2>
              <p className="text-sm text-gray-500">
                Apply for leave using the form below.
              </p>
            </div>
          </div>

          <form onSubmit={handleLeaveSubmit} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  Leave Type
                </label>
               <select
  value={leaveType}
  onChange={(e) => setLeaveType(e.target.value)}
  className={inputStyle}
>
  <option value="casual">Casual Leave</option>
  <option value="sick">Sick Leave</option>
  <option value="annual">Annual Leave</option>
  <option value="personal">Personal Leave</option>
  <option value="unpaid">Unpaid Leave</option>
  <option value="other">Other</option>
</select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  From Date
                </label>
                <input
                  type="date"
                  min={today}
                  value={leaveFrom}
                  onChange={(e) => setLeaveFrom(e.target.value)}
                  required
                  className={inputStyle}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                  To Date
                </label>
                <input
                  type="date"
                  min={leaveFrom || today}
                  value={leaveTo}
                  onChange={(e) => setLeaveTo(e.target.value)}
                  required
                  className={inputStyle}
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Reason
              </label>
              <textarea
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="Enter leave reason..."
                rows={3}
                required
                className={`${inputStyle} resize-y`}
              />
            </div>

            <button
              type="submit"
              disabled={actionLoading}
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_5px_14px_rgba(37,99,235,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-[0_8px_18px_rgba(37,99,235,0.25)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {actionLoading ? (
                <Loader2 className="animate-spin" size={18} />
              ) : (
                <Send size={18} />
              )}
              Submit Leave Application
            </button>
          </form>
        </div>

        {/* Leave Requests */}
        <div className={`${cardStyle} overflow-hidden p-6`}>
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              My Leave Requests
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Track your submitted leave applications.
            </p>
          </div>

          <div className="mt-5 overflow-x-auto rounded-xl border border-[#e8edf5]">
            <table className="w-full min-w-[650px] text-left">
              <thead className="bg-[#f7f9fd]">
                <tr className="border-b border-[#e8edf5] text-xs font-semibold uppercase tracking-wider text-gray-500">
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5">From</th>
                  <th className="px-4 py-3.5">To</th>
                  <th className="px-4 py-3.5">Reason</th>
                  <th className="px-4 py-3.5">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#edf1f7]">
                {leaveRecords.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-gray-400">
                      No leave requests yet.
                    </td>
                  </tr>
                ) : (
                  leaveRecords.map((leave) => (
                    <tr
                      key={leave.id}
                      className="transition-colors duration-200 hover:bg-blue-50/40"
                    >
                      <td className="px-4 py-4 text-sm font-semibold text-gray-800">
                        {leave.leave_type}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600">
                        {formatDate(leave.start_date)}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600">
                        {formatDate(leave.end_date)}
                      </td>
                      <td className="max-w-xs px-4 py-4 text-sm text-gray-600">
                        {leave.reason}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyle(leave.status)}`}>
                          {leave.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
