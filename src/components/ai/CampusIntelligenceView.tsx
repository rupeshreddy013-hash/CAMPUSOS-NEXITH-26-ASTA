import React, { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Info,
  Sparkles,
} from 'lucide-react';
import { AttendanceRecord, AuthMode, PortalRole, StudentRecord } from '../../types/campus';
import { sendCampusAiChat } from '../../lib/aiServices';

interface CampusIntelligenceViewProps {
  authMode: AuthMode;
  activeRole: PortalRole;
  collegeId: string;
  collegeLabel: string;
  students?: StudentRecord[];
  attendance?: AttendanceRecord[];
  anonymizedMetrics: {
    studentCount: number;
    facultyCount: number;
    attendanceAvg: number;
    pendingApprovals: number;
    atRiskCount?: number;
  };
}

type InterventionStatus = 'detected' | 'in_progress' | 'resolved';

interface InterventionRecord {
  status: InterventionStatus;
  note: string;
  updatedAt: string;
  updatedBy: string;
}

interface DetectedIssue {
  id: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  department: string;
  severity: 'high' | 'medium';
  category: 'Attendance Shortage' | 'Academic Risk' | 'Fee Clearance Hold';
  reason: string;
  recommendedAction: string;
}

const INTERVENTION_STORAGE_PREFIX = 'campusos_interventions_v1_';

function loadInterventionMap(collegeId: string): Record<string, InterventionRecord> {
  try {
    const raw = localStorage.getItem(INTERVENTION_STORAGE_PREFIX + collegeId);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, InterventionRecord>;
  } catch {
    return {};
  }
}

function saveInterventionMap(collegeId: string, map: Record<string, InterventionRecord>): void {
  try {
    localStorage.setItem(INTERVENTION_STORAGE_PREFIX + collegeId, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function CampusIntelligenceView({
  authMode,
  activeRole,
  collegeId,
  collegeLabel,
  students = [],
  attendance = [],
  anonymizedMetrics,
}: CampusIntelligenceViewProps) {
  const [deptFilter, setDeptFilter] = useState('All Departments');
  const [windowFilter, setWindowFilter] = useState('Current Semester');
  const [statusFilter, setStatusFilter] = useState<'all' | InterventionStatus>('all');
  const [question, setQuestion] = useState(
    'Generate an executive institutional briefing highlighting attendance trends, risks, and top 3 recommended actions.'
  );
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<{
    text: string;
    source: string;
    generatedAt: string;
  } | null>(null);
  const [trackerMap, setTrackerMap] = useState<Record<string, InterventionRecord>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    setTrackerMap(loadInterventionMap(collegeId));
  }, [collegeId]);

  const availableDepts = useMemo(() => {
    const s = new Set(students.map((st) => st.department));
    return ['All Departments', ...Array.from(s).sort()];
  }, [students]);

  const detectedIssues = useMemo<DetectedIssue[]>(() => {
    const scoped = students.filter(
      (s) => deptFilter === 'All Departments' || s.department === deptFilter
    );
    const items: DetectedIssue[] = [];
    scoped.forEach((stu) => {
      const absences = attendance.filter(
        (a) => a.studentId === stu.studentId && a.status === 'absent'
      ).length;
      if (stu.attendancePct < 75) {
        const deficit = Math.max(1, 75 - stu.attendancePct);
        items.push({
          id: `${collegeId}_att_${stu.studentId}`,
          studentId: stu.studentId,
          studentName: stu.fullName,
          rollNo: stu.rollNo,
          department: stu.department,
          severity: stu.attendancePct < 65 ? 'high' : 'medium',
          category: 'Attendance Shortage',
          reason: `Attendance is ${stu.attendancePct}% (${deficit}% below 75% exam eligibility threshold)${absences > 0 ? ` with ${absences} recent absence record(s)` : ''}.`,
          recommendedAction:
            'Send parent attendance alert, schedule advisor counseling within 48 hours, and assign remedial lab make-up sessions.',
        });
      }
      if (stu.cgpa < 6.8) {
        items.push({
          id: `${collegeId}_cgpa_${stu.studentId}`,
          studentId: stu.studentId,
          studentName: stu.fullName,
          rollNo: stu.rollNo,
          department: stu.department,
          severity: stu.cgpa < 6.0 ? 'high' : 'medium',
          category: 'Academic Risk',
          reason: `Current CGPA is ${stu.cgpa.toFixed(2)} alongside ${stu.attendancePct}% attendance, indicating elevated backlog risk.`,
          recommendedAction:
            'Pair with a senior peer mentor, schedule bi-weekly internal assessment reviews, and share focused revision material.',
        });
      }
      if (stu.feeStatus && stu.feeStatus !== 'paid' && stu.attendancePct < 80) {
        items.push({
          id: `${collegeId}_fee_${stu.studentId}`,
          studentId: stu.studentId,
          studentName: stu.fullName,
          rollNo: stu.rollNo,
          department: stu.department,
          severity: 'medium',
          category: 'Fee Clearance Hold',
          reason: `Fee status is "${stu.feeStatus}" combined with ${stu.attendancePct}% attendance — risk of delayed hall-ticket clearance.`,
          recommendedAction:
            'Coordinate discreetly with the accounts office to offer an installment plan or scholarship eligibility review.',
        });
      }
    });
    return items.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'high' ? -1 : 1));
  }, [students, attendance, collegeId, deptFilter]);

  const filteredIssues = useMemo(() => {
    return detectedIssues.filter((issue) => {
      const currentStatus: InterventionStatus = trackerMap[issue.id]?.status || 'detected';
      return statusFilter === 'all' ? true : currentStatus === statusFilter;
    });
  }, [detectedIssues, trackerMap, statusFilter]);

  const interventionCounts = useMemo(() => {
    let inProgress = 0;
    let resolved = 0;
    detectedIssues.forEach((i) => {
      const st = trackerMap[i.id]?.status || 'detected';
      if (st === 'in_progress') inProgress += 1;
      if (st === 'resolved') resolved += 1;
    });
    return {
      total: detectedIssues.length,
      detected: detectedIssues.length - inProgress - resolved,
      inProgress,
      resolved,
    };
  }, [detectedIssues, trackerMap]);

  const updateInterventionStatus = (issueId: string, status: InterventionStatus) => {
    const note = (draftNotes[issueId] ?? trackerMap[issueId]?.note ?? '').trim();
    const next: Record<string, InterventionRecord> = {
      ...trackerMap,
      [issueId]: {
        status,
        note: note || (status === 'resolved' ? 'Outcome verified and closed.' : 'Intervention initiated.'),
        updatedAt: new Date().toISOString(),
        updatedBy: activeRole.replace(/_/g, ' '),
      },
    };
    setTrackerMap(next);
    saveInterventionMap(collegeId, next);
  };

  const computedConfidence = useMemo(() => {
    if (anonymizedMetrics.studentCount >= 30) return 'Moderate (Live Roster Snapshot)';
    return 'Limited (Small Sample Size)';
  }, [anonymizedMetrics.studentCount]);

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!question.trim() || loading) return;
    setLoading(true);
    try {
      const res = await sendCampusAiChat({
        prompt: `[Campus Intelligence Report | Scope: ${deptFilter} | Period: ${windowFilter} | Active Interventions: ${interventionCounts.total} (${interventionCounts.resolved} resolved)] ${question}`,
        authMode,
        role: activeRole,
        model: 'gemini-helium',
        language: 'en',
        tenantId: collegeId,
        collegeLabel,
        department: deptFilter,
        currentPage: 'Campus Intelligence',
        anonymizedMetrics: {
          ...anonymizedMetrics,
          atRiskCount: detectedIssues.length,
        },
      });
      setReport({
        text: res.reply,
        source: res.source === 'gemini-live' ? `Live Gemini (${res.model})` : 'Deterministic Local Engine',
        generatedAt: new Date().toISOString(),
      });
    } catch {
      setReport({
        text: `**Executive Snapshot — ${collegeLabel}**\n\n- **Students:** ${anonymizedMetrics.studentCount}\n- **Faculty:** ${anonymizedMetrics.facultyCount}\n- **Average Attendance:** ${anonymizedMetrics.attendanceAvg}%\n- **Detected Interventions:** ${interventionCounts.total} (${interventionCounts.inProgress} in progress, ${interventionCounts.resolved} resolved)\n- **Pending Approvals:** ${anonymizedMetrics.pendingApprovals}\n\n*Fallback summary generated locally from authorized aggregate metrics.*`,
        source: 'Local Offline Fallback',
        generatedAt: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleExport = (format: 'md' | 'csv') => {
    const content =
      format === 'csv'
        ? [
            'issueId,studentName,rollNo,department,category,severity,status,outcomeNote',
            ...detectedIssues.map((i) => {
              const t = trackerMap[i.id];
              return `${i.id},"${i.studentName}",${i.rollNo},"${i.department}","${i.category}",${i.severity},${t?.status || 'detected'},"${(t?.note || '').replace(/"/g, '""')}"`;
            }),
          ].join('\n')
        : `# Campus Intelligence & Intervention Report — ${collegeLabel}\nScope: ${deptFilter} | Period: ${windowFilter}\nTotal Flagged: ${interventionCounts.total} | In Progress: ${interventionCounts.inProgress} | Resolved: ${interventionCounts.resolved}\n\n${report?.text || 'No narrative generated yet.'}\n`;
    const blob = new Blob([content], { type: format === 'csv' ? 'text/csv' : 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campus-intelligence-${collegeId}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const canTrack = ['principal', 'management', 'vice_principal', 'admin', 'hod', 'faculty'].includes(activeRole);

  return (
    <div className="space-y-5">
      <div className="campus-card-glow p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-300">
              <Brain className="h-4 w-4" /> AI Intervention &amp; Campus Intelligence
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-[var(--text-primary)]">
              Detect Risks, Explain Causes &amp; Track Outcomes ({collegeLabel})
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Live rule-based detection highlights students needing support right inside your tenant, while executive AI briefings send only aggregate counts.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => handleExport('csv')} className="campus-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold">
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button onClick={() => handleExport('md')} className="campus-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold">
              <Download className="h-3.5 w-3.5" /> Report (.md)
            </button>
          </div>
        </div>

        <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Students (Scope)', val: anonymizedMetrics.studentCount, tone: 'text-white' },
            { label: 'Avg Attendance', val: `${anonymizedMetrics.attendanceAvg}%`, tone: anonymizedMetrics.attendanceAvg < 75 ? 'text-rose-300' : 'text-emerald-300' },
            { label: 'Detected Issues', val: interventionCounts.detected, tone: 'text-amber-300' },
            { label: 'In Progress', val: interventionCounts.inProgress, tone: 'text-sky-300' },
            { label: 'Resolved Outcomes', val: interventionCounts.resolved, tone: 'text-emerald-300' },
          ].map((k) => (
            <div key={k.label} className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-3.5">
              <div className="text-[11px] text-[var(--text-muted)]">{k.label}</div>
              <div className={`font-mono-num mt-1 text-2xl font-extrabold ${k.tone}`}>{k.val}</div>
            </div>
          ))}
        </div>

        <form onSubmit={(e) => void handleGenerate(e)} className="grid gap-3 sm:grid-cols-12">
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="campus-input sm:col-span-3 px-3 py-2 text-xs">
            {availableDepts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select value={windowFilter} onChange={(e) => setWindowFilter(e.target.value)} className="campus-input sm:col-span-3 px-3 py-2 text-xs">
            <option>Current Semester</option>
            <option>Last 30 Days</option>
            <option>Academic Year 2026</option>
          </select>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="campus-input sm:col-span-4 px-3.5 py-2 text-xs"
            placeholder="Ask a leadership analytics question..."
          />
          <button
            type="submit"
            disabled={loading}
            className="campus-btn-primary sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" /> {loading ? 'Analyzing...' : 'Briefing'}
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 text-[11px]">
          <div className="flex items-start gap-2 rounded-xl border border-sky-500/25 bg-sky-500/5 p-3 text-slate-300">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span>
              <strong>Detection Basis:</strong> Computed live from student attendance, CGPA, and fee clearance status. Confidence: <strong>{computedConfidence}</strong>.
            </span>
          </div>
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>Human Review Required:</strong> Interventions support advising and student outreach — never automated grading or discipline.
            </span>
          </div>
        </div>
      </div>

      {/* Live AI Intervention Queue & Outcome Tracker */}
      <div className="campus-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold text-[var(--text-primary)]">
              <Activity className="h-4 w-4 text-amber-400" /> Active Intervention Queue ({filteredIssues.length})
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Each flagged item explains the root cause, recommends a concrete next step, and tracks outcome progress persistently.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {(['all', 'detected', 'in_progress', 'resolved'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1 font-semibold capitalize ${
                  statusFilter === st
                    ? 'bg-purple-600 text-white'
                    : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-8 text-center text-xs text-[var(--text-muted)]">
            No flagged interventions in this view. All scoped students are currently above threshold or resolved.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredIssues.slice(0, 18).map((issue) => {
              const saved = trackerMap[issue.id];
              const currentStatus: InterventionStatus = saved?.status || 'detected';
              return (
                <div
                  key={issue.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-4 text-xs"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          issue.severity === 'high'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {issue.severity} · {issue.category}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          currentStatus === 'resolved'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : currentStatus === 'in_progress'
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {currentStatus.replace('_', ' ')}
                      </span>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[var(--text-primary)]">
                        {issue.studentName}{' '}
                        <span className="font-mono-num text-[11px] font-normal text-[var(--text-muted)]">
                          ({issue.rollNo} · {issue.department})
                        </span>
                      </div>
                      <p className="mt-1 text-[var(--text-secondary)]">
                        <strong>Why flagged:</strong> {issue.reason}
                      </p>
                      <p className="mt-1 text-emerald-200/90">
                        <strong>Recommended action:</strong> {issue.recommendedAction}
                      </p>
                    </div>
                  </div>

                  {canTrack && (
                    <div className="space-y-2 border-t border-[var(--border-card)] pt-2.5">
                      <input
                        value={draftNotes[issue.id] ?? saved?.note ?? ''}
                        onChange={(e) =>
                          setDraftNotes((prev) => ({ ...prev, [issue.id]: e.target.value }))
                        }
                        placeholder="Record counseling step or outcome..."
                        className="campus-input w-full px-3 py-1.5 text-[11px]"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          onClick={() => updateInterventionStatus(issue.id, 'in_progress')}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-600/25 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-600/40"
                        >
                          <ClipboardCheck className="h-3 w-3" /> Track Action
                        </button>
                        <button
                          onClick={() => updateInterventionStatus(issue.id, 'resolved')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/25 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-600/40"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Mark Resolved
                        </button>
                        {saved && (
                          <span className="ml-auto self-center text-[10px] text-[var(--text-muted)]">
                            Updated by {saved.updatedBy}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {report && (
        <div className="campus-card p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] pb-2.5 text-xs">
            <span className="font-bold text-[#C084FC]">{report.source}</span>
            <span className="font-mono-num text-[var(--text-muted)]">
              Generated {new Date(report.generatedAt).toLocaleString()}
            </span>
          </div>
          <div className="prose prose-invert prose-sm max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-table:text-xs">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{report.text}</ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  );
}
