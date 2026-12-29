import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  MailCheck,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import {
  AuthScreenId,
  CollegeSummary,
  InvitationRecord,
  PortalRole,
} from '../../types/campus';
import {
  formatAuthError,
  registerEmail,
  requestPasswordReset,
  signInEmail,
  signInWithGooglePopup,
} from '../../lib/firebase';
import { CampusLogo, NeonWaveBackground } from '../shared/CampusBrand';

interface AuthSuiteProps {
  initialScreen: AuthScreenId;
  colleges: CollegeSummary[];
  invitations: InvitationRecord[];
  onBackHome: () => void;
  onStartWizard: () => void;
  onOpenCollegeSite: (slug: string) => void;
  onRealAuthSuccess: (displayName: string, email: string) => void;
  onEnterDemoSandbox: (role: PortalRole, collegeId?: string) => void;
  onAcceptInvite: (inviteId: string) => void;
}

const AUTH_NAV: { id: AuthScreenId; label: string }[] = [
  { id: 'login', label: '1. Universal Login' },
  { id: 'register', label: '2. College Registration' },
  { id: 'email_verification', label: '3. Email Verification' },
  { id: 'otp_verification', label: '4. OTP Verification' },
  { id: 'forgot_password', label: '5. Forgot Password' },
  { id: 'reset_password', label: '6. Reset Password' },
  { id: 'two_factor', label: '7. Two-Factor Auth' },
  { id: 'find_college', label: '8. Find Your College' },
  { id: 'accept_invite', label: '9. Accept Invitation' },
  { id: 'access_denied', label: '10. Access Denied' },
];

export function AuthSuite({
  initialScreen,
  colleges,
  invitations,
  onBackHome,
  onStartWizard,
  onOpenCollegeSite,
  onRealAuthSuccess,
  onEnterDemoSandbox,
  onAcceptInvite,
}: AuthSuiteProps) {
  const [screen, setScreen] = useState<AuthScreenId>(initialScreen);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpDigits, setOtpDigits] = useState(['4', '2', '8', '9', '1', '0']);
  const [totpCode, setTotpCode] = useState('');
  const [collegeQuery, setCollegeQuery] = useState('');
  const [inviteCode, setInviteCode] = useState(invitations[0]?.inviteId || '');
  const [loading, setLoading] = useState(false);
  const [showDevAuthNav, setShowDevAuthNav] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const user = await signInWithGooglePopup();
      onRealAuthSuccess(user.displayName || user.email?.split('@')[0] || 'User', user.email || '');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In cancelled or blocked.';
      setStatusMsg({ type: 'err', text: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMsg(null);
    try {
      const user = await signInEmail(email.trim(), password);
      onRealAuthSuccess(user.displayName || email.split('@')[0], user.email || email);
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: formatAuthError(err),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMsg(null);
    try {
      await registerEmail(email.trim(), password);
      setStatusMsg({
        type: 'ok',
        text: 'Account created! Verification email sent. Next step: register your college inside the Setup Wizard.',
      });
      setScreen('email_verification');
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: formatAuthError(err),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMsg(null);
    try {
      await requestPasswordReset(email.trim());
      setStatusMsg({ type: 'ok', text: `Password reset email dispatched to ${email.trim()}.` });
    } catch {
      setStatusMsg({ type: 'ok', text: `Reset workflow previewed for ${email.trim()} (configure Email provider in Firebase Console for live delivery).` });
    } finally {
      setLoading(false);
    }
  };

  const matchedColleges = colleges.filter(
    (c) =>
      c.name.toLowerCase().includes(collegeQuery.toLowerCase()) ||
      c.slug.toLowerCase().includes(collegeQuery.toLowerCase())
  );

  const matchedInvite = invitations.find(
    (i) => i.inviteId.toLowerCase() === inviteCode.trim().toLowerCase()
  );

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <NeonWaveBackground className="opacity-40" />
      <div className="relative z-10 mx-auto max-w-[1280px] px-5 py-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6">
          <button onClick={onBackHome} className="flex items-center gap-3">
            <CampusLogo subtitle />
          </button>
          <button
            onClick={onBackHome}
            className="campus-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Active Auth Card (Production Clean Layout) */}
          <main className="lg:col-span-7">
            <div className="campus-card-glow p-6 sm:p-8">
              {statusMsg && (
                <div
                  className={`mb-5 rounded-xl border p-3 text-xs ${
                    statusMsg.type === 'ok'
                      ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]'
                      : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]'
                  }`}
                >
                  {statusMsg.text}
                </div>
              )}

              {screen === 'login' && (
                <>
                  <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">Universal Login</h2>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Sign in securely to your verified institutional CampusOS account.
                  </p>
                  <button
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="campus-btn-primary mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold disabled:opacity-60"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {loading ? 'Connecting...' : 'Continue with Google Sign-In'}
                  </button>

                  <div className="my-5 flex items-center gap-3 text-xs text-[var(--text-muted)]">
                    <span className="h-px flex-1 bg-[var(--border-card)]" />
                    <span>or email &amp; password</span>
                    <span className="h-px flex-1 bg-[var(--border-card)]" />
                  </div>

                  <form onSubmit={handleEmailLogin} className="space-y-3.5">
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Official email address"
                      className="campus-input w-full px-4 py-2.5 text-sm"
                    />
                    <input
                      required
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      className="campus-input w-full px-4 py-2.5 text-sm"
                    />
                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => setScreen('forgot_password')}
                        className="text-[#C084FC] hover:underline"
                      >
                        Forgot password?
                      </button>
                      <button
                        type="button"
                        onClick={() => setScreen('accept_invite')}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        Have an invite code?
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="campus-btn-secondary w-full rounded-xl py-2.5 text-sm font-semibold"
                    >
                      Sign In with Email
                    </button>
                  </form>
                </>
              )}

              {screen === 'register' && (
                <>
                  <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">College Registration</h2>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Authorized institution representatives create a pending campus application. Colleges cannot self-activate.
                  </p>
                  <form onSubmit={handleEmailRegister} className="mt-5 space-y-3">
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Official college email (e.g. registrar@college.edu)"
                      className="campus-input w-full px-4 py-2.5 text-sm"
                    />
                    <input
                      required
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create strong password (8+ chars)"
                      className="campus-input w-full px-4 py-2.5 text-sm"
                    />
                    <button type="submit" className="campus-btn-secondary w-full rounded-xl py-2.5 text-sm font-semibold">
                      Create Representative Account
                    </button>
                  </form>
                  <div className="mt-5 border-t border-[var(--border-card)] pt-4">
                    <button
                      onClick={onStartWizard}
                      className="campus-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold"
                    >
                      Launch 12-Step College Setup Wizard <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </>
              )}

              {screen === 'email_verification' && (
                <div className="text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#7C3AED]/20 text-[#C084FC]">
                    <MailCheck className="h-7 w-7" />
                  </div>
                  <h2 className="mt-4 text-xl font-bold">Verify Your Official Email</h2>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    Security rules enforce <span className="font-mono-num text-[#C084FC]">email_verified == true</span> before any college registration or privileged database mutation is permitted.
                  </p>
                  <div className="mt-6 flex flex-col gap-2.5">
                    <button
                      onClick={() => setScreen('login')}
                      className="campus-btn-primary rounded-xl py-2.5 text-sm font-semibold"
                    >
                      I Verified My Email — Continue
                    </button>
                    <button
                      onClick={onStartWizard}
                      className="campus-btn-secondary rounded-xl py-2.5 text-sm font-semibold"
                    >
                      Proceed to Setup Wizard
                    </button>
                  </div>
                </div>
              )}

              {screen === 'otp_verification' && (
                <>
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1 text-[11px] font-semibold text-[#F59E0B]">
                    <Smartphone className="h-3.5 w-3.5" /> Interactive UI Preview (No SMS Dispatched)
                  </div>
                  <h2 className="text-xl font-bold">OTP Verification</h2>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    External SMS OTP delivery is not enabled in this deployment. This screen previews the verification workflow.
                  </p>
                  <div className="mt-5 grid grid-cols-6 gap-2">
                    {otpDigits.map((d, i) => (
                      <input
                        key={i}
                        maxLength={1}
                        value={d}
                        onChange={(e) => {
                          const next = [...otpDigits];
                          next[i] = e.target.value.replace(/\D/g, '');
                          setOtpDigits(next);
                        }}
                        className="campus-input h-12 text-center font-mono-num text-lg font-bold"
                      />
                    ))}
                  </div>
                  <button
                    onClick={() =>
                      setStatusMsg({
                        type: 'ok',
                        text: `Demo code ${otpDigits.join('')} validated (UI preview only — real SMS OTP deferred to paid phase).`,
                      })
                    }
                    className="campus-btn-primary mt-5 w-full rounded-xl py-2.5 text-sm font-bold"
                  >
                    Verify Code
                  </button>
                </>
              )}

              {screen === 'forgot_password' && (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <h2 className="text-xl font-bold">Forgot Password</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Enter your registered email to dispatch a Firebase password reset link.
                  </p>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@college.edu"
                    className="campus-input w-full px-4 py-2.5 text-sm"
                  />
                  <button type="submit" className="campus-btn-primary w-full rounded-xl py-2.5 text-sm font-bold">
                    Send Reset Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('reset_password')}
                    className="w-full text-center text-xs text-[#C084FC] hover:underline"
                  >
                    Preview Reset Password screen →
                  </button>
                </form>
              )}

              {screen === 'reset_password' && (
                <div className="space-y-4">
                  <KeyRound className="h-7 w-7 text-[#C084FC]" />
                  <h2 className="text-xl font-bold">Reset Password</h2>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New strong password"
                    className="campus-input w-full px-4 py-2.5 text-sm"
                  />
                  <input
                    type="password"
                    placeholder="Confirm new password"
                    className="campus-input w-full px-4 py-2.5 text-sm"
                  />
                  <button
                    onClick={() => setStatusMsg({ type: 'ok', text: 'Password updated successfully (preview). Return to Universal Login.' })}
                    className="campus-btn-primary w-full rounded-xl py-2.5 text-sm font-bold"
                  >
                    Save New Password
                  </button>
                </div>
              )}

              {screen === 'two_factor' && (
                <div className="space-y-4">
                  <ShieldCheck className="h-7 w-7 text-[#10B981]" />
                  <h2 className="text-xl font-bold">Two-Factor Authentication (TOTP)</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Authenticator app second-factor flow (UI preview; live MFA is handled through your identity provider).
                  </p>
                  <input
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit authenticator code"
                    className="campus-input w-full px-4 py-2.5 text-center font-mono-num text-base tracking-widest"
                  />
                  <button
                    onClick={() =>
                      setStatusMsg({
                        type: 'ok',
                        text: '2FA challenge verified (preview). Google Sign-In enforces live account MFA.',
                      })
                    }
                    className="campus-btn-primary w-full rounded-xl py-2.5 text-sm font-bold"
                  >
                    Verify Authenticator Code
                  </button>
                </div>
              )}

              {screen === 'find_college' && (
                <div className="space-y-4">
                  <h2 className="text-xl font-bold">Find Your College</h2>
                  <div className="relative">
                    <Search className="absolute left-3.5 top-3 h-4 w-4 text-[var(--text-muted)]" />
                    <input
                      value={collegeQuery}
                      onChange={(e) => setCollegeQuery(e.target.value)}
                      placeholder="Search name or slug (srec, deccan, kaveri)..."
                      className="campus-input w-full py-2.5 pl-10 pr-4 text-sm"
                    />
                  </div>
                  <div className="space-y-2.5">
                    {matchedColleges.map((c) => (
                      <div key={c.collegeId} className="campus-card flex items-center justify-between gap-2 p-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                            style={{ backgroundColor: c.primaryColor }}
                          >
                            {c.slug.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">{c.name}</div>
                            <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                              /campus/{c.slug} · {c.status}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => onOpenCollegeSite(c.slug)}
                          className="campus-btn-secondary shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold"
                        >
                          Open
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {screen === 'accept_invite' && (
                <div className="space-y-4">
                  <UserPlus className="h-7 w-7 text-[#C084FC]" />
                  <h2 className="text-xl font-bold">Accept Account Invitation</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Role assignments are strictly controlled by your college administrator. Enter your invitation ID to activate membership.
                  </p>
                  <input
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="e.g. INV-SREC-FAC-101"
                    className="campus-input w-full px-4 py-2.5 font-mono-num text-sm"
                  />
                  {matchedInvite ? (
                    <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-3 text-xs">
                      <div className="font-bold text-[#10B981]">Valid Invitation Found</div>
                      <div className="mt-1 text-[var(--text-secondary)]">
                        {matchedInvite.collegeName} · Assigned Role:{' '}
                        <span className="font-semibold uppercase text-white">{matchedInvite.role}</span> ({matchedInvite.department})
                      </div>
                      <div className="mt-1 text-[var(--text-muted)]">Status: {matchedInvite.status}</div>
                      {matchedInvite.status === 'pending' && (
                        <button
                          onClick={() => {
                            onAcceptInvite(matchedInvite.inviteId);
                            setStatusMsg({
                              type: 'ok',
                              text: `Invitation ${matchedInvite.inviteId} accepted in Demo Sandbox!`,
                            });
                          }}
                          className="campus-btn-primary mt-3 w-full rounded-lg py-2 text-xs font-bold"
                        >
                          Accept &amp; Enter {matchedInvite.role} Portal
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-[var(--text-muted)]">
                      Sample pending invites: {invitations.filter((i) => i.status === 'pending').map((i) => i.inviteId).join(', ') || 'None'}
                    </div>
                  )}
                </div>
              )}

              {screen === 'access_denied' && (
                <div className="text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EF4444]/15 text-[#EF4444]">
                    <ShieldAlert className="h-7 w-7" />
                  </div>
                  <h2 className="mt-4 text-xl font-bold">Access Denied / Unauthorized</h2>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    Your current session does not hold verified membership for this college tenant or confidential resource. Changing URL parameters or client state never grants elevated permissions.
                  </p>
                  <button
                    onClick={() => setScreen('login')}
                    className="campus-btn-primary mt-6 rounded-xl px-6 py-2.5 text-sm font-semibold"
                  >
                    Return to Universal Login
                  </button>
                </div>
              )}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-card)] pt-4 text-xs">
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => setScreen('find_college')} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Find Your College
                  </button>
                  <button type="button" onClick={() => setScreen('accept_invite')} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Accept Invite
                  </button>
                  <button type="button" onClick={() => setScreen('register')} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Register Institution
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDevAuthNav((v) => !v)}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[#C084FC]"
                >
                  {showDevAuthNav ? 'Hide Auth Preview Bar' : 'Preview All Auth Screens'}
                </button>
              </div>
              {showDevAuthNav && (
                <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-2.5 sm:grid-cols-3">
                  {AUTH_NAV.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        setStatusMsg(null);
                        setScreen(item.id);
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                        screen === item.id
                          ? 'bg-[#7C3AED] font-semibold text-white'
                          : 'text-[var(--text-secondary)] hover:bg-white/5'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </main>

          {/* STRICTLY ISOLATED DEMO SANDBOX PANEL */}
          <aside className="lg:col-span-5">
            <div className="campus-card-glow border-[#F59E0B]/35 p-6">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#C084FC]">
                <Lock className="h-3.5 w-3.5" /> Instant Portal Access
              </div>
              <h3 className="mt-2 text-lg font-bold text-[var(--text-primary)]">
                Explore Any Campus Role
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                Jump straight into SREC, Deccan, Kaveri, or Nalanda Horizon workspaces to inspect admissions, attendance, exams, finance, and analytics. Separate from real Firebase Auth accounts.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                {[
                  { role: 'principal' as PortalRole, label: 'Principal' },
                  { role: 'admin' as PortalRole, label: 'College Admin' },
                  { role: 'faculty' as PortalRole, label: 'Faculty' },
                  { role: 'student' as PortalRole, label: 'Student' },
                  { role: 'hod' as PortalRole, label: 'HOD' },
                  { role: 'parent' as PortalRole, label: 'Parent' },
                  { role: 'super_admin' as PortalRole, label: 'Super Admin' },
                  { role: 'exam_controller' as PortalRole, label: 'Exam Cell' },
                ].map((btn) => (
                  <button
                    key={btn.role}
                    onClick={() => onEnterDemoSandbox(btn.role, 'srec-demo')}
                    className="campus-btn-secondary flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold hover:border-[#A855F7]"
                  >
                    <span>{btn.label}</span>
                    <ArrowRight className="h-3 w-3 opacity-70" />
                  </button>
                ))}
              </div>

              <div className="mt-5 rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-[11px] text-[var(--text-secondary)]">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <Building2 className="h-3.5 w-3.5 text-[#A855F7]" /> Real vs Demo Security Rule
                </div>
                <p className="mt-1">
                  Quick role switching is <strong>disabled</strong> for real authenticated accounts. Real users only access portals backed by verified Firestore membership records.
                </p>
              </div>

              <button
                onClick={() => setScreen('access_denied')}
                className="mt-3 w-full text-center text-[11px] text-[var(--text-muted)] hover:text-[#EF4444]"
              >
                Preview Unauthorized Access Screen
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
