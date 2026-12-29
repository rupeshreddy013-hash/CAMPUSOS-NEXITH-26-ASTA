import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Calculator,
  ClipboardCheck,
  GraduationCap,
  Home,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import {
  CollegeSiteConfig,
  CollegeSummary,
  InvitationRecord,
  PORTAL_ROLES,
  PortalRole,
} from '../../types/campus';
import {
  formatAuthError,
  registerEmail,
  requestPasswordReset,
  signInEmail,
  signInWithGooglePopup,
  signOutUser,
} from '../../lib/firebase';
import {
  findAuthorizedAssignmentByEmail,
  getAssignmentsByCollegeSlug,
  verifyInstitutionalMembership,
} from '../../lib/tenantAuth';
import { buildCollegeLoginPath } from '../../lib/routing';

interface CollegeRoleLoginProps {
  college: CollegeSummary;
  site: CollegeSiteConfig | null;
  selectedRole: PortalRole | null;
  invitations: InvitationRecord[];
  onBackToSite: (slug: string) => void;
  onSelectRoleLogin: (slug: string, role: PortalRole | null) => void;
  onAuthenticated: (params: {
    collegeId: string;
    slug: string;
    role: PortalRole;
    displayName: string;
    email: string;
  }) => void;
  onQuickEnterPortal?: (collegeId: string, role: PortalRole) => void;
}

const ROLE_VISUALS: Record<
  PortalRole,
  { icon: React.FC<{ className?: string }>; badge: string; accent: string }
> = {
  super_admin: { icon: ShieldCheck, badge: 'Platform', accent: '#7C3AED' },
  management: { icon: Building2, badge: 'Executive Board', accent: '#A855F7' },
  principal: { icon: Award, badge: 'Institutional Head', accent: '#8B5CF6' },
  vice_principal: { icon: Award, badge: 'Academic Leadership', accent: '#A78BFA' },
  admin: { icon: ShieldCheck, badge: 'Tenant Operations', accent: '#2563EB' },
  hod: { icon: Users, badge: 'Department Lead', accent: '#6366F1' },
  faculty: { icon: BookOpen, badge: 'Academic Staff', accent: '#0EA5E9' },
  student: { icon: GraduationCap, badge: 'Learner Workspace', accent: '#10B981' },
  parent: { icon: UserCheck, badge: 'Guardian Access', accent: '#14B8A6' },
  accountant: { icon: Calculator, badge: 'Finance & Fees', accent: '#F59E0B' },
  librarian: { icon: BookOpen, badge: 'Library Ops', accent: '#EC4899' },
  hostel_warden: { icon: Home, badge: 'Hostel Ops', accent: '#F97316' },
  transport_manager: { icon: Bus, badge: 'Fleet & Routes', accent: '#3B82F6' },
  placement_officer: { icon: Briefcase, badge: 'Career Cell', accent: '#22C55E' },
  admission_officer: { icon: UserCheck, badge: 'Admissions Office', accent: '#06B6D4' },
  exam_controller: { icon: ClipboardCheck, badge: 'Examinations', accent: '#EAB308' },
  hr_manager: { icon: Users, badge: 'Human Resources', accent: '#FB7185' },
  staff: { icon: Wrench, badge: 'Admin Support', accent: '#64748B' },
  alumni: { icon: GraduationCap, badge: 'Alumni Network', accent: '#D946EF' },
};

export function CollegeRoleLogin({
  college,
  site,
  selectedRole,
  invitations,
  onBackToSite,
  onSelectRoleLogin,
  onAuthenticated,
  onQuickEnterPortal,
}: CollegeRoleLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authModeAction, setAuthModeAction] = useState<'signin' | 'activate'>('signin');
  const [showAllAccounts, setShowAllAccounts] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [mismatchHint, setMismatchHint] = useState<{ slug: string; role: PortalRole } | null>(null);

  const primaryColor = site?.primaryColor || college.primaryColor || '#7C3AED';
  const secondaryColor = site?.secondaryColor || '#2563EB';
  const logoInitials = site?.logoInitials || college.slug.slice(0, 2).toUpperCase();
  const roleMeta = selectedRole ? PORTAL_ROLES.find((r) => r.id === selectedRole) || null : null;
  const visual = selectedRole ? ROLE_VISUALS[selectedRole] : null;
  const RoleIcon = visual?.icon || ShieldCheck;

  const collegeAssignments = getAssignmentsByCollegeSlug(college.slug);
  const matchingAssignments = selectedRole
    ? collegeAssignments.filter((item) => item.role === selectedRole)
    : collegeAssignments;
  const visibleAssignments =
    showAllAccounts || selectedRole ? matchingAssignments : matchingAssignments.slice(0, 4);

  const verifyAndEnter = async (uid: string, userEmail: string, fallbackName: string) => {
    const check = await verifyInstitutionalMembership({
      uid,
      email: userEmail,
      targetCollegeId: college.collegeId,
      targetSlug: college.slug,
      requestedRole: selectedRole,
      invitations,
    });

    if (!check.allowed || !check.role) {
      await signOutUser();
      setError(check.errorMessage || 'Access denied for this portal.');
      if (check.suggestedSlug && check.suggestedRole) {
        setMismatchHint({ slug: check.suggestedSlug, role: check.suggestedRole });
      }
      return;
    }

    onAuthenticated({
      collegeId: check.collegeId || college.collegeId,
      slug: check.slug || college.slug,
      role: check.role,
      displayName: check.displayName || fallbackName,
      email: userEmail,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setNotice('');
    setMismatchHint(null);
    const trimmedEmail = email.trim().toLowerCase();

    try {
      if (authModeAction === 'activate') {
        // Only allow first-time account creation for pre-authorized emails or invited users
        const hasAuthorized = Boolean(findAuthorizedAssignmentByEmail(trimmedEmail));
        const hasInvite = invitations.some(
          (i) =>
            i.collegeId === college.collegeId &&
            i.email.trim().toLowerCase() === trimmedEmail &&
            i.status !== 'revoked'
        );
        if (!hasAuthorized && !hasInvite) {
          setError(
            'Self-registration is disabled for institutional portals. Ask your College Administrator for an invitation.'
          );
          setLoading(false);
          return;
        }
        const user = await registerEmail(trimmedEmail, password);
        await verifyAndEnter(
          user.uid,
          user.email || trimmedEmail,
          user.displayName || trimmedEmail.split('@')[0]
        );
      } else {
        const user = await signInEmail(trimmedEmail, password);
        await verifyAndEnter(
          user.uid,
          user.email || trimmedEmail,
          user.displayName || trimmedEmail.split('@')[0]
        );
      }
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
    setMismatchHint(null);
    try {
      const user = await signInWithGooglePopup();
      await verifyAndEnter(
        user.uid,
        user.email || '',
        user.displayName || user.email?.split('@')[0] || 'Member'
      );
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError('Enter your institutional email address first.');
      return;
    }
    setError('');
    try {
      await requestPasswordReset(email.trim());
      setNotice(`Password reset link sent to ${email.trim()} if an account exists.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  return (
    <div className="min-h-screen bg-[#080D1C] text-slate-100 flex flex-col">
      {/* Independent College-Branded Top Bar (No CampusOS marketing nav or tenant switcher) */}
      <header
        className="border-b border-white/10 bg-[#0A1022]/95 backdrop-blur-md"
        style={{ borderBottomColor: `${primaryColor}40` }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white shadow-lg"
              style={{ background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})` }}
            >
              {logoInitials}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white sm:text-base">
                {college.name}
              </div>
              <div className="truncate text-[11px] text-slate-400">
                {site?.affiliation || college.affiliation || college.location}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedRole && (
              <button
                onClick={() => onSelectRoleLogin(college.slug, null)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
              >
                All Portals
              </button>
            )}
            <button
              onClick={() => onBackToSite(college.slug)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              College Website
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-5 py-10">
        <div className="mx-auto grid w-full max-w-4xl gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left institutional branding panel */}
          <div className="space-y-5 lg:col-span-6">
            <div
              className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold text-white"
              style={{
                borderColor: `${visual?.accent || primaryColor}60`,
                backgroundColor: `${visual?.accent || primaryColor}22`,
              }}
            >
              <RoleIcon className="h-4 w-4" />
              {selectedRole ? roleMeta?.label : 'Unified CampusOS Login'}
            </div>

            <h1 className="text-3xl font-bold leading-tight text-white sm:text-4xl">
              {college.name}
              <span className="mt-1 block text-xl font-medium text-slate-300">
                {selectedRole
                  ? `${roleMeta?.shortLabel} Sign-In Portal`
                  : 'One Login for Every Campus Member'}
              </span>
            </h1>

            <p className="text-sm leading-relaxed text-slate-400">
              {selectedRole
                ? roleMeta?.description
                : 'Sign in once with your institutional email or Google account. CampusOS automatically verifies your membership, identifies your assigned role (Admin, Principal, HOD, Faculty, Student, Parent, or Staff), and redirects you to your isolated portal.'}
            </p>

            <div className="space-y-2 rounded-xl border border-white/10 bg-[#0F1529] p-4 text-xs text-slate-300">
              <div className="flex items-center gap-2 font-semibold text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Zero-Trust Automatic Role Routing
              </div>
              <p className="leading-relaxed text-slate-400">
                Route:{' '}
                <code className="text-slate-200">
                  {buildCollegeLoginPath(college.slug, selectedRole)}
                </code>
                . Permissions are never selected on the frontend—only verified active memberships
                for <strong className="text-slate-200">{college.name}</strong> grant access.
              </p>
            </div>
          </div>

          {/* Right authentication form */}
          <div
            className="space-y-5 rounded-2xl border bg-[#0E1326] p-6 shadow-2xl sm:p-7 lg:col-span-6"
            style={{ borderColor: `${primaryColor}45` }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {authModeAction === 'signin'
                    ? selectedRole
                      ? `${roleMeta?.shortLabel} Login`
                      : 'CampusOS Login'
                    : 'First-Time Account Activation'}
                </h2>
                <p className="text-xs text-slate-400">
                  Secured by Firebase Authentication
                </p>
              </div>
              <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                {college.slug}
              </span>
            </div>

            {visibleAssignments.length > 0 && (
              <div className="rounded-xl border border-purple-400/25 bg-purple-500/10 p-3 text-[11px] text-purple-100 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-purple-200">
                    {selectedRole
                      ? `Authorized ${roleMeta?.shortLabel || selectedRole} Account`
                      : `Institutional Accounts (${collegeAssignments.length})`}
                  </div>
                  {!selectedRole && collegeAssignments.length > 4 && (
                    <button
                      type="button"
                      onClick={() => setShowAllAccounts((prev) => !prev)}
                      className="text-[10px] font-semibold text-purple-300 hover:text-white underline"
                    >
                      {showAllAccounts ? 'Show less' : `View all ${collegeAssignments.length}`}
                    </button>
                  )}
                </div>

                <div className={`space-y-1.5 ${showAllAccounts ? 'max-h-48 overflow-y-auto pr-1' : ''}`}>
                  {visibleAssignments.map((acct) => {
                    const roleLabel =
                      PORTAL_ROLES.find((r) => r.id === acct.role)?.shortLabel || acct.role;
                    return (
                      <div
                        key={acct.email}
                        className="flex items-center justify-between gap-2 rounded-lg border border-purple-400/20 bg-black/25 px-2.5 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setEmail(acct.email);
                            setError('');
                          }}
                          className="min-w-0 flex-1 text-left hover:text-white"
                          title="Click to fill email"
                        >
                          <div className="truncate font-semibold text-purple-100">
                            {roleLabel} · {acct.displayName}
                          </div>
                          <div className="truncate font-mono text-[10px] text-purple-200/80">
                            {acct.email}
                          </div>
                        </button>
                        {onQuickEnterPortal && (
                          <button
                            type="button"
                            onClick={() => onQuickEnterPortal(college.collegeId, acct.role)}
                            className="shrink-0 rounded-md border border-purple-400/40 bg-purple-600/35 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-purple-500/60 transition"
                          >
                            Open Portal
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {error && (
              <div className="space-y-2 rounded-xl border border-rose-500/35 bg-rose-500/15 p-3 text-xs text-rose-200">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  <span>{error}</span>
                </div>
                {mismatchHint && (
                  <button
                    type="button"
                    onClick={() => onSelectRoleLogin(mismatchHint.slug, mismatchHint.role)}
                    className="mt-1 inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                  >
                    Go to {buildCollegeLoginPath(mismatchHint.slug, mismatchHint.role)} →
                  </button>
                )}
              </div>
            )}

            {notice && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/15 p-3 text-xs text-emerald-200">
                {notice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Institutional Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={`you@${college.slug}.edu`}
                  className="w-full rounded-xl border border-white/15 bg-[#070B18] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                  autoComplete="username"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">Password</label>
                  {authModeAction === 'signin' && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-[11px] font-medium text-purple-300 hover:text-purple-200"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    authModeAction === 'signin'
                      ? 'Enter your password'
                      : 'Set password (min. 6 characters)'
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#070B18] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                  autoComplete={authModeAction === 'signin' ? 'current-password' : 'new-password'}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
                style={{
                  background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
                }}
              >
                <KeyRound className="h-4 w-4" />
                {loading
                  ? 'Identifying role & verifying...'
                  : authModeAction === 'signin'
                    ? selectedRole
                      ? `Sign In as ${roleMeta?.shortLabel}`
                      : 'Sign In to My Portal'
                    : 'Activate & Sign In'}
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
              className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10 disabled:opacity-50"
            >
              Continue with Google
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px] text-slate-400">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setAuthModeAction((m) => (m === 'signin' ? 'activate' : 'signin'));
                }}
                className="font-medium text-purple-300 hover:text-purple-200"
              >
                {authModeAction === 'signin'
                  ? 'First-time authorized account? Activate'
                  : 'Already activated? Back to Sign In'}
              </button>
              {selectedRole && (
                <button
                  type="button"
                  onClick={() => onSelectRoleLogin(college.slug, null)}
                  className="hover:text-white"
                >
                  Use Unified Login
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
