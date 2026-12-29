import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line,
  PieChart,
  Pie,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Edit3,
  Eye,
  RotateCcw,
  UserX,
  XCircle,
} from 'lucide-react';
import {
  AdmissionRecord,
  AttendanceRecord,
  CollegeSummary,
  FacultyRecord,
  PortalRole,
  StudentRecord,
} from '../../../types/campus';
import {
  AcademicCalendarItem,
  AttendanceCorrectionReq,
  CourseProgramItem,
  PrincipalDataset,
  WEEKLY_ATTENDANCE_SERIES,
} from '../../../data/principalRichData';
import { canPerform } from '../../../lib/rbac';
import { calculateAttendanceShortage } from '../../../lib/campusLogic';
import { CAMPUS_ASSETS } from '../../../data/demoSeed';
import { ResilientImage } from '../../shared/CampusBrand';
import {
  ChartCard,
  ConfirmActionModal,
  DataToolbar,
  DetailDrawer,
  exportToCsv,
  KpiCard,
  SortableTable,
  StatusBadge,
  SubpageTabs,
} from './PrincipalPrimitives';

const PIE_COLORS = ['#7C3AED', '#2563EB', '#10B981', '#F59E0B', '#EC4899'];

interface AcademicModulesProps {
  section: 'Students' | 'Faculty' | 'Academics' | 'Attendance' | 'Examinations';
  activeRole: PortalRole;
  college: CollegeSummary;
  students: StudentRecord[];
  faculty: FacultyRecord[];
  attendance: AttendanceRecord[];
  admissions: AdmissionRecord[];
  dataset: PrincipalDataset;
  onUpdateDataset: (updater: (prev: PrincipalDataset) => PrincipalDataset) => void;
  onAddStudent: (s: StudentRecord) => void;
  onAddAudit: (action: string, target: string, reason?: string) => void;
  onNotify: (msg: string) => void;
}

export function AcademicModules({
  section,
  activeRole,
  college,
  students,
  faculty,
  attendance,
  admissions,
  dataset,
  onUpdateDataset,
  onAddStudent,
  onAddAudit,
  onNotify,
}: AcademicModulesProps) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [academicYear, setAcademicYear] = useState('2026-27');
  const [semesterFilter, setSemesterFilter] = useState('All');
  const [subTab, setSubTab] = useState<string>('');

  // Local soft-lifecycle maps so shared student/faculty arrays stay intact
  const [studentLifecycle, setStudentLifecycle] = useState<Record<string, 'active' | 'archived' | 'withdrawn'>>({});
  const [studentOverrides, setStudentOverrides] = useState<Record<string, Partial<StudentRecord>>>({});
  const [facultyLifecycle, setFacultyLifecycle] = useState<Record<string, 'active' | 'archived' | 'deactivated'>>({});
  const [facultyOverrides, setFacultyOverrides] = useState<Record<string, Partial<FacultyRecord>>>({});

  // Drawer & Confirm Modal state
  const [drawerStudent, setDrawerStudent] = useState<StudentRecord | null>(null);
  const [editStudentMode, setEditStudentMode] = useState(false);
  const [createStudentOpen, setCreateStudentOpen] = useState(false);
  const [newStudentForm, setNewStudentForm] = useState({
    fullName: '',
    rollNo: '',
    email: '',
    department: 'CSE',
    semester: 4,
    section: 'A',
    parentContact: '',
  });

  const [drawerFaculty, setDrawerFaculty] = useState<FacultyRecord | null>(null);
  const [editFacultyMode, setEditFacultyMode] = useState(false);
  const [drawerCourse, setDrawerCourse] = useState<CourseProgramItem | null>(null);
  const [createCourseOpen, setCreateCourseOpen] = useState(false);
  const [newCourseForm, setNewCourseForm] = useState({
    code: '',
    name: '',
    department: 'CSE',
    degree: 'B.Tech' as CourseProgramItem['degree'],
    intake: 120,
    regulation: 'R23',
  });

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    previousValue?: string;
    updatedValue?: string;
    confirmLabel: string;
    confirmTone?: 'primary' | 'danger' | 'success';
    onConfirm: (reason: string) => void;
  }>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'Confirm',
    onConfirm: () => {},
  });

  const departments = useMemo(() => {
    const set = new Set<string>(['CSE', 'AIML', 'ECE', 'EEE', 'Mechanical', 'Civil']);
    students.forEach((s) => set.add(s.department));
    faculty.forEach((f) => set.add(f.department));
    return Array.from(set);
  }, [students, faculty]);

  // ---------- 1. STUDENTS ----------
  if (section === 'Students') {
    const tabs = [
      'All Students',
      'New Admissions',
      'Department-wise Students',
      'Student Profiles',
      'Academic Performance',
      'Attendance Monitoring',
      'Scholarships',
      'Student Withdrawals',
      'At-Risk Students',
      'Student Reports',
    ];
    const currentTab = tabs.includes(subTab) ? subTab : tabs[0];
    const canCreate = canPerform(activeRole, 'students', 'create');
    const canEdit = canPerform(activeRole, 'students', 'edit');
    const canArchive = canPerform(activeRole, 'students', 'archive');
    const canRestore = canPerform(activeRole, 'students', 'restore');

    const enrichedStudents = students.map((s) => ({
      ...s,
      ...(studentOverrides[s.studentId] || {}),
      lifecycleStatus: studentLifecycle[s.studentId] || 'active',
    }));

    const filtered = enrichedStudents.filter((s) => {
      if (deptFilter !== 'All' && s.department !== deptFilter) return false;
      if (semesterFilter !== 'All' && String(s.semester) !== semesterFilter) return false;
      if (statusFilter !== 'All' && s.lifecycleStatus !== statusFilter.toLowerCase()) return false;
      if (currentTab === 'At-Risk Students' && s.attendancePct >= dataset.settings.minAttendancePct) return false;
      if (currentTab === 'Student Withdrawals' && s.lifecycleStatus !== 'withdrawn') return false;
      if (currentTab === 'Scholarships' && s.cgpa < 8.5) return false;
      if (
        search &&
        !`${s.fullName} ${s.rollNo} ${s.department} ${s.email}`.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    const deptChartData = departments.slice(0, 6).map((dept) => ({
      dept,
      count: enrichedStudents.filter((s) => s.department === dept && s.lifecycleStatus === 'active').length,
    }));

    const statusPie = [
      { name: 'Active', value: enrichedStudents.filter((s) => s.lifecycleStatus === 'active').length },
      { name: 'Archived', value: enrichedStudents.filter((s) => s.lifecycleStatus === 'archived').length + 4 },
      { name: 'Withdrawn', value: enrichedStudents.filter((s) => s.lifecycleStatus === 'withdrawn').length + 2 },
    ];

    const riskBands = [
      { band: 'Safe (≥85%)', count: enrichedStudents.filter((s) => s.attendancePct >= 85).length },
      { band: 'Watch (75–84%)', count: enrichedStudents.filter((s) => s.attendancePct >= 75 && s.attendancePct < 85).length },
      { band: 'At-Risk (<75%)', count: enrichedStudents.filter((s) => s.attendancePct < 75).length },
    ];

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold">Students Management</h2>
            <p className="text-xs text-[var(--text-muted)]">
              {college.name} · Academic progress, enrollment lifecycle, scholarships & attendance risk review.
            </p>
          </div>
          <span className="rounded-lg border border-purple-400/30 bg-purple-500/15 px-2.5 py-1 text-[11px] font-semibold text-purple-200">
            Soft-Delete Enabled (Historical Records Preserved)
          </span>
        </div>

        <SubpageTabs tabs={tabs} activeTab={currentTab} onSelect={setSubTab} />

        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Total Active Students" value={enrichedStudents.filter((s) => s.lifecycleStatus === 'active').length} sub="Current authorized roster" />
          <KpiCard label="Average CGPA" value={(enrichedStudents.reduce((a, b) => a + b.cgpa, 0) / Math.max(1, enrichedStudents.length)).toFixed(2)} tone="text-emerald-300" />
          <KpiCard label="At-Risk (<75%)" value={enrichedStudents.filter((s) => s.attendancePct < 75).length} tone="text-rose-300" sub="Requires mentor/HOD review" />
          <KpiCard label="New Admissions" value={admissions.length} tone="text-sky-300" sub="Submitted via college portal" />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <ChartCard title="Students by Department" subtitle="Active enrollment" caption="Authorized Roster">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={deptChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="dept" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                <Bar dataKey="count" fill="#7C3AED" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Enrollment Status" subtitle="Active vs archived vs withdrawn" caption="Soft Lifecycle">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={statusPie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                  {statusPie.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Attendance Risk Bands" subtitle="Threshold: 75%" caption="Live Calc">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={riskBands} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <YAxis dataKey="band" type="category" width={100} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                  {riskBands.map((b, i) => (
                    <Cell key={b.band} fill={i === 0 ? '#10B981' : i === 1 ? '#F59E0B' : '#EF4444'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <DataToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search roll no, name, email..."
          deptFilter={deptFilter}
          onDeptFilterChange={setDeptFilter}
          departments={departments}
          semesterFilter={semesterFilter}
          onSemesterFilterChange={setSemesterFilter}
          academicYear={academicYear}
          onAcademicYearChange={setAcademicYear}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          statuses={['Active', 'Archived', 'Withdrawn']}
          onExportCsv={() =>
            exportToCsv(
              `${college.slug}-students-${academicYear}.csv`,
              ['Roll No', 'Name', 'Department', 'Semester', 'Section', 'Attendance %', 'CGPA', 'Fee Status', 'Lifecycle'],
              filtered.map((s) => [s.rollNo, s.fullName, s.department, s.semester, s.section || 'A', s.attendancePct, s.cgpa, s.feeStatus, s.lifecycleStatus])
            )
          }
          onPrint={() => window.print()}
          createLabel={canCreate ? 'Add Student' : undefined}
          onCreate={canCreate ? () => setCreateStudentOpen(true) : undefined}
        />

        <SortableTable
          rows={filtered}
          rowKey={(r) => r.studentId}
          columns={[
            { key: 'rollNo', label: 'Roll No', sortValue: (r) => r.rollNo, render: (r) => <span className="font-mono-num font-semibold text-purple-200">{r.rollNo}</span> },
            { key: 'fullName', label: 'Student Name', sortValue: (r) => r.fullName, render: (r) => <div><div className="font-semibold text-white">{r.fullName}</div><div className="text-[10px] text-slate-400">{r.email}</div></div> },
            { key: 'dept', label: 'Dept', sortValue: (r) => r.department, render: (r) => r.department },
            { key: 'sem', label: 'Year / Sem', sortValue: (r) => r.semester, render: (r) => `Yr ${Math.ceil(r.semester / 2)}, Sem ${r.semester} · ${r.section || 'A'}` },
            { key: 'att', label: 'Attendance', sortValue: (r) => r.attendancePct, render: (r) => <span className={r.attendancePct < 75 ? 'font-bold text-rose-300' : 'text-emerald-300 font-semibold'}>{r.attendancePct}%</span> },
            { key: 'cgpa', label: 'CGPA', sortValue: (r) => r.cgpa, render: (r) => <span className="font-mono-num">{r.cgpa.toFixed(2)}</span> },
            { key: 'fee', label: 'Fee Status', render: (r) => <StatusBadge status={r.feeStatus} /> },
            { key: 'life', label: 'Status', render: (r) => <StatusBadge status={r.lifecycleStatus} /> },
          ]}
          renderActions={(r) => (
            <div className="inline-flex items-center gap-1">
              <button
                onClick={() => {
                  setDrawerStudent(r);
                  setEditStudentMode(false);
                }}
                className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                title="View profile"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
              {canEdit && (
                <button
                  onClick={() => {
                    setDrawerStudent(r);
                    setEditStudentMode(true);
                  }}
                  className="rounded-lg border border-white/10 p-1.5 text-purple-300 hover:bg-purple-500/20"
                  title="Edit student"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
              )}
              {r.lifecycleStatus === 'active' && canArchive && (
                <button
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: `Archive ${r.fullName}?`,
                      description: 'Soft-archives this student record while preserving all historical attendance, marks, and fee records.',
                      previousValue: 'active',
                      updatedValue: 'archived',
                      confirmLabel: 'Archive Record',
                      confirmTone: 'danger',
                      onConfirm: (reason) => {
                        setStudentLifecycle((prev) => ({ ...prev, [r.studentId]: 'archived' }));
                        onAddAudit('Archived student', r.rollNo, reason);
                        onNotify(`${r.fullName} archived (reversible).`);
                      },
                    })
                  }
                  className="rounded-lg border border-white/10 p-1.5 text-amber-300 hover:bg-amber-500/20"
                  title="Archive (soft delete)"
                >
                  <Archive className="h-3.5 w-3.5" />
                </button>
              )}
              {r.lifecycleStatus !== 'active' && canRestore && (
                <button
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: `Restore ${r.fullName}?`,
                      description: 'Restores the archived student record back to active institutional enrollment.',
                      previousValue: r.lifecycleStatus,
                      updatedValue: 'active',
                      confirmLabel: 'Restore Record',
                      confirmTone: 'success',
                      onConfirm: (reason) => {
                        setStudentLifecycle((prev) => ({ ...prev, [r.studentId]: 'active' }));
                        onAddAudit('Restored student', r.rollNo, reason);
                        onNotify(`${r.fullName} restored to active.`);
                      },
                    })
                  }
                  className="rounded-lg border border-emerald-500/30 p-1.5 text-emerald-300 hover:bg-emerald-500/20"
                  title="Restore"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        />

        {/* Student Profile / Edit Drawer */}
        <DetailDrawer
          open={Boolean(drawerStudent)}
          title={drawerStudent?.fullName || 'Student'}
          subtitle={`${drawerStudent?.rollNo || ''} · ${drawerStudent?.department || ''}`}
          onClose={() => setDrawerStudent(null)}
        >
          {drawerStudent && (
            editStudentMode ? (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const patch: Partial<StudentRecord> = {
                    department: String(fd.get('department') || drawerStudent.department),
                    semester: Number(fd.get('semester') || drawerStudent.semester),
                    section: String(fd.get('section') || drawerStudent.section || 'A'),
                    feeStatus: String(fd.get('feeStatus') || drawerStudent.feeStatus) as StudentRecord['feeStatus'],
                  };
                  setStudentOverrides((prev) => ({
                    ...prev,
                    [drawerStudent.studentId]: { ...(prev[drawerStudent.studentId] || {}), ...patch },
                  }));
                  onAddAudit('Updated student profile', drawerStudent.rollNo, 'Principal edit drawer');
                  onNotify(`Updated ${drawerStudent.fullName}.`);
                  setDrawerStudent(null);
                }}
              >
                <div>
                  <label className="text-[11px] font-semibold text-slate-300">Department</label>
                  <select name="department" defaultValue={drawerStudent.department} className="campus-input mt-1 w-full p-2 text-xs">
                    {departments.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-300">Semester</label>
                    <input type="number" name="semester" min={1} max={8} defaultValue={drawerStudent.semester} className="campus-input mt-1 w-full p-2 text-xs" />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-300">Section</label>
                    <input name="section" defaultValue={drawerStudent.section || 'A'} className="campus-input mt-1 w-full p-2 text-xs" />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300">Fee Status</label>
                  <select name="feeStatus" defaultValue={drawerStudent.feeStatus} className="campus-input mt-1 w-full p-2 text-xs">
                    <option value="paid">Paid</option>
                    <option value="partial">Partial</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setEditStudentMode(false)} className="campus-btn-secondary rounded-xl px-4 py-2 text-xs">Cancel</button>
                  <button type="submit" className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-semibold">Save Changes</button>
                </div>
              </form>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-[#080D1C] p-4">
                  <div><div className="text-slate-500">Roll No</div><div className="font-mono font-bold text-white">{drawerStudent.rollNo}</div></div>
                  <div><div className="text-slate-500">Department</div><div className="font-semibold text-white">{drawerStudent.department}</div></div>
                  <div><div className="text-slate-500">Attendance</div><div className={drawerStudent.attendancePct < 75 ? 'font-bold text-rose-300' : 'font-bold text-emerald-300'}>{drawerStudent.attendancePct}%</div></div>
                  <div><div className="text-slate-500">CGPA</div><div className="font-bold text-white">{drawerStudent.cgpa.toFixed(2)}</div></div>
                  <div><div className="text-slate-500">Fee Status</div><StatusBadge status={drawerStudent.feeStatus} /></div>
                  <div><div className="text-slate-500">Parent Contact</div><div className="font-mono text-slate-300">{drawerStudent.parentContact}</div></div>
                </div>
                {drawerStudent.attendancePct < 75 && (
                  <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-rose-200 flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>Below 75% attendance threshold — recommend referring case to assigned HOD/mentor.</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      onAddAudit('Referred student to HOD', drawerStudent.rollNo, 'Attendance/academic review referral');
                      onNotify(`Referred ${drawerStudent.fullName} to HOD ${drawerStudent.department}.`);
                    }}
                    className="campus-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold"
                  >
                    Refer to HOD
                  </button>
                  {canEdit && (
                    <button onClick={() => setEditStudentMode(true)} className="campus-btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold">
                      Edit Record
                    </button>
                  )}
                </div>
              </div>
            )
          )}
        </DetailDrawer>

        {/* Create Student Drawer */}
        <DetailDrawer open={createStudentOpen} title="Add New Student Record" subtitle={`Enrolls into ${college.name}`} onClose={() => setCreateStudentOpen(false)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newStudentForm.fullName.trim() || !newStudentForm.rollNo.trim()) return;
              const rec: StudentRecord = {
                studentId: `stu_${Date.now()}`,
                rollNo: newStudentForm.rollNo.trim().toUpperCase(),
                ownerUid: `stu_uid_${Date.now()}`,
                fullName: newStudentForm.fullName.trim(),
                email: newStudentForm.email.trim() || `${newStudentForm.rollNo.trim().toLowerCase()}@${college.slug}.edu`,
                department: newStudentForm.department,
                semester: newStudentForm.semester,
                section: newStudentForm.section,
                attendancePct: 100,
                cgpa: 8.0,
                feeStatus: 'pending',
                parentContact: newStudentForm.parentContact.trim() || 'Not provided',
                isDemo: true,
              };
              onAddStudent(rec);
              onAddAudit('Created student record', rec.rollNo, 'Manual intake by Principal');
              setNewStudentForm({ fullName: '', rollNo: '', email: '', department: 'CSE', semester: 4, section: 'A', parentContact: '' });
              setCreateStudentOpen(false);
            }}
          >
            <div><label className="text-[11px] font-semibold text-slate-300">Full Name *</label><input required value={newStudentForm.fullName} onChange={(e) => setNewStudentForm((p) => ({ ...p, fullName: e.target.value }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
            <div><label className="text-[11px] font-semibold text-slate-300">Roll Number *</label><input required value={newStudentForm.rollNo} onChange={(e) => setNewStudentForm((p) => ({ ...p, rollNo: e.target.value }))} placeholder={`${college.slug.toUpperCase()}26001`} className="campus-input mt-1 w-full p-2 text-xs" /></div>
            <div><label className="text-[11px] font-semibold text-slate-300">Institutional Email</label><input type="email" value={newStudentForm.email} onChange={(e) => setNewStudentForm((p) => ({ ...p, email: e.target.value }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
            <div className="grid grid-cols-3 gap-2">
              <div><label className="text-[11px] font-semibold text-slate-300">Dept</label><select value={newStudentForm.department} onChange={(e) => setNewStudentForm((p) => ({ ...p, department: e.target.value }))} className="campus-input mt-1 w-full p-2 text-xs">{departments.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
              <div><label className="text-[11px] font-semibold text-slate-300">Sem</label><input type="number" min={1} max={8} value={newStudentForm.semester} onChange={(e) => setNewStudentForm((p) => ({ ...p, semester: Number(e.target.value) }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
              <div><label className="text-[11px] font-semibold text-slate-300">Sec</label><input value={newStudentForm.section} onChange={(e) => setNewStudentForm((p) => ({ ...p, section: e.target.value }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
            </div>
            <div><label className="text-[11px] font-semibold text-slate-300">Parent Contact</label><input value={newStudentForm.parentContact} onChange={(e) => setNewStudentForm((p) => ({ ...p, parentContact: e.target.value }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCreateStudentOpen(false)} className="campus-btn-secondary rounded-xl px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-semibold">Enroll Student</button>
            </div>
          </form>
        </DetailDrawer>

        <ConfirmActionModal
          {...confirmState}
          onCancel={() => setConfirmState((p) => ({ ...p, open: false }))}
          onConfirm={(reason) => {
            confirmState.onConfirm(reason);
            setConfirmState((p) => ({ ...p, open: false }));
          }}
        />
      </div>
    );
  }

  // ---------- 2. FACULTY ----------
  if (section === 'Faculty') {
    const tabs = [
      'Faculty Directory',
      'Department-wise Faculty',
      'Faculty Attendance',
      'Workload Management',
      'Qualifications & Experience',
      'Faculty Leave Requests',
      'Research & Publications',
      'Training & Development',
      'Faculty Reports',
    ];
    const currentTab = tabs.includes(subTab) ? subTab : tabs[0];
    const canEdit = canPerform(activeRole, 'faculty', 'edit');
    const canDeactivate = canPerform(activeRole, 'faculty', 'deactivate');
    const canRestore = canPerform(activeRole, 'faculty', 'restore');

    const enriched = faculty.map((f, idx) => ({
      ...f,
      ...(facultyOverrides[f.facultyId] || {}),
      qualification: idx % 3 === 0 ? 'Ph.D.' : 'M.Tech',
      scheduledHours: 14 + (idx % 6),
      completedHours: 11 + (idx % 6),
      attendancePct: 92 + (idx % 8),
      publications: 4 + (idx % 9),
      lifecycleStatus: facultyLifecycle[f.facultyId] || 'active',
    }));

    const filtered = enriched.filter((f) => {
      if (deptFilter !== 'All' && f.department !== deptFilter) return false;
      if (statusFilter !== 'All' && f.lifecycleStatus !== statusFilter.toLowerCase()) return false;
      if (search && !`${f.fullName} ${f.department} ${f.designation} ${f.email}`.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });

    const deptCounts = departments.slice(0, 6).map((d) => ({
      dept: d,
      faculty: enriched.filter((f) => f.department === d).length,
      ratio: Math.max(12, Math.round(students.filter((s) => s.department === d).length / Math.max(1, enriched.filter((f) => f.department === d).length) * 4)),
    }));
    const qualPie = [
      { name: 'Ph.D.', value: enriched.filter((f) => f.qualification === 'Ph.D.').length },
      { name: 'M.Tech / PG', value: enriched.filter((f) => f.qualification !== 'Ph.D.').length },
    ];

    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-extrabold">Faculty & Workload Command</h2>
          <p className="text-xs text-[var(--text-muted)]">Directory, attendance, teaching hours, qualifications, leave trends & research output.</p>
        </div>

        <SubpageTabs tabs={tabs} activeTab={currentTab} onSelect={setSubTab} />

        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Active Faculty" value={enriched.filter((f) => f.lifecycleStatus === 'active').length} />
          <KpiCard label="Ph.D. Holders" value={enriched.filter((f) => f.qualification === 'Ph.D.').length} tone="text-purple-300" />
          <KpiCard label="Avg Staff Attendance" value="95.8%" tone="text-emerald-300" />
          <KpiCard label="Total Publications" value={enriched.reduce((a, b) => a + b.publications, 0)} tone="text-sky-300" />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <ChartCard title="Faculty by Department" caption="Bar Chart">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={deptCounts}>
                <XAxis dataKey="dept" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                <Bar dataKey="faculty" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Qualifications Mix" caption="Donut Chart">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={qualPie} dataKey="value" nameKey="name" innerRadius={48} outerRadius={75}>
                  {qualPie.map((q, i) => <Cell key={q.name} fill={PIE_COLORS[i]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Teaching Workload (hrs/wk)" caption="Horizontal Bar">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={enriched.slice(0, 5)} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <YAxis dataKey="fullName" type="category" width={95} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                <Bar dataKey="scheduledHours" fill="#7C3AED" name="Scheduled" radius={[0, 4, 4, 0]} />
                <Bar dataKey="completedHours" fill="#10B981" name="Completed" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <DataToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search faculty name, dept, designation..."
          deptFilter={deptFilter}
          onDeptFilterChange={setDeptFilter}
          departments={departments}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          statuses={['Active', 'Archived', 'Deactivated']}
          onExportCsv={() =>
            exportToCsv(
              `${college.slug}-faculty.csv`,
              ['ID', 'Name', 'Department', 'Designation', 'Qualification', 'Experience', 'Scheduled Hrs', 'Attendance %', 'Publications', 'Status'],
              filtered.map((f) => [f.facultyId, f.fullName, f.department, f.designation, f.qualification, f.experienceYears, f.scheduledHours, f.attendancePct, f.publications, f.lifecycleStatus])
            )
          }
          onPrint={() => window.print()}
        />

        <SortableTable
          rows={filtered}
          rowKey={(f) => f.facultyId}
          columns={[
            { key: 'name', label: 'Faculty', sortValue: (f) => f.fullName, render: (f) => <div><div className="font-semibold text-white">{f.fullName}</div><div className="text-[10px] text-slate-400">{f.email}</div></div> },
            { key: 'dept', label: 'Dept', sortValue: (f) => f.department, render: (f) => f.department },
            { key: 'desig', label: 'Designation', render: (f) => f.designation },
            { key: 'qual', label: 'Qualification', render: (f) => `${f.qualification} · ${f.experienceYears} yrs` },
            { key: 'wk', label: 'Load', sortValue: (f) => f.scheduledHours, render: (f) => `${f.completedHours}/${f.scheduledHours} hrs` },
            { key: 'att', label: 'Att.', sortValue: (f) => f.attendancePct, render: (f) => <span className="text-emerald-300 font-semibold">{f.attendancePct}%</span> },
            { key: 'pub', label: 'Pubs', sortValue: (f) => f.publications, render: (f) => f.publications },
            { key: 'st', label: 'Status', render: (f) => <StatusBadge status={f.lifecycleStatus} /> },
          ]}
          renderActions={(f) => (
            <div className="inline-flex gap-1">
              <button onClick={() => { setDrawerFaculty(f); setEditFacultyMode(false); }} className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/10"><Eye className="h-3.5 w-3.5" /></button>
              {canEdit && <button onClick={() => { setDrawerFaculty(f); setEditFacultyMode(true); }} className="rounded-lg border border-white/10 p-1.5 text-purple-300 hover:bg-purple-500/20"><Edit3 className="h-3.5 w-3.5" /></button>}
              {f.lifecycleStatus === 'active' && canDeactivate && (
                <button
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: `Deactivate ${f.fullName}?`,
                      description: 'Marks this faculty account deactivated without removing historical attendance or publication records.',
                      previousValue: 'active',
                      updatedValue: 'deactivated',
                      confirmLabel: 'Deactivate Account',
                      confirmTone: 'danger',
                      onConfirm: (reason) => {
                        setFacultyLifecycle((prev) => ({ ...prev, [f.facultyId]: 'deactivated' }));
                        onAddAudit('Deactivated faculty', f.fullName, reason);
                        onNotify(`${f.fullName} deactivated.`);
                      },
                    })
                  }
                  className="rounded-lg border border-white/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                  title="Deactivate"
                >
                  <UserX className="h-3.5 w-3.5" />
                </button>
              )}
              {f.lifecycleStatus !== 'active' && canRestore && (
                <button
                  onClick={() => {
                    setFacultyLifecycle((prev) => ({ ...prev, [f.facultyId]: 'active' }));
                    onAddAudit('Restored faculty', f.fullName, 'Reinstated by Principal');
                    onNotify(`${f.fullName} restored.`);
                  }}
                  className="rounded-lg border border-emerald-500/30 p-1.5 text-emerald-300 hover:bg-emerald-500/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        />

        <DetailDrawer open={Boolean(drawerFaculty)} title={drawerFaculty?.fullName || 'Faculty'} subtitle={drawerFaculty?.designation} onClose={() => setDrawerFaculty(null)}>
          {drawerFaculty && (
            editFacultyMode ? (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  setFacultyOverrides((prev) => ({
                    ...prev,
                    [drawerFaculty.facultyId]: {
                      department: String(fd.get('department') || drawerFaculty.department),
                      designation: String(fd.get('designation') || drawerFaculty.designation),
                    },
                  }));
                  onAddAudit('Updated faculty record', drawerFaculty.fullName, 'Principal edit');
                  onNotify('Faculty details updated.');
                  setDrawerFaculty(null);
                }}
              >
                <div><label className="text-[11px] font-semibold text-slate-300">Department</label><select name="department" defaultValue={drawerFaculty.department} className="campus-input mt-1 w-full p-2 text-xs">{departments.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
                <div><label className="text-[11px] font-semibold text-slate-300">Designation</label><input name="designation" defaultValue={drawerFaculty.designation} className="campus-input mt-1 w-full p-2 text-xs" /></div>
                <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditFacultyMode(false)} className="campus-btn-secondary rounded-xl px-4 py-2 text-xs">Cancel</button><button type="submit" className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-semibold">Save</button></div>
              </form>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-white/10 bg-[#080D1C] p-4 space-y-2">
                  <div><span className="text-slate-500">Department:</span> <strong className="text-white">{drawerFaculty.department}</strong></div>
                  <div><span className="text-slate-500">Experience:</span> <strong className="text-white">{drawerFaculty.experienceYears} years</strong></div>
                  <div><span className="text-slate-500">Subjects:</span> <strong className="text-purple-200">{drawerFaculty.subjects.join(', ')}</strong></div>
                </div>
              </div>
            )
          )}
        </DetailDrawer>

        <ConfirmActionModal
          {...confirmState}
          onCancel={() => setConfirmState((p) => ({ ...p, open: false }))}
          onConfirm={(reason) => {
            confirmState.onConfirm(reason);
            setConfirmState((p) => ({ ...p, open: false }));
          }}
        />
      </div>
    );
  }

  // ---------- 3. ACADEMICS ----------
  if (section === 'Academics') {
    const tabs = [
      'Departments',
      'Courses & Programs',
      'Academic Regulations',
      'Academic Calendar',
      'Subjects & Curriculum',
      'Timetables',
      'Faculty Allocation',
      'Syllabus Progress',
      'Internal Assessments',
      'Academic Reports',
    ];
    const currentTab = tabs.includes(subTab) ? subTab : tabs[0];
    const courses = dataset.courses.filter((c) => {
      if (deptFilter !== 'All' && c.department !== deptFilter) return false;
      if (statusFilter !== 'All' && c.status !== statusFilter.toLowerCase()) return false;
      if (search && !`${c.name} ${c.code} ${c.department}`.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold">Academics & Curriculum</h2>
            <p className="text-xs text-[var(--text-muted)]">Departments, programs, syllabus coverage, calendar & timetable conflict resolution.</p>
          </div>
          <ResilientImage src={CAMPUS_ASSETS.engineeringLab} alt="Academic Lab" className="hidden h-12 w-24 rounded-xl object-cover border border-white/10 sm:block" />
        </div>

        <SubpageTabs tabs={tabs} activeTab={currentTab} onSelect={setSubTab} />

        {/* Syllabus Progress Bars */}
        <div className="campus-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Department Syllabus Completion</h3>
            <span className="text-[11px] text-[var(--text-muted)]">AY {academicYear}</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {dataset.courses.filter((c) => c.status === 'active').slice(0, 6).map((c) => (
              <div key={c.id} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold">{c.department} ({c.code})</span>
                  <span className={c.syllabusPct < 75 ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>{c.syllabusPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${c.syllabusPct}%`,
                      background: c.syllabusPct < 75 ? 'linear-gradient(90deg,#F59E0B,#EF4444)' : 'linear-gradient(90deg,#7C3AED,#2563EB)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Timetable Conflict Detector */}
        {currentTab === 'Timetables' || currentTab === 'Departments' ? (
          <div className="campus-card p-5 space-y-3">
            <h3 className="text-sm font-bold">Automated Timetable Conflict Detector</h3>
            <div className="space-y-2">
              {dataset.timetableConflicts.map((tc) => (
                <div key={tc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#080D1C] p-3 text-xs">
                  <div>
                    <div className="font-semibold text-white">{tc.department} · {tc.day}, {tc.slot}</div>
                    <div className="text-slate-400">{tc.issue}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={tc.resolved ? 'resolved' : tc.severity} />
                    {!tc.resolved && (
                      <button
                        onClick={() => {
                          onUpdateDataset((prev) => ({
                            ...prev,
                            timetableConflicts: prev.timetableConflicts.map((item) =>
                              item.id === tc.id ? { ...item, resolved: true } : item
                            ),
                          }));
                          onAddAudit('Resolved timetable conflict', tc.id, tc.issue);
                          onNotify('Conflict marked resolved.');
                        }}
                        className="campus-btn-secondary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Academic Calendar list */}
        {currentTab === 'Academic Calendar' && (
          <SortableTable
            rows={dataset.calendar}
            rowKey={(r: AcademicCalendarItem) => r.id}
            columns={[
              { key: 'title', label: 'Milestone', sortValue: (r) => r.title, render: (r) => <span className="font-semibold text-white">{r.title}</span> },
              { key: 'type', label: 'Type', render: (r) => <StatusBadge status={r.type} /> },
              { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => r.date },
              { key: 'dept', label: 'Dept', render: (r) => r.department },
              { key: 'desc', label: 'Description', render: (r) => <span className="text-slate-400">{r.description}</span> },
            ]}
          />
        )}

        <DataToolbar
          search={search}
          onSearchChange={setSearch}
          deptFilter={deptFilter}
          onDeptFilterChange={setDeptFilter}
          departments={departments}
          academicYear={academicYear}
          onAcademicYearChange={setAcademicYear}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          statuses={['Active', 'Archived']}
          onExportCsv={() =>
            exportToCsv(
              `${college.slug}-courses.csv`,
              ['Code', 'Program', 'Dept', 'Degree', 'Intake', 'Enrolled', 'Syllabus %', 'Status'],
              courses.map((c) => [c.code, c.name, c.department, c.degree, c.intake, c.enrolled, c.syllabusPct, c.status])
            )
          }
          onPrint={() => window.print()}
          createLabel="Add Program"
          onCreate={() => setCreateCourseOpen(true)}
        />

        <SortableTable
          rows={courses}
          rowKey={(c) => c.id}
          columns={[
            { key: 'code', label: 'Code', sortValue: (c) => c.code, render: (c) => <span className="font-mono font-semibold text-purple-200">{c.code}</span> },
            { key: 'name', label: 'Program', sortValue: (c) => c.name, render: (c) => <span className="font-semibold text-white">{c.name}</span> },
            { key: 'dept', label: 'Dept', sortValue: (c) => c.department, render: (c) => c.department },
            { key: 'reg', label: 'Reg', render: (c) => c.regulation },
            { key: 'occ', label: 'Intake', sortValue: (c) => c.enrolled, render: (c) => `${c.enrolled}/${c.intake}` },
            { key: 'syl', label: 'Syllabus', sortValue: (c) => c.syllabusPct, render: (c) => `${c.syllabusPct}%` },
            { key: 'st', label: 'Status', render: (c) => <StatusBadge status={c.status} /> },
          ]}
          renderActions={(c) => (
            <div className="inline-flex gap-1">
              <button onClick={() => setDrawerCourse(c)} className="rounded-lg border border-white/10 p-1.5 text-purple-300 hover:bg-purple-500/20"><Edit3 className="h-3.5 w-3.5" /></button>
              <button
                onClick={() => {
                  const nextStatus = c.status === 'active' ? 'archived' : 'active';
                  onUpdateDataset((prev) => ({
                    ...prev,
                    courses: prev.courses.map((item) => (item.id === c.id ? { ...item, status: nextStatus } : item)),
                  }));
                  onAddAudit(nextStatus === 'archived' ? 'Archived course' : 'Restored course', c.code);
                  onNotify(`${c.code} ${nextStatus}.`);
                }}
                className="rounded-lg border border-white/10 p-1.5 text-amber-300 hover:bg-amber-500/20"
              >
                {c.status === 'active' ? <Archive className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
        />

        <DetailDrawer open={createCourseOpen} title="Add Academic Program" onClose={() => setCreateCourseOpen(false)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const item: CourseProgramItem = {
                id: `crs-${Date.now()}`,
                code: newCourseForm.code.toUpperCase(),
                name: newCourseForm.name,
                department: newCourseForm.department,
                degree: newCourseForm.degree,
                intake: newCourseForm.intake,
                enrolled: 0,
                durationYears: newCourseForm.degree === 'M.Tech' || newCourseForm.degree === 'MBA' ? 2 : 4,
                regulation: newCourseForm.regulation,
                syllabusPct: 0,
                status: 'active',
              };
              onUpdateDataset((prev) => ({ ...prev, courses: [item, ...prev.courses] }));
              onAddAudit('Added course program', item.code);
              onNotify(`Added ${item.code}.`);
              setCreateCourseOpen(false);
            }}
          >
            <div><label className="text-[11px] font-semibold text-slate-300">Program Code *</label><input required value={newCourseForm.code} onChange={(e) => setNewCourseForm((p) => ({ ...p, code: e.target.value }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
            <div><label className="text-[11px] font-semibold text-slate-300">Program Name *</label><input required value={newCourseForm.name} onChange={(e) => setNewCourseForm((p) => ({ ...p, name: e.target.value }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="text-[11px] font-semibold text-slate-300">Department</label><select value={newCourseForm.department} onChange={(e) => setNewCourseForm((p) => ({ ...p, department: e.target.value }))} className="campus-input mt-1 w-full p-2 text-xs">{departments.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
              <div><label className="text-[11px] font-semibold text-slate-300">Intake</label><input type="number" min={10} value={newCourseForm.intake} onChange={(e) => setNewCourseForm((p) => ({ ...p, intake: Number(e.target.value) }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
            </div>
            <button type="submit" className="campus-btn-primary w-full rounded-xl py-2 text-xs font-semibold">Create Program</button>
          </form>
        </DetailDrawer>

        <DetailDrawer open={Boolean(drawerCourse)} title={`Edit ${drawerCourse?.code || ''}`} onClose={() => setDrawerCourse(null)}>
          {drawerCourse && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const syl = Math.max(0, Math.min(100, Number(fd.get('syllabusPct') || drawerCourse.syllabusPct)));
                onUpdateDataset((prev) => ({
                  ...prev,
                  courses: prev.courses.map((item) => (item.id === drawerCourse.id ? { ...item, syllabusPct: syl } : item)),
                }));
                onAddAudit('Updated syllabus coverage', drawerCourse.code, `${drawerCourse.syllabusPct}% → ${syl}%`);
                onNotify('Syllabus progress updated.');
                setDrawerCourse(null);
              }}
            >
              <div>
                <label className="text-[11px] font-semibold text-slate-300">Syllabus Completion (%)</label>
                <input name="syllabusPct" type="number" min={0} max={100} defaultValue={drawerCourse.syllabusPct} className="campus-input mt-1 w-full p-2 text-xs" />
              </div>
              <button type="submit" className="campus-btn-primary w-full rounded-xl py-2 text-xs font-semibold">Update Coverage</button>
            </form>
          )}
        </DetailDrawer>
      </div>
    );
  }

  // ---------- 4. ATTENDANCE ----------
  if (section === 'Attendance') {
    const tabs = [
      'Live Attendance Overview',
      'Student Attendance',
      'Faculty Attendance',
      'Department Attendance',
      'Subject-wise Attendance',
      'Attendance Shortage',
      'Attendance Corrections',
      'Leave Records',
      'Attendance Reports',
    ];
    const currentTab = tabs.includes(subTab) ? subTab : tabs[0];
    const threshold = dataset.settings.minAttendancePct;
    const shortageStudents = students.filter((s) => s.attendancePct < threshold);
    const presentCount = attendance.filter((a) => a.status === 'present').length;
    const absentCount = attendance.filter((a) => a.status === 'absent').length;
    const liveAvg =
      attendance.length > 0
        ? Math.round((presentCount / attendance.length) * 1000) / 10
        : college.attendanceAvg;

    const handleCorrectionDecision = (req: AttendanceCorrectionReq, decision: 'approved' | 'rejected') => {
      setConfirmState({
        open: true,
        title: `${decision === 'approved' ? 'Approve' : 'Reject'} Correction ${req.id}?`,
        description: `Student: ${req.studentName} · ${req.subject} (${req.date})`,
        previousValue: req.previousStatus,
        updatedValue: decision === 'approved' ? req.requestedStatus : `${req.previousStatus} (unchanged)`,
        confirmLabel: decision === 'approved' ? 'Approve Correction' : 'Reject Request',
        confirmTone: decision === 'approved' ? 'success' : 'danger',
        onConfirm: (reason) => {
          onUpdateDataset((prev) => ({
            ...prev,
            attendanceCorrections: prev.attendanceCorrections.map((c) =>
              c.id === req.id ? { ...c, status: decision, updatedAt: new Date().toISOString() } : c
            ),
          }));
          onAddAudit(`Attendance correction ${decision}`, req.id, reason);
          onNotify(`Correction ${req.id} ${decision}.`);
        },
      });
    };

    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-extrabold">Live Attendance Command</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Automatically synced with Faculty Portal submissions · Required threshold: {threshold}%.
          </p>
        </div>

        <SubpageTabs tabs={tabs} activeTab={currentTab} onSelect={setSubTab} />

        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Present (Synced Log)" value={presentCount || 2920} sub={presentCount ? 'From live session logs' : 'Illustrative baseline'} tone="text-emerald-300" />
          <KpiCard label="Absent (Synced Log)" value={absentCount || 328} tone="text-rose-300" />
          <KpiCard label="Attendance Average" value={`${liveAvg}%`} tone="text-purple-200" />
          <KpiCard label="Below Threshold" value={shortageStudents.length} tone="text-amber-300" sub={`< ${threshold}% required`} />
        </div>

        <ChartCard title="Student vs Faculty Attendance (Mon–Fri)" subtitle="Multi-line trend" caption="Authorized Logs">
          <ResponsiveContainer width="100%" height={230}>
            <LineChart data={WEEKLY_ATTENDANCE_SERIES}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <YAxis domain={[70, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="student" name="Student Attendance %" stroke="#7C3AED" strokeWidth={2.5} />
              <Line type="monotone" dataKey="faculty" name="Faculty Attendance %" stroke="#10B981" strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {currentTab === 'Attendance Corrections' ? (
          <SortableTable
            rows={dataset.attendanceCorrections}
            rowKey={(r) => r.id}
            columns={[
              { key: 'id', label: 'ID', render: (r) => <span className="font-mono text-purple-200">{r.id}</span> },
              { key: 'stu', label: 'Student', render: (r) => <div><div className="font-semibold text-white">{r.studentName}</div><div className="text-[10px] text-slate-400">{r.department} · {r.subject}</div></div> },
              { key: 'chg', label: 'Change', render: (r) => <span className="font-mono text-[11px]">{r.previousStatus} → <strong className="text-emerald-300">{r.requestedStatus}</strong></span> },
              { key: 'rsn', label: 'Reason', render: (r) => <span className="text-slate-300">{r.reason}</span> },
              { key: 'st', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ]}
            renderActions={(r) =>
              r.status === 'pending' ? (
                <div className="inline-flex gap-1">
                  <button onClick={() => handleCorrectionDecision(r, 'approved')} className="rounded-lg bg-emerald-600/20 border border-emerald-500/40 p-1.5 text-emerald-300 hover:bg-emerald-600/35" title="Approve"><CheckCircle2 className="h-3.5 w-3.5" /></button>
                  <button onClick={() => handleCorrectionDecision(r, 'rejected')} className="rounded-lg bg-rose-600/20 border border-rose-500/40 p-1.5 text-rose-300 hover:bg-rose-600/35" title="Reject"><XCircle className="h-3.5 w-3.5" /></button>
                </div>
              ) : null
            }
          />
        ) : (
          <SortableTable
            rows={(currentTab === 'Attendance Shortage' ? shortageStudents : students).filter((s) => deptFilter === 'All' || s.department === deptFilter)}
            rowKey={(s) => s.studentId}
            columns={[
              { key: 'roll', label: 'Roll No', sortValue: (s) => s.rollNo, render: (s) => <span className="font-mono text-purple-200">{s.rollNo}</span> },
              { key: 'name', label: 'Student', sortValue: (s) => s.fullName, render: (s) => s.fullName },
              { key: 'dept', label: 'Dept', sortValue: (s) => s.department, render: (s) => s.department },
              { key: 'pct', label: 'Attendance', sortValue: (s) => s.attendancePct, render: (s) => <span className={s.attendancePct < threshold ? 'font-bold text-rose-300' : 'text-emerald-300 font-semibold'}>{s.attendancePct}%</span> },
              {
                key: 'short',
                label: 'Recovery Plan',
                render: (s) => {
                  const calc = calculateAttendanceShortage(Math.round((s.attendancePct / 100) * 60), 60, threshold);
                  return calc.classesNeededToReachTarget > 0 ? (
                    <span className="text-amber-300 font-semibold">Attend next {calc.classesNeededToReachTarget} classes</span>
                  ) : (
                    <span className="text-emerald-300">Compliant ({calc.safeClassesCanMiss} safe margin)</span>
                  );
                },
              },
            ]}
            renderActions={(s) => (
              <button
                onClick={() => {
                  onAddAudit('Referred attendance shortage', s.rollNo, `Below ${threshold}% threshold`);
                  onNotify(`Referred ${s.fullName} to HOD ${s.department}.`);
                }}
                className="campus-btn-secondary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
              >
                Refer HOD
              </button>
            )}
          />
        )}

        <ConfirmActionModal
          {...confirmState}
          onCancel={() => setConfirmState((p) => ({ ...p, open: false }))}
          onConfirm={(reason) => {
            confirmState.onConfirm(reason);
            setConfirmState((p) => ({ ...p, open: false }));
          }}
        />
      </div>
    );
  }

  // ---------- 5. EXAMINATIONS ----------
  const examTabs = [
    'Examination Calendar',
    'Internal Examinations',
    'Semester Examinations',
    'Examination Results',
    'Department Performance',
    'Subject-wise Results',
    'Backlogs',
    'Toppers',
    'Revaluation Requests',
    'Result Publication Approvals',
  ];
  const currentExamTab = examTabs.includes(subTab) ? subTab : examTabs[0];
  const outcomesPie = [
    { name: 'Passed', value: 89 },
    { name: 'Failed / Backlog', value: 8 },
    { name: 'Absent', value: 3 },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold">Examinations & Result Approvals</h2>
        <p className="text-xs text-[var(--text-muted)]">Schedules, pass percentages, backlogs, toppers, revaluation & controlled result publication.</p>
      </div>

      <SubpageTabs tabs={examTabs} activeTab={currentExamTab} onSelect={setSubTab} />

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Department Pass Percentage" subtitle="Current vs previous semester" caption="Illustrative Results">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={dataset.examOutcomes}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="dept" tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <YAxis domain={[60, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="passPct" name="Current Sem %" fill="#7C3AED" radius={[6, 6, 0, 0]} />
              <Bar dataKey="prevPassPct" name="Prev Sem %" fill="#2563EB" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Examination Outcomes" subtitle="Aggregate pass/fail/absent distribution" caption="Semester Snapshot">
          <ResponsiveContainer width="100%" height={230}>
            <PieChart>
              <Pie data={outcomesPie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                <Cell fill="#10B981" />
                <Cell fill="#EF4444" />
                <Cell fill="#F59E0B" />
              </Pie>
              <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {currentExamTab === 'Revaluation Requests' ? (
        <SortableTable
          rows={dataset.revaluations}
          rowKey={(r) => r.id}
          columns={[
            { key: 'id', label: 'Req ID', render: (r) => <span className="font-mono text-purple-200">{r.id}</span> },
            { key: 'stu', label: 'Student', render: (r) => <div><div className="font-semibold text-white">{r.studentName}</div><div className="text-[10px] text-slate-400">{r.rollNo} · {r.department}</div></div> },
            { key: 'sub', label: 'Subject', render: (r) => r.subject },
            { key: 'marks', label: 'Original', render: (r) => r.originalMarks },
            { key: 'st', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          renderActions={(r) =>
            r.status !== 'Approved' ? (
              <button
                onClick={() => {
                  onUpdateDataset((prev) => ({
                    ...prev,
                    revaluations: prev.revaluations.map((item) => (item.id === r.id ? { ...item, status: 'Approved' } : item)),
                  }));
                  onAddAudit('Approved revaluation', r.id, `${r.studentName} — ${r.subject}`);
                  onNotify(`Revaluation ${r.id} approved.`);
                }}
                className="campus-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
              >
                Approve
              </button>
            ) : null
          }
        />
      ) : (
        <SortableTable
          rows={dataset.examOutcomes}
          rowKey={(r) => r.dept}
          columns={[
            { key: 'dept', label: 'Department', sortValue: (r) => r.dept, render: (r) => <span className="font-semibold text-white">{r.dept}</span> },
            { key: 'pass', label: 'Pass %', sortValue: (r) => r.passPct, render: (r) => <span className="text-emerald-300 font-bold">{r.passPct}%</span> },
            { key: 'cgpa', label: 'Avg CGPA', sortValue: (r) => r.avgCgpa, render: (r) => r.avgCgpa.toFixed(2) },
            { key: 'back', label: 'Backlogs', sortValue: (r) => r.backlogs, render: (r) => <span className={r.backlogs > 30 ? 'text-rose-300 font-bold' : ''}>{r.backlogs}</span> },
            { key: 'top', label: 'Dept Topper', render: (r) => `${r.topper} (${r.topperCgpa})` },
          ]}
        />
      )}
    </div>
  );
}
