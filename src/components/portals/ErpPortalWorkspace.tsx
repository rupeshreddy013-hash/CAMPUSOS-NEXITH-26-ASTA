import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Bot,
  Brain,
  Calculator,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  Globe,
  KeyRound,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sun,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AdmissionRecord,
  AttendanceRecord,
  AuditLogRecord,
  AuthMode,
  CollegeSiteConfig,
  CollegeSummary,
  CommonScreenId,
  FacultyRecord,
  GrievanceRecord,
  InvitationRecord,
  NoticeRecord,
  PORTAL_ROLES,
  PortalRole,
  StudentRecord,
  SupportAccessRequest,
  WEBSITE_PAGES_CATALOG,
} from '../../types/campus';
import { CAMPUS_ASSETS } from '../../data/demoSeed';
import {
  autoMapCsvColumns,
  buildAttendanceRecordId,
  calculateAttendanceShortage,
  computeCampusIntelligence,
  parseCsvRaw,
  STUDENT_CSV_FIELDS,
  StudentCsvField,
  validateAndDedupeCsvRows,
} from '../../lib/campusLogic';
import { CampusLogo, ResilientImage } from '../shared/CampusBrand';
import { CommonPortalViews } from '../shared/CommonPortalViews';
import { PortalScreenViews } from './PortalScreenViews';
import { PrincipalPortal } from './principal/PrincipalPortal';
import { RoleCommandHub } from './RoleCommandHubs';
import { StudentFeePaymentSimulator } from './StudentFeePaymentSimulator';
import {
  DigitalCertificatesSimulator,
  LiveBusGpsSimulator,
  MessagingAlertSimulator,
  OnlineExamHallTicketSimulator,
  QrAttendanceScannerSimulator,
} from '../simulators/HighImpactSimulators';
import {
  AdmissionAllotmentSimulator,
  HostelGatePassSimulator,
  LibraryBarcodeSimulator,
  PayrollReconciliationSimulator,
  PlacementDriveSimulator,
} from '../simulators/CampusOpsSimulators';
import { StudyMaterialVaultSimulator } from '../simulators/PlatformSimulators';
import { SubscriptionManagerPanel } from '../subscription/SubscriptionManagerPanel';
import { resetAllSandboxData } from '../../lib/firestorePersistence';
import { OperationalModules, resolveOperationalModule } from './OperationalModules';
import {
  exportRowsToCsv,
  getEffectiveGenerationMode,
  getVisibleCommonToolsList,
  MAX_MODE_ROLE_SCREENS,
} from '../../lib/erpModulesStore';
import { GenerationMode } from '../../types/campus';

interface ErpPortalWorkspaceProps {
  authMode: AuthMode;
  activeRole: PortalRole;
  userName: string;
  userEmail: string;
  userUid?: string;
  isDark: boolean;
  activeCollege: CollegeSummary;
  allColleges: CollegeSummary[];
  draftSite: CollegeSiteConfig;
  publishedSite: CollegeSiteConfig;
  students: StudentRecord[];
  faculty: FacultyRecord[];
  attendance: AttendanceRecord[];
  notices: NoticeRecord[];
  admissions: AdmissionRecord[];
  grievances: GrievanceRecord[];
  invitations: InvitationRecord[];
  accessRequests: SupportAccessRequest[];
  auditLogs: AuditLogRecord[];
  onToggleTheme: () => void;
  onExitHome: () => void;
  onSignOut?: () => void;
  showSandboxSwitcher?: boolean;
  onSwitchCollegeDemo: (collegeId: string) => void;
  onSwitchRoleDemo: (role: PortalRole) => void;
  onOpenWebsite: (slug: string, draftPreview?: boolean) => void;
  onSaveDraftSite: (site: CollegeSiteConfig) => void;
  onPublishSite: (site: CollegeSiteConfig) => void;
  onMarkAttendance: (records: Omit<AttendanceRecord, 'recordId' | 'updatedAt'>[]) => void;
  onPublishNotice: (notice: Omit<NoticeRecord, 'noticeId' | 'createdAt'>) => void;
  onUpdateAdmissionStatus: (applicationId: string, status: AdmissionRecord['status']) => void;
  onUpdateGrievanceStatus: (grievanceId: string, status: GrievanceRecord['status']) => void;
  onAddInvitation: (email: string, role: PortalRole, department: string) => void;
  onImportStudents: (students: StudentRecord[]) => void;
  onDecideAccessRequest: (requestId: string, decision: 'approved' | 'denied' | 'revoked') => void;
}

// Chart data is computed dynamically from real students and attendance records below.

export function ErpPortalWorkspace({
  authMode,
  activeRole,
  userName,
  userEmail,
  userUid = '',
  isDark,
  activeCollege,
  allColleges,
  draftSite,
  publishedSite,
  students,
  faculty,
  attendance,
  notices,
  admissions,
  grievances,
  invitations,
  accessRequests,
  auditLogs,
  onToggleTheme,
  onExitHome,
  onSignOut,
  showSandboxSwitcher = false,
  onSwitchCollegeDemo,
  onSwitchRoleDemo,
  onOpenWebsite,
  onSaveDraftSite,
  onPublishSite,
  onMarkAttendance,
  onPublishNotice,
  onUpdateAdmissionStatus,
  onUpdateGrievanceStatus,
  onAddInvitation,
  onImportStudents,
  onDecideAccessRequest,
}: ErpPortalWorkspaceProps) {
  const roleMeta = PORTAL_ROLES.find((r) => r.id === activeRole) || PORTAL_ROLES[0];
  const [activeScreen, setActiveScreen] = useState<string>(roleMeta.screens[0]);
  const [commonView, setCommonView] = useState<CommonScreenId | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  React.useEffect(() => {
    setActiveScreen(roleMeta.screens[0]);
    setCommonView(null);
  }, [activeRole, activeCollege.collegeId]);

  // Attendance marking state (Faculty / Admin / HOD)
  const [attDept, setAttDept] = useState<string>('All');
  const [attSemester, setAttSemester] = useState<number>(1);
  const [attSection, setAttSection] = useState<string>('A');
  const [attAllSemSec, setAttAllSemSec] = useState<boolean>(false);
  const [attSession, setAttSession] = useState<string>('Morning 1');
  const [attDate, setAttDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [attSubject, setAttSubject] = useState('Data Structures');
  const [attMarks, setAttMarks] = useState<Record<string, 'present' | 'absent' | 'late'>>({});
  const [allowSessionOverwrite, setAllowSessionOverwrite] = useState(false);
  const [attSavedMsg, setAttSavedMsg] = useState('');
  const [attWarnMsg, setAttWarnMsg] = useState('');

  // Default vs Max mode visibility & Student Directory filter state
  const [modeOverride, setModeOverride] = useState<GenerationMode | null>(null);
  const [showSimulatorPreview, setShowSimulatorPreview] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentDeptFilter, setStudentDeptFilter] = useState('All');
  const effectiveMode = getEffectiveGenerationMode(publishedSite?.generationMode, modeOverride);
  const canSwitchMode = ['admin', 'principal', 'management', 'vice_principal'].includes(activeRole);
  const visibleRoleScreens = useMemo(
    () =>
      roleMeta.screens.filter((scr) =>
        effectiveMode === 'default' ? !MAX_MODE_ROLE_SCREENS.has(scr) : true
      ),
    [roleMeta.screens, effectiveMode]
  );
  const visibleCommonTools = useMemo(
    () =>
      getVisibleCommonToolsList(activeRole, effectiveMode).filter(
        // Deduplicate AI Assistant when role already lists it in primary screens
        (c) => !(c.id === 'ai_assistant' && visibleRoleScreens.includes('AI Assistant'))
      ),
    [activeRole, effectiveMode, visibleRoleScreens]
  );
  const filteredStudents = useMemo(
    () =>
      students
        .filter((s) => studentDeptFilter === 'All' || s.department === studentDeptFilter)
        .filter((s) =>
          `${s.rollNo} ${s.fullName} ${s.department} ${s.email}`
            .toLowerCase()
            .includes(studentSearch.toLowerCase())
        ),
    [students, studentDeptFilter, studentSearch]
  );
  const studentDepartments = useMemo(
    () => ['All', ...Array.from(new Set(students.map((s) => s.department))).sort()],
    [students]
  );

  // Attendance Shortage Calculator state
  const [calcAttended, setCalcAttended] = useState(28);
  const [calcTotal, setCalcTotal] = useState(40);
  const [calcTarget, setCalcTarget] = useState(75);

  // Notice composer state
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeAudience, setNoticeAudience] = useState<NoticeRecord['audience']>('all');

  // Website Editor state (College Admin)
  const [editDraft, setEditDraft] = useState<CollegeSiteConfig>(draftSite);
  const [siteSavedMsg, setSiteSavedMsg] = useState('');

  // Invite composer state
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState<PortalRole>('faculty');
  const [invDept, setInvDept] = useState('Computer Science');

  // Enhanced CSV Import state (column mapping + validation + dedup)
  const [csvRaw, setCsvRaw] = useState(
    'rollNo,fullName,email,department,semester,section,attendancePct,cgpa,feeStatus\nSREC26091,Kavya Menon,kavya.menon@srec.edu.in,Computer Science,3,A,92,8.7,paid\nSREC26092,Rohan Kulkarni,rohan.kulkarni@srec.edu.in,ECE,3,B,71,7.6,pending'
  );
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvParsedRows, setCsvParsedRows] = useState<Record<string, string>[]>([]);
  const [csvMapping, setCsvMapping] = useState<Partial<Record<StudentCsvField, string>>>({});
  const [csvMsg, setCsvMsg] = useState('');

  // Sync draft state when active college changes
  React.useEffect(() => {
    setEditDraft(draftSite);
  }, [draftSite.collegeId]);

  React.useEffect(() => {
    setActiveScreen(roleMeta.screens[0]);
    setCommonView(null);
  }, [activeRole]);

  // Keyboard Ctrl+K shortcut for Global Search
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const collegeAccessReqs = accessRequests.filter((r) => r.collegeId === activeCollege.collegeId);
  const avgAttendance = useMemo(() => {
    if (attendance.length === 0) return activeCollege.attendanceAvg || 91;
    const presentish = attendance.filter((a) => a.status === 'present' || a.status === 'late').length;
    return Math.round((presentish / attendance.length) * 100);
  }, [attendance, activeCollege.attendanceAvg]);

  // Identify the signed-in student/parent record strictly by authenticated UID/email.
  // Never fall back to students[0] in real authenticated mode.
  const ownStudent = useMemo(() => {
    const cleanUid = userUid.trim();
    const cleanEmail = userEmail.trim().toLowerCase();
    if (activeRole === 'parent') {
      const matched = cleanUid ? students.find((s) => s.parentUid && s.parentUid === cleanUid) : undefined;
      return matched ?? (authMode === 'demo' ? students[0] : undefined);
    }
    if (activeRole === 'student') {
      const byUid = cleanUid ? students.find((s) => s.ownerUid && s.ownerUid === cleanUid) : undefined;
      if (byUid) return byUid;
      const byEmail = cleanEmail ? students.find((s) => s.email.toLowerCase() === cleanEmail) : undefined;
      if (byEmail) return byEmail;
      return authMode === 'demo' ? students[0] : undefined;
    }
    return authMode === 'demo' ? students[0] : undefined;
  }, [students, activeRole, userUid, userEmail, authMode]);

  const ownAttendance = useMemo(() => {
    if (!ownStudent) return [];
    return attendance.filter(
      (a) =>
        a.studentId === ownStudent.studentId ||
        (userUid && a.studentUid === userUid) ||
        (authMode === 'demo' && a.studentUid === 'demo_student_uid')
    );
  }, [attendance, ownStudent, userUid, authMode]);

  const uniqueDepts = useMemo(
    () => Array.from(new Set(students.map((s) => s.department))).sort(),
    [students]
  );

  // Full roster filtered by department, semester, and section (no artificial 12-row cap)
  const filteredAttStudents = useMemo(() => {
    return students.filter((s) => {
      if (attDept !== 'All' && s.department !== attDept) return false;
      if (!attAllSemSec) {
        if (s.semester !== attSemester) return false;
        const sec = (s.section || 'A').toUpperCase();
        if (sec !== attSection.toUpperCase()) return false;
      }
      return true;
    });
  }, [students, attDept, attSemester, attSection, attAllSemSec]);

  const intelligence = useMemo(
    () => computeCampusIntelligence(students, attendance),
    [students, attendance]
  );

  // Real-time overview chart series computed from live attendance & student records
  const liveOverviewSeries = useMemo(() => {
    const byDate = new Map<string, { present: number; total: number }>();
    attendance.forEach((a) => {
      const cur = byDate.get(a.date) || { present: 0, total: 0 };
      cur.total += 1;
      if (a.status === 'present' || a.status === 'late') cur.present += 1;
      byDate.set(a.date, cur);
    });
    if (byDate.size >= 2) {
      return Array.from(byDate.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-8)
        .map(([date, v]) => ({
          label: date.slice(5),
          val: Math.round((v.present / Math.max(v.total, 1)) * 100),
        }));
    }
    const byDept = new Map<string, { sum: number; count: number }>();
    students.forEach((s) => {
      const cur = byDept.get(s.department) || { sum: 0, count: 0 };
      cur.sum += s.attendancePct;
      cur.count += 1;
      byDept.set(s.department, cur);
    });
    return Array.from(byDept.entries()).map(([dept, v]) => ({
      label: dept.length > 8 ? dept.slice(0, 8) : dept,
      val: Math.round(v.sum / Math.max(v.count, 1)),
    }));
  }, [students, attendance]);

  const parentAlerts = useMemo(() => {
    return notices.filter((n) => n.audience === 'parents' || n.category === 'Attendance Alert');
  }, [notices]);

  const shortageCalc = useMemo(
    () => calculateAttendanceShortage(calcAttended, calcTotal, calcTarget),
    [calcAttended, calcTotal, calcTarget]
  );

  const csvValidation = useMemo(() => {
    if (csvParsedRows.length === 0) return null;
    return validateAndDedupeCsvRows(
      activeCollege.collegeId,
      csvParsedRows,
      csvMapping,
      students,
      authMode !== 'real'
    );
  }, [activeCollege.collegeId, csvParsedRows, csvMapping, students, authMode]);

  const handleSaveAttendance = () => {
    setAttWarnMsg('');
    setAttSavedMsg('');
    const existingIds = new Set(attendance.map((a) => a.recordId));
    const batch = filteredAttStudents.map((s) => ({
      collegeId: activeCollege.collegeId,
      studentId: s.studentId,
      studentName: s.fullName,
      studentUid: s.ownerUid,
      department: s.department,
      semester: attSemester,
      section: attSection,
      classSession: attSession,
      subject: attSubject,
      date: attDate,
      status: attMarks[s.studentId] || 'present',
      markedByName: userName,
    }));

    const hasDup = batch.some((rec) =>
      existingIds.has(
        buildAttendanceRecordId({
          collegeId: rec.collegeId,
          date: rec.date,
          department: rec.department,
          semester: rec.semester,
          section: rec.section,
          subject: rec.subject,
          classSession: rec.classSession,
          studentId: rec.studentId,
        })
      )
    );

    if (hasDup && !allowSessionOverwrite) {
      setAttWarnMsg(
        `Session "${attSubject} · ${attSession}" on ${attDate} already exists. Enable "Update existing session" to overwrite cleanly without creating duplicates.`
      );
      return;
    }

    onMarkAttendance(batch);
    setAllowSessionOverwrite(false);
    setAttSavedMsg(
      `Saved ${batch.length} attendance records (${attSubject} · Sem ${attSemester} · Sec ${attSection} · ${attSession}) — synced live across portals.`
    );
  };

  const handleNoticeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    onPublishNotice({
      collegeId: activeCollege.collegeId,
      title: noticeTitle.trim(),
      body: noticeBody.trim(),
      audience: noticeAudience,
      category: 'Announcement',
      authorName: userName,
    });
    setNoticeTitle('');
    setNoticeBody('');
  };

  const handleParseCsv = (inputText?: string) => {
    const parsed = parseCsvRaw(inputText ?? csvRaw);
    setCsvHeaders(parsed.headers);
    setCsvParsedRows(parsed.rows);
    setCsvMapping(autoMapCsvColumns(parsed.headers));
    setCsvMsg('');
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setCsvRaw(content);
      handleParseCsv(content);
    };
    reader.readAsText(file);
  };

  const handleCommitCsvImport = () => {
    if (!csvValidation || csvValidation.validStudents.length === 0) return;
    onImportStudents(csvValidation.validStudents);
    setCsvMsg(
      `Imported ${csvValidation.validStudents.length} valid record${csvValidation.validStudents.length === 1 ? '' : 's'} into ${activeCollege.name}. Skipped ${csvValidation.duplicates.length} duplicate(s) and ${csvValidation.errors.length} invalid row(s).`
    );
    setCsvParsedRows([]);
    setCsvHeaders([]);
  };

  const isDashboardView =
    !commonView && (activeScreen === 'Dashboard' || activeScreen === 'Executive Dashboard');
  const isAiScreen = activeScreen === 'AI Assistant';

  const normalizedSearch = searchQuery.toLowerCase();
  const searchHits = visibleRoleScreens.filter((s) => s.toLowerCase().includes(normalizedSearch));

  if (activeRole === 'principal' || activeRole === 'management') {
    return (
      <PrincipalPortal
        authMode={authMode}
        activeRole={activeRole}
        userName={userName}
        userEmail={userEmail}
        isDark={isDark}
        activeCollege={activeCollege}
        allColleges={allColleges}
        students={students}
        faculty={faculty}
        attendance={attendance}
        notices={notices}
        admissions={admissions}
        grievances={grievances}
        accessRequests={accessRequests}
        auditLogs={auditLogs}
        generationMode={effectiveMode}
        showSandboxSwitcher={showSandboxSwitcher}
        onToggleTheme={onToggleTheme}
        onExitHome={onExitHome}
        onSignOut={onSignOut}
        onSwitchCollegeDemo={onSwitchCollegeDemo}
        onSwitchRoleDemo={onSwitchRoleDemo}
        onPublishNotice={onPublishNotice}
        onUpdateGrievanceStatus={onUpdateGrievanceStatus}
        onImportStudents={onImportStudents}
        onDecideAccessRequest={onDecideAccessRequest}
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-[var(--border-card)] bg-[var(--bg-surface)] transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-card)] px-4 py-4">
          <CampusLogo accentColor={activeCollege.primaryColor} />
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-[var(--border-card)] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
              style={{ backgroundColor: activeCollege.primaryColor || '#7C3AED' }}
            >
              {activeCollege.slug.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">{activeCollege.name}</div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                <span className="truncate">{roleMeta.label}</span>
                {roleMeta.priority === 'P2' && (
                  <span className="rounded bg-[#F59E0B]/15 px-1.5 py-0.5 font-semibold text-[#F59E0B]">
                    Preview
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {canSwitchMode && (
            <div className="mb-2 flex items-center justify-between rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 text-[10px]">
              <span className="font-semibold text-[var(--text-muted)]">Mode</span>
              <div className="flex gap-1">
                {(['default', 'max'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setModeOverride(m)}
                    className={`rounded-md px-2 py-0.5 font-bold uppercase ${
                      effectiveMode === m
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-[var(--text-muted)] hover:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}
          {visibleRoleScreens.map((scr) => (
            <button
              key={scr}
              onClick={() => {
                setCommonView(null);
                setShowSimulatorPreview(false);
                setActiveScreen(scr);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                !commonView && activeScreen === scr
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white shadow'
                  : 'text-[var(--text-secondary)] hover:bg-[#7C3AED]/15 hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5 shrink-0 opacity-80" />
              <span className="truncate">{scr}</span>
            </button>
          ))}

          <div className="pt-4 pb-1 px-3 text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Common Tools
          </div>
          {visibleCommonTools.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setCommonView(c.id);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-left text-xs transition-colors ${
                commonView === c.id
                  ? 'bg-[#2563EB]/25 text-white font-semibold'
                  : 'text-[var(--text-muted)] hover:bg-white/5 hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="truncate">{c.label}</span>
              {c.isMaxOnly && (
                <span className="rounded bg-[#7C3AED]/25 px-1 py-0.5 text-[9px] font-bold text-[#C084FC]">
                  MAX
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Strict Isolation: Role & College Switcher ONLY renders inside explicit Demo Sandbox Mode */}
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
                  <option key={r.id} value={r.id}>
                    {r.shortLabel}
                  </option>
                ))}
              </select>
              <select
                value={activeCollege.collegeId}
                onChange={(e) => onSwitchCollegeDemo(e.target.value)}
                className="campus-input mt-1.5 w-full px-2 py-1 text-[11px]"
                aria-label="Switch college campus"
              >
                {allColleges.filter((c) => c.status === 'active').map((c) => (
                  <option key={c.collegeId} value={c.collegeId}>
                    {c.name}
                  </option>
                ))}
              </select>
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
            onClick={onExitHome}
            className="campus-btn-secondary flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {authMode === 'real' ? 'College Website' : 'Public Site'}
          </button>
        </div>
      </aside>

      {/* Main Panel */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-[var(--border-card)] bg-[var(--bg-surface)]/80 px-3 sm:px-5 py-2.5 sm:py-3 backdrop-blur-md">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 hover:bg-white/10 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              onClick={() => setSearchOpen(true)}
              className="flex w-full max-w-md items-center gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] px-3.5 py-2 text-xs text-[var(--text-muted)] hover:border-[#A855F7]/50"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="truncate">Search students, features, attendance...</span>
              <span className="ml-auto hidden rounded bg-black/20 px-1.5 py-0.5 font-mono-num text-[10px] sm:inline">
                Ctrl+K
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpenWebsite(publishedSite.slug, false)}
              className="campus-btn-secondary hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
            >
              <Globe className="h-3.5 w-3.5" /> Live Site
            </button>
            <button
              onClick={() => setCommonView('notifications')}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-card)]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#D946EF] text-[9px] font-bold text-white">
                {notices.length}
              </span>
            </button>
            <button
              onClick={onToggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-card)]"
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <ResilientImage
              src={CAMPUS_ASSETS.principalAvatar}
              alt={userName}
              className="h-9 w-9 rounded-full border border-[#A855F7]/60 object-cover"
            />
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-6 space-y-6">
          {/* Preview Module Banner (Clean Commercial Copy) */}
          {roleMeta.priority === 'P2' && !commonView && (
            <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-2.5 text-xs text-[#FDE68A]">
              <strong>Interactive Preview Module:</strong> This workspace demonstrates institutional workflows with sample records. Automated payment gateways, live GPS telemetry, and hardware barcode scanners are planned enhancements.
            </div>
          )}

          {commonView || isAiScreen ? (
            <CommonPortalViews
              screen={commonView || 'ai_assistant'}
              authMode={authMode}
              activeRole={activeRole}
              userName={userName}
              userEmail={userEmail}
              collegeId={activeCollege.collegeId}
              collegeLabel={activeCollege.name}
              isSrec={activeCollege.slug === 'srec'}
              isDark={isDark}
              notices={notices}
              auditLogs={auditLogs}
              anonymizedMetrics={{
                studentCount: students.length,
                facultyCount: faculty.length,
                attendanceAvg: avgAttendance,
                pendingApprovals: admissions.filter((a) => a.status === 'submitted').length + collegeAccessReqs.filter((r) => r.status === 'pending').length,
                atRiskCount: intelligence.atRiskCount,
              }}
              onToggleTheme={onToggleTheme}
              onNavigateCommon={(scr) => setCommonView(scr)}
              onPublishNotice={onPublishNotice}
              college={activeCollege}
              students={students}
              faculty={faculty}
              attendance={attendance}
            />
          ) : isDashboardView ? (
            <>
              {/* Hero Welcome Header matching mockup */}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold sm:text-3xl">
                    Welcome, <span className="campus-text-gradient">{roleMeta.shortLabel}!</span>
                  </h1>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {activeCollege.name} · Institutional Workspace
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setCommonView('ai_assistant')}
                    className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    <Bot className="h-3.5 w-3.5 text-[#C084FC]" /> Ask AI Assistant
                  </button>
                  {activeRole === 'faculty' && (
                    <button
                      onClick={() => setActiveScreen('Mark Attendance')}
                      className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-bold"
                    >
                      Mark Attendance →
                    </button>
                  )}
                  {activeRole === 'admin' && (
                    <button
                      onClick={() => setActiveScreen('Website Editor')}
                      className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-bold"
                    >
                      Edit Website →
                    </button>
                  )}
                </div>
              </div>

              {/* 4 KPI Cards */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: activeRole === 'student' || activeRole === 'parent' ? 'My Attendance' : 'Students', value: activeRole === 'student' || activeRole === 'parent' ? (ownStudent ? `${ownStudent.attendancePct}%` : '—') : String(students.length), note: activeRole === 'student' || activeRole === 'parent' ? (ownStudent ? 'Synced live' : 'Unlinked account') : 'Active enrollment' },
                  { label: activeRole === 'student' || activeRole === 'parent' ? 'My CGPA' : 'Faculty', value: activeRole === 'student' || activeRole === 'parent' ? (ownStudent ? String(ownStudent.cgpa) : '—') : String(faculty.length), note: activeRole === 'student' || activeRole === 'parent' ? (ownStudent ? 'Current Sem' : 'Contact college admin') : 'Verified staff' },
                  { label: 'Attendance Avg', value: attendance.length > 0 ? `${avgAttendance}%` : '—', note: attendance.length > 0 ? 'Real-time sync' : 'No records yet' },
                  { label: 'Departments', value: String(activeCollege.departmentCount), note: `${notices.length} Notices` },
                ].map((kpi) => (
                  <div key={kpi.label} className="campus-card-glow p-5">
                    <div className="text-xs text-[var(--text-muted)]">{kpi.label}</div>
                    <div className="font-mono-num mt-1.5 text-3xl font-extrabold text-[var(--text-primary)]">{kpi.value}</div>
                    <div className="mt-1 text-xs text-[#10B981]">{kpi.note}</div>
                  </div>
                ))}
              </div>

              {/* Parent Live Absence & Low-Attendance Alerts */}
              {activeRole === 'parent' && parentAlerts.length > 0 && (
                <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 sm:p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-rose-200">
                      <AlertTriangle className="h-4 w-4 text-rose-400" /> Live Parent Attendance Alerts ({parentAlerts.length})
                    </h3>
                    <span className="text-[11px] font-semibold text-rose-200/80">Updated automatically when faculty mark attendance</span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {parentAlerts.slice(0, 4).map((alert) => (
                      <div key={alert.noticeId} className="rounded-xl border border-rose-500/25 bg-black/25 p-3 text-xs">
                        <div className="font-bold text-white">{alert.title}</div>
                        <p className="mt-1 text-rose-100/85">{alert.body}</p>
                        <div className="mt-1.5 text-[10px] text-rose-200/70">
                          {alert.authorName} · {new Date(alert.createdAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-5 lg:grid-cols-12">
                {/* Live Academic Overview Chart */}
                <div className="campus-card-glow p-5 lg:col-span-7">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">Live Attendance Analytics</h3>
                    <span className="text-xs text-[var(--text-muted)]">
                      {attendance.length > 0 ? `${attendance.length} recorded marks` : `${students.length} student profiles`}
                    </span>
                  </div>
                  <div className="h-56">
                    {liveOverviewSeries.length === 0 ? (
                      <div className="flex h-full items-center justify-center rounded-xl bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-muted)]">
                        No live student or attendance records available yet.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={liveOverviewSeries}>
                          <defs>
                            <linearGradient id="portalChart" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#A855F7" stopOpacity={0.6} />
                              <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                          <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} />
                          <Tooltip contentStyle={{ background: '#080d1c', border: '1px solid #7c3aed', borderRadius: 8 }} />
                          <Area type="monotone" dataKey="val" name="Attendance %" stroke="#C084FC" strokeWidth={2.5} fill="url(#portalChart)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                {/* Live Notices & Events Feed */}
                <div className="campus-card-glow p-5 lg:col-span-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">Live Notices &amp; Events</h3>
                    <span className="text-[11px] text-[#C084FC]">{notices.length} active</span>
                  </div>
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {notices.map((n) => (
                      <div key={n.noticeId} className="rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="truncate">{n.title}</span>
                          <span className="text-[10px] uppercase text-[#C084FC]">{n.audience}</span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-muted)] line-clamp-2">{n.body}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Dedicated Role Command Hubs (Student / Faculty / HOD real CRUD) */}
              {(activeRole === 'student' || activeRole === 'faculty' || activeRole === 'hod') && (
                <RoleCommandHub
                  role={activeRole}
                  authMode={authMode}
                  userName={userName}
                  userEmail={userEmail}
                  userUid={userUid}
                  college={activeCollege}
                  students={students}
                  faculty={faculty}
                  attendance={attendance}
                  notices={notices}
                  avgAttendance={avgAttendance}
                  onNavigateCommon={(scr) => setCommonView(scr)}
                  onNavigateScreen={(scr) => setActiveScreen(scr)}
                />
              )}

              {/* Quick Notice Composer for Principal / Admin / Faculty */}
              {['principal', 'admin', 'faculty', 'hod'].includes(activeRole) && (
                <div className="campus-card p-5">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                    <Send className="h-4 w-4 text-[#A855F7]" /> Publish Notice (Syncs Immediately Across Portals)
                  </h3>
                  <form onSubmit={handleNoticeSubmit} className="grid gap-3 md:grid-cols-12">
                    <input
                      required
                      value={noticeTitle}
                      onChange={(e) => setNoticeTitle(e.target.value)}
                      placeholder="Announcement title"
                      className="campus-input md:col-span-4 px-3.5 py-2 text-xs"
                    />
                    <input
                      required
                      value={noticeBody}
                      onChange={(e) => setNoticeBody(e.target.value)}
                      placeholder="Notice message details..."
                      className="campus-input md:col-span-5 px-3.5 py-2 text-xs"
                    />
                    <select
                      value={noticeAudience}
                      onChange={(e) => setNoticeAudience(e.target.value as NoticeRecord['audience'])}
                      className="campus-input md:col-span-1 px-2 py-2 text-xs"
                    >
                      <option value="all">All</option>
                      <option value="students">Students</option>
                      <option value="faculty">Faculty</option>
                      <option value="parents">Parents</option>
                    </select>
                    <button type="submit" className="campus-btn-primary md:col-span-2 rounded-xl py-2 text-xs font-bold">
                      Publish
                    </button>
                  </form>
                </div>
              )}
            </>
          ) : activeScreen === 'Website Editor' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">College Website Editor (Draft &rarr; Preview &rarr; Publish)</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Unpublished edits remain private to authorized administrators until you click Publish Live.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      onSaveDraftSite(editDraft);
                      setSiteSavedMsg('Draft saved securely! Click Preview Draft to inspect.');
                    }}
                    className="campus-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    Save Draft
                  </button>
                  <button
                    onClick={() => {
                      onSaveDraftSite(editDraft);
                      onOpenWebsite(editDraft.slug, true);
                    }}
                    className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    <Eye className="h-3.5 w-3.5" /> Preview Draft
                  </button>
                  <button
                    onClick={() => {
                      onPublishSite({ ...editDraft, isPublished: true, updatedAt: new Date().toISOString() });
                      setSiteSavedMsg(`Published live to /campus/${editDraft.slug}!`);
                    }}
                    className="campus-btn-primary rounded-xl px-5 py-2 text-xs font-bold"
                  >
                    Publish Live
                  </button>
                </div>
              </div>

              {siteSavedMsg && (
                <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-4 py-2.5 text-xs text-[#10B981]">
                  {siteSavedMsg}
                </div>
              )}

              <div className="grid gap-5 lg:grid-cols-12">
                <div className="campus-card p-5 lg:col-span-7 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">College Display Name</label>
                      <input
                        value={editDraft.name}
                        onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                        className="campus-input w-full px-3.5 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Brand Color</label>
                      <input
                        value={editDraft.primaryColor}
                        onChange={(e) => setEditDraft({ ...editDraft, primaryColor: e.target.value })}
                        className="campus-input w-full px-3.5 py-2 font-mono-num text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Tagline</label>
                    <input
                      value={editDraft.tagline}
                      onChange={(e) => setEditDraft({ ...editDraft, tagline: e.target.value })}
                      className="campus-input w-full px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">About Text</label>
                    <textarea
                      rows={3}
                      value={editDraft.aboutText}
                      onChange={(e) => setEditDraft({ ...editDraft, aboutText: e.target.value })}
                      className="campus-input w-full px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Principal&apos;s Message</label>
                    <textarea
                      rows={3}
                      value={editDraft.principalMessage}
                      onChange={(e) => setEditDraft({ ...editDraft, principalMessage: e.target.value })}
                      className="campus-input w-full px-3.5 py-2 text-sm"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] px-4 py-3 text-xs">
                    <div>
                      <div className="font-semibold text-[var(--text-primary)]">Show &ldquo;Powered by CampusOS&rdquo; footer link</div>
                      <div className="text-[11px] text-[var(--text-muted)]">Optional attribution badge on your published institutional website.</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={editDraft.showPoweredBy !== false}
                      onChange={(e) => setEditDraft({ ...editDraft, showPoweredBy: e.target.checked })}
                      className="h-4 w-4 accent-[#7C3AED]"
                    />
                  </label>
                </div>

                <div className="campus-card p-5 lg:col-span-5">
                  <h3 className="text-sm font-bold mb-3">Toggle Enabled Pages ({editDraft.enabledPages.length} / 25)</h3>
                  <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
                    {WEBSITE_PAGES_CATALOG.map((p) => {
                      const on = editDraft.enabledPages.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          onClick={() => {
                            const next = on
                              ? editDraft.enabledPages.filter((id) => id !== p.id)
                              : [...editDraft.enabledPages, p.id];
                            setEditDraft({ ...editDraft, enabledPages: next });
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-xs ${
                            on ? 'bg-[#7C3AED]/20 text-[var(--text-primary)] font-semibold' : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]'
                          }`}
                        >
                          <span>{p.label}</span>
                          <span>{on ? 'ON' : 'OFF'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : activeScreen === 'Mark Attendance' || (activeScreen === 'Attendance' && activeRole !== 'student' && activeRole !== 'parent') ? (
            <div className="space-y-5">
              <div className="campus-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold">
                      <CalendarCheck className="h-5 w-5 text-[#10B981]" /> Mark Live Attendance
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Session keys prevent duplicate entries for the same class, date, and period.
                    </p>
                  </div>
                  <button
                    onClick={handleSaveAttendance}
                    className="campus-btn-primary rounded-xl px-5 py-2 text-xs font-bold"
                  >
                    Save Attendance Register
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">Department</label>
                    <select value={attDept} onChange={(e) => setAttDept(e.target.value)} className="campus-input w-full px-2.5 py-2 text-xs">
                      <option value="All">All Departments</option>
                      {uniqueDepts.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">Semester</label>
                    <select value={attSemester} onChange={(e) => setAttSemester(Number(e.target.value))} className="campus-input w-full px-2.5 py-2 text-xs">
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                        <option key={sem} value={sem}>Sem {sem}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">Section</label>
                    <select value={attSection} onChange={(e) => setAttSection(e.target.value)} className="campus-input w-full px-2.5 py-2 text-xs">
                      {['A', 'B', 'C'].map((sec) => (
                        <option key={sec} value={sec}>Section {sec}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">Subject</label>
                    <select value={attSubject} onChange={(e) => setAttSubject(e.target.value)} className="campus-input w-full px-2.5 py-2 text-xs">
                      <option>Data Structures</option>
                      <option>Operating Systems</option>
                      <option>Machine Learning</option>
                      <option>Database Systems</option>
                      <option>Digital Electronics</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">Date</label>
                    <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} className="campus-input w-full px-2.5 py-2 font-mono-num text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-[var(--text-muted)]">Session</label>
                    <select value={attSession} onChange={(e) => setAttSession(e.target.value)} className="campus-input w-full px-2.5 py-2 text-xs">
                      <option>Morning 1</option>
                      <option>Morning 2</option>
                      <option>Afternoon 1</option>
                      <option>Lab</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
                      <input
                        type="checkbox"
                        checked={allowSessionOverwrite}
                        onChange={(e) => setAllowSessionOverwrite(e.target.checked)}
                        className="accent-[#7C3AED]"
                      />
                      Update existing session if this class period was already recorded
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
                      <input
                        type="checkbox"
                        checked={attAllSemSec}
                        onChange={(e) => setAttAllSemSec(e.target.checked)}
                        className="accent-[#10B981]"
                      />
                      Show all semesters &amp; sections
                    </label>
                  </div>
                  <span className="font-mono-num rounded-lg bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-secondary)]">
                    Showing {filteredAttStudents.length} student{filteredAttStudents.length === 1 ? '' : 's'}
                  </span>
                </div>

                {attWarnMsg && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#FDE68A]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{attWarnMsg}</span>
                  </div>
                )}
                {attSavedMsg && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-3 text-xs text-[#10B981]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{attSavedMsg}</span>
                  </div>
                )}

                <div className="divide-y divide-[var(--border-card)]">
                  {filteredAttStudents.length === 0 ? (
                    <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-6 text-center text-xs text-[var(--text-muted)]">
                      No students match Department &ldquo;{attDept}&rdquo;, Semester {attSemester}, Section {attSection}. Select a different semester/section or enable &ldquo;Show all semesters &amp; sections&rdquo;.
                    </div>
                  ) : (
                  filteredAttStudents.map((s) => {
                    const current = attMarks[s.studentId] || 'present';
                    return (
                      <div key={s.studentId} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                        <div>
                          <span className="font-semibold">{s.fullName}</span>{' '}
                          <span className="font-mono-num text-xs text-[var(--text-muted)]">
                            ({s.rollNo} · {s.department})
                          </span>
                        </div>
                        <div className="flex gap-1.5">
                          {(['present', 'late', 'absent'] as const).map((st) => (
                            <button
                              key={st}
                              onClick={() => setAttMarks({ ...attMarks, [s.studentId]: st })}
                              className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize ${
                                current === st
                                  ? st === 'present'
                                    ? 'bg-[#10B981] text-white'
                                    : st === 'late'
                                    ? 'bg-[#F59E0B] text-black'
                                    : 'bg-[#EF4444] text-white'
                                  : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })
                  )}
                </div>
              </div>

              {/* Shortage Calculator Widget */}
              <div className="campus-card p-5">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Calculator className="h-4 w-4 text-[#C084FC]" /> Attendance Shortage Calculator
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Classes Attended</label>
                    <input type="number" min={0} value={calcAttended} onChange={(e) => setCalcAttended(Number(e.target.value) || 0)} className="campus-input w-full px-3 py-2 font-mono-num text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Total Classes Held</label>
                    <input type="number" min={1} value={calcTotal} onChange={(e) => setCalcTotal(Math.max(1, Number(e.target.value) || 1))} className="campus-input w-full px-3 py-2 font-mono-num text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Target %</label>
                    <input type="number" min={50} max={95} value={calcTarget} onChange={(e) => setCalcTarget(Number(e.target.value) || 75)} className="campus-input w-full px-3 py-2 font-mono-num text-sm" />
                  </div>
                  <div className={`rounded-xl border p-3 text-xs ${shortageCalc.isShort ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]' : 'border-[#10B981]/40 bg-[#10B981]/10 text-[#6EE7B7]'}`}>
                    <div className="font-mono-num text-lg font-extrabold">{shortageCalc.currentPct}%</div>
                    <div>
                      {shortageCalc.isShort
                        ? `Attend next ${shortageCalc.classesNeededToReachTarget} classes to reach ${shortageCalc.targetPct}%.`
                        : `Safe margin: may miss up to ${shortageCalc.safeClassesCanMiss} classes.`}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : activeScreen === 'Attendance' && (activeRole === 'student' || activeRole === 'parent') ? (
            <div className="space-y-5">
              <div className="campus-card p-5 space-y-3">
                <h2 className="text-lg font-bold">My Personal Attendance (Private Record)</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Access policies restrict visibility strictly to your own authorized attendance history.
                </p>
                <div className="space-y-2">
                  {ownAttendance.length > 0 ? (
                    ownAttendance.map((a) => (
                      <div key={a.recordId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-xs">
                        <span><strong>{a.subject}</strong> · {a.date} · {a.classSession || 'Session'} ({a.markedByName})</span>
                        <span className={`font-bold uppercase ${a.status === 'present' ? 'text-[#10B981]' : a.status === 'late' ? 'text-[#F59E0B]' : 'text-[#EF4444]'}`}>
                          {a.status}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-[var(--text-muted)]">No attendance sessions recorded yet for this student.</div>
                  )}
                </div>
              </div>

              <div className="campus-card p-5">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Calculator className="h-4 w-4 text-[#C084FC]" /> Personal Shortage Calculator
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Classes Attended</label>
                    <input type="number" min={0} value={calcAttended} onChange={(e) => setCalcAttended(Number(e.target.value) || 0)} className="campus-input w-full px-3 py-2 font-mono-num text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Total Held</label>
                    <input type="number" min={1} value={calcTotal} onChange={(e) => setCalcTotal(Math.max(1, Number(e.target.value) || 1))} className="campus-input w-full px-3 py-2 font-mono-num text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-muted)]">Target %</label>
                    <input type="number" min={50} max={95} value={calcTarget} onChange={(e) => setCalcTarget(Number(e.target.value) || 75)} className="campus-input w-full px-3 py-2 font-mono-num text-sm" />
                  </div>
                  <div className={`rounded-xl border p-3 text-xs ${shortageCalc.isShort ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]' : 'border-[#10B981]/40 bg-[#10B981]/10 text-[#6EE7B7]'}`}>
                    <div className="font-mono-num text-lg font-extrabold">{shortageCalc.currentPct}%</div>
                    <div>
                      {shortageCalc.isShort
                        ? `Attend next ${shortageCalc.classesNeededToReachTarget} classes.`
                        : `Can miss up to ${shortageCalc.safeClassesCanMiss} classes.`}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : activeScreen === 'Campus Intelligence' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-2xl font-extrabold">
                    <Brain className="h-6 w-6 text-[#C084FC]" /> Campus Intelligence
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Real-time risk bands and department analytics calculated directly from authorized campus records.
                  </p>
                </div>
                <button
                  onClick={() => setCommonView('ai_assistant')}
                  className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
                >
                  <Bot className="h-4 w-4" /> Ask Anonymized AI Assistant
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'At-Risk (<75%)', val: intelligence.atRiskCount, tone: 'text-[#FCA5A5]' },
                  { label: 'Early Warning (75–82%)', val: intelligence.warningCount, tone: 'text-[#FDE68A]' },
                  { label: 'On Track (>82%)', val: intelligence.strongCount, tone: 'text-[#6EE7B7]' },
                  { label: 'Pending Fees', val: intelligence.pendingFeeCount, tone: 'text-[#C084FC]' },
                ].map((c) => (
                  <div key={c.label} className="campus-card-glow p-5">
                    <div className="text-xs text-[var(--text-muted)]">{c.label}</div>
                    <div className={`font-mono-num mt-1.5 text-3xl font-extrabold ${c.tone}`}>{c.val}</div>
                  </div>
                ))}
              </div>

              <div className="grid gap-5 lg:grid-cols-12">
                <div className="campus-card p-5 lg:col-span-7">
                  <h3 className="mb-3 text-sm font-bold">Department Average Attendance (%)</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={intelligence.departments}>
                        <XAxis dataKey="department" stroke="#94a3b8" fontSize={11} />
                        <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                        <Tooltip contentStyle={{ background: '#080d1c', border: '1px solid #7c3aed', borderRadius: 8 }} />
                        <Bar dataKey="avgAttendance" fill="#A855F7" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="campus-card p-5 lg:col-span-5 space-y-3">
                  <h3 className="text-sm font-bold">Recommended Actions</h3>
                  {intelligence.recommendations.map((rec) => (
                    <div key={rec.title} className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--text-primary)]">{rec.title}</span>
                        <span className={`font-mono-num text-[10px] font-bold uppercase ${rec.priority === 'high' ? 'text-[#FCA5A5]' : rec.priority === 'medium' ? 'text-[#FDE68A]' : 'text-[#6EE7B7]'}`}>
                          {rec.priority}
                        </span>
                      </div>
                      <p className="mt-1 text-[var(--text-muted)]">{rec.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : activeScreen === 'Students' || activeScreen === 'Department Students' ? (
            <div className="campus-card overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] p-4">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#A855F7]" /> Student Directory ({filteredStudents.length} of {students.length} Records)
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search name, roll no, email..."
                    className="campus-input px-3 py-1.5 text-xs"
                  />
                  <select
                    value={studentDeptFilter}
                    onChange={(e) => setStudentDeptFilter(e.target.value)}
                    className="campus-input px-2.5 py-1.5 text-xs"
                  >
                    {studentDepartments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <button
                    onClick={() =>
                      exportRowsToCsv(
                        `students-${activeCollege.slug}.csv`,
                        ['Roll No', 'Name', 'Email', 'Department', 'Semester', 'Attendance %', 'CGPA', 'Fee Status'],
                        filteredStudents.map((s) => [s.rollNo, s.fullName, s.email, s.department, s.semester, s.attendancePct, s.cgpa, s.feeStatus])
                      )
                    }
                    className="campus-btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                  >
                    Export CSV
                  </button>
                </div>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Roll No</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Sem</th>
                    <th className="px-4 py-3 text-right">Attendance</th>
                    <th className="px-4 py-3 text-right">CGPA</th>
                    <th className="px-4 py-3">Fees</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-card)]">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[var(--text-muted)]">
                        No students match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => (
                      <tr key={s.studentId}>
                        <td className="px-4 py-2.5 font-mono-num">{s.rollNo}</td>
                        <td className="px-4 py-2.5 font-semibold">{s.fullName}</td>
                        <td className="px-4 py-2.5 text-[var(--text-secondary)]">{s.department}</td>
                        <td className="px-4 py-2.5 font-mono-num">{s.semester}</td>
                        <td className="px-4 py-2.5 text-right font-mono-num">{s.attendancePct}%</td>
                        <td className="px-4 py-2.5 text-right font-mono-num">{s.cgpa}</td>
                        <td className="px-4 py-2.5 uppercase font-semibold">
                          <span className={s.feeStatus === 'paid' ? 'text-[#10B981]' : s.feeStatus === 'partial' ? 'text-[#F59E0B]' : 'text-[#EF4444]'}>
                            {s.feeStatus}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : activeScreen === 'Faculty' ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {faculty.map((f) => (
                <div key={f.facultyId} className="campus-card p-5">
                  <div className="text-sm font-bold">{f.fullName}</div>
                  <div className="text-xs text-[#C084FC]">{f.designation}</div>
                  <div className="mt-1 text-xs text-[var(--text-muted)]">{f.department} · {f.experienceYears} yrs exp.</div>
                  <div className="mt-3 text-xs text-[var(--text-secondary)]">
                    Subjects: {f.subjects.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          ) : activeScreen === 'Admissions' ? (
            <div className="campus-card overflow-x-auto">
              <div className="border-b border-[var(--border-card)] p-4 text-sm font-bold">
                Online Admission Applications ({admissions.length})
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Applicant</th>
                    <th className="px-4 py-3">Program</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-card)]">
                  {admissions.map((a) => (
                    <tr key={a.applicationId}>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{a.applicantName}</div>
                        <div className="text-[var(--text-muted)]">{a.email}</div>
                      </td>
                      <td className="px-4 py-3">{a.program}</td>
                      <td className="px-4 py-3 font-mono-num">{a.score}</td>
                      <td className="px-4 py-3 uppercase font-bold">{a.status}</td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          onClick={() => onUpdateAdmissionStatus(a.applicationId, 'accepted')}
                          className="rounded-lg bg-[#10B981]/20 px-2.5 py-1 text-[#10B981] font-semibold"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => onUpdateAdmissionStatus(a.applicationId, 'rejected')}
                          className="rounded-lg bg-[#EF4444]/20 px-2.5 py-1 text-[#EF4444] font-semibold"
                        >
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : activeScreen === 'Users & Invites' ? (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="campus-card p-5 lg:col-span-5">
                <h3 className="flex items-center gap-2 text-sm font-bold">
                  <UserPlus className="h-4 w-4 text-[#A855F7]" /> Issue Role Invitation
                </h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!invEmail.trim()) return;
                    onAddInvitation(invEmail.trim(), invRole, invDept);
                    setInvEmail('');
                  }}
                  className="mt-4 space-y-3"
                >
                  <input required type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} placeholder="recipient@college.edu" className="campus-input w-full px-3 py-2 text-xs" />
                  <select value={invRole} onChange={(e) => setInvRole(e.target.value as PortalRole)} className="campus-input w-full px-3 py-2 text-xs">
                    {PORTAL_ROLES.map((r) => (
                      <option key={r.id} value={r.id}>{r.shortLabel}</option>
                    ))}
                  </select>
                  <input value={invDept} onChange={(e) => setInvDept(e.target.value)} placeholder="Department" className="campus-input w-full px-3 py-2 text-xs" />
                  <button type="submit" className="campus-btn-primary w-full rounded-xl py-2 text-xs font-bold">
                    Create Invitation
                  </button>
                </form>
              </div>
              <div className="campus-card p-5 lg:col-span-7 space-y-2">
                <h3 className="text-sm font-bold">Issued Invitations</h3>
                {invitations.map((i) => (
                  <div key={i.inviteId} className="flex flex-wrap items-center justify-between rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-xs">
                    <div>
                      <span className="font-mono-num font-bold text-[#C084FC]">{i.inviteId}</span> · {i.email} ({i.role})
                    </div>
                    <span className="uppercase font-bold text-[#10B981]">{i.status}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : activeScreen === 'Data Import' ? (
            <div className="campus-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-bold">
                    <FileSpreadsheet className="h-5 w-5 text-[#10B981]" /> Secure CSV Student Import
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Map columns, validate emails/bounds, detect duplicates against existing roster, and preview before importing.
                  </p>
                </div>
                <label className="campus-btn-secondary inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold">
                  <Upload className="h-3.5 w-3.5" /> Upload CSV File
                  <input type="file" accept=".csv,text/csv" onChange={handleCsvFileUpload} className="hidden" />
                </label>
              </div>

              <textarea
                rows={5}
                value={csvRaw}
                onChange={(e) => setCsvRaw(e.target.value)}
                className="campus-input w-full p-3 font-mono-num text-xs"
              />
              <button
                onClick={() => handleParseCsv()}
                className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> Parse &amp; Map Columns
              </button>

              {csvHeaders.length > 0 && (
                <div className="space-y-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#C084FC]">
                    1. Column Mapping ({csvParsedRows.length} rows detected)
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {STUDENT_CSV_FIELDS.map((field) => (
                      <div key={field.key}>
                        <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                          {field.label} {field.required ? '*' : ''}
                        </label>
                        <select
                          value={csvMapping[field.key] || ''}
                          onChange={(e) => setCsvMapping({ ...csvMapping, [field.key]: e.target.value || undefined })}
                          className="campus-input w-full px-2.5 py-1.5 text-xs"
                        >
                          <option value="">— Ignore —</option>
                          {csvHeaders.map((h) => (
                            <option key={h} value={h}>{h}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  {csvValidation && (
                    <div className="space-y-3 border-t border-[var(--border-card)] pt-4">
                      <div className="grid gap-3 sm:grid-cols-3 text-xs">
                        <div className="rounded-lg bg-[#10B981]/15 p-3 text-[#6EE7B7]">
                          <strong className="font-mono-num text-base">{csvValidation.validStudents.length}</strong> Valid rows ready
                        </div>
                        <div className="rounded-lg bg-[#F59E0B]/15 p-3 text-[#FDE68A]">
                          <strong className="font-mono-num text-base">{csvValidation.duplicates.length}</strong> Duplicates skipped
                        </div>
                        <div className="rounded-lg bg-[#EF4444]/15 p-3 text-[#FCA5A5]">
                          <strong className="font-mono-num text-base">{csvValidation.errors.length}</strong> Invalid rows flagged
                        </div>
                      </div>

                      {(csvValidation.duplicates.length > 0 || csvValidation.errors.length > 0) && (
                        <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg bg-black/25 p-3 text-[11px]">
                          {[...csvValidation.duplicates, ...csvValidation.errors].map((issue, idx) => (
                            <div key={idx} className={issue.type === 'duplicate' ? 'text-[#FDE68A]' : 'text-[#FCA5A5]'}>
                              Row {issue.rowIndex} ({issue.rollNo}): {issue.reason}
                            </div>
                          ))}
                        </div>
                      )}

                      <button
                        disabled={csvValidation.validStudents.length === 0}
                        onClick={handleCommitCsvImport}
                        className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" /> Import {csvValidation.validStudents.length} Valid Record(s)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {csvMsg && (
                <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-4 py-2.5 text-xs font-semibold text-[#6EE7B7]">
                  {csvMsg}
                </div>
              )}
            </div>
          ) : activeScreen === 'Support Access' || activeScreen === 'Approvals' || activeScreen === 'Privacy Center' ? (
            <div className="space-y-5">
              <div className="campus-card p-6 space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <ShieldCheck className="h-5 w-5 text-[#10B981]" /> College Privacy Control Center
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Your institution owns its records. Normal platform administrators can view only operational metadata — private student, faculty, attendance, marks, admissions, and financial records remain locked unless you grant time-limited approval below.
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  {[
                    { label: 'Student PII', state: 'Blocked for Super Admin' },
                    { label: 'Attendance & Marks', state: 'Blocked for Super Admin' },
                    { label: 'Admissions & Grievances', state: 'Blocked for Super Admin' },
                    { label: 'Salaries & Ledgers', state: 'Blocked for Super Admin' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-[#10B981]/25 bg-[#10B981]/5 p-3.5">
                      <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                        <Lock className="h-3.5 w-3.5 text-[#10B981]" /> {item.label}
                      </div>
                      <div className="mt-1 text-[11px] text-[#6EE7B7]">{item.state}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="campus-card p-6 space-y-3">
                <h3 className="flex items-center gap-2 text-base font-bold">
                  <KeyRound className="h-5 w-5 text-[#F59E0B]" /> Temporary Support Access Requests
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Every approved request expires automatically after 24 hours and can be revoked instantly.
                </p>
                {collegeAccessReqs.length === 0 ? (
                  <div className="text-xs text-[var(--text-muted)]">No support access requests for this college.</div>
                ) : (
                  collegeAccessReqs.map((r) => (
                    <div key={r.requestId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-surface-elevated)] p-4 text-xs">
                      <div>
                        <div className="font-bold">
                          Scope: <span className="uppercase text-[#C084FC]">{r.scope}</span> · Status:{' '}
                          <span className="uppercase">{r.status}</span>
                        </div>
                        <p className="mt-1 text-[var(--text-secondary)]">{r.reason}</p>
                      </div>
                      <div className="flex gap-2">
                        {r.status === 'pending' && (
                          <>
                            <button onClick={() => onDecideAccessRequest(r.requestId, 'approved')} className="rounded-lg bg-[#10B981]/20 px-3 py-1.5 font-bold text-[#10B981]">
                              Approve (24h)
                            </button>
                            <button onClick={() => onDecideAccessRequest(r.requestId, 'denied')} className="rounded-lg bg-[#EF4444]/20 px-3 py-1.5 font-bold text-[#EF4444]">
                              Deny
                            </button>
                          </>
                        )}
                        {r.status === 'approved' && (
                          <button onClick={() => onDecideAccessRequest(r.requestId, 'revoked')} className="rounded-lg bg-[#EF4444]/20 px-3 py-1.5 font-bold text-[#EF4444]">
                            Revoke Access Now
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : activeScreen === 'Grievances' ? (
            <div className="campus-card p-6 space-y-3">
              <h2 className="text-lg font-bold">Private Grievances ({grievances.length})</h2>
              {grievances.map((g) => (
                <div key={g.grievanceId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-surface-elevated)] p-4 text-xs">
                  <div>
                    <div className="font-bold">{g.subject} <span className="text-[var(--text-muted)]">({g.category})</span></div>
                    <p className="mt-1 text-[var(--text-secondary)]">{g.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="uppercase font-semibold text-[#C084FC]">{g.status}</span>
                    {g.status !== 'resolved' && (
                      <button
                        onClick={() => onUpdateGrievanceStatus(g.grievanceId, 'resolved')}
                        className="rounded-lg bg-[#10B981]/20 px-3 py-1 text-[#10B981] font-semibold"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : activeScreen === 'Subscription & Billing' ? (
            <SubscriptionManagerPanel
              mode="college_admin"
              college={activeCollege}
              students={students}
            />
          ) : activeScreen === 'Fees' && (activeRole === 'student' || activeRole === 'parent') ? (
            <StudentFeePaymentSimulator
              authMode={authMode}
              activeRole={activeRole}
              college={activeCollege}
              student={ownStudent}
            />
          ) : resolveOperationalModule(activeScreen) ? (
            <div className="space-y-3">
              {effectiveMode === 'max' && (
                <div className="flex justify-end">
                  <button
                    onClick={() => setShowSimulatorPreview((v) => !v)}
                    className="campus-btn-secondary rounded-xl px-3 py-1.5 text-[11px] font-semibold"
                  >
                    {showSimulatorPreview ? '← Back to Live Database Module' : 'Open Interactive Preview Simulator'}
                  </button>
                </div>
              )}
              {showSimulatorPreview && effectiveMode === 'max' ? (
                /route|vehicle|fleet|bus|transport/i.test(activeScreen) ? (
                  <LiveBusGpsSimulator college={activeCollege} />
                ) : /exam|result|revaluation|hall/i.test(activeScreen) ? (
                  <OnlineExamHallTicketSimulator college={activeCollege} student={ownStudent} />
                ) : /certificate/i.test(activeScreen) ? (
                  <DigitalCertificatesSimulator college={activeCollege} student={ownStudent} activeRole={activeRole} />
                ) : /payroll|reconcil|expense|receipt|collection|scholarship|fee/i.test(activeScreen) ? (
                  <PayrollReconciliationSimulator college={activeCollege} faculty={faculty} />
                ) : /book|catalog|issue|return|fine|library/i.test(activeScreen) ? (
                  <LibraryBarcodeSimulator student={ownStudent} onOpenFees={() => setActiveScreen('Fees')} />
                ) : /room|mess|hostel|gate|outpass/i.test(activeScreen) ? (
                  <HostelGatePassSimulator activeRole={activeRole} />
                ) : (
                  <PlacementDriveSimulator college={activeCollege} student={ownStudent} />
                )
              ) : (
                <OperationalModules
                  moduleKey={resolveOperationalModule(activeScreen)!}
                  activeRole={activeRole}
                  authMode={authMode}
                  college={activeCollege}
                  students={students}
                  faculty={faculty}
                  userName={userName}
                />
              )}
            </div>
          ) : /qr|biometric/i.test(activeScreen) ? (
            <QrAttendanceScannerSimulator college={activeCollege} students={students} />
          ) : /communication|alert|sms|whatsapp/i.test(activeScreen) ? (
            <MessagingAlertSimulator college={activeCollege} />
          ) : /verification queue|seat intake|allotment/i.test(activeScreen) ? (
            <AdmissionAllotmentSimulator college={activeCollege} onOpenFees={() => setActiveScreen('Fees')} />
          ) : /study material|resource/i.test(activeScreen) ? (
            <StudyMaterialVaultSimulator college={activeCollege} />
          ) : (
            <PortalScreenViews
              screen={activeScreen}
              activeRole={activeRole}
              college={activeCollege}
              students={students}
              faculty={faculty}
              onOpenAi={() => setCommonView('ai_assistant')}
            />
          )}
        </main>
      </div>

      {/* Global Search Ctrl+K Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-24 p-4 backdrop-blur-sm">
          <div className="campus-card-glow w-full max-w-lg p-5">
            <div className="flex items-center gap-2 border-b border-[var(--border-card)] pb-3">
              <Search className="h-4 w-4 text-[#C084FC]" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${roleMeta.shortLabel} screens...`}
                className="flex-1 bg-transparent text-sm focus:outline-none"
              />
              <button onClick={() => setSearchOpen(false)}>
                <X className="h-4 w-4 text-[var(--text-muted)]" />
              </button>
            </div>
            <div className="mt-3 max-h-60 space-y-1 overflow-y-auto">
              {searchHits.map((scr) => (
                <button
                  key={scr}
                  onClick={() => {
                    setCommonView(null);
                    setActiveScreen(scr);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-[#7C3AED]/20"
                >
                  <span>{scr}</span>
                  <Calendar className="h-3.5 w-3.5 opacity-40" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Floating Quick Ask AI Button */}
      {commonView !== 'ai_assistant' && !isAiScreen && (
        <button
          onClick={() => setCommonView('ai_assistant')}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#2563EB] px-4 py-3 text-xs font-bold text-white shadow-xl shadow-purple-900/40 transition-transform hover:scale-105"
          aria-label="Open CampusOS AI Assistant"
        >
          <Bot className="h-4 w-4" />
          <span>Ask AI</span>
        </button>
      )}
    </div>
  );
}
