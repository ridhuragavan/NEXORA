
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Search,
  CalendarDays,
  Clock,
  CheckCircle2,
  Circle,
  AlertCircle,
  Filter,
  Loader2,
  RefreshCw,
  ChevronRight,
  X,
  FolderKanban,
  CalendarRange,
  UserRound,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

type TaskStatus = 'Pending' | 'Completed';
type TaskPriority = 'Low' | 'Medium' | 'High';

interface TaskItem {
  id: string | number;
  title: string;
  description: string;
  deadline: string;
  priority: TaskPriority;
  status: TaskStatus;
  projectId: string;
  projectName: string;
  projectDescription: string;
  projectStartDate: string;
  projectDeadline: string;
  dayNumber: number;
}

interface ProjectGroup {
  id: string;
  name: string;
  description: string;
  startDate: string;
  deadline: string;
  tasks: TaskItem[];
  progress: number;
  status: string;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function normalizeStatus(value: string): TaskStatus {
  return String(value || '').toLowerCase() === 'completed'
    ? 'Completed'
    : 'Pending';
}

function normalizePriority(value: string): TaskPriority {
  const normalized = String(value || '').toLowerCase();

  if (normalized === 'high' || normalized === 'urgent') return 'High';
  if (normalized === 'medium') return 'Medium';
  return 'Low';
}

function formatDate(value?: string | null) {
  if (!value) return '-';

  const date = new Date(`${value.substring(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return '-';

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getDaysLeft(deadline: string) {
  if (!deadline) return 'No deadline';

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const due = new Date(`${deadline.substring(0, 10)}T00:00:00`);

  if (Number.isNaN(due.getTime())) return 'No deadline';

  const days = Math.ceil(
    (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (days < 0) return `${Math.abs(days)} day(s) overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';

  return `${days} days left`;
}

function getProjectStatus(progress: number) {
  if (progress >= 100) return 'Completed';
  if (progress >= 40) return 'On Track';
  return 'Delayed';
}

function getStatusStyle(status: string) {
  if (status === 'Completed') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }

  if (status === 'On Track') {
    return 'border-blue-200 bg-blue-50 text-blue-700';
  }

  return 'border-rose-200 bg-rose-50 text-rose-700';
}

function mapTask(row: any): TaskItem {
  const project = row.project || row.projects || {};

  return {
    id: row.id,
    title: row.title || 'Untitled Task',
    description: row.description || '',
    deadline: row.deadline || '',
    priority: normalizePriority(row.priority || 'low'),
    status: normalizeStatus(row.status || 'pending'),
    projectId: row.project_id || project.id || 'unassigned',
    projectName:
      project.project_name || row.project_name || 'Other Tasks',
    projectDescription:
      project.description || row.project_description || '',
    projectStartDate: project.start_date || row.project_start_date || '',
    projectDeadline: project.deadline || row.project_deadline || '',
    dayNumber: Number(row.day_number || 0),
  };
}

export function Tasks() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | number | null>(null);
  const [error, setError] = useState('');
  const [selectedProject, setSelectedProject] = useState<ProjectGroup | null>(null);

  const loadTasks = useCallback(async (showLoader = false) => {
    try {
      if (showLoader) setRefreshing(true);
      setError('');

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;
      if (!session?.access_token) {
        throw new Error('Please login to view your assigned projects.');
      }

      const response = await fetch(`${API_URL}/employee/tasks`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || result.error || 'Unable to load tasks.');
      }

      if (result.success === false) {
        throw new Error(result.message || 'Unable to load tasks.');
      }

      setTasks((result.tasks || []).map(mapTask));
    } catch (err: any) {
      console.error('Employee tasks load error:', err);
      setError(err.message || 'Unable to load your projects.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();

    const channel = supabase
      .channel('employee-project-tasks-live')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tasks',
        },
        () => loadTasks(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'projects',
        },
        () => loadTasks(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadTasks]);

  const projects = useMemo<ProjectGroup[]>(() => {
    const grouped = new Map<string, TaskItem[]>();

    tasks.forEach((task) => {
      const key = task.projectId || 'unassigned';

      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(task);
    });

    return Array.from(grouped.entries()).map(([id, projectTasks]) => {
      const sortedTasks = [...projectTasks].sort((a, b) => {
        return a.dayNumber - b.dayNumber;
      });

      const first = sortedTasks[0];
      const completed = sortedTasks.filter(
        (task) => task.status === 'Completed',
      ).length;

      const progress = sortedTasks.length
        ? Math.round((completed / sortedTasks.length) * 100)
        : 0;

      return {
        id,
        name: first.projectName,
        description: first.projectDescription,
        startDate: first.projectStartDate,
        deadline: first.projectDeadline || first.deadline,
        tasks: sortedTasks,
        progress,
        status: getProjectStatus(progress),
      };
    });
  }, [tasks]);

  const filteredProjects = useMemo(() => {
    return projects.filter((project) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        project.name.toLowerCase().includes(searchText) ||
        project.description.toLowerCase().includes(searchText);

      const matchesStatus =
        statusFilter === 'All' || project.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [projects, search, statusFilter]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter(
      (task) => task.status === 'Completed',
    ).length;
    const pending = total - completed;

    return {
      projects: projects.length,
      total,
      completed,
      pending,
      progress: total ? Math.round((completed / total) * 100) : 0,
    };
  }, [tasks, projects]);

  const updateTaskStatus = async (
    taskId: string | number,
    newStatus: TaskStatus,
  ) => {
    setUpdatingTaskId(taskId);
    setError('');

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;
      if (!session?.access_token) {
        throw new Error('Your login session has expired. Please login again.');
      }

      const response = await fetch(
        `${API_URL}/employee/tasks/${taskId}/complete`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            status: newStatus === 'Completed' ? 'completed' : 'pending',
          }),
        },
      );

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(
          result.message || result.error || 'Unable to update task.',
        );
      }

      await loadTasks();

      if (selectedProject) {
        setSelectedProject((current) => {
          if (!current) return null;

          const updatedTasks = current.tasks.map((task) =>
            task.id === taskId
              ? { ...task, status: newStatus }
              : task,
          );

          const completed = updatedTasks.filter(
            (task) => task.status === 'Completed',
          ).length;

          const progress = updatedTasks.length
            ? Math.round((completed / updatedTasks.length) * 100)
            : 0;

          return {
            ...current,
            tasks: updatedTasks,
            progress,
            status: getProjectStatus(progress),
          };
        });
      }
    } catch (err: any) {
      console.error('Task update error:', err);
      setError(err.message || 'Unable to update task status.');
    } finally {
      setUpdatingTaskId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="rounded-2xl border border-blue-100 bg-white px-8 py-7 text-center shadow-[0_5px_24px_rgba(37,99,235,0.08)]">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          </div>
          <p className="mt-4 text-sm font-medium text-gray-600">
            Loading your projects...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 bg-gray-50/60 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_4px_20px_rgba(37,99,235,0.06)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">
            Work Management
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900">
            My Projects
          </h1>
          <p className="mt-1.5 text-sm text-gray-500">
            View your assigned projects and complete your daily tasks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm font-medium text-gray-600">
            <CalendarDays size={16} className="text-blue-600" />
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </div>

          <button
            onClick={() => loadTasks(true)}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-xl border border-blue-100 bg-white px-4 py-2.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={refreshing ? 'animate-spin' : ''}
            />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_4px_18px_rgba(37,99,235,0.06)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-500">My Projects</p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <FolderKanban size={19} />
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold text-gray-900">{stats.projects}</p>
          <p className="mt-1 text-xs text-gray-400">Assigned projects</p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-[0_4px_18px_rgba(37,99,235,0.04)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-500">Total Tasks</p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-600">
              <ClipboardList size={19} />
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold text-gray-900">{stats.total}</p>
          <p className="mt-1 text-xs text-gray-400">Daily subtasks assigned</p>
        </div>

        <div className="rounded-2xl border border-amber-100 bg-white p-5 shadow-[0_4px_18px_rgba(245,158,11,0.05)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-500">Pending Tasks</p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Circle size={19} />
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold text-amber-600">{stats.pending}</p>
          <p className="mt-1 text-xs text-gray-400">Yet to complete</p>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-[0_4px_18px_rgba(16,185,129,0.05)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-500">Overall Progress</p>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={19} />
            </div>
          </div>
          <p className="mt-4 text-3xl font-bold text-emerald-600">{stats.progress}%</p>
          <p className="mt-1 text-xs text-gray-400">
            {stats.completed} of {stats.total} completed
          </p>
        </div>
      </div>

      {/* Search and filters */}
      <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_4px_20px_rgba(37,99,235,0.05)]">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Filter size={17} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-gray-900">Find Projects</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Search and filter your assigned projects
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search project name or description..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50/70 py-3 pl-10 pr-4 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-600 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10"
          >
            <option value="All">All Status</option>
            <option value="Delayed">Delayed</option>
            <option value="On Track">On Track</option>
            <option value="Completed">Completed</option>
          </select>
        </div>
      </div>

      {/* Project cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900">Assigned Projects</h2>
            <p className="mt-1 text-sm text-gray-500">
              Open a project to view and complete daily tasks.
            </p>
          </div>
          <span className="rounded-full border border-blue-100 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700">
            {filteredProjects.length} projects
          </span>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center shadow-[0_4px_18px_rgba(37,99,235,0.04)]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-300">
              <FolderKanban size={30} />
            </div>
            <h3 className="mt-4 text-base font-semibold text-gray-800">
              No projects found
            </h3>
            <p className="mt-1.5 text-sm text-gray-500">
              {projects.length === 0
                ? 'No projects have been assigned to you yet.'
                : 'No projects match your search or status filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {filteredProjects.map((project) => {
              const completed = project.tasks.filter(
                (task) => task.status === 'Completed',
              ).length;

              return (
                <button
                  key={project.id}
                  onClick={() => setSelectedProject(project)}
                  className="group w-full rounded-2xl border border-blue-100 bg-white p-5 text-left shadow-[0_4px_20px_rgba(37,99,235,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_8px_26px_rgba(37,99,235,0.12)] sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition group-hover:bg-blue-600 group-hover:text-white">
                        <FolderKanban size={21} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="break-words text-base font-bold text-gray-900">
                          {project.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-sm leading-5 text-gray-500">
                          {project.description || 'No project description provided.'}
                        </p>
                      </div>
                    </div>

                    <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${getStatusStyle(project.status)}`}>
                      {project.status}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                      <p className="text-xs text-gray-400">Daily Tasks</p>
                      <p className="mt-1 text-lg font-bold text-gray-800">
                        {completed}/{project.tasks.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                      <p className="text-xs text-gray-400">Deadline</p>
                      <p className="mt-1 text-sm font-bold text-gray-800">
                        {formatDate(project.deadline)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-500">
                        Project Progress
                      </span>
                      <span className="text-sm font-bold text-blue-700">
                        {project.progress}%
                      </span>
                    </div>

                    <div className="h-2.5 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-600 to-blue-400 transition-all duration-500"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4">
                    <span className="flex items-center gap-2 text-xs font-medium text-gray-500">
                      <CalendarRange size={15} className="text-blue-500" />
                      {project.startDate ? formatDate(project.startDate) : 'Start date not available'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 transition group-hover:gap-2">
                      View Tasks <ChevronRight size={17} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Project details modal */}
      {selectedProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_20px_70px_rgba(15,23,42,0.22)]"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Modal header */}
            <div className="flex items-start justify-between gap-4 border-b border-gray-100 bg-gray-50/80 p-5 sm:p-6">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <FolderKanban size={20} />
                </div>
                <div className="min-w-0">
                  <h2 className="break-words text-lg font-bold text-gray-900">
                    {selectedProject.name}
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Daily project checklist
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedProject(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 transition hover:bg-rose-50 hover:text-rose-600"
                aria-label="Close project details"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal progress */}
            <div className="border-b border-gray-100 px-5 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-gray-500">
                    Overall Project Progress
                  </p>
                  <p className="mt-1 text-xl font-bold text-blue-700">
                    {selectedProject.progress}%
                  </p>
                </div>
                <span className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${getStatusStyle(selectedProject.status)}`}>
                  {selectedProject.status}
                </span>
              </div>

              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-gray-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 to-blue-400 transition-all duration-500"
                  style={{ width: `${selectedProject.progress}%` }}
                />
              </div>

              <p className="mt-2 text-xs text-gray-400">
                {selectedProject.tasks.filter((task) => task.status === 'Completed').length} of {selectedProject.tasks.length} daily tasks completed
              </p>
            </div>

            {/* Daily task list */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-gray-50/50 p-5 sm:p-6">
              {selectedProject.tasks.map((task, index) => {
                const isCompleted = task.status === 'Completed';
                const day = task.dayNumber || index + 1;

                return (
                  <div
                    key={task.id}
                    className={`rounded-xl border bg-white p-4 shadow-[0_3px_14px_rgba(37,99,235,0.04)] transition ${
                      isCompleted
                        ? 'border-emerald-200'
                        : 'border-gray-200 hover:border-blue-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        disabled={updatingTaskId === task.id}
                        onClick={() =>
                          updateTaskStatus(
                            task.id,
                            isCompleted ? 'Pending' : 'Completed',
                          )
                        }
                        className="mt-0.5 shrink-0 rounded-full text-blue-600 transition hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label={isCompleted ? 'Mark as pending' : 'Mark as completed'}
                      >
                        {updatingTaskId === task.id ? (
                          <Loader2 size={23} className="animate-spin" />
                        ) : isCompleted ? (
                          <CheckCircle2 size={23} className="text-emerald-600" />
                        ) : (
                          <Circle size={23} />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-bold text-blue-700">
                            Day {day}
                          </span>

                          <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${
                            task.priority === 'High'
                              ? 'bg-rose-50 text-rose-700'
                              : task.priority === 'Medium'
                                ? 'bg-orange-50 text-orange-700'
                                : 'bg-gray-100 text-gray-600'
                          }`}>
                            {task.priority} Priority
                          </span>

                          <span className={`ml-auto text-xs font-semibold ${
                            isCompleted ? 'text-emerald-600' : 'text-amber-600'
                          }`}>
                            {isCompleted ? 'Completed' : 'Pending'}
                          </span>
                        </div>

                        <h3 className={`mt-2 text-sm font-bold ${
                          isCompleted
                            ? 'text-gray-400 line-through'
                            : 'text-gray-900'
                        }`}>
                          {task.title}
                        </h3>

                        {task.description && (
                          <p className="mt-1.5 text-sm leading-6 text-gray-500">
                            {task.description}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-gray-400">
                          <span className="flex items-center gap-1.5">
                            <CalendarDays size={13} />
                            {formatDate(task.deadline)}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Clock size={13} />
                            {isCompleted ? 'Task completed' : getDaysLeft(task.deadline)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal footer */}
            <div className="flex flex-col gap-3 border-t border-gray-100 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-xs text-gray-500">
                Tick a task when completed. Untick it to reopen.
              </p>
              <button
                onClick={() => setSelectedProject(null)}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(37,99,235,0.2)] transition hover:bg-blue-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
