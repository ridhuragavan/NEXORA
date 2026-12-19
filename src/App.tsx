
import { useCallback, useEffect, useMemo, useState } from 'react';

import { Sidebar, type PageKey } from './components/Sidebar';
import { Topbar } from './components/Topbar';

import { Dashboard } from './pages/Dashboard';
import { EmployeeDashboard } from './pages/EmployeeDashboard';
import { Inbox } from './pages/Inbox';
import { Employees } from './pages/Employees';
import { RequestDetails } from './pages/RequestDetails';
import { Workflows } from './pages/Workflows';
import { ActivityLogs } from './pages/ActivityLogs';
import { Settings } from './pages/Settings';
import { Login } from './pages/Login';
import { SetPassword } from './pages/SetPassword';

import { supabase } from './lib/supabase';

import type { RequestItem, RequestStatus } from './data/types';
import type { User } from '@supabase/supabase-js';

import Attendance from './pages/Attendance';
import { Tasks } from './pages/Tasks';
import { Salary } from './pages/Salary';

import { DeadlineProjects } from './pages/DeadlineProjects';
import { Announcement } from './pages/Announcement';
import { AdminSalary } from './pages/AdminSalary';

// Admin management pages
import { AdminAttendance } from './pages/AdminAttendance';
import { LeaveManagement } from './pages/LeaveManagement';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

type AppRole = 'admin' | 'employee';

type APIRequest = {
  id: string;
  status?: string;
};

const pageMeta: Record<PageKey, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Your personal workspace overview',
  },
  inbox: {
    title: 'Request Inbox',
    subtitle: 'View and track your requests',
  },
  employees: {
    title: 'Employee Details',
    subtitle: 'Manage employee accounts, IDs and access',
  },
  projects: {
    title: 'Deadline Projects',
    subtitle: 'Manage project assignments, deadlines and progress',
  },
  announcements: {
    title: 'Announcement',
    subtitle: 'Company announcements and updates',
  },
  workflows: {
    title: 'Workflow',
    subtitle: 'Manage daily employee updates and workflows',
  },
  logs: {
    title: 'Activity Logs',
    subtitle: 'Track employee activity and daily operations',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Account and application settings',
  },
  attendance: {
    title: 'Attendance',
    subtitle: 'Track your attendance and apply for leave',
  },
  attendanceManagement: {
    title: 'Attendance Management',
    subtitle: 'Monitor employee attendance and working hours',
  },
  leaveManagement: {
    title: 'Leave Management',
    subtitle: 'Review and manage employee leave applications',
  },
  tasks: {
    title: 'My Tasks',
    subtitle: 'View and manage your assigned tasks',
  },
  salary: {
    title: 'Salary Slip',
    subtitle: 'View your monthly salary statements',
  },
  salaryManagement: {
    title: 'Salary Management',
    subtitle: 'Create and manage employee monthly salaries',
  },
};

const employeeAllowedPages: PageKey[] = [
  'dashboard',
  'inbox',
  'announcements',
  'settings',
  'attendance',
  'tasks',
  'salary',
];

const adminAllowedPages: PageKey[] = [
  'dashboard',
  'inbox',
  'employees',
  'projects',
  'attendanceManagement',
  'leaveManagement',
  'salaryManagement',
  'announcements',
  'workflows',
  'logs',
  'settings',
];

function getUserRole(user: User | null): AppRole {
  if (!user) return 'employee';

  if (
    user.app_metadata?.role === 'admin' ||
    user.user_metadata?.role === 'admin'
  ) {
    return 'admin';
  }

  return 'employee';
}

function getAllowedPages(role: AppRole): PageKey[] {
  return role === 'admin'
    ? adminAllowedPages
    : employeeAllowedPages;
}

function getRequestArray(payload: any): APIRequest[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.requests)) return payload.requests;
  if (Array.isArray(payload?.data?.requests)) return payload.data.requests;

  return [];
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [page, setPage] = useState<PageKey>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [statusById, setStatusById] = useState<
    Record<string, RequestStatus>
  >({});

  const [pendingCount, setPendingCount] = useState(0);

  const [selectedRequest, setSelectedRequest] =
    useState<RequestItem | null>(null);

  const isSetPasswordRoute =
    window.location.pathname === '/set-password';

  const role: AppRole = getUserRole(user);

  const allowedPages = useMemo(
    () => getAllowedPages(role),
    [role],
  );

  // AUTH SESSION RESTORE + AUTH LISTENER
  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      const currentUser = session?.user ?? null;

      setUser(currentUser);
      setAuthLoading(false);

      if (event === 'SIGNED_OUT' || !currentUser) {
        setMobileNavOpen(false);
        setSelectedRequest(null);
        setPage('dashboard');
        setStatusById({});
        setPendingCount(0);
      }
    });

    const restoreSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();

        if (!mounted) return;

        if (error) {
          console.error('Session restore error:', error.message);
        }

        setUser(data.session?.user ?? null);
      } catch (error) {
        if (!mounted) return;

        console.error('Session restore failed:', error);
        setUser(null);
      } finally {
        if (mounted) setAuthLoading(false);
      }
    };

    restoreSession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // LIVE PENDING REQUEST COUNT
  const loadPendingCount = useCallback(async () => {
    if (!user) {
      setPendingCount(0);
      return;
    }

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const token = session?.access_token;

      const response = await fetch(`${API_URL}/requests`, {
        headers: token
          ? { Authorization: `Bearer ${token}` }
          : {},
      });

      if (!response.ok) {
        throw new Error(`Unable to fetch requests (${response.status})`);
      }

      const payload = await response.json();
      const requests = getRequestArray(payload);

      const pending = requests.filter(
        (request) =>
          String(request.status || '').toLowerCase() === 'pending',
      );

      setPendingCount(pending.length);
    } catch (error) {
      console.error('Pending request count error:', error);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setPendingCount(0);
      return;
    }

    loadPendingCount();

    const interval = window.setInterval(() => {
      loadPendingCount();
    }, 30000);

    return () => window.clearInterval(interval);
  }, [user, loadPendingCount]);

  // ROLE-BASED PAGE PROTECTION
  useEffect(() => {
    if (!user) return;

    if (!allowedPages.includes(page)) {
      setPage('dashboard');
      setSelectedRequest(null);
    }
  }, [user, role, page, allowedPages]);

  // LOGIN
  const handleLogin = async () => {
    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) {
        console.error('Unable to retrieve session:', error.message);
        alert('Unable to retrieve login session.');
        return;
      }

      const currentUser = data.session?.user ?? null;

      setUser(currentUser);
      setPage('dashboard');
      setMobileNavOpen(false);
      setSelectedRequest(null);
      setStatusById({});
    } catch (error) {
      console.error('Login session error:', error);
      alert('Unable to retrieve login session.');
    }
  };

  // LOGOUT
  const handleLogout = async () => {
    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        alert(`Logout failed: ${error.message}`);
        return;
      }

      setUser(null);
      setPage('dashboard');
      setMobileNavOpen(false);
      setSelectedRequest(null);
      setStatusById({});
      setPendingCount(0);
    } catch (error) {
      console.error('Logout error:', error);
      alert('Logout failed. Please try again.');
    }
  };

  // NAVIGATION
  const handleNavigate = (nextPage: PageKey) => {
    if (!allowedPages.includes(nextPage)) {
      setPage('dashboard');
      setMobileNavOpen(false);
      setSelectedRequest(null);
      return;
    }

    setPage(nextPage);
    setMobileNavOpen(false);
    setSelectedRequest(null);
  };

  // OPEN REQUEST
  const openRequest = (request: RequestItem) => {
    setSelectedRequest(request);
  };

  // REQUEST STATUS UPDATE
  const handleDecision = async (
    id: string,
    next: RequestStatus,
  ) => {
    const isDatabaseRequest = id.startsWith('REQ-');

    if (
      isDatabaseRequest &&
      (next === 'pending' || next === 'processing')
    ) {
      try {
        const backendStatus =
          next.charAt(0).toUpperCase() + next.slice(1);

        const {
          data: { session },
        } = await supabase.auth.getSession();

        const token = session?.access_token;

        const response = await fetch(
          `${API_URL}/requests/${encodeURIComponent(id)}/status`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              ...(token
                ? { Authorization: `Bearer ${token}` }
                : {}),
            },
            body: JSON.stringify({
              status: backendStatus,
            }),
          },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || 'Status update failed.');
        }
      } catch (error) {
        alert(
          error instanceof Error
            ? error.message
            : 'Unable to update request status.',
        );
        return;
      }
    }

    setStatusById((prev) => ({
      ...prev,
      [id]: next,
    }));

    setSelectedRequest((prev) =>
      prev && prev.id === id
        ? { ...prev, status: next }
        : prev,
    );

    loadPendingCount();
  };

  // SET PASSWORD PAGE
  if (isSetPasswordRoute) {
    return <SetPassword />;
  }

  // AUTH LOADING
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fd]">
        <div className="rounded-2xl border border-blue-100/80 bg-white px-10 py-9 text-center shadow-[0_12px_35px_rgba(37,99,235,0.09)]">
          <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-[3px] border-blue-100 border-t-blue-600" />

          <p className="text-sm font-semibold text-gray-600">
            Checking login session...
          </p>

          <p className="mt-1 text-[11px] font-medium tracking-wide text-blue-500">
            NEXORA WORKSPACE
          </p>
        </div>
      </div>
    );
  }

  // LOGIN SCREEN
  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  // SAFE PAGE SELECTION
  const safePage: PageKey = allowedPages.includes(page)
    ? page
    : 'dashboard';

  return (
    <div className="flex min-h-screen bg-[#f7f9fd] font-sans text-gray-900 antialiased">
      <Sidebar
        page={safePage}
        onNavigate={handleNavigate}
        pendingCount={pendingCount}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        role={role}
        userEmail={user.email ?? ''}
        onLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={pageMeta[safePage].title}
          subtitle={pageMeta[safePage].subtitle}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <main className="relative flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">
          {safePage === 'dashboard' && role === 'admin' && (
            <Dashboard onOpenRequest={openRequest} />
          )}

          {safePage === 'dashboard' && role === 'employee' && (
            <EmployeeDashboard />
          )}

          {safePage === 'inbox' && (
            <Inbox
              onOpenRequest={openRequest}
              statusById={statusById}
              role={role}
            />
          )}

          {role === 'admin' && safePage === 'employees' && (
            <Employees />
          )}

          {role === 'admin' && safePage === 'salaryManagement' && (
            <AdminSalary />
          )}

          {role === 'admin' && safePage === 'projects' && (
            <DeadlineProjects />
          )}

          {/* ADMIN ATTENDANCE MANAGEMENT */}
          {role === 'admin' && safePage === 'attendanceManagement' && (
            <AdminAttendance />
          )}

          {/* ADMIN LEAVE MANAGEMENT */}
          {role === 'admin' && safePage === 'leaveManagement' && (
            <LeaveManagement />
          )}

          {safePage === 'announcements' && (
            <Announcement isAdmin={role === 'admin'} />
          )}

          {role === 'admin' && safePage === 'workflows' && (
            <Workflows />
          )}

          {role === 'admin' && safePage === 'logs' && (
            <ActivityLogs />
          )}

          {safePage === 'settings' && <Settings />}

          {/* EMPLOYEE ATTENDANCE */}
          {role === 'employee' && safePage === 'attendance' && (
            <Attendance />
          )}

          {role === 'employee' && safePage === 'tasks' && (
            <Tasks />
          )}

          {role === 'employee' && safePage === 'salary' && (
            <Salary />
          )}
        </main>
      </div>

      {selectedRequest && (
        <RequestDetails
          request={selectedRequest}
          status={
            statusById[selectedRequest.id] ??
            selectedRequest.status
          }
          onClose={() => setSelectedRequest(null)}
          onDecision={handleDecision}
        />
      )}
    </div>
  );
}
