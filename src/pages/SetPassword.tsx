
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export function SetPassword() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasRecoverySession, setHasRecoverySession] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Verify authenticated employee session.
  useEffect(() => {
    let mounted = true;

    const verifySession = async () => {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!mounted) return;

        const isEmployee =
          !!session?.user &&
          session.user.app_metadata?.role === 'employee' &&
          !!session.user.app_metadata?.employee_id;

        setHasRecoverySession(isEmployee);
      } catch (err) {
        console.error('Recovery session verification failed:', err);

        if (mounted) {
          setHasRecoverySession(false);
        }
      } finally {
        if (mounted) {
          setCheckingSession(false);
        }
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      if (event === 'SIGNED_OUT') {
        setHasRecoverySession(false);
        setCheckingSession(false);
        return;
      }

      if (
        event === 'PASSWORD_RECOVERY' ||
        event === 'SIGNED_IN' ||
        event === 'INITIAL_SESSION' ||
        event === 'TOKEN_REFRESHED'
      ) {
        const isEmployee =
          !!session?.user &&
          session.user.app_metadata?.role === 'employee' &&
          !!session.user.app_metadata?.employee_id;

        setHasRecoverySession(isEmployee);
        setCheckingSession(false);
      }
    });

    verifySession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const requirements = [
    {
      label: 'At least 8 characters',
      met: password.length >= 8,
    },
    {
      label: 'One uppercase letter',
      met: /[A-Z]/.test(password),
    },
    {
      label: 'One lowercase letter',
      met: /[a-z]/.test(password),
    },
    {
      label: 'One number',
      met: /[0-9]/.test(password),
    },
  ];

  const passwordStrength = requirements.filter(
    (item) => item.met,
  ).length;

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    setError('');

    if (!hasRecoverySession) {
      setError(
        'Your activation link is invalid or expired. Please request a new activation email.',
      );
      return;
    }

    if (passwordStrength !== 4) {
      setError('Please meet all password requirements.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      // Recheck the current Supabase session.
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      const isEmployee =
        !!session?.user &&
        session.user.app_metadata?.role === 'employee' &&
        !!session.user.app_metadata?.employee_id;

      if (!isEmployee) {
        throw new Error(
          'Your activation session is invalid or expired. Please request a new activation email.',
        );
      }

      // Update the employee's password.
      const { error: updateError } =
        await supabase.auth.updateUser({
          password,
        });

      if (updateError) throw updateError;

      setSuccess(true);
      setHasRecoverySession(false);

      // Sign out after successful password creation.
      const { error: signOutError } =
        await supabase.auth.signOut();

      if (signOutError) {
        console.error(
          'Sign out after activation failed:',
          signOutError,
        );
      }

      // Redirect to login.
      window.setTimeout(() => {
        window.location.href = '/';
      }, 2500);
    } catch (err) {
      console.error('Password activation error:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create your password. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const strengthLabel =
    passwordStrength === 0
      ? 'Enter a password'
      : passwordStrength <= 1
        ? 'Weak'
        : passwordStrength === 2
          ? 'Fair'
          : passwordStrength === 3
            ? 'Good'
            : 'Strong';

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-5">
        <div className="w-full max-w-sm rounded-3xl border border-slate-200/80 bg-white p-10 text-center shadow-[0_20px_60px_-25px_rgba(15,23,42,0.15)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50">
            <div className="h-7 w-7 animate-spin rounded-full border-[3px] border-blue-600/20 border-t-blue-600" />
          </div>

          <h2 className="mt-6 text-base font-semibold text-slate-900">
            Verifying your account
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Verifying your activation link...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc]">
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Brand panel */}
        <section className="relative flex min-h-[280px] flex-col justify-between overflow-hidden bg-[#101b35] px-7 py-8 text-white sm:px-12 lg:min-h-screen lg:w-[42%] lg:px-14 lg:py-12">
          <div className="pointer-events-none absolute -right-28 -top-28 h-96 w-96 rounded-full border border-white/[0.07]" />
          <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full border border-white/[0.06]" />
          <div className="pointer-events-none absolute -bottom-48 -left-24 h-[430px] w-[430px] rounded-full border border-white/[0.06]" />
          <div className="pointer-events-none absolute bottom-20 right-12 h-40 w-40 rounded-full bg-blue-500/[0.08] blur-3xl" />

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-gradient-to-br from-blue-500 to-indigo-600 text-xl font-bold shadow-lg shadow-blue-950/30">
                N
              </div>

              <div>
                <h1 className="text-lg font-bold tracking-tight">
                  Nexora
                </h1>

                <p className="mt-0.5 text-[11px] font-medium tracking-wide text-slate-400">
                  OFFICE AUTOMATION PLATFORM
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-12 max-w-md lg:mt-0">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-300/20 bg-blue-400/[0.09] px-3.5 py-2 text-xs font-medium text-blue-200">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
              Employee account activation
            </div>

            <h2 className="text-3xl font-semibold leading-[1.2] tracking-tight sm:text-4xl lg:text-[42px]">
              Your workspace.
              <br />
              Your next chapter.
              <br />
              <span className="text-blue-400">Starts here.</span>
            </h2>

            <p className="mt-6 max-w-sm text-sm leading-7 text-slate-400">
              Your Nexora account is ready. Create a secure password
              to access your workspace and get started.
            </p>

            <div className="mt-9 hidden items-center gap-3 sm:flex">
              <div className="flex -space-x-2">
                <div className="h-8 w-8 rounded-full border-2 border-[#101b35] bg-blue-500" />
                <div className="h-8 w-8 rounded-full border-2 border-[#101b35] bg-indigo-400" />
                <div className="h-8 w-8 rounded-full border-2 border-[#101b35] bg-sky-300" />
              </div>

              <p className="text-xs text-slate-400">
                A smarter way to work together
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-10 hidden text-xs text-slate-500 lg:block">
            © 2026 Nexora. All rights reserved.
          </div>
        </section>

        {/* Password form panel */}
        <section className="flex flex-1 items-center justify-center px-5 py-12 sm:px-10 lg:px-14">
          <div className="w-full max-w-[440px]">
            {!success ? (
              <>
                <div className="mb-8">
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-600">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      className="h-6 w-6"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <rect x="4" y="10" width="16" height="11" rx="2" />
                      <path
                        d="M8 10V7a4 4 0 0 1 8 0v3"
                        strokeLinecap="round"
                      />
                      <path d="M12 14v3" strokeLinecap="round" />
                    </svg>
                  </div>

                  <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600">
                    Account setup
                  </p>

                  <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                    Create your password
                  </h2>

                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    Set a password for your account to complete activation.
                  </p>
                </div>

                {!hasRecoverySession && (
                  <div className="mb-6 rounded-2xl border border-amber-200/80 bg-amber-50/80 p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          className="h-5 w-5"
                          stroke="currentColor"
                          strokeWidth="1.8"
                        >
                          <path
                            d="M12 9v4m0 4h.01M10.3 3.8 2.9 17a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3l-7.4-13.2a2 2 0 0 0-3.4 0Z"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-amber-900">
                          Activation link unavailable
                        </p>

                        <p className="mt-1 text-xs leading-5 text-amber-800">
                          This activation link may have expired or already been
                          used. Please contact your administrator for a new link.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* New password */}
                  <div>
                    <label
                      htmlFor="new-password"
                      className="mb-2 block text-sm font-semibold text-slate-700"
                    >
                      New password
                    </label>

                    <div className="group relative">
                      <input
                        id="new-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="new-password"
                        disabled={!hasRecoverySession || loading}
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 pr-16 text-sm text-slate-900 shadow-sm shadow-slate-100/70 outline-none transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-50"
                      />

                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 transition-colors hover:text-blue-600"
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>

                  {/* Password strength */}
                  <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-100/60">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">
                        Password strength
                      </span>

                      <span
                        className={`text-xs font-bold ${
                          passwordStrength >= 3
                            ? 'text-green-600'
                            : passwordStrength >= 2
                              ? 'text-amber-600'
                              : 'text-slate-400'
                        }`}
                      >
                        {strengthLabel}
                      </span>
                    </div>

                    <div className="flex gap-2">
                      {[1, 2, 3, 4].map((segment) => (
                        <div
                          key={segment}
                          className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                            passwordStrength >= segment
                              ? passwordStrength <= 1
                                ? 'bg-red-400'
                                : passwordStrength === 2
                                  ? 'bg-amber-400'
                                  : passwordStrength === 3
                                    ? 'bg-blue-500'
                                    : 'bg-green-500'
                              : 'bg-slate-100'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Password requirements */}
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-bold text-slate-700">
                        Password requirements
                      </p>

                      <span className="text-[10px] font-medium text-slate-400">
                        {passwordStrength}/4 completed
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {requirements.map((requirement) => (
                        <div
                          key={requirement.label}
                          className="flex items-center gap-2.5"
                        >
                          <span
                            className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-[10px] font-bold transition-colors ${
                              requirement.met
                                ? 'bg-green-100 text-green-700'
                                : 'bg-slate-200 text-slate-400'
                            }`}
                          >
                            {requirement.met ? '✓' : '·'}
                          </span>

                          <span
                            className={`text-xs transition-colors ${
                              requirement.met
                                ? 'font-medium text-green-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {requirement.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Confirm password */}
                  <div>
                    <label
                      htmlFor="confirm-password"
                      className="mb-2 block text-sm font-semibold text-slate-700"
                    >
                      Confirm password
                    </label>

                    <div className="relative">
                      <input
                        id="confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your password"
                        autoComplete="new-password"
                        disabled={!hasRecoverySession || loading}
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 pr-16 text-sm text-slate-900 shadow-sm shadow-slate-100/70 outline-none transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-50"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowConfirmPassword((prev) => !prev)
                        }
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 transition-colors hover:text-blue-600"
                      >
                        {showConfirmPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>

                    {confirmPassword.length > 0 && (
                      <p
                        className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${
                          password === confirmPassword
                            ? 'text-green-600'
                            : 'text-red-500'
                        }`}
                      >
                        <span>
                          {password === confirmPassword ? '✓' : '•'}
                        </span>

                        {password === confirmPassword
                          ? 'Passwords match'
                          : 'Passwords do not match'}
                      </p>
                    )}
                  </div>

                  {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 font-bold">!</span>
                        <p className="leading-5">{error}</p>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={
                      loading ||
                      !hasRecoverySession ||
                      passwordStrength !== 4 ||
                      password !== confirmPassword
                    }
                    className="flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-blue-600/25 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
                  >
                    {loading ? (
                      <>
                        <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Activating account...
                      </>
                    ) : (
                      <>
                        Activate account

                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          className="ml-2 h-4 w-4"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path
                            d="M5 12h14m-6-6 6 6-6 6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </>
                    )}
                  </button>

                  <p className="text-center text-xs leading-5 text-slate-400">
                    By activating your account, you can securely access
                    your company workspace.
                  </p>
                </form>
              </>
            ) : (
              <div className="rounded-3xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-[0_20px_60px_-25px_rgba(15,23,42,0.12)] sm:px-10">
                <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-green-50 text-green-600 ring-8 ring-green-50/60">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="h-9 w-9"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      d="M5 12.5l4.5 4L19 7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div className="mb-3 inline-flex rounded-full bg-green-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-green-700">
                  Successfully completed
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  Account activated
                </h2>

                <p className="mt-3 text-sm leading-6 text-slate-500">
                  Your password has been created successfully. You can
                  now sign in to Nexora.
                </p>

                <div className="mt-7 flex items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50/80 px-4 py-3.5 text-sm font-medium text-green-700">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" />
                  Redirecting you to the login page...
                </div>
              </div>
            )}

            <div className="mt-9 border-t border-slate-200 pt-5 text-center">
              <p className="text-xs text-slate-400">
                Need help? Contact your company administrator.
              </p>

              <p className="mt-2 text-[10px] font-medium tracking-wide text-slate-300">
                POWERED BY NEXORA
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
