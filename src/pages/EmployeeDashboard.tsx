
import { useCallback, useEffect, useState } from 'react';
import {
  User,
  Mail,
  Building2,
  Briefcase,
  BadgeCheck,
  RefreshCw,
  AlertCircle,
  Phone,
  CalendarDays,
  MapPin,
  Contact,
  UserRound,
  Quote,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

type Employee = {
  id: string;
  employee_id?: string | null;
  full_name?: string | null;
  email?: string | null;
  department?: string | null;
  designation?: string | null;
  auth_user_id?: string | null;
  status?: string | null;
  created_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  phone?: string | null;
  joining_date?: string | null;
  date_of_birth?: string | null;
  address?: string | null;
  emergency_contact?: string | null;
  gender?: string | null;
};

const dailyQuotes = [
  { quote: 'Great things are done by a series of small things brought together.', author: 'Vincent van Gogh' },
  { quote: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { quote: 'Believe you can and you are halfway there.', author: 'Theodore Roosevelt' },
  { quote: 'Success is the sum of small efforts repeated day in and day out.', author: 'Robert Collier' },
  { quote: 'It always seems impossible until it is done.', author: 'Nelson Mandela' },
  { quote: 'Your limitation—it’s only your imagination.', author: 'Unknown' },
  { quote: 'Dream big. Start small. Act now.', author: 'Robin Sharma' },
  { quote: 'Do what you can, with what you have, where you are.', author: 'Theodore Roosevelt' },
  { quote: 'Quality means doing it right when no one is looking.', author: 'Henry Ford' },
  { quote: 'The future depends on what you do today.', author: 'Mahatma Gandhi' },
  { quote: 'Success doesn’t come from what you do occasionally. It comes from what you do consistently.', author: 'Marie Forleo' },
  { quote: 'Stay focused and never give up on your dreams.', author: 'Unknown' },
  { quote: 'Every day is a new opportunity to improve yourself.', author: 'Unknown' },
  { quote: 'The only way to do great work is to love what you do.', author: 'Steve Jobs' },
  { quote: 'Small progress is still progress.', author: 'Unknown' },
];

const getDateKey = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getDailyQuote = (dateKey: string) => {
  const date = new Date(`${dateKey}T00:00:00`);
  const dayNumber = Math.floor(date.getTime() / 86400000);

  const index = Number.isNaN(dayNumber)
    ? 0
    : Math.abs(dayNumber) % dailyQuotes.length;

  return dailyQuotes[index] ?? dailyQuotes[0];
};

const formatDate = (value?: string | null) => {
  if (!value) return 'Not provided';

  const dateOnly = value.substring(0, 10);
  const date = new Date(`${dateOnly}T00:00:00`);

  if (Number.isNaN(date.getTime())) return 'Not provided';

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const iconBoxClass =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600';

const sectionTitleClass = 'text-base font-bold text-gray-900';

export function EmployeeDashboard() {
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [todayKey, setTodayKey] = useState(getDateKey);

  // Update the daily quote automatically when the date changes.
  useEffect(() => {
    const interval = window.setInterval(() => {
      setTodayKey(getDateKey());
    }, 60000);

    return () => window.clearInterval(interval);
  }, []);

  const dailyQuote = getDailyQuote(todayKey);

  const fetchEmployee = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error('User not logged in.');
      if (!user.email) throw new Error('Logged-in user email not found.');

      const userEmail = user.email.trim();
      let employeeData: Employee | null = null;

      const {
        data: authEmployee,
        error: authEmployeeError,
      } = await supabase
        .from('employees')
        .select('*')
        .eq('auth_user_id', user.id)
        .maybeSingle();

      if (authEmployeeError) {
        console.warn('Auth UUID lookup failed:', authEmployeeError.message);
      } else if (authEmployee) {
        employeeData = authEmployee as Employee;
      }

      if (!employeeData) {
        const {
          data: emailEmployee,
          error: emailEmployeeError,
        } = await supabase
          .from('employees')
          .select('*')
          .ilike('email', userEmail)
          .maybeSingle();

        if (emailEmployeeError) {
          throw new Error(
            `Employee email lookup failed: ${emailEmployeeError.message}`,
          );
        }

        if (emailEmployee) {
          employeeData = emailEmployee as Employee;
        }
      }

      if (!employeeData) {
        throw new Error(
          `Employee record not found for ${userEmail}. Please contact your administrator.`,
        );
      }

      setEmployee(employeeData);
    } catch (err) {
      console.error('Employee dashboard error:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load employee dashboard.',
      );

      setEmployee(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmployee();
  }, [fetchEmployee]);

  // Realtime employee updates.
  useEffect(() => {
    if (!employee?.id) return;

    const channel = supabase
      .channel(`employee-dashboard-${employee.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'employees',
        },
        () => {
          fetchEmployee();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [employee?.id, fetchEmployee]);

  if (loading) {
    return (
      <div className="space-y-5 bg-[#f8f9fa] pb-8">
        <div className="animate-pulse rounded-xl border border-gray-200 bg-white p-5">
          <div className="h-5 w-40 rounded bg-gray-100" />
          <div className="mt-3 h-4 w-64 rounded bg-gray-100" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div
              key={item}
              className="animate-pulse rounded-xl border border-gray-200 bg-white p-5"
            >
              <div className="h-4 w-24 rounded bg-gray-100" />
              <div className="mt-4 h-5 w-40 rounded bg-gray-100" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <div className="flex items-start gap-4">
          <div className={iconBoxClass}>
            <AlertCircle size={20} />
          </div>

          <div className="flex-1">
            <h3 className={sectionTitleClass}>
              Employee Dashboard Error
            </h3>

            <p className="mt-2 break-words text-sm text-gray-500">
              {error}
            </p>

            <button
              onClick={fetchEmployee}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 transition hover:bg-gray-50"
            >
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!employee) return null;

  const details = [
    { label: 'Employee ID', value: employee.employee_id || employee.id || 'Not available', icon: BadgeCheck },
    { label: 'Department', value: employee.department || 'Not provided', icon: Building2 },
    { label: 'Designation', value: employee.designation || 'Not provided', icon: Briefcase },
    { label: 'Email Address', value: employee.email || 'Not provided', icon: Mail },
    { label: 'Phone Number', value: employee.phone || 'Not provided', icon: Phone },
    { label: 'Joining Date', value: formatDate(employee.joining_date), icon: CalendarDays },
  ];

  const personalDetails = [
    { label: 'Date of Birth', value: formatDate(employee.date_of_birth), icon: CalendarDays },
    { label: 'Gender', value: employee.gender || 'Not provided', icon: UserRound },
    { label: 'Address', value: employee.address || 'Not provided', icon: MapPin },
    { label: 'Emergency Contact', value: employee.emergency_contact || 'Not provided', icon: Contact },
  ];

  const status = employee.status || 'Status unavailable';

  return (
    <div className="min-h-full space-y-5 bg-[#f8f9fa] pb-8 text-gray-900">

      {/* Daily Motivation */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 sm:px-6">
        <div className="flex items-start gap-3">
          <div className={iconBoxClass}>
            <Quote size={18} strokeWidth={1.8} />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className={sectionTitleClass}>
              Daily Motivation
            </h2>

            <p
              className="mt-3 font-serif text-base font-semibold italic leading-7 text-gray-800"
              style={{
                textShadow: '0px 1px 1px rgba(0, 0, 0, 0.12)',
              }}
            >
              “{dailyQuote.quote}”
            </p>

            <p className="mt-2 text-xs font-medium text-gray-500">
              — {dailyQuote.author}
            </p>
          </div>
        </div>
      </section>

      {/* Employee Profile */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <div className={iconBoxClass}>
              <User size={22} strokeWidth={1.7} />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className={sectionTitleClass}>
                Employee Profile
              </h2>

              <p className="mt-1 break-words text-base font-semibold text-gray-900">
                {employee.full_name || 'Employee'}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                {employee.designation || 'Designation not assigned'}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      employee.status?.toLowerCase() === 'active'
                        ? 'bg-green-500'
                        : 'bg-gray-400'
                    }`}
                  />
                  {status}
                </span>

                <span className="rounded-md border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-600">
                  {employee.employee_id || employee.id}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Employment Details */}
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className={iconBoxClass}>
              <Briefcase size={19} />
            </div>

            <div>
              <h3 className={sectionTitleClass}>
                Employment Details
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Your official information registered with the company
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {details.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="flex min-w-0 items-start gap-3 rounded-lg border border-gray-200 bg-white p-3"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <Icon size={17} strokeWidth={1.7} />
                  </div>

                  <div className="min-w-0 flex-1 pt-0.5">
                    <p className="text-xs font-medium text-gray-500">
                      {item.label}
                    </p>
                    <p className="mt-1 break-words text-sm font-medium text-gray-800">
                      {item.value}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Personal Information */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-3 border-b border-gray-200 pb-4">
          <div className={iconBoxClass}>
            <Contact size={19} />
          </div>

          <div>
            <h2 className={sectionTitleClass}>
              Personal Information
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Personal details registered by your administrator
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {personalDetails.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="flex min-w-0 items-start gap-3 rounded-lg border border-gray-200 bg-white p-3"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Icon size={17} strokeWidth={1.7} />
                </div>

                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-xs font-medium text-gray-500">
                    {item.label}
                  </p>
                  <p className="mt-1 break-words text-sm font-medium text-gray-800">
                    {item.value}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Account Information */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center gap-3 border-b border-gray-200 p-5 sm:px-6">
          <div className={iconBoxClass}>
            <BadgeCheck size={19} />
          </div>

          <div>
            <h2 className={sectionTitleClass}>
              Account Information
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Your employee account and database details
            </p>
          </div>
        </div>

        <div className="divide-y divide-gray-100 px-5 sm:px-6">
          <div className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-gray-800">
                Employee Record
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Unique employee database identifier
              </p>
            </div>

            <span className="break-all rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-medium text-gray-700">
              {employee.id}
            </span>
          </div>

          <div className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-gray-800">
                Employment Status
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Current account employment status
              </p>
            </div>

            <span className="text-sm font-medium text-gray-700">
              {status}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
