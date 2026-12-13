
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Clock3,
  RefreshCw,
  Search,
  Users,
  UserCheck,
  LogIn,
  LogOut,
  CircleAlert,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Employee {
  id: string;
  full_name: string;
  email: string;
}

interface AttendanceRecord {
  id: string;
  employee_id: string;
  attendance_date: string;
  check_in: string | null;
  check_out: string | null;
  status: string | null;
}

interface AttendanceRow extends AttendanceRecord {
  employee: Employee;
}

function getLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatTime(value: string | null) {
  if (!value) return '—';

  return new Date(value).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function getWorkedTime(
  checkIn: string | null,
  checkOut: string | null,
  now: number,
) {
  if (!checkIn) return '—';

  const start = new Date(checkIn).getTime();
  const end = checkOut ? new Date(checkOut).getTime() : now;
  const totalMinutes = Math.max(0, Math.floor((end - start) / 60000));

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

function statusLabel(record: AttendanceRecord) {
  if (!record.check_in) return 'Not checked in';
  if (!record.check_out) return 'Working';
  return 'Completed';
}

export function AdminAttendance() {
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [employeeCount, setEmployeeCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [now, setNow] = useState(Date.now());

  const today = getLocalDate();

  const loadAttendance = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError('');

    try {
      const [employeeResult, attendanceResult] = await Promise.all([
        supabase
          .from('employees')
          .select('id, full_name, email'),
        supabase
          .from('attendance')
          .select('id, employee_id, attendance_date, check_in, check_out, status')
          .eq('attendance_date', getLocalDate()),
      ]);

      if (employeeResult.error) throw employeeResult.error;
      if (attendanceResult.error) throw attendanceResult.error;

      const employees = (employeeResult.data ?? []) as Employee[];
      const attendance = (attendanceResult.data ?? []) as AttendanceRecord[];

      setEmployeeCount(employees.length);

      const employeeMap = new Map(
        employees.map((employee) => [employee.id, employee]),
      );

      const mappedRows = attendance
        .map((record) => {
          const employee = employeeMap.get(record.employee_id);
          if (!employee) return null;

          return { ...record, employee };
        })
        .filter((row): row is AttendanceRow => row !== null)
        .sort((a, b) => {
          const aTime = a.check_in
            ? new Date(a.check_in).getTime()
            : Number.MAX_SAFE_INTEGER;
          const bTime = b.check_in
            ? new Date(b.check_in).getTime()
            : Number.MAX_SAFE_INTEGER;
          return aTime - bTime;
        });

      setRows(mappedRows);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load attendance records.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAttendance();

    const channel = supabase
      .channel('admin-attendance-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'attendance' },
        () => loadAttendance(false),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadAttendance]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(interval);
  }, []);

  const checkedIn = rows.filter((row) => row.check_in).length;
  const checkedOut = rows.filter((row) => row.check_in && row.check_out).length;
  const currentlyWorking = rows.filter(
    (row) => row.check_in && !row.check_out,
  ).length;
  const notCheckedIn = Math.max(0, employeeCount - rows.length);

  const filteredRows = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return rows;

    return rows.filter(
      (row) =>
        row.employee.full_name.toLowerCase().includes(value) ||
        row.employee.email.toLowerCase().includes(value),
    );
  }, [rows, search]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadAttendance(false);
  };

  return (
    <div className="min-h-full space-y-6 bg-slate-50/70 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Workforce / Attendance
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Attendance Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor employee check-in, check-out and working hours.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600">
            <CalendarDays size={16} />
            {new Date(`${today}T00:00:00`).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <CircleAlert size={17} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total Employees"
          value={employeeCount}
          detail="Registered employees"
          icon={<Users size={19} />}
        />
        <SummaryCard
          label="Checked In"
          value={checkedIn}
          detail="Attendance recorded today"
          icon={<UserCheck size={19} />}
        />
        <SummaryCard
          label="Currently Working"
          value={currentlyWorking}
          detail="Not checked out yet"
          icon={<LogIn size={19} />}
        />
        <SummaryCard
          label="Checked Out"
          value={checkedOut}
          detail="Completed today's attendance"
          icon={<LogOut size={19} />}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Today’s Employee Records
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {rows.length} attendance record{rows.length === 1 ? '' : 's'} today
              {' · '}
              {notCheckedIn} not checked in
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
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-slate-400"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading attendance...
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-10 text-center">
            <Clock3 className="mx-auto mb-3 text-slate-300" size={28} />
            <p className="text-sm font-medium text-slate-700">
              {search ? 'No matching employees found' : 'No attendance records today'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {search
                ? 'Try another employee name or email.'
                : 'Employee check-in records will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-4 py-3">Check In</th>
                  <th className="px-4 py-3">Check Out</th>
                  <th className="px-4 py-3">Working Hours</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.map((row) => {
                  const status = statusLabel(row);
                  return (
                    <tr key={row.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-slate-800">
                          {row.employee.full_name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {row.employee.email}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600">
                        {formatTime(row.check_in)}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-600">
                        {formatTime(row.check_out)}
                      </td>
                      <td className="px-4 py-4 text-sm font-medium tabular-nums text-slate-700">
                        {getWorkedTime(row.check_in, row.check_out, now)}
                      </td>
                      <td className="px-5 py-4">
                        <StatusPill status={status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: number;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {value}
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
          {icon}
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">{detail}</p>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const styles =
    status === 'Working'
      ? 'bg-emerald-50 text-emerald-700'
      : status === 'Completed'
        ? 'bg-blue-50 text-blue-700'
        : 'bg-slate-100 text-slate-600';

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}>
      {status}
    </span>
  );
}
