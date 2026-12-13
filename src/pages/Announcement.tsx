
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Megaphone,
  Plus,
  Trash2,
  CalendarDays,
  X,
  Bell,
  RefreshCw,
  AlertCircle,
    Clock,
} from "lucide-react";
import { supabase } from "../lib/supabase";

type AnnouncementCategory =
  | "General"
  | "Leave"
  | "Holiday"
  | "Important"
  | "Policy";

type AnnouncementItem = {
  id: string;
  title: string;
  message: string;
  category: AnnouncementCategory | string;
  is_published: boolean;
  created_at: string;
  created_by?: string | null;
};

type AnnouncementProps = {
  isAdmin?: boolean;
};

type AnnouncementForm = {
  title: string;
  message: string;
  category: AnnouncementCategory;
};

const categories: AnnouncementCategory[] = [
  "General",
  "Leave",
  "Holiday",
  "Important",
  "Policy",
];

const categoryStyles: Record<string, string> = {
  General: "bg-blue-50 text-blue-700 border-blue-100",
  Leave: "bg-purple-50 text-purple-700 border-purple-100",
  Holiday: "bg-emerald-50 text-emerald-700 border-emerald-100",
  Important: "bg-rose-50 text-rose-700 border-rose-100",
  Policy: "bg-amber-50 text-amber-700 border-amber-100",
};

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ========================================
// BACKEND API HELPER
// ========================================

async function announcementApi(
  endpoint: string,
  options: RequestInit = {},
) {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw sessionError;
  }

  if (!session?.access_token) {
    throw new Error("Please login again.");
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      result?.message || `Request failed (${response.status})`,
    );
  }

  return result;
}

// ========================================
// ANNOUNCEMENT COMPONENT
// ========================================

export function Announcement({
  isAdmin = false,
}: AnnouncementProps) {
  const [announcements, setAnnouncements] =
    useState<AnnouncementItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(
    null,
  );

  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState<AnnouncementForm>({
    title: "",
    message: "",
    category: "General",
  });

  // ========================================
  // FETCH ANNOUNCEMENTS
  // ========================================

  const fetchAnnouncements = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const result = await announcementApi("/announcements");

        setAnnouncements(result.data || []);
      } catch (err) {
        console.error("Announcement fetch error:", err);

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load announcements.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  // ========================================
  // INITIAL LOAD + AUTO REFRESH
  // ========================================

  useEffect(() => {
    fetchAnnouncements();

    const interval = setInterval(() => {
      fetchAnnouncements(true);
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchAnnouncements]);

  // ========================================
  // PUBLISH ANNOUNCEMENT
  // ========================================

  const handlePublish = async (
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();

    if (!isAdmin) return;

    const title = form.title.trim();
    const message = form.message.trim();

    if (!title || !message) {
      alert("Please enter title and message.");
      return;
    }

    setPublishing(true);
    setError("");

    try {
      await announcementApi("/announcements", {
        method: "POST",
        body: JSON.stringify({
          title,
          message,
          category: form.category,
        }),
      });

      setForm({
        title: "",
        message: "",
        category: "General",
      });

      setShowForm(false);

      await fetchAnnouncements();
    } catch (err) {
      console.error("Publish announcement error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to publish announcement.",
      );
    } finally {
      setPublishing(false);
    }
  };

  // ========================================
  // DELETE ANNOUNCEMENT
  // ========================================

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this announcement?",
    );

    if (!confirmed) return;

    setDeletingId(id);
    setError("");

    try {
      await announcementApi(`/announcements/${id}`, {
        method: "DELETE",
      });

      setAnnouncements((prev) =>
        prev.filter((announcement) => announcement.id !== id),
      );
    } catch (err) {
      console.error("Delete announcement error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete announcement.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  // ========================================
  // SUMMARY COUNTS
  // ========================================

  const totalAnnouncements = announcements.length;

  const importantAnnouncements = useMemo(
    () =>
      announcements.filter(
        (item) => item.category === "Important",
      ).length,
    [announcements],
  );

  const recentAnnouncements = useMemo(
    () =>
      announcements.filter((item) => {
        const createdAt = new Date(item.created_at);
        const now = new Date();

        const difference =
          now.getTime() - createdAt.getTime();

        return difference <= 7 * 24 * 60 * 60 * 1000;
      }).length,
    [announcements],
  );

  // ========================================
  // DATE FORMAT
  // ========================================

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatTime = (date: string) => {
    return new Date(date).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // ========================================
  // UI
  // ========================================

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 shadow-[0_3px_12px_rgba(59,130,246,0.08)]">
              <Megaphone className="h-5 w-5 text-blue-600" />
            </div>

            <div>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                Announcements
              </h1>
              <p className="mt-0.5 text-sm text-gray-500">
                Company updates and employee communications
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => fetchAnnouncements(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-600 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/50 hover:text-blue-700 hover:shadow-[0_5px_15px_rgba(59,130,246,0.09)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                refreshing ? "animate-spin" : ""
              }`}
            />
            Refresh
          </button>

          {isAdmin && (
            <button
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(37,99,235,0.20)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-[0_7px_18px_rgba(37,99,235,0.25)] active:translate-y-0"
            >
              <Plus className="h-4 w-4" />
              Create Announcement
            </button>
          )}
        </div>
      </div>

      {/* ERROR */}

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-100 bg-rose-50/70 p-4 text-rose-700 shadow-sm">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white">
            <AlertCircle className="h-4 w-4" />
          </div>

          <div className="flex-1">
            <p className="text-sm font-semibold">
              Announcement Error
            </p>
            <p className="mt-1 text-sm text-rose-600">
              {error}
            </p>
          </div>

          <button
            onClick={() => setError("")}
            className="rounded-lg p-1.5 text-rose-400 transition-colors hover:bg-rose-100 hover:text-rose-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

        {/* TOTAL */}

        <div className="group rounded-2xl border border-blue-100/80 bg-white p-5 shadow-[0_3px_14px_rgba(30,64,175,0.045)] transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_9px_25px_rgba(59,130,246,0.10)]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Total Announcements
              </p>

              <p className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
                {totalAnnouncements}
              </p>

              <p className="mt-1 text-xs text-gray-400">
                All company updates
              </p>
            </div>

            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 transition-transform duration-300 group-hover:scale-110">
              <Megaphone className="h-5 w-5 text-blue-600" />
            </div>
          </div>
        </div>

        {/* IMPORTANT */}

        <div className="group rounded-2xl border border-rose-100/80 bg-white p-5 shadow-[0_3px_14px_rgba(30,64,175,0.045)] transition-all duration-300 hover:-translate-y-1 hover:border-rose-200 hover:shadow-[0_9px_25px_rgba(244,63,94,0.08)]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Important Announcements
              </p>

              <p className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
                {importantAnnouncements}
              </p>

              <p className="mt-1 text-xs text-gray-400">
                Priority company updates
              </p>
            </div>

            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-rose-100 bg-rose-50 transition-transform duration-300 group-hover:scale-110">
              <Bell className="h-5 w-5 text-rose-500" />
            </div>
          </div>
        </div>

        {/* RECENT */}

        <div className="group rounded-2xl border border-emerald-100/80 bg-white p-5 shadow-[0_3px_14px_rgba(30,64,175,0.045)] transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-[0_9px_25px_rgba(16,185,129,0.08)]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">
                Last 7 Days
              </p>

              <p className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
                {recentAnnouncements}
              </p>

              <p className="mt-1 text-xs text-gray-400">
                Recently published updates
              </p>
            </div>

            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 transition-transform duration-300 group-hover:scale-110">
              <CalendarDays className="h-5 w-5 text-emerald-600" />
            </div>
          </div>
        </div>
      </div>

      {/* ANNOUNCEMENT LIST */}

      <div className="overflow-hidden rounded-2xl border border-blue-100/70 bg-white shadow-[0_4px_18px_rgba(30,64,175,0.045)]">

        {/* SECTION HEADER */}

        <div className="flex flex-col gap-2 border-b border-gray-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-bold tracking-tight text-gray-900">
              Latest Announcements
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Stay informed about company news and important information
            </p>
          </div>

          <div className="inline-flex w-fit items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
            <span className="text-xs font-medium text-blue-700">
              {totalAnnouncements} Updates
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-6">

          {/* LOADING */}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-blue-100 bg-blue-50">
                <RefreshCw className="h-5 w-5 animate-spin text-blue-600" />
              </div>

              <span className="mt-4 text-sm font-medium text-gray-700">
                Loading announcements...
              </span>

              <span className="mt-1 text-xs text-gray-400">
                Please wait while we fetch the latest updates
              </span>
            </div>
          ) : announcements.length === 0 ? (

            /* EMPTY STATE */

            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 shadow-sm">
                <Megaphone className="h-7 w-7 text-blue-500" />
              </div>

              <h3 className="mt-5 text-lg font-semibold text-gray-900">
                No announcements yet
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-gray-500">
                There are no announcements available right now. Company updates will appear here.
              </p>

              {isAdmin && (
                <button
                  onClick={() => setShowForm(true)}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(37,99,235,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-lg"
                >
                  <Plus className="h-4 w-4" />
                  Create First Announcement
                </button>
              )}
            </div>
          ) : (

            /* ANNOUNCEMENT CARDS */

            <div className="space-y-4">
              {announcements.map((announcement) => (
                <div
                  key={announcement.id}
                  className="group relative overflow-hidden rounded-xl border border-gray-200/90 bg-white p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/[0.12] hover:shadow-[0_8px_24px_rgba(59,130,246,0.075)] sm:p-6"
                >
                  <div className="absolute bottom-4 left-0 top-4 w-[3px] rounded-r-full bg-blue-500 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-lg border px-3 py-1 text-[11px] font-semibold tracking-wide ${
                            categoryStyles[
                              announcement.category
                            ] ||
                            "border-gray-200 bg-gray-50 text-gray-700"
                          }`}
                        >
                          {announcement.category}
                        </span>

                        {announcement.category === "Important" && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-600">
                            <Bell className="h-3 w-3" />
                            Important
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 text-base font-bold leading-6 text-gray-900 transition-colors group-hover:text-blue-700 sm:text-lg">
                        {announcement.title}
                      </h3>

                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-gray-600">
                        {announcement.message}
                      </p>

                      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-gray-100 pt-4 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 text-blue-500" />
                          {formatDate(announcement.created_at)}
                        </span>

                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-gray-400" />
                          {formatTime(announcement.created_at)}
                        </span>
                      </div>
                    </div>

                    {/* ADMIN DELETE */}

                    {isAdmin && (
                      <button
                        onClick={() =>
                          handleDelete(announcement.id)
                        }
                        disabled={
                          deletingId === announcement.id
                        }
                        title="Delete announcement"
                        className="shrink-0 rounded-xl border border-transparent p-2.5 text-gray-400 transition-all duration-200 hover:border-rose-100 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {deletingId === announcement.id ? (
                          <RefreshCw className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* LIST FOOTER */}

        {!loading && announcements.length > 0 && (
          <div className="border-t border-gray-100 bg-gray-50/50 px-5 py-3.5 sm:px-6">
            <p className="text-xs text-gray-500">
              Showing <span className="font-semibold text-gray-700">{announcements.length}</span> announcements
            </p>
          </div>
        )}
      </div>

      {/* CREATE ANNOUNCEMENT MODAL */}

      {showForm && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[3px]">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-blue-100 bg-white shadow-[0_20px_70px_rgba(15,23,42,0.20)]">

            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-gray-100 bg-gradient-to-r from-blue-50/80 to-white px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-white shadow-sm">
                  <Megaphone className="h-5 w-5 text-blue-600" />
                </div>

                <div>
                  <h2 className="text-lg font-bold text-gray-900">
                    Create Announcement
                  </h2>

                  <p className="mt-0.5 text-xs text-gray-500">
                    Share an update with your employees
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowForm(false)}
                disabled={publishing}
                className="rounded-xl border border-gray-200 bg-white p-2 text-gray-400 transition-all duration-200 hover:border-rose-100 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* MODAL FORM */}

            <form onSubmit={handlePublish}>
              <div className="space-y-5 p-6">

                {/* TITLE */}

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Announcement Title
                  </label>

                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    placeholder="Enter announcement title"
                    maxLength={150}
                    required
                    className="w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-3 text-sm text-gray-900 outline-none transition-all duration-200 placeholder:text-gray-400 hover:border-blue-200 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                  />
                </div>

                {/* CATEGORY */}

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Category
                  </label>

                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        category: e.target.value as AnnouncementCategory,
                      }))
                    }
                    className="w-full cursor-pointer rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-3 text-sm text-gray-700 outline-none transition-all duration-200 hover:border-blue-200 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                  >
                    {categories.map((category) => (
                      <option
                        key={category}
                        value={category}
                      >
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                {/* MESSAGE */}

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Message
                  </label>

                  <textarea
                    value={form.message}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        message: e.target.value,
                      }))
                    }
                    placeholder="Write your announcement here..."
                    rows={5}
                    required
                    className="w-full resize-y rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-3 text-sm leading-6 text-gray-900 outline-none transition-all duration-200 placeholder:text-gray-400 hover:border-blue-200 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                  />
                </div>
              </div>

              {/* MODAL FOOTER */}

              <div className="flex justify-end gap-3 border-t border-gray-100 bg-gray-50/70 px-6 py-4">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  disabled={publishing}
                  className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-600 transition-all duration-200 hover:border-gray-300 hover:bg-gray-100 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={publishing}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(37,99,235,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-[0_7px_18px_rgba(37,99,235,0.24)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {publishing ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Publishing...
                    </>
                  ) : (
                    <>
                      <Megaphone className="h-4 w-4" />
                      Publish
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Announcement;
