import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BookOpen,
  Bot,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileText,
  Mic,
  Plus,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {
  AttendanceRecord,
  AuthMode,
  CollegeSummary,
  CommonScreenId,
  CourseAssignmentRecord,
  FacultyRecord,
  GeneratedDocumentRecord,
  NoticeRecord,
  StudentMarkRecord,
  StudentRecord,
  SyllabusUnitRecord,
} from '../../types/campus';
import {
  deleteTenantAssignment,
  loadTenantAssignments,
  loadTenantDocuments,
  loadTenantMarks,
  loadTenantSyllabus,
  persistTenantAssignment,
  persistTenantDocument,
  persistTenantMark,
  persistTenantSyllabusUnit,
} from '../../lib/firestorePersistence';
import { WEEKLY_TIMETABLE } from '../../data/fullCampusData';

interface RoleCommandHubProps {
  role: 'student' | 'faculty' | 'hod';
  authMode: AuthMode;
  userName: string;
  userEmail?: string;
  userUid?: string;
  college: CollegeSummary;
  students: StudentRecord[];
  faculty: FacultyRecord[];
  attendance?: AttendanceRecord[];
  notices?: NoticeRecord[];
  avgAttendance: number;
  onNavigateCommon: (screen: CommonScreenId) => void;
  onNavigateScreen?: (screen: string) => void;
}

export function RoleCommandHub({
  role,
  authMode,
  userName,
  userEmail = '',
  userUid = '',
  college,
  students,
  faculty,
  attendance = [],
  notices = [],
  avgAttendance,
  onNavigateCommon,
  onNavigateScreen,
}: RoleCommandHubProps) {
  const [assignments, setAssignments] = useState<CourseAssignmentRecord[]>([]);
  const [syllabus, setSyllabus] = useState<SyllabusUnitRecord[]>([]);
  const [marks, setMarks] = useState<StudentMarkRecord[]>([]);
  const [pendingDocs, setPendingDocs] = useState<GeneratedDocumentRecord[]>([]);
  const [toast, setToast] = useState('');

  // Assignment form state (Faculty / HOD)
  const [asgTitle, setAsgTitle] = useState('');
  const [asgSubject, setAsgSubject] = useState('Data Structures');
  const [asgDue, setAsgDue] = useState('2027-01-15');
  const [asgMax, setAsgMax] = useState(20);

  // Mark entry state (Faculty)
  const [markStudentId, setMarkStudentId] = useState(students[0]?.studentId || '');
  const [markSubject, setMarkSubject] = useState('Data Structures');
  const [markScore, setMarkScore] = useState(24);
  const [markMax, setMarkMax] = useState(30);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? '' : t)), 3200);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      loadTenantAssignments(authMode, college.collegeId),
      loadTenantSyllabus(authMode, college.collegeId),
      loadTenantMarks(authMode, college.collegeId),
      loadTenantDocuments(authMode, college.collegeId, college.name),
    ]).then(([a, s, m, d]) => {
      if (!active) return;
      setAssignments(a);
      setSyllabus(s);
      setMarks(m);
      setPendingDocs(d.filter((doc) => doc.status === 'pending_approval'));
    });
    return () => {
      active = false;
    };
  }, [authMode, college.collegeId, college.name]);

  const deptStatsMap = useMemo(() => {
    const grouped = new Map<string, { attSum: number; cgpaSum: number; count: number; atRisk: number }>();
    students.forEach((s) => {
      const cur = grouped.get(s.department) || { attSum: 0, cgpaSum: 0, count: 0, atRisk: 0 };
      cur.attSum += s.attendancePct;
      cur.cgpaSum += s.cgpa;
      cur.count += 1;
      if (s.attendancePct < 75) cur.atRisk += 1;
      grouped.set(s.department, cur);
    });
    const out = new Map<string, { attendance: number; passRate: number; count: number; atRisk: number }>();
    grouped.forEach((v, dept) => {
      out.set(dept, {
        attendance: Math.round(v.attSum / Math.max(v.count, 1)),
        passRate: Math.min(100, Math.round((v.cgpaSum / Math.max(v.count, 1)) * 10 + 10)),
        count: v.count,
        atRisk: v.atRisk,
      });
    });
    return out;
  }, [students]);

  const deptChartData = useMemo(
    () =>
      Array.from(deptStatsMap.entries()).map(([dept, v]) => ({
        dept,
        attendance: v.attendance,
        passRate: v.passRate,
        atRisk: v.atRisk,
      })),
    [deptStatsMap]
  );

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asgTitle.trim()) return;
    const item: CourseAssignmentRecord = {
      assignmentId: `${college.collegeId}_asg_${Date.now()}`,
      collegeId: college.collegeId,
      title: asgTitle.trim(),
      subject: asgSubject,
      department: students[0]?.department || 'CSE',
      semester: 3,
      dueDate: asgDue,
      maxMarks: Number(asgMax) || 20,
      instructions: 'Submit via CampusOS portal before the due date.',
      status: 'active',
      createdByName: userName,
      createdAt: new Date().toISOString(),
    };
    await persistTenantAssignment(authMode, item);
    setAssignments((prev) => [item, ...prev]);
    setAsgTitle('');
    flash(`Assignment "${item.title}" saved (${authMode === 'real' ? 'Firestore' : 'Sandbox'}).`);
  };

  const handleDeleteAssignment = async (assignmentId: string) => {
    await deleteTenantAssignment(authMode, college.collegeId, assignmentId);
    setAssignments((prev) => prev.filter((a) => a.assignmentId !== assignmentId));
    flash('Assignment removed.');
  };

  const handleStudentSubmitAssignment = async (item: CourseAssignmentRecord) => {
    const updated: CourseAssignmentRecord = {
      ...item,
      submittedByStudent: true,
      submissionNote: `Submitted on ${new Date().toLocaleDateString('en-IN')}`,
    };
    if (authMode !== 'real') {
      await persistTenantAssignment(authMode, updated);
    }
    setAssignments((prev) => prev.map((a) => (a.assignmentId === item.assignmentId ? updated : a)));
    flash(`Marked "${item.title}" as submitted.`);
  };

  const handleAdvanceSyllabus = async (unit: SyllabusUnitRecord) => {
    const nextHours = Math.min(unit.plannedHours, unit.completedHours + 2);
    const updated: SyllabusUnitRecord = {
      ...unit,
      completedHours: nextHours,
      status: nextHours >= unit.plannedHours ? 'completed' : 'in_progress',
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    await persistTenantSyllabusUnit(authMode, updated);
    setSyllabus((prev) => prev.map((u) => (u.unitId === unit.unitId ? updated : u)));
    flash(`Updated ${unit.subject} Unit ${unit.unitNumber} (${nextHours}/${unit.plannedHours} hrs).`);
  };

  const handleSaveMark = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.studentId === markStudentId) || students[0];
    if (!stu) return;
    const rec: StudentMarkRecord = {
      markId: `${college.collegeId}_${stu.studentId}_${markSubject.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      collegeId: college.collegeId,
      studentId: stu.studentId,
      studentName: stu.fullName,
      rollNo: stu.rollNo,
      department: stu.department,
      subject: markSubject,
      internalMarks: Number(markScore),
      maxMarks: Number(markMax) || 30,
      updatedByName: userName,
      updatedAt: new Date().toISOString(),
    };
    await persistTenantMark(authMode, rec);
    setMarks((prev) => [rec, ...prev.filter((m) => m.markId !== rec.markId)]);
    flash(`Saved ${rec.internalMarks}/${rec.maxMarks} for ${stu.fullName}.`);
  };

  const handleApproveDoc = async (docRec: GeneratedDocumentRecord, status: 'approved' | 'rejected') => {
    const updated: GeneratedDocumentRecord = {
      ...docRec,
      status,
      approvedByName: userName,
      updatedAt: new Date().toISOString(),
    };
    await persistTenantDocument(authMode, updated);
    setPendingDocs((prev) => prev.filter((d) => d.docId !== docRec.docId));
    flash(`Document "${docRec.title}" ${status}.`);
  };

  const ownStudent = useMemo(() => {
    const cleanUid = userUid.trim();
    const cleanEmail = userEmail.trim().toLowerCase();
    const byUid = cleanUid ? students.find((s) => s.ownerUid === cleanUid) : undefined;
    if (byUid) return byUid;
    const byEmail = cleanEmail ? students.find((s) => s.email.toLowerCase() === cleanEmail) : undefined;
    if (byEmail) return byEmail;
    return authMode === 'demo' ? students[0] : undefined;
  }, [students, userUid, userEmail, authMode]);

  const recentStudentAlerts = useMemo(() => {
    if (!ownStudent) return [];
    const fromAttendance = attendance.filter(
      (a) => a.studentId === ownStudent.studentId && (a.status === 'absent' || a.status === 'late')
    ).length;
    const matchingNotices = notices.filter(
      (n) =>
        n.category === 'Attendance Alert' &&
        (n.title.includes(ownStudent.fullName) || n.body.includes(ownStudent.rollNo))
    );
    return matchingNotices.length > 0
      ? matchingNotices
      : fromAttendance > 0
        ? [
            {
              noticeId: 'live_summary',
              title: `${fromAttendance} absence/late mark(s) recorded`,
              body: `Your attendance standing is currently ${ownStudent.attendancePct}%.`,
              createdAt: new Date().toISOString(),
            },
          ]
        : [];
  }, [attendance, notices, ownStudent]);

  return (
    <div className="space-y-5">
      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {toast}
        </div>
      )}

      {/* Quick Action Launcher Strip */}
      <div className="campus-card-glow p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
            {role === 'student' ? 'Personalized Student Hub' : role === 'faculty' ? 'Faculty Teaching Command Hub' : 'HOD Department Command Hub'}
          </div>
          <h2 className="mt-0.5 text-lg font-extrabold text-[var(--text-primary)]">
            {college.name} · {authMode === 'real' ? 'Live Firestore Persistence' : 'Isolated Sandbox Storage'}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {role === 'student' && onNavigateScreen && (
            <button onClick={() => onNavigateScreen('Fees')} className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold">
              <CreditCard className="h-3.5 w-3.5" /> Pay Fees &amp; Receipts
            </button>
          )}
          {role === 'faculty' && onNavigateScreen && (
            <button onClick={() => onNavigateScreen('Mark Attendance')} className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold">
              <CalendarCheck className="h-3.5 w-3.5" /> Quick Attendance
            </button>
          )}
          <button onClick={() => onNavigateCommon('ai_docs')} className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold">
            <FileText className="h-3.5 w-3.5 text-sky-400" /> {role === 'student' ? 'Study Notes (PDF)' : 'Doc Studio (PDF/DOCX)'}
          </button>
          <button onClick={() => onNavigateCommon('simulators_hub')} className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold">
            <CalendarCheck className="h-3.5 w-3.5 text-amber-300" /> Simulators (14)
          </button>
          <button onClick={() => onNavigateCommon('voice_studio')} className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold">
            <Mic className="h-3.5 w-3.5 text-pink-400" /> Live Voice
          </button>
          <button onClick={() => onNavigateCommon('ai_assistant')} className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold">
            <Bot className="h-3.5 w-3.5 text-purple-300" /> {role === 'student' ? 'AI Tutor' : 'Ask AI'}
          </button>
        </div>
      </div>

      {/* STUDENT VIEW */}
      {role === 'student' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="campus-card p-5 lg:col-span-5 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <BookOpen className="h-4 w-4 text-emerald-400" /> Today&apos;s Timetable
            </h3>
            <div className="space-y-2 text-xs">
              {WEEKLY_TIMETABLE.slice(0, 4).map((row, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                  <div>
                    <div className="font-bold text-[var(--text-primary)]">{row.p1}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">{row.day} · {row.p2}</div>
                  </div>
                  <span className="rounded bg-purple-500/20 px-2 py-0.5 font-mono-num text-[10px] text-purple-200">{row.p3}</span>
                </div>
              ))}
            </div>
            {ownStudent ? (
              <div className={`rounded-xl border p-3 text-xs ${ownStudent.attendancePct < 75 ? 'border-rose-500/40 bg-rose-500/10 text-rose-200' : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'}`}>
                Attendance standing: <strong>{ownStudent.attendancePct}%</strong> — {ownStudent.attendancePct < 75 ? 'Below 75% minimum. Consult your advisor immediately.' : 'Eligible for examinations.'}
              </div>
            ) : (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                Your account is not linked to a student record yet. Contact your college administrator.
              </div>
            )}
            {recentStudentAlerts.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs">
                <div className="font-bold text-rose-200">Live Attendance Alerts ({recentStudentAlerts.length})</div>
                {recentStudentAlerts.slice(0, 2).map((a) => (
                  <div key={a.noticeId} className="text-[11px] text-rose-100/90">
                    <strong>{a.title}:</strong> {a.body}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="campus-card p-5 lg:col-span-7 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <ClipboardList className="h-4 w-4 text-sky-400" /> Assignments &amp; Deadlines ({assignments.length})
            </h3>
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {assignments.map((a) => (
                <div key={a.assignmentId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-3.5 text-xs">
                  <div>
                    <div className="font-bold text-[var(--text-primary)]">{a.title}</div>
                    <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                      {a.subject} · Due {a.dueDate} · Max {a.maxMarks} marks
                    </div>
                  </div>
                  {a.submittedByStudent ? (
                    <span className="rounded-lg bg-emerald-500/20 px-3 py-1 font-bold text-emerald-300">Submitted</span>
                  ) : (
                    <button onClick={() => handleStudentSubmitAssignment(a)} className="campus-btn-primary rounded-lg px-3 py-1.5 font-bold">
                      Mark Submitted
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* FACULTY VIEW */}
      {role === 'faculty' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="campus-card p-5 lg:col-span-6 space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Plus className="h-4 w-4 text-purple-300" /> Assignments CRUD ({assignments.length})
            </h3>
            <form onSubmit={handleCreateAssignment} className="grid gap-2 sm:grid-cols-12 text-xs">
              <input required value={asgTitle} onChange={(e) => setAsgTitle(e.target.value)} placeholder="Assignment title" className="campus-input sm:col-span-6 px-3 py-2" />
              <input value={asgSubject} onChange={(e) => setAsgSubject(e.target.value)} placeholder="Subject" className="campus-input sm:col-span-3 px-3 py-2" />
              <input type="date" value={asgDue} onChange={(e) => setAsgDue(e.target.value)} className="campus-input sm:col-span-3 px-2 py-2" />
              <button type="submit" className="campus-btn-primary sm:col-span-12 rounded-xl py-2 font-bold">
                Add Assignment ({authMode === 'real' ? 'Firestore' : 'Sandbox'})
              </button>
            </form>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {assignments.map((a) => (
                <div key={a.assignmentId} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-xs">
                  <div>
                    <div className="font-bold">{a.title}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">{a.subject} · Due {a.dueDate}</div>
                  </div>
                  <button onClick={() => handleDeleteAssignment(a.assignmentId)} className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25" aria-label="Delete assignment">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="campus-card p-5 lg:col-span-6 space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <ClipboardList className="h-4 w-4 text-emerald-400" /> Internal Marks Entry
            </h3>
            <form onSubmit={handleSaveMark} className="grid gap-2 sm:grid-cols-12 text-xs">
              <select value={markStudentId} onChange={(e) => setMarkStudentId(e.target.value)} className="campus-input sm:col-span-5 px-2.5 py-2">
                {students.slice(0, 15).map((s) => (
                  <option key={s.studentId} value={s.studentId}>{s.fullName} ({s.rollNo})</option>
                ))}
              </select>
              <input value={markSubject} onChange={(e) => setMarkSubject(e.target.value)} className="campus-input sm:col-span-4 px-2.5 py-2" />
              <input type="number" min={0} max={markMax} value={markScore} onChange={(e) => setMarkScore(Number(e.target.value))} className="campus-input sm:col-span-3 px-2.5 py-2 font-mono-num" />
              <button type="submit" className="campus-btn-primary sm:col-span-12 rounded-xl py-2 font-bold">
                Save Internal Marks (Out of {markMax})
              </button>
            </form>
            <div className="space-y-1.5 max-h-56 overflow-y-auto text-xs">
              {marks.length === 0 ? (
                <div className="py-6 text-center text-[var(--text-muted)]">No marks entered yet in this environment.</div>
              ) : (
                marks.map((m) => (
                  <div key={m.markId} className="flex justify-between rounded-lg bg-[var(--bg-surface-elevated)] px-3 py-2">
                    <span><strong>{m.studentName}</strong> · {m.subject}</span>
                    <span className="font-mono-num font-bold text-emerald-300">{m.internalMarks}/{m.maxMarks}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="campus-card p-5 lg:col-span-12 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <BookOpen className="h-4 w-4 text-sky-400" /> Syllabus Completion Tracker
            </h3>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 text-xs">
              {syllabus.map((u) => {
                const pct = Math.round((u.completedHours / Math.max(u.plannedHours, 1)) * 100);
                return (
                  <div key={u.unitId} className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-3.5 space-y-2">
                    <div className="flex justify-between font-bold">
                      <span>{u.subject} · Unit {u.unitNumber}</span>
                      <span className="font-mono-num text-purple-300">{pct}%</span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">{u.topic}</div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#10B981]" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono-num text-[10px] text-[var(--text-muted)]">{u.completedHours}/{u.plannedHours} hrs</span>
                      <button disabled={u.completedHours >= u.plannedHours} onClick={() => handleAdvanceSyllabus(u)} className="rounded bg-purple-500/25 px-2 py-1 text-[10px] font-bold text-purple-200 disabled:opacity-40">
                        +2 hrs
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* HOD VIEW */}
      {role === 'hod' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="campus-card p-5 lg:col-span-7">
            <h3 className="mb-3 text-sm font-bold">Department Attendance vs Estimated Pass Rate</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="dept" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <Tooltip contentStyle={{ background: '#080d1c', border: '1px solid #7c3aed', fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="attendance" name="Attendance %" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="passRate" name="Pass Est. %" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="campus-card p-5 lg:col-span-5 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <FileText className="h-4 w-4 text-amber-400" /> Pending Document Approvals ({pendingDocs.length})
            </h3>
            {pendingDocs.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                All department drafts have been reviewed.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-60 overflow-y-auto">
                {pendingDocs.map((d) => (
                  <div key={d.docId} className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs space-y-2">
                    <div>
                      <div className="font-bold text-white">{d.title}</div>
                      <div className="text-[10px] text-amber-200">{d.type.replace(/_/g, ' ')} · by {d.createdByName}</div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleApproveDoc(d, 'approved')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white">
                        <CheckCircle2 className="h-3 w-3" /> Approve
                      </button>
                      <button onClick={() => handleApproveDoc(d, 'rejected')} className="inline-flex items-center gap-1 rounded-lg bg-rose-600/80 px-3 py-1 font-bold text-white">
                        <XCircle className="h-3 w-3" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="campus-card p-5 lg:col-span-12 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Users className="h-4 w-4 text-purple-300" /> Faculty Workload Overview ({faculty.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2 pr-3">Faculty Member</th>
                    <th className="py-2 pr-3">Department</th>
                    <th className="py-2 pr-3">Subjects / Focus</th>
                    <th className="py-2 pr-3">Dept Avg Att.</th>
                    <th className="py-2">At-Risk (&lt;75%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-card)]">
                  {faculty.slice(0, 10).map((f) => {
                    const dStats = deptStatsMap.get(f.department);
                    const deptAvg = dStats?.attendance ?? avgAttendance;
                    const atRisk = dStats?.atRisk ?? 0;
                    return (
                      <tr key={f.facultyId}>
                        <td className="py-2.5 pr-3 font-semibold">{f.fullName}</td>
                        <td className="py-2.5 pr-3">{f.department}</td>
                        <td className="py-2.5 pr-3 text-[var(--text-secondary)]">{f.designation}</td>
                        <td className={`py-2.5 pr-3 font-mono-num font-bold ${deptAvg < 75 ? 'text-rose-300' : 'text-emerald-300'}`}>{deptAvg}%</td>
                        <td className="py-2.5 font-mono-num">{atRisk > 0 ? <span className="text-amber-300 font-bold">{atRisk}</span> : '0'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
