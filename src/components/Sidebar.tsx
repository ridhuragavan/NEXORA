
import {
  Activity,
  LayoutDashboard,
  LifeBuoy,
  Settings,
  Workflow as WorkflowIcon,
  Inbox,
  X,
  LogOut,
  Users,
  CalendarCheck,
  ClipboardList,
  Wallet,
  BriefcaseBusiness,
  Megaphone,
  UserRound,
} from 'lucide-react';

export type PageKey =
  | 'dashboard'
  | 'inbox'
  | 'employees'
  | 'projects'
  | 'announcements'
  | 'workflows'
  | 'logs'
  | 'settings'
  | 'attendance'
  | 'tasks'
  | 'salary'
  | 'salaryManagement'
  | 'attendanceManagement'
  | 'leaveManagement';

type UserRole = 'admin' | 'employee';

type NavItem = {
  key: PageKey;
  label: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
  employeeOnly?: boolean;
};

const navItems: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'inbox', label: 'Request Inbox', icon: Inbox },
  { key: 'announcements', label: 'Announcement', icon: Megaphone },

  { key: 'employees', label: 'Employee Details', icon: Users, adminOnly: true },
  { key: 'projects', label: 'Deadline Projects', icon: BriefcaseBusiness, adminOnly: true },
  { key: 'attendanceManagement', label: 'Attendance Management', icon: CalendarCheck, adminOnly: true },
  { key: 'leaveManagement', label: 'Leave Management', icon: ClipboardList, adminOnly: true },
  { key: 'salaryManagement', label: 'Salary Management', icon: Wallet, adminOnly: true },
  { key: 'workflows', label: 'Workflow', icon: WorkflowIcon, adminOnly: true },
  { key: 'logs', label: 'Activity Logs', icon: Activity, adminOnly: true },

  { key: 'attendance', label: 'Attendance', icon: CalendarCheck, employeeOnly: true },
  { key: 'tasks', label: 'My Tasks', icon: ClipboardList, employeeOnly: true },
  { key: 'salary', label: 'Salary Slip', icon: Wallet, employeeOnly: true },

  { key: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  page,
  onNavigate,
  pendingCount,
  mobileOpen,
  onCloseMobile,
  role = 'admin',
  userEmail = '',
  userName = '',
  onLogout,
}: {
  page: PageKey;
  onNavigate: (p: PageKey) => void;
  pendingCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  role?: UserRole;
  userEmail?: string;
  userName?: string;
  onLogout?: () => void;
}) {
  const visibleNavItems = navItems.filter((item) => {
    if (role === 'admin') return !item.employeeOnly;
    return !item.adminOnly;
  });

  const displayName =
    userName.trim() ||
    (userEmail
      ? userEmail.split('@')[0].replace(/[._-]/g, ' ')
      : role === 'admin'
        ? 'Administrator'
        : 'Employee');

  const shortName = displayName.trim().split(/\s+/)[0] || 'User';
  const roleLabel = role === 'admin' ? 'Administrator' : 'Employee';

  const goToDashboard = () => {
    onNavigate('dashboard');
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[2px] lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-[270px] shrink-0 flex-col overflow-hidden border-r border-[#E1E6EF] bg-[#EEF1F6] transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <button
          type="button"
          onClick={goToDashboard}
          title="Go to Dashboard"
          className="group mx-4 mb-3 mt-3 flex h-[64px] shrink-0 items-center gap-3 rounded-2xl border border-white bg-white px-4 text-left shadow-[0_4px_16px_rgba(49,95,203,0.09)] transition-all duration-200 hover:shadow-[0_7px_20px_rgba(49,95,203,0.14)]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white">
  <img
    src="/nexora.jpeg"
    alt="Nexora Logo"
    className="h-full w-full object-contain"
  />
</div>

          <div className="min-w-0 flex-1">
            <p className="text-[19px] font-semibold tracking-tight text-[#263247]">
              Nexora
            </p>
            <p className="text-[10px] font-normal text-[#8490A3]">
              {role === 'admin' ? 'Office Management' : 'Employee Portal'}
            </p>
          </div>
        </button>

        {/* Mobile close */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="absolute right-5 top-5 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-blue-600 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Navigation */}
        <nav className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <p className="mb-2 px-3 text-[10px] font-medium uppercase tracking-[0.14em] text-[#929DAF]">
            {role === 'admin' ? 'Workspace' : 'My Workspace'}
          </p>

          <div className="space-y-1">
            {visibleNavItems.map(({ key, label, icon: Icon }) => {
              const active = page === key;

              return (
                <button
                  type="button"
                  key={key}
                  onClick={() => {
                    onNavigate(key);
                    onCloseMobile();
                  }}
                  className={`group flex w-full items-center gap-3 rounded-xl border px-3.5 py-2 text-[13px] font-medium transition-all duration-200 ${
                    active
                      ? 'border-white bg-white text-[#315FCB] shadow-[0_4px_14px_rgba(49,95,203,0.12)]'
                      : 'border-transparent text-[#596579] hover:border-white hover:bg-white hover:text-[#315FCB]'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      active
                        ? 'text-[#315FCB]'
                        : 'text-[#778397] group-hover:text-[#315FCB]'
                    }`}
                    strokeWidth={1.8}
                  />

                  <span className="flex-1 text-left">{label}</span>

                  {key === 'inbox' && pendingCount > 0 && (
                    <span className="min-w-[22px] rounded-full bg-[#E8EEFF] px-1.5 py-1 text-center text-[10px] font-medium text-[#315FCB]">
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Bottom profile */}
        <div className="shrink-0 border-t border-[#DDE3EC] bg-[#EEF1F6] p-3">
          <div className="flex items-center gap-2.5 rounded-2xl border border-white bg-white p-2.5 shadow-[0_4px_15px_rgba(49,95,203,0.09)]">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DCE6FF] bg-[#EAF0FF] text-[#315FCB]">
              <UserRound className="h-5 w-5" strokeWidth={1.8} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium capitalize text-[#263247]">
                {shortName}
              </p>

              <p className="mt-0.5 truncate text-[10px] font-normal text-[#8994A5]">
                {userEmail || 'Account'}
              </p>

              <span className="mt-1 inline-flex rounded-full bg-[#EAF0FF] px-2 py-0.5 text-[9px] font-medium text-[#315FCB]">
                {roleLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="shrink-0 rounded-xl bg-[#F4F6FA] p-2.5 text-[#788499] transition-colors hover:bg-red-50 hover:text-red-500"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
