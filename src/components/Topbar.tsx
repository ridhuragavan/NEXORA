
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Menu, Search, X, AlertTriangle, CheckCircle2 } from 'lucide-react';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/requests`;
const HEALTH_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/health`;

type RequestRecord = {
  id?: string;
  subject?: string;
  requester?: string;
  requesterName?: string;
  email?: string;
  status?: string;
  priority?: string;
  category?: string;
  message?: string;
  receivedDate?: string;
  created_at?: string;
  [key: string]: unknown;
};

type SystemStatus = 'checking' | 'online' | 'offline';

export function Topbar({
  title,
  subtitle,
  onOpenMobileNav,
  onSearchResult,
}: {
  title: string;
  subtitle: string;
  onOpenMobileNav: () => void;
  onSearchResult?: (request: RequestRecord) => void;
}) {
  const [search, setSearch] = useState('');
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [systemStatus, setSystemStatus] = useState<SystemStatus>('checking');

  const searchRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);

  // Fetch live requests from backend
  const fetchRequests = async () => {
    try {
      const response = await fetch(API_URL);

      if (!response.ok) {
        throw new Error('Failed to fetch requests');
      }

      const data = await response.json();

      const records = Array.isArray(data)
        ? data
        : Array.isArray(data.requests)
          ? data.requests
          : Array.isArray(data.data)
            ? data.data
            : [];

      setRequests(records);
    } catch (error) {
      console.error('Topbar requests fetch error:', error);
    }
  };

  // Real backend health status
  const checkSystemHealth = async () => {
    try {
      const response = await fetch(HEALTH_URL, {
        method: 'GET',
      });

      if (!response.ok) {
        setSystemStatus('offline');
        return;
      }

      const data = await response.json();

      const healthy =
        data.status === 'ok' ||
        data.status === 'healthy' ||
        data.ok === true ||
        data.success === true;

      setSystemStatus(healthy ? 'online' : 'offline');
    } catch {
      setSystemStatus('offline');
    }
  };

  // Initial loading + periodic live refresh
  useEffect(() => {
    fetchRequests();
    checkSystemHealth();

    const requestInterval = setInterval(fetchRequests, 60000);
    const healthInterval = setInterval(checkSystemHealth, 30000);

    return () => {
      clearInterval(requestInterval);
      clearInterval(healthInterval);
    };
  }, []);

  // Search live request data
  useEffect(() => {
    if (!search.trim()) {
      setSearchOpen(false);
      setSearchLoading(false);
      return;
    }

    setSearchOpen(true);
    setSearchLoading(true);

    const timeout = setTimeout(async () => {
      try {
        const response = await fetch(API_URL);

        if (!response.ok) {
          throw new Error('Search request failed');
        }

        const data = await response.json();

        const records: RequestRecord[] = Array.isArray(data)
          ? data
          : Array.isArray(data.requests)
            ? data.requests
            : Array.isArray(data.data)
              ? data.data
              : [];

        setRequests(records);
      } catch (error) {
        console.error('Search error:', error);
      } finally {
        setSearchLoading(false);
      }
    }, 300);

    return () => clearTimeout(timeout);
  }, [search]);

  // Search matching requests
  const searchResults = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return [];

    return requests
      .filter((request) => {
        const searchableText = [
          request.subject,
          request.requester,
          request.requesterName,
          request.email,
          request.category,
          request.status,
          request.priority,
          request.message,
          request.id,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        return searchableText.includes(query);
      })
      .slice(0, 8);
  }, [search, requests]);

  // Live notification generation from real requests
  const notifications = useMemo(() => {
    const pendingRequests = requests.filter((request) => {
      const status = String(request.status ?? '').toLowerCase();

      return ![
        'resolved',
        'completed',
        'approved',
        'closed',
        'rejected',
      ].includes(status);
    });

    const urgentRequests = requests.filter((request) => {
      const priority = String(request.priority ?? '').toLowerCase();

      return ['urgent', 'high', 'critical'].includes(priority);
    });

    const items: {
      id: string;
      title: string;
      description: string;
      type: 'pending' | 'urgent';
      request: RequestRecord;
    }[] = [];

    // Show urgent requests first
    urgentRequests.slice(0, 3).forEach((request, index) => {
      items.push({
        id: `urgent-${request.id ?? index}`,
        title: `High priority request`,
        description:
          request.subject ||
          request.message ||
          'A high-priority request needs attention.',
        type: 'urgent',
        request,
      });
    });

    // Add pending requests which are not already included
    pendingRequests
      .filter(
        (request) =>
          !urgentRequests.some(
            (urgent) => urgent.id === request.id,
          ),
      )
      .slice(0, 5)
      .forEach((request, index) => {
        items.push({
          id: `pending-${request.id ?? index}`,
          title: 'Request pending review',
          description:
            request.subject ||
            request.message ||
            'A request is waiting for review.',
          type: 'pending',
          request,
        });
      });

    return items.slice(0, 6);
  }, [requests]);

  const unreadCount = notifications.length;

  const handleSelectRequest = (request: RequestRecord) => {
    setSearchOpen(false);
    setNotificationOpen(false);
    setSearch('');

    if (onSearchResult) {
      onSearchResult(request);
    }
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;

      if (
        searchRef.current &&
        !searchRef.current.contains(target)
      ) {
        setSearchOpen(false);
      }

      if (
        notificationRef.current &&
        !notificationRef.current.contains(target)
      ) {
        setNotificationOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-blue-100/80 bg-white/95 px-4 shadow-[0_4px_18px_rgba(37,99,235,0.045)] backdrop-blur-xl sm:px-6 lg:px-8">

      {/* Mobile menu */}
      <button
        onClick={onOpenMobileNav}
        className="rounded-xl border border-blue-100 bg-white p-2 text-gray-500 shadow-[0_3px_10px_rgba(37,99,235,0.07)] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 hover:shadow-[0_6px_16px_rgba(37,99,235,0.13)] active:scale-95 lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Page title */}
      <div className="min-w-0">
        <h1 className="truncate text-base font-bold tracking-tight text-gray-900 sm:text-lg">
          {title}
        </h1>

        <p className="hidden truncate text-xs font-medium text-gray-500 sm:block">
          {subtitle}
        </p>
      </div>

      <div className="ml-auto flex items-center gap-3">

        {/* Live Search */}
        <div
          ref={searchRef}
          className="relative hidden md:block"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-400 transition-colors" />

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onFocus={() => {
              if (search.trim()) setSearchOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setSearchOpen(false);
                setSearch('');
              }

              if (event.key === 'Enter' && searchResults[0]) {
                handleSelectRequest(searchResults[0]);
              }
            }}
            placeholder="Search requests…"
            className="w-64 rounded-xl border border-blue-100 bg-gray-50/80 py-2.5 pl-9 pr-9 text-sm font-medium text-gray-800 placeholder-gray-400 outline-none shadow-[0_3px_12px_rgba(37,99,235,0.045)] transition-all duration-300 focus:w-72 focus:border-blue-300 focus:bg-white focus:shadow-[0_0_0_3px_rgba(59,130,246,0.10),0_8px_20px_rgba(37,99,235,0.09)]"
          />

          {search && (
            <button
              onClick={() => {
                setSearch('');
                setSearchOpen(false);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-gray-400 transition-all hover:bg-blue-50 hover:text-blue-600 active:scale-90"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Search Results */}
          {searchOpen && (
            <div className="absolute right-0 top-full z-50 mt-3 w-[360px] overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_16px_45px_rgba(37,99,235,0.15)] animate-in fade-in slide-in-from-top-2 duration-200">

              <div className="border-b border-blue-50 bg-gradient-to-r from-blue-50/80 to-white px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Search results
                </p>
              </div>

              {searchLoading ? (
                <div className="px-4 py-6 text-center text-sm text-gray-500">
                  Searching live data...
                </div>
              ) : searchResults.length === 0 ? (
                <div className="px-4 py-6 text-center">
                  <Search className="mx-auto mb-2 h-5 w-5 text-blue-300" />
                  <p className="text-sm font-semibold text-gray-700">
                    No results found
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    Try a different keyword
                  </p>
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto">
                  {searchResults.map((request, index) => (
                    <button
                      key={request.id ?? index}
                      onClick={() => handleSelectRequest(request)}
                      className="w-full border-b border-gray-100/80 px-4 py-3 text-left transition-all duration-200 hover:bg-blue-50/70 hover:pl-5 active:scale-[0.99]"
                    >
                      <p className="truncate text-sm font-semibold text-gray-800">
                        {request.subject || 'Untitled request'}
                      </p>

                      <div className="mt-1 flex items-center gap-2">
                        <span className="truncate text-xs text-gray-500">
                          {request.requester ||
                            request.requesterName ||
                            request.email ||
                            'Unknown requester'}
                        </span>

                        {request.status && (
                          <span className="rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                            {request.status}
                          </span>
                        )}

                        {request.priority && (
                          <span className="text-[10px] font-semibold text-gray-500">
                            {request.priority}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="border-t border-blue-50 bg-gray-50/80 px-4 py-2">
                <p className="text-[11px] font-medium text-gray-400">
                  Search is using live backend request data
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Notifications */}
        <div
          ref={notificationRef}
          className="relative"
        >
          <button
            onClick={() => {
              setNotificationOpen((previous) => !previous);
              setSearchOpen(false);
            }}
            className={`relative rounded-xl border bg-white p-2.5 text-gray-500 shadow-[0_3px_12px_rgba(37,99,235,0.07)] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 hover:shadow-[0_7px_18px_rgba(37,99,235,0.13)] active:scale-95 ${
              notificationOpen
                ? 'border-blue-300 bg-blue-50 text-blue-600 shadow-[0_0_0_3px_rgba(59,130,246,0.10)]'
                : 'border-blue-100'
            }`}
            aria-label="Notifications"
          >
            <Bell className="h-[18px] w-[18px]" />

            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-blue-600 px-1 text-[10px] font-bold text-white shadow-sm">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Notification panel */}
          {notificationOpen && (
            <div className="absolute right-0 top-full z-50 mt-3 w-[340px] overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_16px_45px_rgba(37,99,235,0.15)] animate-in fade-in slide-in-from-top-2 duration-200 sm:w-[380px]">

              <div className="flex items-center justify-between border-b border-blue-50 bg-gradient-to-r from-blue-50/80 to-white px-4 py-3">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Notifications
                  </h3>
                  <p className="text-xs font-medium text-gray-500">
                    Live request alerts
                  </p>
                </div>

                <button
                  onClick={() => setNotificationOpen(false)}
                  className="rounded-lg p-1.5 text-gray-400 transition-all hover:bg-blue-100 hover:text-blue-700 active:scale-90"
                  aria-label="Close notifications"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-emerald-500" />
                  <p className="text-sm font-semibold text-gray-700">
                    You're all caught up!
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    No pending alerts at the moment.
                  </p>
                </div>
              ) : (
                <div className="max-h-[400px] overflow-y-auto">
                  {notifications.map((notification) => (
                    <button
                      key={notification.id}
                      onClick={() =>
                        handleSelectRequest(notification.request)
                      }
                      className="flex w-full gap-3 border-b border-gray-100/80 px-4 py-3 text-left transition-all duration-200 hover:bg-blue-50/70 hover:pl-5 active:scale-[0.99]"
                    >
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-105 ${
                          notification.type === 'urgent'
                            ? 'bg-rose-50 text-rose-500'
                            : 'bg-amber-50 text-amber-500'
                        }`}
                      >
                        <AlertTriangle className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-800">
                          {notification.title}
                        </p>

                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-500">
                          {notification.description}
                        </p>

                        <p className="mt-1.5 text-[10px] font-medium text-gray-400">
                          {notification.request.requester ||
                            notification.request.email ||
                            'Request'}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="border-t border-blue-50 bg-gray-50/80 px-4 py-2">
                <p className="text-[11px] font-medium text-gray-400">
                  Notifications refresh automatically
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Live backend status */}
        <div
          className={`hidden items-center gap-2 rounded-xl border px-3 py-2 shadow-[0_3px_12px_rgba(37,99,235,0.05)] transition-all duration-200 sm:flex ${
            systemStatus === 'online'
              ? 'border-emerald-200 bg-emerald-50/80'
              : systemStatus === 'offline'
                ? 'border-rose-200 bg-rose-50/80'
                : 'border-blue-100 bg-gray-50'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              systemStatus === 'online'
                ? 'animate-pulse bg-emerald-500'
                : systemStatus === 'offline'
                  ? 'bg-rose-500'
                  : 'animate-pulse bg-gray-400'
            }`}
          />

          <span
            className={`text-xs font-semibold ${
              systemStatus === 'online'
                ? 'text-emerald-700'
                : systemStatus === 'offline'
                  ? 'text-rose-700'
                  : 'text-gray-600'
            }`}
          >
            {systemStatus === 'online'
              ? 'System operational'
              : systemStatus === 'offline'
                ? 'System offline'
                : 'Checking system...'}
          </span>
        </div>
      </div>
    </header>
  );
}
