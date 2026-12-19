
import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import {
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  UserRound,
  ArrowRight,
  LockKeyhole,
  Workflow,
  CheckCircle2,
} from 'lucide-react';

type LoginRole = 'admin' | 'employee';

export function Login({ onLogin }: { onLogin: () => void }) {
  const [role, setRole] = useState<LoginRole>('admin');
  const [email, setEmail] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const switchRole = (nextRole: LoginRole) => {
    if (nextRole === role) return;

    setRole(nextRole);
    setError('');
    setNotice('');
    setPassword('');
  };

  // Send a Supabase password-recovery email for the administrator account.
  const handleForgotPassword = async () => {
    if (loading) return;

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError('Enter your administrator email address first.');
      setNotice('');
      return;
    }

    setError('');
    setNotice('');
    setLoading(true);

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail,
        { redirectTo: `${window.location.origin}/set-password` },
      );

      if (resetError) throw resetError;

      setNotice(
        'If this account can receive password recovery emails, a reset link has been sent. Check your inbox and spam folder.',
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to send the password reset email.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (loading) return;

    setError('');
    setNotice('');
    setLoading(true);

    try {
      // ================= EMPLOYEE LOGIN =================
      if (role === 'employee') {
        const API_URL =
          import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

        console.log('[EMPLOYEE LOGIN] Request started');

        const response = await fetch(`${API_URL}/employee-login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            employeeId: employeeId.trim().toUpperCase(),
            password,
          }),
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          console.error('[EMPLOYEE LOGIN FAILED]', {
            status: response.status,
            errorCode: result.errorCode || null,
            failedStep: result.failedStep || null,
            message: result.message,
          });

          throw new Error(
            result.message || 'Employee login failed. Check your credentials.',
          );
        }

        if (
          !result.session?.access_token ||
          !result.session?.refresh_token
        ) {
          throw new Error('Employee session was not returned by the server.');
        }

        console.log('[EMPLOYEE LOGIN] API authentication successful');

        const { data: sessionData, error: sessionError } =
          await supabase.auth.setSession({
            access_token: result.session.access_token,
            refresh_token: result.session.refresh_token,
          });

        if (sessionError) {
          console.error('[EMPLOYEE LOGIN FAILED: SESSION_SETUP]', {
            message: sessionError.message,
            status: sessionError.status,
            code: sessionError.code,
          });

          throw sessionError;
        }

        if (!sessionData.session) {
          throw new Error('Employee Supabase session was not created.');
        }

        console.log('[EMPLOYEE LOGIN SUCCESS]', {
          employeeId: result.employee?.employee_id,
          email: result.employee?.email,
        });

        onLogin();
        return;
      }

      // ================= ADMIN LOGIN =================

      const normalizedEmail = email.trim().toLowerCase();

      if (!normalizedEmail || !password) {
        throw new Error('Please enter your admin email and password.');
      }

      console.log('[ADMIN LOGIN] Authentication started:', {
        email: normalizedEmail,
      });

      const { data, error: authError } =
        await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

      // Step 1: Check Supabase authentication
      if (authError) {
        console.error('[ADMIN LOGIN FAILED: AUTH_FAILED]', {
          message: authError.message,
          status: authError.status,
          code: authError.code,
          email: normalizedEmail,
        });

        if (authError.code === 'invalid_credentials') {
          throw new Error(
            'Invalid admin email or password. Supabase rejected the credentials.',
          );
        }

        throw new Error(authError.message);
      }

      console.log('[ADMIN LOGIN] Step 1 SUCCESS');

      // Step 2: Verify user and session
      if (!data.user || !data.session) {
        console.error('[ADMIN LOGIN FAILED: NO_SESSION]', {
          hasUser: Boolean(data.user),
          hasSession: Boolean(data.session),
        });

        throw new Error('Admin authentication session was not created.');
      }

      console.log('[ADMIN LOGIN] Step 2 SUCCESS');

      // Step 3: Verify admin email
      if (
        data.user.email?.trim().toLowerCase() !== normalizedEmail
      ) {
        console.error('[ADMIN LOGIN FAILED: EMAIL_MISMATCH]', {
          expectedEmail: normalizedEmail,
          actualEmail: data.user.email || null,
        });

        await supabase.auth.signOut();

        throw new Error('Authenticated email does not match admin email.');
      }

      console.log('[ADMIN LOGIN] Step 3 SUCCESS');

      // Step 4: Verify admin role
      const userRole = data.user.app_metadata?.role;

      if (userRole !== 'admin') {
        console.error('[ADMIN LOGIN FAILED: ROLE_MISMATCH]', {
          expectedRole: 'admin',
          actualRole: userRole || null,
          userId: data.user.id,
        });

        await supabase.auth.signOut();

        throw new Error(
          'This account does not have administrator access.',
        );
      }

      console.log('[ADMIN LOGIN] Step 4 SUCCESS');

      console.log('[ADMIN LOGIN SUCCESS]', {
        email: data.user.email,
        userId: data.user.id,
        role: userRole,
      });

      onLogin();
    } catch (err) {
      console.error(
        `[${role.toUpperCase()} LOGIN ERROR]`,
        err instanceof Error ? err.message : err,
      );

      setError(
        err instanceof Error
          ? err.message
          : 'Login failed. Please check your credentials.',
      );
    } finally {
      setLoading(false);
    }
  };

  const isEmployee = role === 'employee';

  return (
    <div className="min-h-screen overflow-hidden bg-[#f5f7fc]">
      <div className="relative min-h-screen w-full overflow-hidden">

        {/* BRAND PANEL */}
        <div
          className={`absolute inset-y-0 left-0 z-10 hidden w-1/2 overflow-hidden bg-[#153fae] text-white transition-transform duration-700 ease-in-out md:block ${
            isEmployee ? 'translate-x-full' : 'translate-x-0'
          }`}
        >
          <div className="relative flex h-full flex-col justify-between overflow-hidden p-10 lg:p-14 xl:p-16">
            <div className="pointer-events-none absolute -right-40 -top-40 h-[560px] w-[560px] rounded-full border border-white/[0.08]" />
            <div className="pointer-events-none absolute -right-24 -top-24 h-[390px] w-[390px] rounded-full border border-white/[0.08]" />
            <div className="pointer-events-none absolute -bottom-48 -left-40 h-[580px] w-[580px] rounded-full bg-white/[0.035]" />
            <div className="pointer-events-none absolute bottom-20 right-20 h-40 w-40 rounded-full bg-blue-400/[0.08] blur-3xl" />

            <div className="relative z-10 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white text-[#153fae] shadow-lg shadow-blue-950/10">
                <Workflow className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">Nexora</h1>
                <p className="mt-0.5 text-xs tracking-wide text-blue-100/70">
                  Office Automation Platform
                </p>
              </div>
            </div>

            <div className="relative z-10 my-12 max-w-xl">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-2 text-[10px] font-semibold tracking-[0.16em] text-blue-100">
                <span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.6)]" />
                SMARTER WORKSPACE MANAGEMENT
              </div>

              <h2 className="text-4xl font-semibold leading-[1.2] tracking-tight lg:text-5xl xl:text-[56px]">
                {isEmployee ? (
                  <>
                    Your work.
                    <br />
                    <span className="text-blue-200">One workspace.</span>
                  </>
                ) : (
                  <>
                    Manage work.
                    <br />
                    <span className="text-blue-200">
                      Move business forward.
                    </span>
                  </>
                )}
              </h2>

              <p className="mt-6 max-w-md text-sm leading-7 text-blue-100/75 lg:text-base">
                {isEmployee
                  ? 'Submit requests, follow updates and stay connected with your company operations in one place.'
                  : 'Control requests, approvals, workflows and your team operations through one centralized workspace.'}
              </p>

              <div className="mt-10 space-y-5">
                {(isEmployee
                  ? [
                      'Submit company requests',
                      'Track request progress',
                      'Stay updated on decisions',
                    ]
                  : [
                      'Centralized request management',
                      'Workflow automation',
                      'Team operations and approvals',
                    ]
                ).map((feature) => (
                  <div key={feature} className="flex items-center gap-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10">
                      <CheckCircle2 className="h-4 w-4 text-blue-200" />
                    </div>
                    <span className="text-sm text-blue-50/90">{feature}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-blue-100/50">
              <span>© 2026 Nexora</span>
              <span>Secure company workspace</span>
            </div>
          </div>
        </div>

        {/* LOGIN PANEL */}
        <div
          className={`absolute inset-y-0 left-0 z-20 flex w-full items-center justify-center overflow-y-auto bg-white px-6 py-10 transition-transform duration-700 ease-in-out md:w-1/2 md:px-10 lg:px-14 xl:px-20 ${
            isEmployee ? 'md:translate-x-0' : 'md:translate-x-full'
          }`}
        >
          <div className="w-full max-w-[420px]">

            {/* MOBILE BRAND */}
            <div className="mb-9 flex items-center gap-3 md:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1749c8] text-white shadow-md shadow-blue-900/15">
                <Workflow className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  Nexora
                </h1>
                <p className="text-xs text-slate-500">
                  Office Automation Platform
                </p>
              </div>
            </div>

            {/* HEADING */}
            <div className="mb-8">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#2457d6]">
                <span className="h-px w-6 bg-[#2457d6]" />
                Welcome back
              </div>

              <h2 className="text-[30px] font-semibold tracking-tight text-[#172033]">
                Sign in to continue
              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                Access your Nexora workspace securely.
              </p>
            </div>

            {/* ROLE SELECTOR */}
            <div className="mb-7 grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 bg-[#f6f8fc] p-1.5">
              <button
                type="button"
                onClick={() => switchRole('admin')}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold transition-all duration-300 ${
                  role === 'admin'
                    ? 'bg-white text-[#1749c8] shadow-[0_2px_8px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/70'
                    : 'text-slate-500 hover:bg-white/70 hover:text-slate-800'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Admin
              </button>

              <button
                type="button"
                onClick={() => switchRole('employee')}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold transition-all duration-300 ${
                  role === 'employee'
                    ? 'bg-white text-[#1749c8] shadow-[0_2px_8px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/70'
                    : 'text-slate-500 hover:bg-white/70 hover:text-slate-800'
                }`}
              >
                <UserRound className="h-4 w-4" />
                Employee
              </button>
            </div>

            {/* PORTAL INFO */}
            <div className="mb-7 flex items-start gap-3 rounded-2xl border border-blue-100 bg-[#f5f8ff] p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#2457d6] shadow-sm ring-1 ring-blue-100">
                {isEmployee ? (
                  <UserRound className="h-5 w-5" />
                ) : (
                  <ShieldCheck className="h-5 w-5" />
                )}
              </div>

              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-800">
                  {isEmployee ? 'Employee portal' : 'Administrator portal'}
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  {isEmployee
                    ? 'Use your company-issued Employee ID to sign in.'
                    : 'Sign in using your administrator account credentials.'}
                </p>
              </div>
            </div>

            {/* LOGIN FORM */}
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label
                  htmlFor={isEmployee ? 'employeeId' : 'email'}
                  className="mb-2 block text-[13px] font-semibold text-slate-700"
                >
                  {isEmployee ? 'Employee ID' : 'Email Address'}
                </label>

                <input
                  id={isEmployee ? 'employeeId' : 'email'}
                  type={isEmployee ? 'text' : 'email'}
                  autoComplete={isEmployee ? 'username' : 'email'}
                  required
                  value={isEmployee ? employeeId : email}
                  onChange={(e) =>
                    isEmployee
                      ? setEmployeeId(e.target.value)
                      : setEmail(e.target.value)
                  }
                  placeholder={
                    isEmployee ? 'e.g. EMP-1001' : 'admin@company.com'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-800 outline-none transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:border-[#2457d6] focus:ring-4 focus:ring-[#2457d6]/10"
                />
              </div>

              {/* PASSWORD */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-[13px] font-semibold text-slate-700"
                >
                  Password
                </label>

                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 pr-12 text-sm text-slate-800 outline-none transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:border-[#2457d6] focus:ring-4 focus:ring-[#2457d6]/10"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* ADMIN PASSWORD RECOVERY */}
              {!isEmployee && (
                <div className="-mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={loading}
                    className="text-sm font-semibold text-[#2457d6] transition hover:text-[#1946bd] hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loading ? 'Please wait...' : 'Forgot Password?'}
                  </button>
                </div>
              )}

              {/* SUCCESS NOTICE */}
              {notice && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-5 text-emerald-700"
                >
                  {notice}
                </div>
              )}

              {/* ERROR */}
              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-5 text-red-600">
                  <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-red-500" />
                  <span>{error}</span>
                </div>
              )}

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={loading}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#2457d6] px-4 py-3.5 text-sm font-semibold text-white shadow-[0_5px_14px_rgba(36,87,214,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1946bd] hover:shadow-[0_8px_20px_rgba(36,87,214,0.24)] focus:outline-none focus:ring-4 focus:ring-[#2457d6]/20 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in as {isEmployee ? 'Employee' : 'Admin'}
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>

            {/* FOOTER */}
            <div className="mt-8 border-t border-slate-100 pt-5">
              <div className="flex items-start gap-2.5">
                <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <p className="text-xs leading-5 text-slate-500">
                  Secure access for authorized company members only.
                  {isEmployee &&
                    ' Your Employee ID and password are provided by your company.'}
                </p>
              </div>

              <p className="mt-6 text-center text-xs text-slate-400">
                © 2026 Nexora · All rights reserved
              </p>
            </div>
          </div>
        </div>

        {/* BOTTOM STRIP */}
        <div className="absolute bottom-0 left-0 z-0 hidden h-1 w-full bg-[#1749c8] md:block" />
      </div>
    </div>
  );
}
