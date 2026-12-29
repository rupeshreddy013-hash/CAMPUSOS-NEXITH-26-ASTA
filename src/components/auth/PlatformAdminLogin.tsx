import React, { useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  formatAuthError,
  requestPasswordReset,
  signInEmail,
  signInWithGooglePopup,
  signOutUser,
  SUPER_ADMIN_EMAIL,
} from '../../lib/firebase';
import { isAuthorizedSuperAdminEmail } from '../../lib/tenantAuth';
import { CampusLogo } from '../shared/CampusBrand';

interface PlatformAdminLoginProps {
  onBackHome: () => void;
  onVerifiedSuperAdmin: (displayName: string, email: string) => void;
}

export function PlatformAdminLogin({
  onBackHome,
  onVerifiedSuperAdmin,
}: PlatformAdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleVerifiedUser = async (
    userEmail: string,
    displayName: string,
    emailVerified: boolean
  ) => {
    if (!isAuthorizedSuperAdminEmail(userEmail)) {
      await signOutUser();
      setError(
        'Access Denied. This login is restricted exclusively to provisioned CampusOS Platform Super Administrators.'
      );
      return;
    }
    if (!emailVerified) {
      await signOutUser();
      setError(
        'Email verification required. Verify your Platform Administrator email address before accessing /platform/admin.'
      );
      return;
    }
    onVerifiedSuperAdmin(displayName, userEmail);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const user = await signInEmail(email.trim(), password);
      await handleVerifiedUser(
        user.email || email.trim(),
        user.displayName || 'Platform Super Admin',
        user.emailVerified
      );
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const user = await signInWithGooglePopup();
      await handleVerifiedUser(
        user.email || '',
        user.displayName || 'Platform Super Admin',
        user.emailVerified
      );
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    const target = email.trim() || SUPER_ADMIN_EMAIL;
    setError('');
    setNotice('');
    try {
      await requestPasswordReset(target);
      setNotice(`Password reset instructions sent to ${target} if an account exists.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email.');
    }
  };

  return (
    <div className="min-h-screen bg-[#060914] text-slate-100 flex flex-col">
      {/* Minimal restricted header */}
      <header className="border-b border-white/10 bg-[#060914]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <CampusLogo subtitle />
          <button
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            CampusOS Home
          </button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-12">
        <div className="w-full max-w-md space-y-6 rounded-2xl border border-purple-500/30 bg-[#0E1326] p-7 shadow-2xl shadow-purple-950/50">
          <div className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-purple-400/35 bg-purple-500/15 text-purple-300">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div className="text-[11px] font-semibold tracking-widest text-purple-300 uppercase">
              /platform/admin/login
            </div>
            <h1 className="text-2xl font-bold text-white">Platform Super Admin</h1>
            <p className="text-xs leading-relaxed text-slate-400">
              Restricted operational console for CampusOS platform governance. Institutional member
              accounts cannot sign in here.
            </p>
          </div>

          <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-200 flex items-start gap-2">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>
              Platform Super Admins can access operational metadata only — student PII, attendance,
              marks, payroll, and grievances remain locked behind college-approved Support Access.
            </span>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/15 p-3 text-xs text-rose-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/15 p-3 text-xs text-emerald-200">
              {notice}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Verified Administrator Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@campusos.platform"
                className="w-full rounded-xl border border-white/15 bg-[#070B18] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                autoComplete="username"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">Password</label>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-[11px] font-medium text-purple-300 hover:text-purple-200"
                >
                  Forgot password?
                </button>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your Firebase password"
                className="w-full rounded-xl border border-white/15 bg-[#070B18] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#2563EB] py-2.5 text-sm font-semibold text-white shadow-lg shadow-purple-900/40 hover:brightness-110 disabled:opacity-50 transition"
            >
              <KeyRound className="h-4 w-4" />
              {loading ? 'Verifying identity...' : 'Sign In to Platform Console'}
            </button>
          </form>

          <div className="relative flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-[10px] uppercase tracking-widest text-slate-500">or</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50 transition"
          >
            Continue with Verified Google Account
          </button>

          <p className="text-center text-[11px] text-slate-500">
            Looking for your college ERP? Visit <code className="text-slate-300">/campus/your-slug/login</code>
          </p>
        </div>
      </main>
    </div>
  );
}
