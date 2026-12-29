import React, { useState } from 'react';
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Database,
  Download,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Menu,
  Moon,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sun,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  AuditLogRecord,
  AuthMode,
  CollegeSummary,
  CommonScreenId,
  SUPER_ADMIN_PAGES,
  SupportAccessRequest,
  SupportAccessScope,
  SupportTicket,
} from '../../types/campus';
import { WEBSITE_TEMPLATES } from '../../data/fullCampusData';
import { CampusLogo } from '../shared/CampusBrand';
import { CommonPortalViews } from '../shared/CommonPortalViews';
import { AiIntegrationCenter } from '../ai/AiIntegrationCenter';
import { CrossTenantProofLab } from '../security/CrossTenantProofLab';
import { SaasBillingSimulator } from '../simulators/PlatformSimulators';
import { SubscriptionManagerPanel } from '../subscription/SubscriptionManagerPanel';
import { resetAllSandboxData } from '../../lib/firestorePersistence';

interface SuperAdminPortalProps {
  authMode: AuthMode;
  userName: string;
  userEmail: string;
  isDark: boolean;
  colleges: CollegeSummary[];
  tickets: SupportTicket[];
  accessRequests: SupportAccessRequest[];
  auditLogs: AuditLogRecord[];
  onToggleTheme: () => void;
  onExitToHome: () => void;
  onSignOut?: () => void;
  showSandboxSwitcher?: boolean;
  onSwitchDemoRole: (role: 'principal' | 'admin' | 'faculty' | 'student') => void;
  onApproveCollege: (collegeId: string, status: 'active' | 'rejected' | 'suspended') => void;
  onOpenCollegeSite: (slug: string) => void;
  onCreateAccessRequest: (collegeId: string, scope: SupportAccessScope, reason: string) => void;
  onResolveTicket: (ticketId: string) => void;
  onRunProtectedSeed?: () => Promise<string>;
}

const REVENUE_DATA = [
  { month: 'Jul', mrr: 18 },
  { month: 'Aug', mrr: 26 },
  { month: 'Sep', mrr: 31 },
  { month: 'Oct', mrr: 44 },
  { month: 'Nov', mrr: 52 },
  { month: 'Dec', mrr: 65 },
];

export function SuperAdminPortal({
  authMode,
  userName,
  userEmail,
  isDark,
  colleges,
  tickets,
  accessRequests,
  auditLogs,
  onToggleTheme,
  onExitToHome,
  onSignOut,
  showSandboxSwitcher = false,
  onSwitchDemoRole,
  onApproveCollege,
  onOpenCollegeSite,
  onCreateAccessRequest,
  onResolveTicket,
  onRunProtectedSeed,
}: SuperAdminPortalProps) {
  const [activePage, setActivePage] = useState<string>('dashboard');
  const [commonView, setCommonView] = useState<CommonScreenId | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedCollegeId, setSelectedCollegeId] = useState<string>(colleges[0]?.collegeId || 'srec-demo');

  const [reqCollegeId, setReqCollegeId] = useState<string>(colleges.find((c) => c.status === 'active')?.collegeId || 'srec-demo');
  const [reqScope, setReqScope] = useState<SupportAccessScope>('attendance');
  const [reqReason, setReqReason] = useState('');
  const [seedFeedback, setSeedFeedback] = useState('');

  // Interactive Super Admin control states (local ₹0 Spark simulation)
  const [planOverrides, setPlanOverrides] = useState<Record<string, CollegeSummary['plan']>>({});
  const [moduleStates, setModuleStates] = useState<Record<string, boolean>>({
    website: true,
    erp: true,
    attendance: true,
    exams: true,
    admissions: true,
    library: true,
    hostel: true,
    transport: true,
    placements: true,
    ai: true,
  });
  const [opsToast, setOpsToast] = useState('');
  const [announcements, setAnnouncements] = useState<
    { id: string; title: string; audience: string; body: string; sentAt: string }[]
  >([
    {
      id: 'ann-1',
      title: 'Firebase Spark Free-Tier Guardrails Active',
      audience: 'All College Admins',
      body: 'Client-side CSV import and local AI fallback keep monthly platform spend at ₹0.',
      sentAt: 'Dec 24, 2026',
    },
    {
      id: 'ann-2',
      title: 'Support Access Policy Reminder',
      audience: 'All Principals',
      body: 'Platform support never sees private marks, payroll, or attendance without your 24h approval.',
      sentAt: 'Dec 20, 2026',
    },
  ]);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState('All College Admins');
  const [settingsState, setSettingsState] = useState({
    defaultPlan: 'trial',
    supportEmail: 'support@campusos.demo',
    maintenanceBanner: false,
    enforceEmailVerified: true,
  });

  const flashToast = (msg: string) => {
    setOpsToast(msg);
    setTimeout(() => setOpsToast(''), 3500);
  };

  const handleDownloadSnapshot = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      billingTier: 'Firebase Spark (₹0)',
      note: 'Operational metadata only (Zone B). Zero private student, faculty, marks, payroll, or finance records included.',
      colleges,
      tickets,
      auditLogs,
      accessRequestsCount: accessRequests.length,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campusos-ops-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashToast('Downloaded operational JSON metadata snapshot (Zone B only).');
  };

  const pendingColleges = colleges.filter((c) => c.status === 'pending');
  const activeColleges = colleges.filter((c) => c.status === 'active');
  const selectedCollege = colleges.find((c) => c.collegeId === selectedCollegeId) || colleges[0];

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reqReason.trim().length < 5) return;
    onCreateAccessRequest(reqCollegeId, reqScope, reqReason.trim());
    setReqReason('');
  };

  const handleSeed = async () => {
    if (!onRunProtectedSeed) return;
    setSeedFeedback('Running guarded seed...');
    const msg = await onRunProtectedSeed();
    setSeedFeedback(msg);
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[268px] flex-col border-r border-[var(--border-card)] bg-[var(--bg-surface)] transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-card)] px-4 py-4">
          <CampusLogo brandText="CampusOS" subtitle />
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-[var(--border-card)] px-4 py-2.5 text-[11px] font-bold uppercase tracking-wide text-[#D946EF]">
          Super Admin Portal (18 Pages)
        </div>

        <div className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
          {SUPER_ADMIN_PAGES.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setCommonView(null);
                setActivePage(p.id);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                !commonView && activePage === p.id
                  ? 'bg-[#7C3AED] text-white shadow'
                  : 'text-[var(--text-secondary)] hover:bg-[#7C3AED]/15 hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="truncate">{p.label}</span>
              {p.id === 'approvals' && pendingColleges.length > 0 && (
                <span className="rounded-md bg-[#F59E0B] px-1.5 py-0.5 text-[10px] font-bold text-black">
                  {pendingColleges.length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="border-t border-[var(--border-card)] p-3 space-y-1.5">
          {authMode === 'demo' && showSandboxSwitcher && (
            <div className="rounded-xl border border-[#A855F7]/35 bg-[#A855F7]/10 p-2.5 text-[10px]">
              <div className="font-bold text-[#C084FC]">Quick Role Switcher</div>
              <div className="mt-1.5 grid grid-cols-2 gap-1">
                {(['principal', 'admin', 'faculty', 'student'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => onSwitchDemoRole(r)}
                    className="rounded bg-black/25 px-1.5 py-1 capitalize text-white hover:bg-[#7C3AED]"
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}
          {onSignOut && (
            <button
              onClick={onSignOut}
              className="w-full rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 transition"
            >
              Sign Out
            </button>
          )}
          <button
            onClick={onExitToHome}
            className="campus-btn-secondary flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Exit to Public Site
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-card)] bg-[var(--bg-surface)]/80 px-5 py-3.5 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden">
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold">
                {commonView
                  ? commonView.replace('_', ' ').toUpperCase()
                  : SUPER_ADMIN_PAGES.find((p) => p.id === activePage)?.label}
              </h1>
              <p className="text-[11px] text-[var(--text-muted)]">
                Operational Metadata Only · Private College Data Denied by Rules
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCommonView('ai_assistant')}
              className="campus-btn-secondary rounded-xl px-3 py-1.5 text-xs font-semibold"
            >
              AI Assistant
            </button>
            <button
              onClick={onToggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-card)]"
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-6 space-y-6">
          {commonView ? (
            <CommonPortalViews
              screen={commonView}
              authMode={authMode}
              activeRole="super_admin"
              userName={userName}
              userEmail={userEmail}
              collegeId="platform-ops"
              collegeLabel="CampusOS Platform Ops"
              isDark={isDark}
              notices={[]}
              auditLogs={auditLogs}
              anonymizedMetrics={{
                studentCount: activeColleges.reduce((a, b) => a + b.studentCount, 0),
                facultyCount: activeColleges.reduce((a, b) => a + b.facultyCount, 0),
                attendanceAvg: 91,
                pendingApprovals: pendingColleges.length,
              }}
              onToggleTheme={onToggleTheme}
              onNavigateCommon={(scr) => setCommonView(scr)}
            />
          ) : (
            <>
              {/* Strict Privacy Boundary Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-xs">
                <div className="flex items-center gap-2 text-[#10B981]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>
                    <strong>Zero-Trust Boundary Active:</strong> Super Admin sees only registered college names, slugs, plans, verification status &amp; aggregate metrics. Private student, faculty, attendance, marks, payroll, admission, grievance &amp; financial records are <strong>denied</strong>.
                  </span>
                </div>
                <button
                  onClick={() => setActivePage('access_requests')}
                  className="font-semibold text-white underline"
                >
                  Support Access Requests
                </button>
              </div>

              {activePage === 'dashboard' && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { label: 'Active Colleges', value: activeColleges.length, note: 'Verified tenants' },
                      { label: 'Pending Approvals', value: pendingColleges.length, note: 'Awaiting review' },
                      { label: 'Total Students', value: activeColleges.reduce((a, b) => a + b.studentCount, 0), note: 'Aggregate count (no PII)' },
                      { label: 'Open Support Tickets', value: tickets.filter((t) => t.status !== 'resolved').length, note: 'Platform ops' },
                    ].map((kpi) => (
                      <div key={kpi.label} className="campus-card p-5">
                        <div className="text-xs text-[var(--text-muted)]">{kpi.label}</div>
                        <div className="font-mono-num mt-1.5 text-3xl font-extrabold text-[var(--text-primary)]">{kpi.value}</div>
                        <div className="mt-1 text-xs text-[#C084FC]">{kpi.note}</div>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-5 lg:grid-cols-12">
                    <div className="campus-card p-5 lg:col-span-7">
                      <h3 className="text-sm font-bold">Platform Onboarding Trend (Simulated MRR ₹k)</h3>
                      <div className="mt-3 h-56">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={REVENUE_DATA}>
                            <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
                            <Tooltip contentStyle={{ background: '#080d1c', border: '1px solid #7c3aed', borderRadius: 8 }} />
                            <Area type="monotone" dataKey="mrr" stroke="#A855F7" fill="#7C3AED" fillOpacity={0.3} />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="campus-card p-5 lg:col-span-5 space-y-3">
                      <h3 className="text-sm font-bold">Spark Free-Tier Guardrails</h3>
                      <div className="space-y-2 text-xs text-[var(--text-secondary)]">
                        <div className="flex justify-between rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                          <span>Firestore Billing Plan</span>
                          <strong className="text-[#10B981]">Spark (₹0)</strong>
                        </div>
                        <div className="flex justify-between rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                          <span>Cloud Functions / SMS OTP</span>
                          <strong className="text-[#F59E0B]">Deferred (Paid)</strong>
                        </div>
                        <div className="flex justify-between rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                          <span>Daily Read Allowance</span>
                          <strong className="font-mono-num">50,000 / day</strong>
                        </div>
                        <div className="flex justify-between rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                          <span>Daily Write Allowance</span>
                          <strong className="font-mono-num">20,000 / day</strong>
                        </div>
                      </div>
                      {authMode === 'real' && onRunProtectedSeed && (
                        <div className="pt-2">
                          <button
                            onClick={handleSeed}
                            className="campus-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold"
                          >
                            <Database className="h-3.5 w-3.5" /> Seed Initial College Records
                          </button>
                          {seedFeedback && <p className="mt-1.5 text-[11px] text-[#C084FC]">{seedFeedback}</p>}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {(activePage === 'colleges' || activePage === 'approvals') && (
                <div className="campus-card overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[var(--border-card)] text-xs text-[var(--text-muted)]">
                      <tr>
                        <th className="px-5 py-3.5">Institution</th>
                        <th className="px-5 py-3.5">Slug</th>
                        <th className="px-5 py-3.5">Plan</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-card)]">
                      {(activePage === 'approvals' ? pendingColleges : colleges).map((c) => (
                        <tr key={c.collegeId}>
                          <td className="px-5 py-3.5">
                            <div className="font-bold">{c.name}</div>
                            <div className="text-xs text-[var(--text-muted)]">{c.location}</div>
                          </td>
                          <td className="px-5 py-3.5 font-mono-num text-xs text-[#C084FC]">/campus/{c.slug}</td>
                          <td className="px-5 py-3.5 uppercase text-xs">{c.plan}</td>
                          <td className="px-5 py-3.5">
                            <span className={`font-semibold text-xs uppercase ${c.status === 'active' ? 'text-[#10B981]' : c.status === 'pending' ? 'text-[#F59E0B]' : 'text-[#EF4444]'}`}>
                              {c.status}
                            </span>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex justify-end gap-2">
                              {c.status === 'pending' && (
                                <>
                                  <button
                                    onClick={() => onApproveCollege(c.collegeId, 'active')}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#10B981]/20 px-3 py-1.5 text-xs font-bold text-[#10B981] hover:bg-[#10B981]/30"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                                  </button>
                                  <button
                                    onClick={() => onApproveCollege(c.collegeId, 'rejected')}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#EF4444]/20 px-3 py-1.5 text-xs font-bold text-[#EF4444]"
                                  >
                                    <XCircle className="h-3.5 w-3.5" /> Reject
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => {
                                  setSelectedCollegeId(c.collegeId);
                                  setActivePage('college_profile');
                                }}
                                className="campus-btn-secondary rounded-lg px-3 py-1.5 text-xs"
                              >
                                Profile
                              </button>
                              {c.status === 'active' && (
                                <button
                                  onClick={() => onOpenCollegeSite(c.slug)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#A855F7]/40 px-2.5 py-1.5 text-xs text-[#C084FC]"
                                >
                                  <Globe className="h-3 w-3" /> Site
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {activePage === 'approvals' && pendingColleges.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-5 py-8 text-center text-sm text-[var(--text-muted)]">
                            All college applications have been reviewed.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activePage === 'college_profile' && selectedCollege && (
                <div className="space-y-4">
                  <div className="campus-card p-6">
                    <h2 className="text-xl font-bold">{selectedCollege.name}</h2>
                    <p className="font-mono-num text-xs text-[#C084FC]">
                      Tenant ID: {selectedCollege.collegeId} · /campus/{selectedCollege.slug}
                    </p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
                      <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                        <div className="text-[var(--text-muted)]">Verification Status</div>
                        <div className="mt-1 font-bold uppercase text-[#10B981]">{selectedCollege.status}</div>
                      </div>
                      <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                        <div className="text-[var(--text-muted)]">Subscription Plan</div>
                        <div className="mt-1 font-bold uppercase">{selectedCollege.plan}</div>
                      </div>
                      <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                        <div className="text-[var(--text-muted)]">Aggregate Headcount</div>
                        <div className="mt-1 font-mono-num font-bold">{selectedCollege.studentCount} / {selectedCollege.facultyCount}</div>
                      </div>
                    </div>
                  </div>

                  {/* Demonstrates DENIED confidential records view */}
                  <div className="campus-card border-[#EF4444]/40 bg-[#EF4444]/5 p-6">
                    <div className="flex items-start gap-3">
                      <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
                      <div>
                        <h3 className="text-sm font-bold text-[#FCA5A5]">
                          Confidential College Data Restricted (Students, Marks, Attendance, Payroll, Finance)
                        </h3>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          Per Firestore Security Rules (`firestore.rules`), normal Super Admins cannot read private college subcollections without an active, time-bounded, revocable approval from the College Admin or Principal.
                        </p>
                        <button
                          onClick={() => {
                            setReqCollegeId(selectedCollege.collegeId);
                            setActivePage('access_requests');
                          }}
                          className="campus-btn-secondary mt-3 rounded-xl px-4 py-2 text-xs font-semibold"
                        >
                          Request Temporary College Approval →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activePage === 'access_requests' && (
                <div className="grid gap-5 lg:grid-cols-12">
                  <div className="campus-card p-5 lg:col-span-5">
                    <h3 className="flex items-center gap-2 text-sm font-bold">
                      <KeyRound className="h-4 w-4 text-[#F59E0B]" /> Request Temporary Support Access
                    </h3>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Super Admins cannot self-approve requests. Only the target college&apos;s Admin or Principal can approve or revoke.
                    </p>
                    <form onSubmit={handleRequestSubmit} className="mt-4 space-y-3">
                      <select
                        value={reqCollegeId}
                        onChange={(e) => setReqCollegeId(e.target.value)}
                        className="campus-input w-full px-3 py-2 text-xs"
                      >
                        {colleges.map((c) => (
                          <option key={c.collegeId} value={c.collegeId}>{c.name}</option>
                        ))}
                      </select>
                      <select
                        value={reqScope}
                        onChange={(e) => setReqScope(e.target.value as SupportAccessScope)}
                        className="campus-input w-full px-3 py-2 text-xs"
                      >
                        <option value="attendance">Attendance Scope (24h max)</option>
                        <option value="students">Students Scope (24h max)</option>
                        <option value="marks">Marks Scope (24h max)</option>
                        <option value="finance">Finance Scope (24h max)</option>
                        <option value="documents">Documents Scope (24h max)</option>
                      </select>
                      <textarea
                        required
                        rows={3}
                        value={reqReason}
                        onChange={(e) => setReqReason(e.target.value)}
                        placeholder="State specific troubleshooting ticket reason..."
                        className="campus-input w-full px-3 py-2 text-xs"
                      />
                      <button type="submit" className="campus-btn-primary w-full rounded-xl py-2.5 text-xs font-bold">
                        Submit Pending Request
                      </button>
                    </form>
                  </div>

                  <div className="campus-card p-5 lg:col-span-7 space-y-3">
                    <h3 className="text-sm font-bold">Active &amp; Pending Requests</h3>
                    {accessRequests.map((r) => (
                      <div key={r.requestId} className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-4 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold">{r.collegeName} · Scope: <span className="uppercase text-[#C084FC]">{r.scope}</span></span>
                          <span className={`font-bold uppercase ${r.status === 'approved' ? 'text-[#10B981]' : r.status === 'pending' ? 'text-[#F59E0B]' : 'text-[#EF4444]'}`}>
                            {r.status}
                          </span>
                        </div>
                        <p className="mt-1 text-[var(--text-secondary)]">{r.reason}</p>
                        <p className="mt-1 font-mono-num text-[10px] text-[var(--text-muted)]">
                          Expires: {new Date(r.expiresAt).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activePage === 'tickets' && (
                <div className="campus-card overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[var(--border-card)] text-xs text-[var(--text-muted)]">
                      <tr>
                        <th className="px-5 py-3">Ticket</th>
                        <th className="px-5 py-3">College</th>
                        <th className="px-5 py-3">Subject</th>
                        <th className="px-5 py-3">Priority</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-card)]">
                      {tickets.map((t) => (
                        <tr key={t.ticketId}>
                          <td className="px-5 py-3 font-mono-num text-xs">{t.ticketId}</td>
                          <td className="px-5 py-3 text-xs">{t.collegeName}</td>
                          <td className="px-5 py-3 text-xs font-medium">{t.subject}</td>
                          <td className="px-5 py-3 text-xs uppercase text-[#F59E0B]">{t.priority}</td>
                          <td className="px-5 py-3 text-xs uppercase">{t.status}</td>
                          <td className="px-5 py-3 text-right">
                            {t.status !== 'resolved' && (
                              <button
                                onClick={() => onResolveTicket(t.ticketId)}
                                className="rounded-lg bg-[#10B981]/20 px-3 py-1 text-xs font-semibold text-[#10B981]"
                              >
                                Resolve
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activePage === 'audit_logs' && (
                <div className="campus-card p-5 space-y-2">
                  <h3 className="text-sm font-bold mb-2">Immutable Platform Audit Logs</h3>
                  {auditLogs.map((l) => (
                    <div key={l.logId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface-elevated)] px-4 py-3 text-xs">
                      <span><strong>{l.actor}</strong> · {l.action}</span>
                      <span className="font-mono-num text-[var(--text-muted)]">{l.target}</span>
                    </div>
                  ))}
                </div>
              )}

              {activePage === 'revenue' && (
                <div className="campus-card p-5">
                  <h3 className="text-sm font-bold">Simulated SaaS Revenue Dashboard (₹k MRR — No live gateway)</h3>
                  <div className="mt-4 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={REVENUE_DATA}>
                        <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
                        <Tooltip contentStyle={{ background: '#080d1c', border: '1px solid #7c3aed', borderRadius: 8 }} />
                        <Bar dataKey="mrr" fill="#7C3AED" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {opsToast && (
                <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-4 py-2.5 text-xs font-semibold text-[#10B981]">
                  {opsToast}
                </div>
              )}

              {activePage === 'subscriptions' && (
                <div className="campus-card overflow-x-auto">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] p-5">
                    <div>
                      <h2 className="text-lg font-bold">Subscription Management (Simulated ₹0 Spark Billing)</h2>
                      <p className="text-xs text-[var(--text-muted)]">No payment gateway connected. Plan changes update demo metadata locally.</p>
                    </div>
                    <span className="rounded-lg bg-[#10B981]/15 px-3 py-1 text-xs font-bold text-[#10B981]">
                      ₹0 Active Cloud Cost
                    </span>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                      <tr>
                        <th className="px-5 py-3">Institution</th>
                        <th className="px-5 py-3">Plan Tier</th>
                        <th className="px-5 py-3">Monthly (Sim.)</th>
                        <th className="px-5 py-3">Renewal Date</th>
                        <th className="px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-card)]">
                      {colleges.map((c) => {
                        const activePlan = planOverrides[c.collegeId] || c.plan;
                        const fee = activePlan === 'enterprise' ? '₹12,999' : activePlan === 'standard' ? '₹4,999' : '₹0';
                        return (
                          <tr key={c.collegeId}>
                            <td className="px-5 py-3">
                              <div className="font-bold">{c.name}</div>
                              <div className="font-mono-num text-[var(--text-muted)]">/campus/{c.slug}</div>
                            </td>
                            <td className="px-5 py-3">
                              <select
                                value={activePlan}
                                onChange={(e) => {
                                  const next = e.target.value as CollegeSummary['plan'];
                                  setPlanOverrides((prev) => ({ ...prev, [c.collegeId]: next }));
                                  flashToast(`Updated simulated plan for ${c.name} to ${next.toUpperCase()}.`);
                                }}
                                className="campus-input px-2.5 py-1.5 text-xs uppercase"
                              >
                                <option value="trial">Trial (Spark ₹0)</option>
                                <option value="standard">Standard (Sim.)</option>
                                <option value="enterprise">Enterprise (P2)</option>
                              </select>
                            </td>
                            <td className="px-5 py-3 font-mono-num font-semibold">{fee}</td>
                            <td className="px-5 py-3 font-mono-num text-[var(--text-muted)]">Dec 31, 2027</td>
                            <td className="px-5 py-3 uppercase font-bold text-[#10B981]">{c.status}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <SubscriptionManagerPanel mode="super_admin" />
                  {colleges[0] && (
                    <div className="border-t border-[var(--border-card)] p-5">
                      <SaasBillingSimulator college={colleges[0]} />
                    </div>
                  )}
                </div>
              )}

              {activePage === 'templates' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold">Shared Website Templates ({WEBSITE_TEMPLATES.length})</h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        One shared 25-page website engine serves every college dynamically using theme tokens.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-5 md:grid-cols-3">
                    {WEBSITE_TEMPLATES.map((tpl) => (
                      <div key={tpl.id} className="campus-card-glow flex flex-col justify-between p-5">
                        <div>
                          <div
                            className="h-24 rounded-xl p-4 flex flex-col justify-between text-white"
                            style={{ background: `linear-gradient(135deg, ${tpl.primary}, ${tpl.secondary})` }}
                          >
                            <span className="font-mono-num text-[10px] uppercase opacity-90">{tpl.id}</span>
                            <span className="text-base font-extrabold">{tpl.name}</span>
                          </div>
                          <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">{tpl.desc}</p>
                          <div className="mt-3 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                            <span className="inline-block h-3.5 w-3.5 rounded-full" style={{ backgroundColor: tpl.primary }} />
                            <span className="font-mono-num">{tpl.primary}</span>
                            <span className="inline-block h-3.5 w-3.5 rounded-full" style={{ backgroundColor: tpl.secondary }} />
                            <span className="font-mono-num">{tpl.secondary}</span>
                            <span className="ml-auto font-semibold">{tpl.pages} Pages</span>
                          </div>
                        </div>
                        <button
                          onClick={() => onOpenCollegeSite('srec')}
                          className="campus-btn-secondary mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
                        >
                          <Globe className="h-3.5 w-3.5" /> Preview on /campus/srec
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activePage === 'modules' && (
                <div className="campus-card p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="flex items-center gap-2 text-lg font-bold">
                        <Layers className="h-5 w-5 text-[#A855F7]" /> Platform Module Registry
                      </h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        Enable or disable ERP and website modules across tenant onboarding catalogs (demo toggle).
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      { id: 'website', label: '25-Page Website Engine', tier: 'P0' },
                      { id: 'erp', label: 'Core ERP Portals', tier: 'P0' },
                      { id: 'attendance', label: 'Live Attendance Sync', tier: 'P0' },
                      { id: 'exams', label: 'Examinations & Marks', tier: 'P1' },
                      { id: 'admissions', label: 'Online Admissions Queue', tier: 'P0' },
                      { id: 'library', label: 'Library Catalog & Issue', tier: 'P1' },
                      { id: 'hostel', label: 'Hostel & Mess Menu', tier: 'P2' },
                      { id: 'transport', label: 'Transport Fleet Routes', tier: 'P2' },
                      { id: 'placements', label: 'Training & Placements', tier: 'P1' },
                      { id: 'ai', label: 'Gemini AI + Local Fallback', tier: 'P0' },
                    ].map((mod) => {
                      const on = moduleStates[mod.id];
                      return (
                        <button
                          key={mod.id}
                          onClick={() => {
                            setModuleStates((prev) => ({ ...prev, [mod.id]: !prev[mod.id] }));
                            flashToast(`${mod.label} ${on ? 'disabled' : 'enabled'} in platform catalog.`);
                          }}
                          className={`flex items-center justify-between rounded-xl border p-4 text-left text-xs transition-colors ${
                            on
                              ? 'border-[#10B981]/40 bg-[#10B981]/10'
                              : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)] opacity-75'
                          }`}
                        >
                          <div>
                            <div className="font-bold text-[var(--text-primary)]">{mod.label}</div>
                            <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">Priority: {mod.tier}</div>
                          </div>
                          <span className={`rounded-lg px-2.5 py-1 font-bold ${on ? 'bg-[#10B981] text-white' : 'bg-black/30 text-[var(--text-muted)]'}`}>
                            {on ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activePage === 'analytics' && (
                <div className="grid gap-5 lg:grid-cols-12">
                  <div className="campus-card p-5 lg:col-span-6">
                    <h3 className="text-sm font-bold">Tenants by Status (Aggregate Metadata Only)</h3>
                    <div className="mt-4 h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={[
                            { status: 'Active', count: activeColleges.length },
                            { status: 'Pending', count: pendingColleges.length },
                            { status: 'Suspended', count: colleges.filter((c) => c.status === 'suspended').length },
                          ]}
                        >
                          <XAxis dataKey="status" stroke="#64748b" fontSize={11} />
                          <Tooltip contentStyle={{ background: '#080d1c', border: '1px solid #7c3aed', borderRadius: 8 }} />
                          <Bar dataKey="count" fill="#2563EB" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="campus-card p-5 lg:col-span-6">
                    <h3 className="text-sm font-bold">Platform Onboarding Velocity (Simulated Colleges)</h3>
                    <div className="mt-4 h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={[
                            { month: 'Jul', tenants: 1 },
                            { month: 'Aug', tenants: 1 },
                            { month: 'Sep', tenants: 2 },
                            { month: 'Oct', tenants: 2 },
                            { month: 'Nov', tenants: 3 },
                            { month: 'Dec', tenants: colleges.length },
                          ]}
                        >
                          <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
                          <Tooltip contentStyle={{ background: '#080d1c', border: '1px solid #7c3aed', borderRadius: 8 }} />
                          <Area type="monotone" dataKey="tenants" stroke="#C084FC" fill="#7C3AED" fillOpacity={0.3} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {activePage === 'security' && (
                <div className="space-y-4">
                  <div className="campus-card p-6 space-y-3">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-5 w-5 text-[#10B981]" />
                      <h2 className="text-lg font-bold">Security Center &amp; 12 Firestore Rules Assertions</h2>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Automated Emulator assertions live in <span className="font-mono-num">tests/firestore.rules.test.ts</span> (requires <span className="font-mono-num">firebase-tools 15.39.0</span>, <strong>Java JDK 21+</strong>, and <strong>Node.js 20/22+</strong>). Status in this cloud build container: <strong>Not Executed</strong> (Java JDK 21 is not installed here). Run locally via <span className="font-mono-num">firebase emulators:exec --only firestore &quot;npx tsx tests/firestore.rules.test.ts&quot;</span>. Client rules govern client SDK traffic only; Admin/IAM credentials bypass client rules externally.
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2 text-xs pt-2">
                      {[
                        'Unauthenticated reads denied on private Zone C collections',
                        'Public site readable ONLY at published Zone A path',
                        'College A student cannot read College B records',
                        'Student A cannot read Student B attendance or marks',
                        'Normal Super Admin denied students, faculty & attendance',
                        'Normal Super Admin denied marks, payroll & finance',
                        'Normal Super Admin denied admissions & private grievances',
                        'Self-approval of Support Access Requests denied',
                        'Time-bound college approval unlocks scoped troubleshooting',
                        'Revoked Support Access Request denies access immediately',
                        'College signup forces status = pending (no self-activation)',
                        'Unverified email blocked from bootstrapped Super Admin',
                      ].map((check) => (
                        <div key={check} className="flex items-start gap-2 rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                          <span>{check}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <CrossTenantProofLab
                    authMode={authMode}
                    activeRole="super_admin"
                    sourceCollegeId="platform-ops"
                    sourceCollegeName="CampusOS Platform Super Admin"
                    targetCollegeId={activeColleges[0]?.collegeId || 'srec-demo'}
                  />
                </div>
              )}

              {activePage === 'ai_integration_center' && <AiIntegrationCenter authMode={authMode} />}

              {activePage === 'infrastructure' && (
                <div className="campus-card p-6 space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-lg font-bold">
                      <Activity className="h-5 w-5 text-[#38BDF8]" /> Infrastructure &amp; Spark Free-Tier Quotas
                    </h2>
                    <span className="rounded-lg bg-[#10B981]/15 px-3 py-1 text-xs font-bold text-[#10B981]">
                      ₹0 Monthly Target
                    </span>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {[
                      { label: 'Firestore Reads (Daily Cap: 50,000)', used: '1,420 est.', pct: 3, color: '#10B981' },
                      { label: 'Firestore Writes (Daily Cap: 20,000)', used: '285 est.', pct: 2, color: '#38BDF8' },
                      { label: 'Firestore Storage (Cap: 1 GiB)', used: '18 MB est.', pct: 2, color: '#A855F7' },
                      { label: 'Gemini AI Proxy Rate Limit', used: '12 req / min / UID', pct: 18, color: '#F59E0B' },
                    ].map((meter) => (
                      <div key={meter.label} className="rounded-xl bg-[var(--bg-surface-elevated)] p-4">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold">{meter.label}</span>
                          <span className="font-mono-num text-[var(--text-muted)]">{meter.used}</span>
                        </div>
                        <div className="mt-2.5 h-2 rounded-full bg-black/30 overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${meter.pct}%`, backgroundColor: meter.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activePage === 'backup' && (
                <div className="campus-card p-6 space-y-4">
                  <h2 className="flex items-center gap-2 text-lg font-bold">
                    <Database className="h-5 w-5 text-[#A855F7]" /> Backup &amp; Recovery (Spark-Compatible Export)
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Automated scheduled cloud backups require Firebase Blaze billing (deferred to P2). Use the button below to download a zero-cost JSON snapshot of operational Zone B metadata (zero private college PII).
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={handleDownloadSnapshot}
                      className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold"
                    >
                      <Download className="h-4 w-4" /> Download JSON Metadata Snapshot
                    </button>
                    {authMode === 'real' && onRunProtectedSeed && (
                      <button
                        onClick={handleSeed}
                        className="campus-btn-secondary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
                      >
                        <Database className="h-4 w-4" /> Seed Initial College Records
                      </button>
                    )}
                  </div>
                  {seedFeedback && <p className="text-xs text-[#C084FC]">{seedFeedback}</p>}
                </div>
              )}

              {activePage === 'notifications' && (
                <div className="grid gap-5 lg:grid-cols-12">
                  <div className="campus-card p-5 lg:col-span-5 space-y-3">
                    <h3 className="flex items-center gap-2 text-sm font-bold">
                      <Send className="h-4 w-4 text-[#A855F7]" /> Broadcast Platform Announcement
                    </h3>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!annTitle.trim() || !annBody.trim()) return;
                        setAnnouncements((prev) => [
                          {
                            id: `ann-${Date.now()}`,
                            title: annTitle.trim(),
                            audience: annAudience,
                            body: annBody.trim(),
                            sentAt: 'Just now',
                          },
                          ...prev,
                        ]);
                        setAnnTitle('');
                        setAnnBody('');
                        flashToast('Platform announcement queued.');
                      }}
                      className="space-y-3"
                    >
                      <input
                        required
                        value={annTitle}
                        onChange={(e) => setAnnTitle(e.target.value)}
                        placeholder="Announcement title"
                        className="campus-input w-full px-3 py-2 text-xs"
                      />
                      <select
                        value={annAudience}
                        onChange={(e) => setAnnAudience(e.target.value)}
                        className="campus-input w-full px-3 py-2 text-xs"
                      >
                        <option>All College Admins</option>
                        <option>All Principals</option>
                        <option>All Active Campuses</option>
                      </select>
                      <textarea
                        required
                        rows={3}
                        value={annBody}
                        onChange={(e) => setAnnBody(e.target.value)}
                        placeholder="Announcement details..."
                        className="campus-input w-full px-3 py-2 text-xs"
                      />
                      <button type="submit" className="campus-btn-primary w-full rounded-xl py-2.5 text-xs font-bold">
                        Send Broadcast
                      </button>
                    </form>
                  </div>
                  <div className="campus-card p-5 lg:col-span-7 space-y-3">
                    <h3 className="text-sm font-bold">Recent Platform Announcements ({announcements.length})</h3>
                    {announcements.map((a) => (
                      <div key={a.id} className="rounded-xl bg-[var(--bg-surface-elevated)] p-4 text-xs">
                        <div className="flex items-center justify-between font-bold">
                          <span>{a.title}</span>
                          <span className="font-mono-num text-[10px] text-[#C084FC]">{a.sentAt}</span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">Audience: {a.audience}</div>
                        <p className="mt-1.5 text-[var(--text-secondary)]">{a.body}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activePage === 'team' && (
                <div className="campus-card overflow-x-auto">
                  <div className="flex items-center gap-2 border-b border-[var(--border-card)] p-5">
                    <Users className="h-5 w-5 text-[#A855F7]" />
                    <h2 className="text-lg font-bold">Super Admin Team (RBAC Allowlist)</h2>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                      <tr>
                        <th className="px-5 py-3">Account</th>
                        <th className="px-5 py-3">Role</th>
                        <th className="px-5 py-3">Email Verification</th>
                        <th className="px-5 py-3">Zone C Access</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-card)]">
                      <tr>
                        <td className="px-5 py-3 font-mono-num font-bold">rupeshreddy013@gmail.com</td>
                        <td className="px-5 py-3">Bootstrapped Founder Ops</td>
                        <td className="px-5 py-3 text-[#10B981] font-semibold">Required (`email_verified == true`)</td>
                        <td className="px-5 py-3 text-[#F59E0B] font-semibold">Denied Without Approval</td>
                      </tr>
                      <tr>
                        <td className="px-5 py-3 font-mono-num">support-ops@campusos.in</td>
                        <td className="px-5 py-3">Support Analyst</td>
                        <td className="px-5 py-3 text-[var(--text-muted)]">Scoped Access</td>
                        <td className="px-5 py-3 text-[#F59E0B] font-semibold">Scoped Ticket Only</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {activePage === 'settings' && (
                <div className="campus-card p-6 space-y-4">
                  <h2 className="flex items-center gap-2 text-lg font-bold">
                    <Sliders className="h-5 w-5 text-[#A855F7]" /> Platform Settings
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2 text-xs">
                    <div>
                      <label className="mb-1 block font-semibold">Default Onboarding Plan</label>
                      <select
                        value={settingsState.defaultPlan}
                        onChange={(e) => setSettingsState({ ...settingsState, defaultPlan: e.target.value })}
                        className="campus-input w-full px-3 py-2 text-xs"
                      >
                        <option value="trial">Spark Trial (₹0)</option>
                        <option value="standard">Standard (Simulated)</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold">Platform Support Email</label>
                      <input
                        value={settingsState.supportEmail}
                        onChange={(e) => setSettingsState({ ...settingsState, supportEmail: e.target.value })}
                        className="campus-input w-full px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 pt-1 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsState.enforceEmailVerified}
                        onChange={(e) => setSettingsState({ ...settingsState, enforceEmailVerified: e.target.checked })}
                      />
                      Require verified email for Super Admin operations
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsState.maintenanceBanner}
                        onChange={(e) => setSettingsState({ ...settingsState, maintenanceBanner: e.target.checked })}
                      />
                      Show maintenance banner on public onboarding
                    </label>
                  </div>
                  <button
                    onClick={() => flashToast('Platform configuration preferences saved (local control plane).')}
                    className="campus-btn-primary rounded-xl px-5 py-2 text-xs font-bold"
                  >
                    Save Platform Settings
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
