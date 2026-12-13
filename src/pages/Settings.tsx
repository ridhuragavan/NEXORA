
import { useEffect, useState } from 'react';
import {
  UserRound,
  ShieldCheck,
  LockKeyhole,
  Save,
  Loader2,
  BadgeCheck,
} from 'lucide-react';
import { Card, CardHeader } from '../components/ui';
import { supabase } from '../lib/supabase';

interface Profile {
  id: string;
  name: string;
  email: string;
  role: string;
  employeeId: string;
  department: string;
  designation: string;
  phone: string;
  company: string;
}

const emptyProfile: Profile = {
  id: '',
  name: '',
  email: '',
  role: '',
  employeeId: '',
  department: '',
  designation: '',
  phone: '',
  company: '',
};

export function Settings() {
  const [profile, setProfile] = useState<Profile>(emptyProfile);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none shadow-sm shadow-slate-100/70 transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10';

  useEffect(() => {
    let mounted = true;

    async function loadProfile() {
      try {
        setLoading(true);
        setError('');

        const { data, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        const user = data.user;

        if (!user) {
          throw new Error('User not logged in.');
        }

        const metadata = user.user_metadata || {};
        const appMetadata = user.app_metadata || {};

        const role = String(
          appMetadata.role || metadata.role || 'employee'
        ).toLowerCase();

        const isAdmin = role === 'admin';

        let employeeData: any = null;

        // Employee details database-la irundhu load pannum.
        if (!isAdmin && user.email) {
          const { data: employee, error: employeeError } =
            await supabase
              .from('employees')
              .select(
                'employee_id, full_name, email, department, designation, status'
              )
              .eq('email', user.email)
              .maybeSingle();

          if (employeeError) {
            console.warn(
              'Employee profile fetch:',
              employeeError.message
            );
          } else {
            employeeData = employee;
          }
        }

        const actualId = isAdmin
          ? metadata.admin_id || appMetadata.admin_id
          : employeeData?.employee_id ||
            metadata.employee_id ||
            appMetadata.employee_id;

        const fallbackId = isAdmin
          ? `ADM-${user.id.slice(0, 8).toUpperCase()}`
          : `EMP-${user.id.slice(0, 8).toUpperCase()}`;

        if (!mounted) return;

        setProfile({
          id: user.id,
          name:
            employeeData?.full_name ||
            metadata.full_name ||
            metadata.name ||
            metadata.first_name ||
            '',
          email: user.email || '',
          role: isAdmin ? 'Administrator' : 'Employee',
          employeeId: actualId || fallbackId,
          department:
            employeeData?.department ||
            metadata.department ||
            '',
          designation:
            employeeData?.designation ||
            metadata.designation ||
            metadata.position ||
            '',
          phone: metadata.phone || '',
          company:
            metadata.company ||
            metadata.company_name ||
            '',
        });
      } catch (err: any) {
        console.error('Profile load error:', err);

        if (mounted) {
          setError(
            err.message || 'Unable to load profile details.'
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadProfile();

    return () => {
      mounted = false;
    };
  }, []);

  const updateProfileField = (
    field: keyof Profile,
    value: string
  ) => {
    setProfile((prev) => ({
      ...prev,
      [field]: value,
    }));

    setSuccess('');
    setError('');
  };

  // Save Admin & Employee profile
  const handleSaveProfile = async () => {
    setSavingProfile(true);
    setSuccess('');
    setError('');

    try {
      const { data, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      const user = data.user;

      if (!user) {
        throw new Error('User session not found.');
      }

      const metadata = user.user_metadata || {};
      const appMetadata = user.app_metadata || {};

      const role = String(
        appMetadata.role || metadata.role || 'employee'
      ).toLowerCase();

      const isAdmin = role === 'admin';

      // Employee database profile update
      if (!isAdmin) {
        if (!user.email) {
          throw new Error('Account email not found.');
        }

        const { error: employeeError } = await supabase
          .from('employees')
          .update({
            full_name: profile.name,
            department: profile.department,
            designation: profile.designation,
          })
          .eq('email', user.email);

        if (employeeError) {
          throw new Error(
            'Employee database update failed: ' +
              employeeError.message
          );
        }
      }

      // Supabase Auth metadata update
      const updateData: Record<string, any> = {
        full_name: profile.name,
        name: profile.name,
        phone: profile.phone,
        department: profile.department,
        designation: profile.designation,
        company: profile.company,
        company_name: profile.company,
      };

      const emailChanged =
        profile.email.trim().toLowerCase() !==
        (user.email || '').trim().toLowerCase();

      const authPayload: any = {
        data: updateData,
      };

      if (emailChanged) {
        authPayload.email = profile.email.trim();
      }

      const { error: updateError } =
        await supabase.auth.updateUser(authPayload);

      if (updateError) throw updateError;

      setSuccess(
        emailChanged
          ? 'Profile updated. New email verification may be required.'
          : 'Profile updated successfully!'
      );
    } catch (err: any) {
      console.error('Profile update error:', err);
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  // Change password
  const handleChangePassword = async () => {
    setSuccess('');
    setError('');

    if (!password || !confirmPassword) {
      setError('Please enter and confirm your new password.');
      return;
    }

    if (password.length < 6) {
      setError('Password must contain at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSavingPassword(true);

    try {
      const { error: passwordError } =
        await supabase.auth.updateUser({
          password,
        });

      if (passwordError) throw passwordError;

      setPassword('');
      setConfirmPassword('');

      setSuccess('Password changed successfully!');
    } catch (err: any) {
      console.error('Password update error:', err);
      setError(
        err.message || 'Unable to change password.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const isAdmin = profile.role === 'Administrator';

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="rounded-2xl border border-slate-200 bg-white px-8 py-7 text-center shadow-sm">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          </div>
          <p className="mt-4 text-sm font-medium text-slate-600">
            Loading profile...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      {/* Page heading */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">
            Account preferences
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your personal information and account security.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
          <ShieldCheck className="h-4 w-4 text-blue-500" />
          Secure account settings
        </div>
      </div>

      {/* Alerts */}
      {success && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-700 shadow-sm">
          <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-700 shadow-sm">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-100 font-bold">
            !
          </span>
          <span>{error}</span>
        </div>
      )}

      {/* Profile details */}
      <Card>
        <div className="flex items-start gap-3 border-b border-slate-100 px-6 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50">
            <UserRound className="h-5 w-5 text-blue-600" />
          </div>

          <div className="min-w-0 flex-1">
            <CardHeader
              title="Profile Details"
              subtitle="Your personal and account information"
            />
          </div>
        </div>

        <div className="px-6 pb-6 pt-5">
          {/* Profile header */}
          <div className="relative mb-7 overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 via-white to-indigo-50 p-5">
            <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-blue-100/50 blur-2xl" />

            <div className="relative flex flex-wrap items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-2xl font-bold text-white shadow-lg shadow-blue-600/20">
                {profile.name
                  ? profile.name.charAt(0).toUpperCase()
                  : 'U'}
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="truncate text-lg font-bold text-slate-900">
                  {profile.name || 'User'}
                </h3>

                <p className="mt-0.5 truncate text-sm text-slate-500">
                  {profile.email}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold ${
                      isAdmin
                        ? 'border border-violet-200 bg-violet-50 text-violet-700'
                        : 'border border-blue-200 bg-blue-50 text-blue-700'
                    }`}
                  >
                    {isAdmin
                      ? 'Administrator Account'
                      : 'Employee Account'}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {profile.role}
                  </span>
                </div>
              </div>

              <div className="hidden h-12 w-12 items-center justify-center rounded-2xl border border-white bg-white/80 shadow-sm sm:flex">
                <BadgeCheck className="h-6 w-6 text-blue-500" />
              </div>
            </div>
          </div>

          {/* ID and role */}
          <div className="mb-6">
            <p className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
              Account information
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-600">
                  {isAdmin ? 'Admin ID' : 'Employee ID'}
                </label>

                <input
                  value={profile.employeeId}
                  readOnly
                  className={`${inputClass} cursor-not-allowed bg-slate-50 font-medium text-slate-500`}
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-600">
                  Role
                </label>

                <input
                  value={profile.role}
                  readOnly
                  className={`${inputClass} cursor-not-allowed bg-slate-50 font-medium text-slate-500`}
                />
              </div>
            </div>
          </div>

          {/* Editable profile fields */}
          <div className="border-t border-slate-100 pt-6">
            <p className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
              Personal information
            </p>

            <div className="grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-600">
                  Full Name
                </label>

                <input
                  value={profile.name}
                  onChange={(e) =>
                    updateProfileField('name', e.target.value)
                  }
                  placeholder="Enter full name"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-600">
                  Email Address
                </label>

                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) =>
                    updateProfileField('email', e.target.value)
                  }
                  placeholder="Enter email"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-600">
                  Phone Number
                </label>

                <input
                  value={profile.phone}
                  onChange={(e) =>
                    updateProfileField('phone', e.target.value)
                  }
                  placeholder="Enter phone number"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-600">
                  Company Name
                </label>

                <input
                  value={profile.company}
                  onChange={(e) =>
                    updateProfileField('company', e.target.value)
                  }
                  placeholder="Enter company name"
                  className={inputClass}
                />
              </div>

              {!isAdmin && (
                <>
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                      Department
                    </label>

                    <input
                      value={profile.department}
                      onChange={(e) =>
                        updateProfileField(
                          'department',
                          e.target.value
                        )
                      }
                      placeholder="Enter department"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                      Designation
                    </label>

                    <input
                      value={profile.designation}
                      onChange={(e) =>
                        updateProfileField(
                          'designation',
                          e.target.value
                        )
                      }
                      placeholder="Enter designation"
                      className={inputClass}
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Save profile */}
          <div className="mt-7 flex justify-end border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={savingProfile}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/15 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-600/20 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {savingProfile ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Profile
                </>
              )}
            </button>
          </div>
        </div>
      </Card>

      {/* Account Security */}
      <Card>
        <div className="flex items-start gap-3 border-b border-slate-100 px-6 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
          </div>

          <div className="min-w-0 flex-1">
            <CardHeader
              title="Account Security"
              subtitle="Change your account password"
            />
          </div>
        </div>

        <div className="px-6 pb-6 pt-5">
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-500 shadow-sm">
              <LockKeyhole className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700">
                Password protection
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Choose a new password for your account.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-600">
                New Password
              </label>

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-600">
                Confirm New Password
              </label>

              <input
                type="password"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(e.target.value)
                }
                placeholder="Confirm new password"
                className={inputClass}
              />
            </div>
          </div>

          <div className="mt-7 flex justify-end border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={handleChangePassword}
              disabled={savingPassword}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {savingPassword ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                <>
                  <LockKeyhole className="h-4 w-4" />
                  Change Password
                </>
              )}
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}
