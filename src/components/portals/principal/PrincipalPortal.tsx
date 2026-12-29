import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  Building2,
  Bus,
  Calendar,
  CalendarCheck,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  DollarSign,
  FileText,
  GraduationCap,
  HelpCircle,
  History,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  AdmissionRecord,
  AttendanceRecord,
  AuditLogRecord,
  AuthMode,
  CollegeSummary,
  CommonScreenId,
  FacultyRecord,
  GrievanceRecord,
  NoticeRecord,
  PORTAL_ROLES,
  PortalRole,
  StudentRecord,
  SupportAccessRequest,
} from '../../../types/campus';
import {
  ACADEMIC_TREND_SERIES,
  buildPrincipalDataset,
  PrincipalDataset,
} from '../../../data/principalRichData';
import { CAMPUS_ASSETS } from '../../../data/demoSeed';
import { CampusLogo, ResilientImage } from '../../shared/CampusBrand';
import { CommonPortalViews } from '../../shared/CommonPortalViews';
import { AcademicModules } from './AcademicModules';
import { OperationsAndGovernanceModules } from './OperationsAndGovernanceModules';
import { ChartCard, DetailDrawer, KpiCard, StatusBadge } from './PrincipalPrimitives';
import { resetAllSandboxData } from '../../../lib/firestorePersistence';
import { OperationalModules } from '../OperationalModules';
import { MAX_MODE_COMMON_TOOLS, MAX_MODE_ROLE_SCREENS } from '../../../lib/erpModulesStore';

type PrincipalPageId =
  | 'Dashboard'
  | 'Campus Intelligence'
  | 'Students'
  | 'Faculty'
  | 'Academics'
  | 'Attendance'
  | 'Examinations'
  | 'Finance'
  | 'Library'
  | 'Hostel'
  | 'Transport'
  | 'Placements'
  | 'Alumni'
  | 'Grievances'
  | 'Analytics'
  | 'Approvals'
  | 'Privacy Center'
  | 'Settings';

interface NavGroup {
  id: string;
  label: string;
  items: { id: PrincipalPageId | CommonScreenId; kind: 'page' | 'common'; label: string; icon: React.FC<{ className?: string }> }[];
}

const SIDEBAR_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'OVERVIEW',
    items: [
      { id: 'Dashboard', kind: 'page', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'Campus Intelligence', kind: 'page', label: 'Campus Intelligence', icon: Brain },
    ],
  },
  {
    id: 'academics',
    label: 'ACADEMIC MANAGEMENT',
    items: [
      { id: 'Students', kind: 'page', label: 'Students', icon: Users },
      { id: 'Faculty', kind: 'page', label: 'Faculty', icon: GraduationCap },
      { id: 'Academics', kind: 'page', label: 'Academics', icon: BookOpen },
      { id: 'Attendance', kind: 'page', label: 'Attendance', icon: CalendarCheck },
      { id: 'Examinations', kind: 'page', label: 'Examinations', icon: ClipboardCheck },
    ],
  },
  {
    id: 'operations',
    label: 'CAMPUS OPERATIONS',
    items: [
      { id: 'Finance', kind: 'page', label: 'Finance', icon: DollarSign },
      { id: 'Library', kind: 'page', label: 'Library', icon: BookOpen },
      { id: 'Hostel', kind: 'page', label: 'Hostel', icon: Home },
      { id: 'Transport', kind: 'page', label: 'Transport', icon: Bus },
    ],
  },
  {
    id: 'growth',
    label: 'GROWTH & ENGAGEMENT',
    items: [
      { id: 'Placements', kind: 'page', label: 'Placements', icon: Briefcase },
      { id: 'Alumni', kind: 'page', label: 'Alumni', icon: Building2 },
      { id: 'Grievances', kind: 'page', label: 'Grievances', icon: AlertTriangle },
    ],
  },
  {
    id: 'admin',
    label: 'ADMINISTRATION',
    items: [
      { id: 'Analytics', kind: 'page', label: 'Analytics', icon: BarChart3 },
      { id: 'Approvals', kind: 'page', label: 'Approvals', icon: CheckSquare },
      { id: 'Privacy Center', kind: 'page', label: 'Privacy Center', icon: ShieldCheck },
      { id: 'Settings', kind: 'page', label: 'Settings', icon: Settings },
    ],
  },
  {
    id: 'common',
    label: 'COMMON TOOLS',
    items: [
      { id: 'profile', kind: 'common', label: 'My Profile', icon: User },
      { id: 'notifications', kind: 'common', label: 'Notifications', icon: Bell },
      { id: 'messages', kind: 'common', label: 'Messages', icon: MessageSquare },
      { id: 'calendar', kind: 'common', label: 'Calendar', icon: Calendar },
      { id: 'ai_assistant', kind: 'common', label: 'AI Assistant', icon: Bot },
      { id: 'ai_docs', kind: 'common', label: 'Doc Studio (PDF/DOCX)', icon: FileText },
      { id: 'search_hub', kind: 'common', label: 'Search Hub', icon: Search },
      { id: 'voice_studio', kind: 'common', label: 'Live Voice', icon: Mic },
      { id: 'campus_maps', kind: 'common', label: 'Campus Maps', icon: MapPin },
      { id: 'simulators_hub', kind: 'common', label: 'Preview Simulators', icon: Sparkles },
      { id: 'security_proof', kind: 'common', label: 'Security Proof Lab', icon: ShieldCheck },
      { id: 'ai_settings', kind: 'common', label: 'AI Settings', icon: Sliders },
      { id: 'security_settings', kind: 'common', label: 'Security Settings', icon: Lock },
      { id: 'activity_history', kind: 'common', label: 'Activity History', icon: History },
      { id: 'help_support', kind: 'common', label: 'Help & Support', icon: HelpCircle },
    ],
  },
];

// Department attendance bars are computed dynamically from live student & attendance records.

interface PrincipalPortalProps {
  authMode: AuthMode;
  activeRole: 'principal' | 'management';
  userName: string;
  userEmail: string;
  isDark: boolean;
  activeCollege: CollegeSummary;
  allColleges: CollegeSummary[];
  students: StudentRecord[];
  faculty: FacultyRecord[];
  attendance: AttendanceRecord[];
  notices: NoticeRecord[];
  admissions: AdmissionRecord[];
  grievances: GrievanceRecord[];
  accessRequests: SupportAccessRequest[];
  auditLogs: AuditLogRecord[];
  generationMode?: 'default' | 'max';
  showSandboxSwitcher?: boolean;
  onToggleTheme: () => void;
  onExitHome: () => void;
  onSignOut?: () => void;
  onSwitchCollegeDemo: (collegeId: string) => void;
  onSwitchRoleDemo: (role: PortalRole) => void;
  onPublishNotice: (notice: Omit<NoticeRecord, 'noticeId' | 'createdAt'>) => void;
  onUpdateGrievanceStatus: (grievanceId: string, status: GrievanceRecord['status']) => void;
  onImportStudents: (students: StudentRecord[]) => void;
  onDecideAccessRequest: (requestId: string, decision: 'approved' | 'denied' | 'revoked') => void;
}

export function PrincipalPortal({
  authMode,
  activeRole,
  userName,
  userEmail,
  isDark,
  activeCollege,
  allColleges,
  students,
  faculty,
  attendance,
  notices,
  admissions,
  grievances,
  accessRequests,
  auditLogs,
  generationMode = 'default',
  showSandboxSwitcher = false,
  onToggleTheme,
  onExitHome,
  onSignOut,
  onSwitchCollegeDemo,
  onSwitchRoleDemo,
  onPublishNotice,
  onUpdateGrievanceStatus,
  onImportStudents,
  onDecideAccessRequest,
}: PrincipalPortalProps) {
  const [activePage, setActivePage] = useState<PrincipalPageId>('Dashboard');
  const [commonView, setCommonView] = useState<CommonScreenId | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    overview: true,
    academics: true,
    operations: true,
    growth: true,
    admin: true,
    common: false,
  });
  const [datasetsByCollege, setDatasetsByCollege] = useState<Record<string, PrincipalDataset>>({});
  const [toast, setToast] = useState('');
  const [localAudits, setLocalAudits] = useState<AuditLogRecord[]>([]);
  const [noticeDrawerOpen, setNoticeDrawerOpen] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeAudience, setNoticeAudience] = useState<'all' | 'faculty' | 'students' | 'parents'>('all');

  const dataset = useMemo(() => {
    return datasetsByCollege[activeCollege.collegeId] || buildPrincipalDataset(activeCollege);
  }, [datasetsByCollege, activeCollege]);

  const updateDataset = (updater: (prev: PrincipalDataset) => PrincipalDataset) => {
    setDatasetsByCollege((prev) => {
      const current = prev[activeCollege.collegeId] || buildPrincipalDataset(activeCollege);
      return { ...prev, [activeCollege.collegeId]: updater(current) };
    });
  };

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? '' : t)), 3500);
  };

  const addAudit = (action: string, target: string, reason?: string) => {
    setLocalAudits((prev) => [
      {
        logId: `prn_aud_${Date.now()}`,
        actor: `${userName} (${activeRole})`,
        action: reason ? `${action} — ${reason}` : action,
        target,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const combinedAudits = useMemo(() => [...localAudits, ...auditLogs], [localAudits, auditLogs]);
  const pendingApprovalsCount = dataset.approvals.filter((a) => a.status === 'pending').length;
  const openGrievancesCount = grievances.filter((g) => g.status !== 'resolved').length;
  const atRiskStudentsCount = students.filter((s) => s.attendancePct < dataset.settings.minAttendancePct).length;
  const liveAttAvg = useMemo(() => {
    if (students.length > 0) {
      return Math.round((students.reduce((acc, s) => acc + s.attendancePct, 0) / students.length) * 10) / 10;
    }
    if (attendance.length > 0) {
      return Math.round((attendance.filter((a) => a.status === 'present' || a.status === 'late').length / attendance.length) * 1000) / 10;
    }
    return 0;
  }, [students, attendance]);

  const livePassRate = useMemo(() => {
    if (students.length === 0) return '—';
    const passing = students.filter((s) => s.cgpa >= 6.0 && s.attendancePct >= 65).length;
    return `${Math.round((passing / students.length) * 1000) / 10}%`;
  }, [students]);

  const liveFeePaidRate = useMemo(() => {
    if (students.length === 0) return '—';
    const paid = students.filter((s) => s.feeStatus === 'paid').length;
    return `${Math.round((paid / students.length) * 1000) / 10}%`;
  }, [students]);

  const liveDeptBars = useMemo(() => {
    const grouped = new Map<string, { sum: number; count: number; atRisk: number }>();
    students.forEach((s) => {
      const cur = grouped.get(s.department) || { sum: 0, count: 0, atRisk: 0 };
      cur.sum += s.attendancePct;
      cur.count += 1;
      if (s.attendancePct < dataset.settings.minAttendancePct) cur.atRisk += 1;
      grouped.set(s.department, cur);
    });
    return Array.from(grouped.entries())
      .map(([dept, v]) => ({
        dept,
        pct: Math.round(v.sum / Math.max(v.count, 1)),
        atRisk: v.atRisk,
        count: v.count,
      }))
      .sort((a, b) => b.pct - a.pct);
  }, [students, dataset.settings.minAttendancePct]);

  const isAcademicModule = ['Students', 'Faculty', 'Academics', 'Attendance', 'Examinations'].includes(activePage);
  const isOpsModule = [
    'Finance',
    'Library',
    'Hostel',
    'Transport',
    'Placements',
    'Alumni',
    'Grievances',
    'Analytics',
    'Campus Intelligence',
    'Approvals',
    'Privacy Center',
    'Settings',
  ].includes(activePage);

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {toast && (
        <div className="fixed bottom-5 right-5 z-[80] rounded-xl border border-purple-400/50 bg-[#11162B]/95 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl">
          {toast}
        </div>
      )}

      {/* Expandable Categorized Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col border-r border-[var(--border-card)] bg-[var(--bg-surface)] transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-card)] px-4 py-4">
          <CampusLogo accentColor={activeCollege.primaryColor} />
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-[var(--border-card)] px-4 py-3 flex items-center gap-2.5">
          <ResilientImage src={CAMPUS_ASSETS.principalAvatar} alt="Principal" className="h-9 w-9 rounded-full object-cover border border-purple-400/40" />
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-white">{activeCollege.name}</div>
            <div className="text-[10px] font-semibold text-purple-300 uppercase tracking-wide">
              {activeRole === 'management' ? 'Management Board Portal' : 'Principal Portal'}
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
          {SIDEBAR_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => {
              if (generationMode === 'default') {
                if (item.kind === 'page' && MAX_MODE_ROLE_SCREENS.has(item.id)) return false;
                if (item.kind === 'common' && MAX_MODE_COMMON_TOOLS.has(item.id as CommonScreenId)) return false;
              }
              return true;
            });
            if (visibleItems.length === 0) return null;
            const isOpen = expandedGroups[group.id] ?? true;
            return (
              <div key={group.id}>
                <button
                  onClick={() => setExpandedGroups((p) => ({ ...p, [group.id]: !isOpen }))}
                  className="flex w-full items-center justify-between px-2 py-1 text-[10px] font-bold tracking-widest text-[var(--text-muted)] hover:text-white"
                >
                  <span>{group.label}</span>
                  {isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                </button>
                {isOpen && (
                  <div className="mt-0.5 space-y-0.5">
                    {visibleItems.map((item) => {
                      const Icon = item.icon;
                      const active =
                        item.kind === 'page'
                          ? !commonView && activePage === item.id
                          : commonView === item.id;
                      return (
                        <button
                          key={`${item.kind}-${item.id}`}
                          onClick={() => {
                            if (item.kind === 'page') {
                              setCommonView(null);
                              setActivePage(item.id as PrincipalPageId);
                            } else {
                              setCommonView(item.id as CommonScreenId);
                            }
                            setSidebarOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                            active
                              ? 'bg-gradient-to-r from-[#7C3AED] to-[#2563EB] text-white shadow'
                              : 'text-[var(--text-secondary)] hover:bg-[#7C3AED]/15 hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <Icon className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.id === 'Approvals' && pendingApprovalsCount > 0 && (
                            <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-black">
                              {pendingApprovalsCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-card)] p-3 space-y-2">
          {authMode === 'demo' && showSandboxSwitcher && (
            <div className="rounded-xl border border-[#A855F7]/35 bg-[#A855F7]/10 p-2.5 text-[10px]">
              <div className="font-bold text-[#C084FC]">Quick Role &amp; Campus Switcher</div>
              <select
                value={activeRole}
                onChange={(e) => onSwitchRoleDemo(e.target.value as PortalRole)}
                className="campus-input mt-1.5 w-full px-2 py-1 text-[11px]"
                aria-label="Switch portal role"
              >
                {PORTAL_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>{r.shortLabel}</option>
                ))}
              </select>
              <select
                value={activeCollege.collegeId}
                onChange={(e) => onSwitchCollegeDemo(e.target.value)}
                className="campus-input mt-1.5 w-full px-2 py-1 text-[11px]"
                aria-label="Switch college campus"
              >
                {allColleges.filter((c) => c.status === 'active').map((c) => (
                  <option key={c.collegeId} value={c.collegeId}>{c.name}</option>
                ))}
              </select>
            </div>
          )}
          {onSignOut && (
            <button onClick={onSignOut} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20">
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          )}
          <button onClick={onExitHome} className="campus-btn-secondary flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold">
            <ArrowLeft className="h-3.5 w-3.5" /> {authMode === 'real' ? 'College Website' : 'Public Site'}
          </button>
        </div>
      </aside>

      {/* Main Command Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-[var(--border-card)] bg-[var(--bg-surface)]/85 px-3 sm:px-5 py-2.5 sm:py-3 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 hover:bg-white/10 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white">
                {commonView ? commonView.replace(/_/g, ' ').toUpperCase() : activePage}
              </div>
              <div className="truncate text-[11px] text-[var(--text-muted)]">
                {activeCollege.name} · Institutional Command Center
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => { setCommonView('ai_assistant'); }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-500/15 px-3 py-1.5 text-xs font-semibold text-purple-200 hover:bg-purple-500/25"
            >
              <Bot className="h-3.5 w-3.5" /> Ask AI
            </button>
            <button
              onClick={() => { setCommonView(null); setActivePage('Approvals'); }}
              className="relative rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-2 hover:border-purple-400/50"
              aria-label="Approvals inbox"
            >
              <Bell className="h-4 w-4" />
              {pendingApprovalsCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-bold text-black">
                  {pendingApprovalsCount}
                </span>
              )}
            </button>
            <button onClick={onToggleTheme} className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-2" aria-label="Toggle theme">
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-6 space-y-6">
          {commonView ? (
            <CommonPortalViews
              screen={commonView}
              authMode={authMode}
              activeRole={activeRole}
              userName={userName}
              userEmail={userEmail}
              collegeId={activeCollege.collegeId}
              collegeLabel={activeCollege.name}
              isSrec={activeCollege.slug === 'srec'}
              isDark={isDark}
              notices={notices}
              auditLogs={combinedAudits}
              anonymizedMetrics={{
                studentCount: students.length,
                facultyCount: faculty.length,
                attendanceAvg: liveAttAvg,
                pendingApprovals: pendingApprovalsCount,
                atRiskCount: atRiskStudentsCount,
              }}
              onToggleTheme={onToggleTheme}
              onNavigateCommon={(scr) => setCommonView(scr)}
              onPublishNotice={onPublishNotice}
              college={activeCollege}
              students={students}
              faculty={faculty}
              attendance={attendance}
            />
          ) : activePage === 'Dashboard' ? (
            <div className="space-y-6">
              {/* Hero Welcome */}
              <div className="relative overflow-hidden rounded-2xl border border-purple-500/25 bg-gradient-to-br from-[#141A38] via-[#0F152D] to-[#090E20] p-6">
                <ResilientImage src={CAMPUS_ASSETS.heroBanner} alt="Campus" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15" />
                <div className="relative flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-semibold text-purple-300 uppercase tracking-wider">
                      {activeCollege.name} · Institutional Command Center
                    </div>
                    <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl text-white">
                      Welcome, <span className="campus-text-gradient">{activeRole === 'management' ? 'Management' : 'Principal'}!</span>
                    </h1>
                    <p className="mt-1 text-xs text-slate-300">
                      Institutional performance overview · Illustrative baseline figures blended with live college-authorized records.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => setNoticeDrawerOpen(true)} className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"><Send className="h-3.5 w-3.5" /> Publish Notice</button>
                    <button onClick={() => setActivePage('Approvals')} className="campus-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold">Review Approvals ({pendingApprovalsCount})</button>
                    <button onClick={() => setActivePage('Analytics')} className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"><FileText className="h-3.5 w-3.5" /> Generate Report</button>
                    <button onClick={() => setActivePage('Attendance')} className="campus-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold">View Attendance</button>
                    <button onClick={() => setCommonView('calendar')} className="campus-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold">Schedule Meeting</button>
                    <button onClick={() => setCommonView('ai_assistant')} className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"><Bot className="h-3.5 w-3.5" /> Ask AI</button>
                  </div>
                </div>
              </div>

              {/* 8 Core Live Institutional KPIs (Computed from Real Database Records) */}
              <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
                <KpiCard label="Total Students" value={students.length.toLocaleString()} sub={activeCollege.studentCount > students.length ? `${activeCollege.studentCount.toLocaleString()} total intake` : 'Live database count'} onClick={() => setActivePage('Students')} />
                <KpiCard label="Total Faculty" value={faculty.length.toLocaleString()} sub="Active verified profiles" onClick={() => setActivePage('Faculty')} />
                <KpiCard label="Average Attendance" value={students.length > 0 || attendance.length > 0 ? `${liveAttAvg}%` : '—'} tone={liveAttAvg < 75 ? 'text-rose-300' : 'text-emerald-300'} sub={`${attendance.length} register marks synced`} onClick={() => setActivePage('Attendance')} />
                <KpiCard label="Active Departments" value={liveDeptBars.length || activeCollege.departmentCount} sub={`${notices.length} notices active`} onClick={() => setActivePage('Academics')} />
                <KpiCard label="Pass Eligibility Rate" value={livePassRate} tone="text-sky-300" sub="CGPA ≥ 6.0 & Att ≥ 65%" onClick={() => setActivePage('Examinations')} />
                <KpiCard label="Fee Clearance Rate" value={liveFeePaidRate} tone="text-purple-200" sub="Live from student records" onClick={() => setActivePage('Finance')} />
                <KpiCard label="Pending Approvals" value={pendingApprovalsCount} tone="text-amber-300" sub={`${atRiskStudentsCount} at-risk students`} onClick={() => setActivePage('Approvals')} />
                <KpiCard label="Open Grievances" value={openGrievancesCount} tone="text-rose-300" sub={`${admissions.length} admissions`} onClick={() => setActivePage('Grievances')} />
              </div>

              {/* Charts Row */}
              <div className="grid gap-4 lg:grid-cols-12">
                <ChartCard title="Academic Performance & Attendance" subtitle="Jul–Dec institutional trends" caption="Illustrative Overview" className="lg:col-span-7">
                  <ResponsiveContainer width="100%" height={240}>
                    <AreaChart data={ACADEMIC_TREND_SERIES}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                      <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area type="monotone" dataKey="attendance" name="Attendance %" stroke="#7C3AED" fill="#7C3AED" fillOpacity={0.25} strokeWidth={2} />
                      <Area type="monotone" dataKey="passRate" name="Pass Rate %" stroke="#10B981" fill="#10B981" fillOpacity={0.18} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </ChartCard>

                <div className="campus-card p-5 space-y-3 lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">Department-wise Attendance</h3>
                    <button onClick={() => setActivePage('Attendance')} className="text-[11px] font-semibold text-purple-300 hover:underline">Details →</button>
                  </div>
                  <div className="space-y-3 pt-1">
                    {liveDeptBars.length === 0 ? (
                      <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-6 text-center text-xs text-[var(--text-muted)]">
                        No live student department data yet.
                      </div>
                    ) : (
                      liveDeptBars.map((d) => (
                        <div key={d.dept} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-slate-200">{d.dept} <span className="text-[10px] font-normal text-slate-400">({d.count} students{d.atRisk > 0 ? ` · ${d.atRisk} at-risk` : ''})</span></span>
                            <span className={d.pct < 80 ? 'font-bold text-amber-300' : 'font-bold text-emerald-300'}>{d.pct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${d.pct}%`, background: d.pct < 80 ? 'linear-gradient(90deg,#F59E0B,#EF4444)' : 'linear-gradient(90deg,#7C3AED,#2563EB)' }} />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Intelligence, Calendar, Pending Approvals & Recent Activity */}
              <div className="grid gap-4 lg:grid-cols-3">
                <div className="campus-card-glow p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold flex items-center gap-1.5"><Brain className="h-4 w-4 text-purple-300" /> Campus Intelligence</h3>
                    <button onClick={() => setActivePage('Campus Intelligence')} className="text-[11px] text-purple-300 hover:underline">Open →</button>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-200">
                    <li className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-2.5">
                      {atRiskStudentsCount} student{atRiskStudentsCount === 1 ? '' : 's'} currently below 75% attendance.
                    </li>
                    <li className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-2.5">
                      {pendingApprovalsCount} administrative request{pendingApprovalsCount === 1 ? '' : 's'} awaiting approval.
                    </li>
                    <li className="rounded-xl border border-purple-500/25 bg-purple-500/10 p-2.5">
                      {(() => {
                        const lowDepts = liveDeptBars.filter((d) => d.pct < 80);
                        if (liveDeptBars.length === 0) return 'No student attendance records synced yet.';
                        if (lowDepts.length === 0) return 'All active departments are above 80% attendance.';
                        return `${lowDepts.map((d) => d.dept).join(', ')} department attendance require attention.`;
                      })()}
                    </li>
                  </ul>
                  <span className="sr-only">{generationMode}</span>
                </div>

                <div className="campus-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">Upcoming Exams & Events</h3>
                    <button onClick={() => setActivePage('Academics')} className="text-[11px] text-purple-300 hover:underline">Calendar →</button>
                  </div>
                  <div className="space-y-2">
                    {dataset.calendar.slice(0, 4).map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#080D1C] p-2.5 text-xs">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-white">{ev.title}</div>
                          <div className="text-[10px] text-slate-400">{ev.date} · {ev.department}</div>
                        </div>
                        <StatusBadge status={ev.type} />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="campus-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">Recent Administrative Activity</h3>
                    <button onClick={() => setCommonView('activity_history')} className="text-[11px] text-purple-300 hover:underline">All →</button>
                  </div>
                  <div className="space-y-2">
                    {combinedAudits.slice(0, 4).map((a) => (
                      <div key={a.logId} className="rounded-xl border border-white/10 bg-[#080D1C] p-2.5 text-xs">
                        <div className="font-semibold text-white truncate">{a.action}</div>
                        <div className="text-[10px] text-slate-400">{a.actor} · {a.target}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : ['Library', 'Hostel', 'Transport', 'Examinations', 'Placements', 'Finance'].includes(activePage) ? (
            <OperationalModules
              moduleKey={
                activePage === 'Examinations'
                  ? 'exams'
                  : (activePage.toLowerCase() as 'library' | 'hostel' | 'transport' | 'placements' | 'finance')
              }
              activeRole={activeRole}
              authMode={authMode}
              college={activeCollege}
              students={students}
              faculty={faculty}
              userName={userName}
            />
          ) : isAcademicModule ? (
            <AcademicModules
              section={activePage as 'Students' | 'Faculty' | 'Academics' | 'Attendance' | 'Examinations'}
              activeRole={activeRole}
              college={activeCollege}
              students={students}
              faculty={faculty}
              attendance={attendance}
              admissions={admissions}
              dataset={dataset}
              onUpdateDataset={updateDataset}
              onAddStudent={(s) => onImportStudents([s])}
              onAddAudit={addAudit}
              onNotify={notify}
            />
          ) : isOpsModule ? (
            <OperationsAndGovernanceModules
              section={activePage as any}
              activeRole={activeRole}
              userName={userName}
              college={activeCollege}
              students={students}
              faculty={faculty}
              grievances={grievances}
              accessRequests={accessRequests}
              auditLogs={combinedAudits}
              dataset={dataset}
              onUpdateDataset={updateDataset}
              onUpdateGrievanceStatus={onUpdateGrievanceStatus}
              onDecideAccessRequest={onDecideAccessRequest}
              onAddAudit={addAudit}
              onNotify={notify}
              onOpenAi={() => setCommonView('ai_assistant')}
            />
          ) : null}
        </main>
      </div>

      {/* Quick Publish Notice Drawer */}
      <DetailDrawer open={noticeDrawerOpen} title="Publish Institutional Notice" subtitle={`Broadcast across ${activeCollege.name}`} onClose={() => setNoticeDrawerOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!noticeTitle.trim() || !noticeBody.trim()) return;
            onPublishNotice({
              collegeId: activeCollege.collegeId,
              title: noticeTitle.trim(),
              body: noticeBody.trim(),
              audience: noticeAudience,
              category: 'Official Circular',
              authorName: userName,
            });
            addAudit('Published notice', noticeTitle.trim());
            setNoticeTitle('');
            setNoticeBody('');
            setNoticeDrawerOpen(false);
          }}
        >
          <div>
            <label className="text-[11px] font-semibold text-slate-300">Notice Title *</label>
            <input required value={noticeTitle} onChange={(e) => setNoticeTitle(e.target.value)} className="campus-input mt-1 w-full p-2.5 text-xs" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-300">Audience</label>
            <select value={noticeAudience} onChange={(e) => setNoticeAudience(e.target.value as any)} className="campus-input mt-1 w-full p-2.5 text-xs">
              <option value="all">All Campus Portals</option>
              <option value="faculty">Faculty Only</option>
              <option value="students">Students Only</option>
              <option value="parents">Parents Only</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-300">Message *</label>
            <textarea required rows={5} value={noticeBody} onChange={(e) => setNoticeBody(e.target.value)} className="campus-input mt-1 w-full p-2.5 text-xs" />
          </div>
          <button type="submit" className="campus-btn-primary w-full rounded-xl py-2.5 text-xs font-semibold">Publish Notice Now</button>
        </form>
      </DetailDrawer>
    </div>
  );
}
