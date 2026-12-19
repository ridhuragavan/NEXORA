
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Users, UserPlus, UserCheck, UserX, Search, ShieldCheck, RefreshCw,
  X, Check, Loader2, Building2, BriefcaseBusiness,
  Mail, Hash, Power, Pencil, Save, Trash2, CalendarDays, Phone,
  MapPin, UserRound, Contact, BadgeCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/employees`;

type EmployeeStatus = 'active' | 'inactive';

interface Employee {
  id: string;
  employee_id: string;
  full_name: string;
  email: string;
  department: string | null;
  designation: string | null;
  phone: string | null;
  joining_date: string | null;
  date_of_birth: string | null;
  address: string | null;
  emergency_contact: string | null;
  gender: string | null;
  status: EmployeeStatus;
  created_at: string;
}

interface EmployeeForm {
  fullName: string;
  email: string;
  phone: string;
  joiningDate: string;
  dateOfBirth: string;
  address: string;
  emergencyContact: string;
  gender: string;
  department: string;
  designation: string;
  customDepartment: string;
  customDesignation: string;
}

const DEPARTMENTS = [
  'Administration',
  'Human Resources',
  'Information Technology',
  'Customer Service',
  'Finance & Accounts',
  'Sales & Marketing',
  'Operations',
  'Logistics & Warehouse',
  'Engineering',
  'Security',
  'Other',
];

const DESIGNATIONS: Record<string, string[]> = {
  Administration: ['Administrator', 'Admin Executive', 'Office Assistant', 'Office Manager', 'Executive Assistant', 'Other'],
  'Human Resources': ['HR Manager', 'HR Executive', 'HR Assistant', 'Recruiter', 'HR Coordinator', 'Other'],
  'Information Technology': ['IT Manager', 'Software Developer', 'Frontend Developer', 'Backend Developer', 'Full Stack Developer', 'IT Support', 'System Administrator', 'System Analyst', 'Network Administrator', 'Other'],
  'Customer Service': ['Customer Service Manager', 'Customer Service Executive', 'Customer Support Executive', 'Customer Care Executive', 'Team Leader', 'Other'],
  'Finance & Accounts': ['Finance Manager', 'Accountant', 'Accounts Executive', 'Accounts Assistant', 'Finance Executive', 'Other'],
  'Sales & Marketing': ['Sales Manager', 'Sales Executive', 'Marketing Manager', 'Marketing Executive', 'Business Development Executive', 'Other'],
  Operations: ['Operations Manager', 'Operations Executive', 'Operations Assistant', 'Supervisor', 'Team Leader', 'Other'],
  'Logistics & Warehouse': ['Logistics Manager', 'Logistics Executive', 'Storekeeper', 'Warehouse Supervisor', 'Warehouse Assistant', 'Inventory Executive', 'Other'],
  Engineering: ['Engineering Manager', 'Engineer', 'Junior Engineer', 'Technician', 'Other'],
  Security: ['Security Manager', 'Security Supervisor', 'Security Officer', 'Other'],
  Other: ['Manager', 'Assistant Manager', 'Supervisor', 'Executive', 'Assistant', 'Officer', 'Coordinator', 'Other'],
};

const emptyForm: EmployeeForm = {
  fullName: '',
  email: '',
  phone: '',
  joiningDate: '',
  dateOfBirth: '',
  address: '',
  emergencyContact: '',
  gender: '',
  department: '',
  designation: '',
  customDepartment: '',
  customDesignation: '',
};

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10';

const labelClass =
  'mb-2 block text-xs font-semibold tracking-wide text-slate-600';

const cardClass =
  'rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_16px_rgba(30,55,90,0.035)]';

function getNextEmployeeId(employees: Employee[]) {
  let highestNumber = 1000;
  for (const employee of employees) {
    const match = employee.employee_id?.match(/(\d+)$/);
    if (match) highestNumber = Math.max(highestNumber, Number(match[1]));
  }
  return `EMP-${highestNumber + 1}`;
}

function formatDate(dateString?: string | null) {
  if (!dateString) return '-';
  const dateOnly = dateString.substring(0, 10);
  const date = new Date(`${dateOnly}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getFinalDepartment(form: EmployeeForm) {
  return form.department === 'Other'
    ? form.customDepartment.trim()
    : form.department;
}

function getFinalDesignation(form: EmployeeForm) {
  return form.designation === 'Other'
    ? form.customDesignation.trim()
    : form.designation;
}

function getInitials(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2)
    .map((part) => part[0]).join('').toUpperCase();
}

function getEditForm(employee: Employee): EmployeeForm {
  const department = employee.department || '';
  const designation = employee.designation || '';
  const departmentExists = DEPARTMENTS.includes(department);
  const options = DESIGNATIONS[department] || DESIGNATIONS.Other;
  const designationExists = options.includes(designation);

  return {
    fullName: employee.full_name || '',
    email: employee.email || '',
    phone: employee.phone || '',
    joiningDate: employee.joining_date?.substring(0, 10) || '',
    dateOfBirth: employee.date_of_birth?.substring(0, 10) || '',
    address: employee.address || '',
    emergencyContact: employee.emergency_contact || '',
    gender: employee.gender || '',
    department: departmentExists ? department : 'Other',
    designation: designationExists ? designation : 'Other',
    customDepartment: departmentExists ? '' : department,
    customDesignation: designationExists ? '' : designation,
  };
}

function SectionHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof UserRound;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <h4 className="text-sm font-bold text-slate-800">{title}</h4>
        <p className="mt-0.5 text-xs text-slate-400">{description}</p>
      </div>
    </div>
  );
}

export function Employees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<EmployeeForm>(emptyForm);
  const [creating, setCreating] = useState(false);

  const [createdEmployee, setCreatedEmployee] = useState<Employee | null>(null);

  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [editForm, setEditForm] = useState<EmployeeForm>(emptyForm);
  const [savingEdit, setSavingEdit] = useState(false);

  const [updatingEmployeeId, setUpdatingEmployeeId] = useState<string | null>(null);
  const [deletingEmployeeId, setDeletingEmployeeId] = useState<string | null>(null);

  const getAuthHeaders = useCallback(async () => {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) throw new Error(sessionError.message);
    if (!session?.access_token) {
      throw new Error('Login session expired. Please sign in again.');
    }

    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    };
  }, []);

  const fetchEmployees = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    setError('');

    try {
      const headers = await getAuthHeaders();
      const response = await fetch(API_URL, { method: 'GET', headers });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Unable to load employees.');
      }

      setEmployees(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load employees.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    fetchEmployees();
    const handleFocus = () => fetchEmployees(true);
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchEmployees]);

  const totalEmployees = employees.length;
  const activeEmployees = employees.filter((employee) => employee.status === 'active').length;
  const inactiveEmployees = employees.filter((employee) => employee.status === 'inactive').length;

  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return employees;

    return employees.filter((employee) =>
      [
        employee.employee_id,
        employee.full_name,
        employee.email,
        employee.phone,
        employee.emergency_contact,
        employee.address,
        employee.department,
        employee.designation,
        employee.joining_date,
        employee.date_of_birth,
        employee.gender,
        employee.status,
      ].filter(Boolean).some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [employees, search]);

  const openCreateModal = () => {
    setForm(emptyForm);
    setCreatedEmployee(null);
    setError('');
    setSuccess('');
    setModalOpen(true);
  };

  const closeModal = () => {
    if (creating) return;
    setModalOpen(false);
    setCreatedEmployee(null);
  };

  const handleCreateEmployee = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const finalDepartment = getFinalDepartment(form);
    const finalDesignation = getFinalDesignation(form);

    if (!form.fullName.trim() || !form.email.trim()) {
      setError('Employee name and email are required.');
      return;
    }
    if (!form.department || !form.designation) {
      setError('Please select department and designation.');
      return;
    }
    if (form.department === 'Other' && !form.customDepartment.trim()) {
      setError('Please enter the custom department.');
      return;
    }
    if (form.designation === 'Other' && !form.customDesignation.trim()) {
      setError('Please enter the custom designation.');
      return;
    }

    setCreating(true);
    setError('');

    try {
      const headers = await getAuthHeaders();
      const employeeId = getNextEmployeeId(employees);

      const response = await fetch(API_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          employeeId,
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim() || null,
          joiningDate: form.joiningDate || null,
          dateOfBirth: form.dateOfBirth || null,
          address: form.address.trim() || null,
          emergencyContact: form.emergencyContact.trim() || null,
          gender: form.gender || null,
          department: finalDepartment,
          designation: finalDesignation,
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Employee creation failed.');
      }

      setCreatedEmployee(result.data);
      await fetchEmployees(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create employee.');
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (employee: Employee) => {
    setError('');
    setSuccess('');
    setEditingEmployee(employee);
    setEditForm(getEditForm(employee));
  };

  const closeEditModal = () => {
    if (savingEdit) return;
    setEditingEmployee(null);
  };

  const handleSaveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingEmployee) return;

    const finalDepartment = getFinalDepartment(editForm);
    const finalDesignation = getFinalDesignation(editForm);

    if (!editForm.fullName.trim() || !editForm.email.trim()) {
      setError('Employee name and email are required.');
      return;
    }
    if (!editForm.department || !editForm.designation) {
      setError('Department and designation are required.');
      return;
    }
    if (editForm.department === 'Other' && !editForm.customDepartment.trim()) {
      setError('Please enter the custom department.');
      return;
    }
    if (editForm.designation === 'Other' && !editForm.customDesignation.trim()) {
      setError('Please enter the custom designation.');
      return;
    }

    setSavingEdit(true);
    setError('');

    try {
      const headers = await getAuthHeaders();
      const response = await fetch(
        `${API_URL}/${encodeURIComponent(editingEmployee.id)}`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            fullName: editForm.fullName.trim(),
            email: editForm.email.trim().toLowerCase(),
            phone: editForm.phone.trim() || null,
            joiningDate: editForm.joiningDate || null,
            dateOfBirth: editForm.dateOfBirth || null,
            address: editForm.address.trim() || null,
            emergencyContact: editForm.emergencyContact.trim() || null,
            gender: editForm.gender || null,
            department: finalDepartment,
            designation: finalDesignation,
          }),
        },
      );

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Employee update failed.');
      }

      setEmployees((previous) =>
        previous.map((employee) =>
          employee.id === editingEmployee.id ? result.data : employee,
        ),
      );

      setEditingEmployee(null);
      setSuccess('Employee details updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update employee.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleStatus = async (employee: Employee) => {
    const nextStatus: EmployeeStatus =
      employee.status === 'active' ? 'inactive' : 'active';

    const confirmation = window.confirm(
      `Are you sure you want to ${
        nextStatus === 'active' ? 'activate' : 'deactivate'
      } ${employee.full_name}?`,
    );

    if (!confirmation) return;

    setUpdatingEmployeeId(employee.id);
    setError('');
    setSuccess('');

    try {
      const headers = await getAuthHeaders();
      const response = await fetch(
        `${API_URL}/${encodeURIComponent(employee.id)}/status`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ status: nextStatus }),
        },
      );

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Status update failed.');
      }

      setEmployees((previous) =>
        previous.map((item) => item.id === employee.id ? result.data : item),
      );

      setSuccess(
        `${employee.full_name} ${
          nextStatus === 'active' ? 'activated' : 'deactivated'
        } successfully.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change status.');
    } finally {
      setUpdatingEmployeeId(null);
    }
  };

  const handleDeleteEmployee = async (employee: Employee) => {
    const confirmation = window.confirm(
      `PERMANENT DELETE\n\nAre you sure you want to delete ${employee.full_name} (${employee.employee_id})?\n\nThis will permanently delete the employee record and login account. This action cannot be undone.`,
    );

    if (!confirmation) return;

    setDeletingEmployeeId(employee.id);
    setError('');
    setSuccess('');

    try {
      const headers = await getAuthHeaders();
      const response = await fetch(
        `${API_URL}/${encodeURIComponent(employee.id)}`,
        { method: 'DELETE', headers },
      );

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Employee deletion failed.');
      }

      setEmployees((previous) => previous.filter((item) => item.id !== employee.id));
      setSuccess(`${employee.full_name} (${employee.employee_id}) deleted successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete employee.');
    } finally {
      setDeletingEmployeeId(null);
    }
  };


  const renderDepartmentSelect = (
    value: string,
    onChange: (value: string) => void,
  ) => (
    <select value={value} onChange={(event) => onChange(event.target.value)} className={inputClass}>
      <option value="">Select Department</option>
      {DEPARTMENTS.map((department) => (
        <option key={department} value={department}>{department}</option>
      ))}
    </select>
  );

  const renderDesignationSelect = (
    department: string,
    value: string,
    onChange: (value: string) => void,
  ) => {
    const options = DESIGNATIONS[department] || DESIGNATIONS.Other;
    return (
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
        disabled={!department}
      >
        <option value="">Select Designation</option>
        {options.map((designation) => (
          <option key={designation} value={designation}>{designation}</option>
        ))}
      </select>
    );
  };

  const renderPersonalDetails = (
    currentForm: EmployeeForm,
    setCurrentForm: React.Dispatch<React.SetStateAction<EmployeeForm>>,
  ) => (
    <div className="space-y-4">
      <SectionHeading
        icon={Contact}
        title="Personal Information"
        description="Contact and personal details"
      />

      <div>
        <label className={labelClass}>Phone Number</label>
        <div className="relative">
          <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="tel"
            value={currentForm.phone}
            onChange={(event) => setCurrentForm((previous) => ({
              ...previous, phone: event.target.value,
            }))}
            placeholder="+91 98765 43210"
            className={`${inputClass} pl-10`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Joining Date</label>
          <input
            type="date"
            value={currentForm.joiningDate}
            onChange={(event) => setCurrentForm((previous) => ({
              ...previous, joiningDate: event.target.value,
            }))}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Date of Birth</label>
          <input
            type="date"
            value={currentForm.dateOfBirth}
            onChange={(event) => setCurrentForm((previous) => ({
              ...previous, dateOfBirth: event.target.value,
            }))}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Gender</label>
        <select
          value={currentForm.gender}
          onChange={(event) => setCurrentForm((previous) => ({
            ...previous, gender: event.target.value,
          }))}
          className={inputClass}
        >
          <option value="">Select Gender</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Other">Other</option>
          <option value="Prefer not to say">Prefer not to say</option>
        </select>
      </div>

      <div>
        <label className={labelClass}>Emergency Contact Number</label>
        <input
          type="tel"
          value={currentForm.emergencyContact}
          onChange={(event) => setCurrentForm((previous) => ({
            ...previous, emergencyContact: event.target.value,
          }))}
          placeholder="Emergency contact phone"
          className={inputClass}
        />
      </div>

      <div>
        <label className={labelClass}>Address</label>
        <textarea
          rows={3}
          value={currentForm.address}
          onChange={(event) => setCurrentForm((previous) => ({
            ...previous, address: event.target.value,
          }))}
          placeholder="Enter employee address"
          className={inputClass}
        />
      </div>
    </div>
  );

  const renderWorkDetails = (
    currentForm: EmployeeForm,
    setCurrentForm: React.Dispatch<React.SetStateAction<EmployeeForm>>,
  ) => (
    <div className="space-y-4">
      <SectionHeading
        icon={BriefcaseBusiness}
        title="Work Information"
        description="Department and job assignment"
      />

      <div>
        <label className={labelClass}>Department *</label>
        {renderDepartmentSelect(currentForm.department, (value) =>
          setCurrentForm((previous) => ({
            ...previous,
            department: value,
            designation: '',
            customDepartment: '',
            customDesignation: '',
          })),
        )}
      </div>

      {currentForm.department === 'Other' && (
        <div>
          <label className={labelClass}>Custom Department *</label>
          <input
            required
            value={currentForm.customDepartment}
            onChange={(event) => setCurrentForm((previous) => ({
              ...previous, customDepartment: event.target.value,
            }))}
            placeholder="Enter department"
            className={inputClass}
          />
        </div>
      )}

      <div>
        <label className={labelClass}>Designation *</label>
        {renderDesignationSelect(
          currentForm.department,
          currentForm.designation,
          (value) => setCurrentForm((previous) => ({
            ...previous, designation: value, customDesignation: '',
          })),
        )}
      </div>

      {currentForm.designation === 'Other' && (
        <div>
          <label className={labelClass}>Custom Designation *</label>
          <input
            required
            value={currentForm.customDesignation}
            onChange={(event) => setCurrentForm((previous) => ({
              ...previous, customDesignation: event.target.value,
            }))}
            placeholder="Enter designation"
            className={inputClass}
          />
        </div>
      )}
    </div>
  );

  const renderModalField = (
    label: string,
    value: string,
    icon: typeof UserRound,
  ) => {
    const Icon = icon;
    return (
      <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
        <p className="mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <Icon className="h-3.5 w-3.5" />
          {label}
        </p>
        <p className="break-words text-sm font-semibold text-slate-800">{value || '-'}</p>
      </div>
    );
  };

  return (
    <div className="employees-page space-y-6 pb-8">
      <style>{`
        .employees-page {
          color: #1e293b;
        }
        .employees-page button {
          transition: background 180ms ease, border-color 180ms ease,
            color 180ms ease, box-shadow 180ms ease, transform 180ms ease;
        }
        .employees-page button:active {
          transform: scale(.98);
        }
        .employees-page button:focus-visible,
        .employees-page input:focus-visible,
        .employees-page select:focus-visible,
        .employees-page textarea:focus-visible {
          outline: 3px solid rgba(59,130,246,.15);
          outline-offset: 2px;
        }
        .employees-page .employee-stat {
          transition: transform 180ms ease, box-shadow 180ms ease;
        }
        .employees-page .employee-stat:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 28px rgba(30,64,120,.08);
        }
        .employees-page .employee-row {
          transition: background 160ms ease;
        }
        .employees-page .employee-row:hover {
          background: #f6f9ff;
        }
        .employees-page .employee-modal {
          animation: employeeModalIn 180ms ease-out;
        }
        @keyframes employeeModalIn {
          from { opacity: 0; transform: translateY(8px) scale(.99); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .employees-page .employee-scroll {
          scrollbar-width: thin;
          scrollbar-color: #cbd5e1 transparent;
        }
        @media (prefers-reduced-motion: reduce) {
          .employees-page *,
          .employees-page *::before,
          .employees-page *::after {
            animation-duration: .01ms !important;
            transition-duration: .01ms !important;
          }
        }
      `}</style>

      {/* Page heading */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-white via-white to-blue-50/70 p-5 shadow-[0_4px_20px_rgba(30,55,90,0.035)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-blue-600">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
            People & Organisation
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Employee Management
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Manage employee profiles, work information and account access.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fetchEmployees(true)}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm hover:border-blue-200 hover:bg-blue-50/50 hover:text-blue-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2859a8] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(40,89,168,.18)] hover:bg-[#1d478c]"
          >
            <UserPlus className="h-4 w-4" />
            Create Employee
          </button>
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700">
          <p>{error}</p>
          <button type="button" onClick={() => setError('')} className="rounded-lg p-1 hover:bg-red-100" aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-700">
          <p>{success}</p>
          <button type="button" onClick={() => setSuccess('')} className="rounded-lg p-1 hover:bg-emerald-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            title: 'Total Employees',
            value: totalEmployees,
            icon: Users,
            iconStyle: 'bg-blue-50 text-blue-700',
            caption: 'All registered profiles',
          },
          {
            title: 'Active Employees',
            value: activeEmployees,
            icon: UserCheck,
            iconStyle: 'bg-emerald-50 text-emerald-700',
            caption: 'Currently active accounts',
          },
          {
            title: 'Inactive Employees',
            value: inactiveEmployees,
            icon: UserX,
            iconStyle: 'bg-rose-50 text-rose-700',
            caption: 'Deactivated accounts',
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.title} className={`${cardClass} employee-stat p-5`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-500">{stat.title}</p>
                  <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                    {loading ? '—' : stat.value}
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-400">{stat.caption}</p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${stat.iconStyle}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-5 h-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full w-1/3 rounded-full bg-blue-400/70" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Employee directory */}
      <div className={`${cardClass} overflow-hidden`}>
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Users className="h-4 w-4" />
              </div>
              <h3 className="text-base font-bold text-slate-800">Employee Directory</h3>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {loading
                ? 'Loading employee records...'
                : `${filteredEmployees.length} employee${filteredEmployees.length === 1 ? '' : 's'} displayed`}
            </p>
          </div>

          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, ID, email or department..."
              className={`${inputClass} pl-10`}
            />
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-20 text-sm text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            Loading employees from database...
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-100 bg-slate-50">
              <Users className="h-7 w-7 text-slate-400" />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              {search ? 'No employees found' : 'No employees yet'}
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">
              {search
                ? 'Try another search term.'
                : 'Create your first employee account to get started.'}
            </p>
            {!search && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#2859a8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d478c]"
              >
                <UserPlus className="h-4 w-4" />
                Create First Employee
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1250px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-left">
                  {[
                    'Employee',
                    'Employee ID',
                    'Phone',
                    'Department / Designation',
                    'Joining Date',
                    'Created',
                    'Status',
                    'Actions',
                  ].map((heading) => (
                    <th key={heading} className="px-5 py-4 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.map((employee) => {
                  const isActive = employee.status === 'active';
                  const isUpdating = updatingEmployeeId === employee.id;
                  const isDeleting = deletingEmployeeId === employee.id;

                  return (
                    <tr key={employee.id} className="employee-row">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50 text-sm font-bold text-blue-800">
                            {getInitials(employee.full_name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-800">
                              {employee.full_name}
                            </p>
                            <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-400">
                              <Mail className="h-3 w-3 shrink-0" />
                              {employee.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-600">
                          <Hash className="h-3 w-3 text-slate-400" />
                          {employee.employee_id}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        <span className="flex items-center gap-2">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {employee.phone || '-'}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="space-y-1.5">
                          <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
                            <Building2 className="h-3.5 w-3.5 text-blue-500" />
                            {employee.department || 'Not assigned'}
                          </p>
                          <p className="flex items-center gap-2 text-xs text-slate-400">
                            <BriefcaseBusiness className="h-3.5 w-3.5" />
                            {employee.designation || 'Not assigned'}
                          </p>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-500">
                        <span className="flex items-center gap-2">
                          <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                          {formatDate(employee.joining_date)}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-500">
                        {formatDate(employee.created_at)}
                      </td>

                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-bold ${
                          isActive
                            ? 'border border-emerald-100 bg-emerald-50 text-emerald-700'
                            : 'border border-rose-100 bg-rose-50 text-rose-700'
                        }`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${
                            isActive ? 'bg-emerald-500' : 'bg-rose-500'
                          }`} />
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(employee)}
                            disabled={isDeleting}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteEmployee(employee)}
                            disabled={isUpdating || isDeleting}
                            title="Delete employee permanently"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            {isDeleting ? 'Deleting...' : 'Delete'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleStatus(employee)}
                            disabled={isUpdating || isDeleting}
                            title={isActive ? 'Deactivate employee' : 'Activate employee'}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50 ${
                              isActive
                                ? 'border-amber-200 bg-white text-amber-700 hover:bg-amber-50'
                                : 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {isUpdating ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Power className="h-3.5 w-3.5" />
                            )}
                            {isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Admin notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50/80 to-white p-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700 shadow-sm">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-800">Admin-only employee management</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Employee creation, editing and activation controls are restricted to Admin access.
          </p>
        </div>
      </div>

      {/* Create employee modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5">
          <div className="employee-modal my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  {createdEmployee ? <BadgeCheck className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {createdEmployee ? 'Employee Created Successfully' : 'Create New Employee'}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    {createdEmployee ? 'Password setup email has been sent.' : 'Enter employee details to create an account.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={creating}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-40"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {createdEmployee ? (
              <div className="space-y-5 p-5 sm:p-6">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center gap-2 text-emerald-700">
                    <Check className="h-5 w-5" />
                    <p className="text-sm font-bold">Employee saved to database</p>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-emerald-700">
                    The employee can create a personal password using the link sent to their registered email address.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {renderModalField('Employee Name', createdEmployee.full_name, UserRound)}
                  {renderModalField('Employee ID', createdEmployee.employee_id, Hash)}
                  {renderModalField('Email Address', createdEmployee.email, Mail)}
                  {renderModalField('Department', createdEmployee.department || '-', Building2)}
                </div>

                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700">
                    <Mail className="h-4 w-4" />
                    Password Setup Email
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    A password setup link has been sent to <strong>{createdEmployee.email}</strong>.
                    The employee must open that email and create their own password before logging in.
                  </p>
                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Login details: Employee ID <strong>{createdEmployee.employee_id}</strong> and the password created by the employee.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeModal}
                  className="w-full rounded-xl bg-[#2859a8] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1d478c]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleCreateEmployee}
                className="employee-scroll max-h-[75vh] space-y-6 overflow-y-auto p-5 sm:p-6"
              >
                <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                  <label className={labelClass}>Employee ID</label>
                  <div className="flex items-center gap-2">
                    <Hash className="h-4 w-4 text-blue-600" />
                    <span className="font-mono text-sm font-bold text-blue-800">
                      {getNextEmployeeId(employees)}
                    </span>
                    <span className="ml-auto rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-slate-400">
                      AUTO-GENERATED
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <SectionHeading
                    icon={UserRound}
                    title="Basic Information"
                    description="Employee name and login email"
                  />
                  <div>
                    <label className={labelClass}>Full Name *</label>
                    <input
                      required
                      autoComplete="name"
                      value={form.fullName}
                      onChange={(event) => setForm((previous) => ({
                        ...previous, fullName: event.target.value,
                      }))}
                      placeholder="Enter employee full name"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Email Address *</label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={form.email}
                      onChange={(event) => setForm((previous) => ({
                        ...previous, email: event.target.value,
                      }))}
                      placeholder="employee@company.com"
                      className={inputClass}
                    />
                  </div>
                </div>

                {renderPersonalDetails(form, setForm)}
                {renderWorkDetails(form, setForm)}

                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={creating}
                    className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2859a8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d478c] disabled:opacity-60"
                  >
                    {creating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating Employee...
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" />
                        Create Employee
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Edit employee modal */}
      {editingEmployee && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5">
          <div className="employee-modal my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <Pencil className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Edit Employee Details</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Update employee information and work details.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={savingEdit}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                aria-label="Close edit modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveEdit}
              className="employee-scroll max-h-[75vh] space-y-6 overflow-y-auto p-5 sm:p-6"
            >
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <label className={labelClass}>Employee ID</label>
                <div className="flex items-center gap-2">
                  <Hash className="h-4 w-4 text-slate-400" />
                  <span className="font-mono text-sm font-bold text-slate-700">
                    {editingEmployee.employee_id}
                  </span>
                  <span className="ml-auto rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-slate-400">
                    LOCKED
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <SectionHeading
                  icon={UserRound}
                  title="Basic Information"
                  description="Employee name and registered email"
                />
                <div>
                  <label className={labelClass}>Full Name *</label>
                  <input
                    required
                    value={editForm.fullName}
                    onChange={(event) => setEditForm((previous) => ({
                      ...previous, fullName: event.target.value,
                    }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Registered Email *</label>
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(event) => setEditForm((previous) => ({
                      ...previous, email: event.target.value,
                    }))}
                    className={inputClass}
                  />
                </div>
              </div>

              {renderPersonalDetails(editForm, setEditForm)}
              {renderWorkDetails(editForm, setEditForm)}

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={savingEdit}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2859a8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d478c] disabled:opacity-60"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Save Changes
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
