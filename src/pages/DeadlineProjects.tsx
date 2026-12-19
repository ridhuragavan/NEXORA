import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  BriefcaseBusiness,
  Plus,
  Search,
  CalendarDays,
  Users,
  Clock,
  X,
  RefreshCw,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

type ProjectStatus = 'On Track' | 'Delayed' | 'Completed';

type Project = {
  id: string;
  name: string;
  description: string;
  team: string;
  startDate: string;
  deadline: string;
  progress: number;
  status: ProjectStatus;
  createdAt?: string;
};

type ProjectRow = {
  id: string;
  project_name: string;
  description: string | null;
  assigned_employee_id: string | null;
  assigned_team: string | null;
  start_date: string;
  deadline: string;
  progress: number;
  status: ProjectStatus;
  created_at?: string;
};

type ProjectForm = {
  name: string;
  description: string;
  team: string;
  startDate: string;
  deadline: string;
};

type ProjectFilter = 'All' | ProjectStatus;

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const EMPTY_FORM: ProjectForm = {
  name: '',
  description: '',
  team: '',
  startDate: '',
  deadline: '',
};

const FILTER_OPTIONS: ProjectFilter[] = [
  'All',
  'On Track',
  'Delayed',
  'Completed',
];

// ============================================
// API HELPER
// ============================================

async function projectApi<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) throw sessionError;

  if (!session?.access_token) {
    throw new Error('Admin session expired. Please login again.');
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      result?.error ||
        result?.message ||
        `Request failed (${response.status})`,
    );
  }

  return result as T;
}

// ============================================
// HELPERS
// ============================================

function formatDate(date: string) {
  if (!date) return '-';

  return new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function mapProject(row: ProjectRow): Project {
  const progress = Math.min(
    100,
    Math.max(0, Number(row.progress ?? 0)),
  );

  const status: ProjectStatus =
    progress >= 100
      ? 'Completed'
      : progress >= 40
        ? 'On Track'
        : 'Delayed';

  return {
    id: String(row.id),
    name: row.project_name || '',
    description: row.description || '',
    team: row.assigned_team || '',
    startDate: row.start_date,
    deadline: row.deadline,
    progress,
    status,
    createdAt: row.created_at,
  };
}

function getStatusStyle(status: ProjectStatus) {
  switch (status) {
    case 'On Track':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Delayed':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'Completed':
      return 'bg-blue-50 text-blue-700 border-blue-200';
  }
}

function getProgressColor(status: ProjectStatus) {
  switch (status) {
    case 'Delayed':
      return 'bg-rose-500';
    case 'Completed':
      return 'bg-emerald-500';
    default:
      return 'bg-blue-600';
  }
}

// ============================================
// COMPONENT
// ============================================

export function DeadlineProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ProjectFilter>('All');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ProjectForm>(EMPTY_FORM);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [deletingProjects, setDeletingProjects] = useState<string[]>([]);

  // ============================================
  // FETCH PROJECTS
  // ============================================

  const fetchProjects = useCallback(async (showLoading = false) => {
    if (showLoading) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    setError('');

    try {
      const result = await projectApi<{
        success: boolean;
        data: ProjectRow[];
      }>('/projects');

      setProjects((result.data || []).map(mapProject));
    } catch (err) {
      console.error('Projects fetch error:', err);

      setError(
        err instanceof Error ? err.message : 'Failed to load projects.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects(true);
  }, [fetchProjects]);

  // ============================================
  // REALTIME REFRESH
  // ============================================

  useEffect(() => {
    const channel = supabase
      .channel('projects-live-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'projects',
        },
        () => fetchProjects(false),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchProjects]);

  // ============================================
  // AUTO REFRESH
  // ============================================

  useEffect(() => {
    const interval = setInterval(() => {
      fetchProjects(false);
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchProjects]);

  // ============================================
  // SEARCH AND FILTER
  // ============================================

  const filteredProjects = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return projects.filter((project) => {
      const matchesSearch =
        project.name.toLowerCase().includes(searchValue) ||
        project.team.toLowerCase().includes(searchValue) ||
        project.description.toLowerCase().includes(searchValue);

      const matchesFilter =
        filter === 'All' || project.status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [projects, search, filter]);

  // ============================================
  // SUMMARY
  // ============================================

  const totalProjects = projects.length;

  const completedProjects = projects.filter(
    (project) => project.status === 'Completed',
  ).length;

  const delayedProjects = projects.filter(
    (project) => project.status === 'Delayed',
  ).length;

  const activeProjects = projects.filter(
    (project) => project.status !== 'Completed',
  ).length;

  
 

  // ============================================
  // CREATE PROJECT
  // ============================================

  const handleAddProject = async (
    e: FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();

    setError('');
    setSuccess('');

    if (
      !form.name.trim() ||
      !form.team.trim() ||
      !form.startDate ||
      !form.deadline
    ) {
      setError('Please fill in all required fields.');
      return;
    }

    if (form.deadline < form.startDate) {
      setError('Deadline cannot be earlier than start date.');
      return;
    }

    

    setSaving(true);

    try {
      const result = await projectApi<{
        success: boolean;
        data: ProjectRow;
        tasks?: unknown[];
      }>('/projects', {
        method: 'POST',
        body: JSON.stringify({
          project_name: form.name.trim(),
          description: form.description.trim(),
          assigned_team: form.team.trim(),
          start_date: form.startDate,
          deadline: form.deadline,

          
          // Nexora AI will generate daily tasks automatically.),
        }),
      });

      if (result.data) {
        setProjects((previous) => [
          mapProject(result.data),
          ...previous.filter(
            (project) => project.id !== result.data.id,
          ),
        ]);
      } else {
        await fetchProjects(false);
      }

      setForm(EMPTY_FORM);
      setShowForm(false);
      setSuccess(
  `Project created successfully. Nexora AI generated ${result.tasks?.length || 0} daily tasks.`,
);

      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      console.error('Create project error:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Failed to create project.',
      );
    } finally {
      setSaving(false);
    }
  };

  // ============================================
  // DELETE PROJECT
  // ============================================

  const handleDeleteProject = async (project: Project) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.name}"?\n\nAll tasks assigned under this project will also be deleted.`,
    );

    if (!confirmed) return;

    setError('');
    setSuccess('');

    setDeletingProjects((previous) => [...previous, project.id]);

    try {
      await projectApi<{
        success: boolean;
        message: string;
      }>(`/projects/${project.id}`, {
        method: 'DELETE',
      });

      setProjects((previous) =>
        previous.filter((item) => item.id !== project.id),
      );

      setSuccess('Project and related tasks deleted successfully.');
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      console.error('Delete project error:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Failed to delete project.',
      );
    } finally {
      setDeletingProjects((previous) =>
        previous.filter((id) => id !== project.id),
      );
    }
  };

  // ============================================
  // UI
  // ============================================

  return (
    <div className="min-h-full space-y-7 pb-8">

      {/* Header */}
      <div className="flex flex-col gap-5 rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_3px_18px_rgba(37,99,235,0.04)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <BriefcaseBusiness size={23} />
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">
              Deadline Projects
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Track project progress, team assignments and deadlines.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => fetchProjects(false)}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-600 transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          <button
            onClick={() => {
              setError('');
              setShowForm(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-blue-700"
          >
            <Plus size={18} />
            Add Project
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">Something went wrong</p>
            <p className="mt-1 break-words">{error}</p>
          </div>
          <button
            onClick={() => setError('')}
            className="rounded-lg p-1 hover:bg-rose-100"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Success */}
      {success && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100">
            <Plus size={15} />
          </span>
          <span className="font-semibold">{success}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Total Projects',
            value: totalProjects,
            icon: BriefcaseBusiness,
            color: 'bg-blue-50 text-blue-600',
            accent: 'border-t-blue-500',
          },
          {
            label: 'Active Projects',
            value: activeProjects,
            icon: Clock,
            color: 'bg-amber-50 text-amber-600',
            accent: 'border-t-amber-500',
          },
          {
            label: 'Delayed Projects',
            value: delayedProjects,
            icon: CalendarDays,
            color: 'bg-rose-50 text-rose-600',
            accent: 'border-t-rose-500',
          },
          {
            label: 'Completed',
            value: completedProjects,
            icon: Users,
            color: 'bg-emerald-50 text-emerald-600',
            accent: 'border-t-emerald-500',
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className={`group rounded-2xl border border-gray-200 border-t-[3px] ${item.accent} bg-white p-5 shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg`}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">
                  {item.label}
                </p>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}
                >
                  <Icon size={19} />
                </div>
              </div>

              <p className="mt-4 text-3xl font-bold text-gray-900">
                {loading ? '—' : item.value}
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Project overview
              </p>
            </div>
          );
        })}
      </div>

      {/* Search and Filters */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4">
          <h2 className="text-sm font-bold text-gray-800">
            Project Directory
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            Search and filter your projects
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects or teams..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50/70 py-3 pl-11 pr-4 text-sm text-gray-700 outline-none transition-all placeholder:text-gray-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {FILTER_OPTIONS.map((option) => (
              <button
                key={option}
                onClick={() => setFilter(option)}
                className={`rounded-xl border px-4 py-2 text-xs font-semibold transition-all ${
                  filter === option
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                {option === 'All' ? 'All Projects' : option}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Project Heading */}
      <div>
        <h2 className="text-base font-bold text-gray-900">
          All Projects
        </h2>
        <p className="mt-1 text-xs text-gray-400">
          Showing {filteredProjects.length} of {projects.length} projects
        </p>
      </div>

      {/* Project Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="animate-pulse rounded-2xl border border-gray-200 bg-white p-6"
            >
              <div className="h-5 w-1/2 rounded-lg bg-gray-200" />
              <div className="mt-3 h-3 w-3/4 rounded bg-gray-100" />
              <div className="mt-7 h-3 w-full rounded bg-gray-100" />
              <div className="mt-7 h-2.5 w-full rounded-full bg-gray-100" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {filteredProjects.map((project) => (
            <div
              key={project.id}
              className="group overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition-all hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg"
            >
              <div className="p-5 sm:p-6">

                {/* Project Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <BriefcaseBusiness size={18} />
                    </div>

                    <div className="min-w-0 pt-0.5">
                      <h3 className="break-words font-bold text-gray-900">
                        {project.name}
                      </h3>
                      <p className="mt-1 break-words text-sm leading-5 text-gray-500">
                        {project.description || 'No description provided.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-semibold ${getStatusStyle(project.status)}`}
                    >
                      {project.status}
                    </span>

                    <button
                      type="button"
                      title="Delete project"
                      aria-label={`Delete ${project.name}`}
                      disabled={deletingProjects.includes(project.id)}
                      onClick={() => handleDeleteProject(project)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-100 bg-rose-50 text-rose-500 transition-all hover:bg-rose-100 hover:text-rose-700 disabled:opacity-50"
                    >
                      {deletingProjects.includes(project.id) ? (
                        <RefreshCw size={16} className="animate-spin" />
                      ) : (
                        <Trash2 size={16} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="my-5 border-t border-gray-100" />

                {/* Project Details */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-gray-500 shadow-sm">
                      <Users size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                        Assigned Employee
                      </p>
                      <p className="mt-0.5 break-words text-xs font-semibold text-gray-700">
                        {project.team || 'No employee assigned'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-gray-500 shadow-sm">
                      <CalendarDays size={15} />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                        Start Date
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-gray-700">
                        {formatDate(project.startDate)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl bg-blue-50/60 p-3 sm:col-span-2">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 shadow-sm">
                      <Clock size={15} />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-500">
                        Project Deadline
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-gray-800">
                        {formatDate(project.deadline)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Automatic Progress */}
                <div className="mt-6">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-gray-800">
                        Project Progress
                      </p>
                      <p className="mt-0.5 text-xs text-gray-400">
                        Based on completed assigned tasks
                      </p>
                    </div>

                    <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-bold tabular-nums text-blue-700">
                      {project.progress}%
                    </span>
                  </div>

                  <div className="h-2.5 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getProgressColor(project.status)}`}
                      style={{ width: `${project.progress}%` }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-gray-400">
                    <span>0%</span>
                    <span>Task completion based</span>
                    <span>100%</span>
                  </div>
                </div>

                {/* Status */}
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-gray-100 pt-4">
                  <div>
                    <p className="text-xs font-semibold text-gray-700">
                      Project Status
                    </p>
                    <p className="mt-1 text-[11px] text-gray-400">
                      Automatically determined by progress
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${getStatusStyle(project.status)}`}
                  >
                    {project.status}
                  </span>
                </div>
              </div>
            </div>
          ))}

          {filteredProjects.length === 0 && (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center xl:col-span-2">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-500">
                <BriefcaseBusiness size={28} />
              </div>

              <p className="mt-5 font-bold text-gray-800">
                {projects.length === 0
                  ? 'No projects yet'
                  : 'No projects found'}
              </p>

              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-gray-500">
                {projects.length === 0
                  ? 'Create your first project and assign tasks to an employee.'
                  : 'Try changing your search or filter.'}
              </p>

              {projects.length === 0 && (
                <button
                  onClick={() => setShowForm(true)}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Plus size={16} />
                  Create Project
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ====================================== */}
      {/* ADD PROJECT MODAL */}
      {/* ====================================== */}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[3px]">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-100 bg-white shadow-2xl">

            {/* Modal Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Plus size={20} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900">
                    Create New Project
                  </h2>
                  <p className="mt-0.5 text-xs text-gray-400">
                    Add project details and employee tasks
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  setShowForm(false);
                  setForm(EMPTY_FORM);
                  setError('');
                }}
                className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={19} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddProject} className="space-y-5 p-6">

              {/* Project Name */}
              <div>
                <label className="mb-2 block text-xs font-bold text-gray-700">
                  Project Name <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  placeholder="Enter project name"
                  className="w-full rounded-xl border border-gray-200 bg-gray-50/60 px-4 py-3 text-sm text-gray-700 outline-none transition-all placeholder:text-gray-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                />
              </div>

              {/* Description */}
              <div>
                <label className="mb-2 block text-xs font-bold text-gray-700">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Describe the project..."
                  className="w-full resize-none rounded-xl border border-gray-200 bg-gray-50/60 px-4 py-3 text-sm text-gray-700 outline-none transition-all placeholder:text-gray-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                />
              </div>

              {/* Assigned Employee */}
              <div>
                <label className="mb-2 block text-xs font-bold text-gray-700">
                  Assigned Employee <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  value={form.team}
                  onChange={(e) =>
                    setForm({ ...form, team: e.target.value })
                  }
                  placeholder="e.g. EMP-1001"
                  className="w-full rounded-xl border border-gray-200 bg-gray-50/60 px-4 py-3 text-sm text-gray-700 outline-none transition-all placeholder:text-gray-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                />
                <p className="mt-1.5 text-[11px] text-gray-400">
                  Enter the employee ID who will work on this project.
                </p>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-bold text-gray-700">
                    Start Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    type="date"
                    value={form.startDate}
                    onChange={(e) =>
                      setForm({ ...form, startDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-200 bg-gray-50/60 px-3 py-3 text-sm text-gray-700 outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-bold text-gray-700">
                    Deadline <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    type="date"
                    min={form.startDate || undefined}
                    value={form.deadline}
                    onChange={(e) =>
                      setForm({ ...form, deadline: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-200 bg-gray-50/60 px-3 py-3 text-sm text-gray-700 outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                  />
                </div>
              </div>

              {/* AI DAILY TASK GENERATION */}
<div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
  <div className="flex items-start gap-3">
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm">
      <BriefcaseBusiness size={19} />
    </div>

    <div>
      <p className="text-sm font-bold text-gray-800">
        Nexora AI Daily Planner
      </p>

      <p className="mt-1 text-xs leading-5 text-gray-600">
        AI will analyse your project description and deadline,
        then automatically divide the work into daily tasks.
      </p>

      <p className="mt-2 text-xs font-semibold text-blue-700">
        No manual task entry required.
      </p>
    </div>
  </div>
</div>

              {/* Form Error */}
              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Buttons */}
              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setShowForm(false);
                    setForm(EMPTY_FORM);
                    setError('');
                  }}
                  className="rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
                >
                  {saving && (
                    <RefreshCw size={15} className="animate-spin" />
                  )}
                  {saving ? 'AI Generating Daily Tasks...' : 'Create Project & Generate AI Tasks'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}