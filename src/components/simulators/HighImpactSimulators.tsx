import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Bus,
  CheckCircle2,
  Clock,
  Download,
  FileBadge2,
  Mail,
  MessageSquare,
  Pause,
  Phone,
  Play,
  QrCode,
  Radio,
  RefreshCw,
  ScanLine,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Timer,
  Wrench,
} from 'lucide-react';
import { CollegeSummary, PortalRole, StudentRecord } from '../../types/campus';
import {
  downloadCertificatePdf,
  downloadGradeMemoPdf,
  downloadHallTicketPdf,
} from '../../lib/simulatorPdfs';

const SIM_BANNER = (label: string) => (
  <div className="flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-[11px] text-amber-200">
    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
    <span>
      <strong>{label} Simulator (Demo Only):</strong> Uses simulated real-time state locally in your
      browser with zero paid external API cost.
    </span>
  </div>
);

function DeterministicQrSvg({ seed, size = 124 }: { seed: string; size?: number }) {
  const n = 13;
  const cells = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    const list: { r: number; c: number }[] = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const corner =
          (r < 3 && c < 3) || (r < 3 && c >= n - 3) || (r >= n - 3 && c < 3);
        const bit = ((hash >>> ((r * n + c) % 29)) ^ ((r + 3) * 11 + (c + 5) * 17)) & 1;
        if (corner || bit === 1) list.push({ r, c });
      }
    }
    return list;
  }, [seed]);
  return (
    <div className="inline-flex flex-col items-center rounded-xl border border-slate-200 bg-white p-2.5 shadow-md">
      <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} aria-label="Simulated QR Code">
        <rect width={n} height={n} fill="#fff" />
        {cells.map((p) => (
          <rect key={`${p.r}-${p.c}`} x={p.c} y={p.r} width={1} height={1} fill="#1e1b4b" />
        ))}
      </svg>
    </div>
  );
}

// ============================================================
// 1. LIVE BUS GPS TRACKER SIMULATOR
// ============================================================
interface BusRouteSim {
  id: string;
  busNo: string;
  routeName: string;
  driver: string;
  phone: string;
  stops: { name: string; x: number; y: number }[];
  baseSpeed: number;
  color: string;
}

const SIM_ROUTES: BusRouteSim[] = [
  {
    id: 'R1',
    busNo: 'AP-03-SC-101',
    routeName: 'Tirupati RTC → Karakambadi → Campus',
    driver: 'R. Venkat Rao',
    phone: '+91 98480 11223',
    stops: [
      { name: 'RTC Bus Stand', x: 50, y: 175 },
      { name: 'Leela Mahal Circle', x: 165, y: 140 },
      { name: 'Renigunta Jn', x: 295, y: 112 },
      { name: 'Mangalam Gate', x: 420, y: 78 },
      { name: 'Main Campus', x: 530, y: 45 },
    ],
    baseSpeed: 0.9,
    color: '#A855F7',
  },
  {
    id: 'R2',
    busNo: 'AP-03-SC-204',
    routeName: 'Railway Station → Alipiri → Campus',
    driver: 'K. Subramanyam',
    phone: '+91 98480 44556',
    stops: [
      { name: 'Railway Station', x: 50, y: 55 },
      { name: 'Korlagunta', x: 185, y: 78 },
      { name: 'Alipiri Road', x: 315, y: 120 },
      { name: 'Karakambadi', x: 425, y: 92 },
      { name: 'Main Campus', x: 530, y: 45 },
    ],
    baseSpeed: 0.75,
    color: '#38BDF8',
  },
  {
    id: 'R3',
    busNo: 'AP-03-SC-309',
    routeName: 'Chandragiri → MR Palli → Campus',
    driver: 'M. Prakash',
    phone: '+91 98480 77889',
    stops: [
      { name: 'Chandragiri', x: 65, y: 190 },
      { name: 'MR Palli', x: 215, y: 175 },
      { name: 'SV Univ Gate', x: 340, y: 155 },
      { name: 'Mangalam Gate', x: 435, y: 105 },
      { name: 'Main Campus', x: 530, y: 45 },
    ],
    baseSpeed: 0.65,
    color: '#10B981',
  },
];

function interpolateStops(stops: { x: number; y: number }[], progress: number) {
  const clamped = Math.max(0, Math.min(1, progress));
  const segCount = stops.length - 1;
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  return {
    x: stops[idx].x + (stops[idx + 1].x - stops[idx].x) * localT,
    y: stops[idx].y + (stops[idx + 1].y - stops[idx].y) * localT,
    stopIdx: Math.min(stops.length - 1, idx + 1),
  };
}

export function LiveBusGpsSimulator({ college }: { college: CollegeSummary }) {
  const [selectedRouteId, setSelectedRouteId] = useState('R1');
  const [running, setRunning] = useState(true);
  const [progressByRoute, setProgressByRoute] = useState<Record<string, number>>({
    R1: 0.22,
    R2: 0.52,
    R3: 0.14,
  });
  const [delayedIds, setDelayedIds] = useState<string[]>([]);
  const [brokenIds, setBrokenIds] = useState<string[]>([]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setProgressByRoute((prev) => {
        const next = { ...prev };
        SIM_ROUTES.forEach((r) => {
          if (brokenIds.includes(r.id)) return;
          const speedMult = delayedIds.includes(r.id) ? 0.35 : 1;
          next[r.id] = (prev[r.id] + 0.015 * r.baseSpeed * speedMult) % 1;
        });
        return next;
      });
    }, 550);
    return () => window.clearInterval(timer);
  }, [running, delayedIds, brokenIds]);

  const activeRoute = SIM_ROUTES.find((r) => r.id === selectedRouteId) || SIM_ROUTES[0];
  const activePos = interpolateStops(activeRoute.stops, progressByRoute[activeRoute.id] ?? 0);
  const isDelayed = delayedIds.includes(activeRoute.id);
  const isBroken = brokenIds.includes(activeRoute.id);
  const etaMins = isBroken
    ? 'Halted'
    : `${Math.max(1, Math.round((1 - (progressByRoute[activeRoute.id] ?? 0)) * (isDelayed ? 34 : 18)))} min`;

  const toggleDelay = (id: string) =>
    setDelayedIds((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const toggleBreakdown = (id: string) =>
    setBrokenIds((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="space-y-4">
      {SIM_BANNER('Live Bus GPS Telemetry')}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-extrabold">
            <Bus className="h-5 w-5 text-sky-400" /> Live Fleet &amp; Route Tracker — {college.name}
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Animated stop-by-stop bus telemetry, live ETA estimation, delay &amp; breakdown drills.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {running ? 'Pause Telemetry' : 'Resume Telemetry'}
          </button>
          <button
            type="button"
            onClick={() => toggleDelay(activeRoute.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
              isDelayed
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" /> {isDelayed ? 'Clear Delay' : 'Simulate Traffic Delay'}
          </button>
          <button
            type="button"
            onClick={() => toggleBreakdown(activeRoute.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
              isBroken
                ? 'border-rose-500 bg-rose-500/25 text-rose-200'
                : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" /> {isBroken ? 'Resolve Breakdown' : 'Simulate Breakdown'}
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="campus-card p-4 lg:col-span-8">
          <svg
            viewBox="0 0 580 220"
            className="w-full rounded-xl border border-white/10 bg-[#060B18]"
            role="img"
            aria-label="Animated campus bus GPS map"
          >
            {/* Subtle city grid */}
            {[40, 80, 120, 160].map((y) => (
              <line key={`h-${y}`} x1="0" y1={y} x2="580" y2={y} stroke="#1e293b" strokeWidth="1" strokeDasharray="4 6" />
            ))}
            {[100, 200, 300, 400, 500].map((x) => (
              <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="220" stroke="#1e293b" strokeWidth="1" strokeDasharray="4 6" />
            ))}

            {SIM_ROUTES.map((r) => {
              const pts = r.stops.map((s) => `${s.x},${s.y}`).join(' ');
              const pos = interpolateStops(r.stops, progressByRoute[r.id] ?? 0);
              const selected = r.id === selectedRouteId;
              const halted = brokenIds.includes(r.id);
              return (
                <g key={r.id} onClick={() => setSelectedRouteId(r.id)} className="cursor-pointer">
                  <polyline
                    points={pts}
                    fill="none"
                    stroke={r.color}
                    strokeWidth={selected ? 4.5 : 2}
                    strokeOpacity={selected ? 0.95 : 0.35}
                    strokeLinejoin="round"
                  />
                  {r.stops.map((s) => (
                    <g key={s.name}>
                      <circle cx={s.x} cy={s.y} r={selected ? 5 : 3.5} fill="#0f172a" stroke={r.color} strokeWidth="2" />
                      {selected && (
                        <text x={s.x} y={s.y + 16} textAnchor="middle" fill="#cbd5e1" fontSize="9" fontWeight="600">
                          {s.name}
                        </text>
                      )}
                    </g>
                  ))}
                  {/* Moving Bus Marker */}
                  <g transform={`translate(${pos.x}, ${pos.y})`}>
                    <circle r={selected ? 14 : 9} fill={halted ? '#ef4444' : r.color} fillOpacity="0.22" />
                    <circle r={selected ? 8 : 5.5} fill={halted ? '#ef4444' : r.color} stroke="#ffffff" strokeWidth="2" />
                    {selected && (
                      <text y={-14} textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="700">
                        {r.busNo} {halted ? '⚠' : ''}
                      </text>
                    )}
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="space-y-3 lg:col-span-4">
          <div className="grid gap-2">
            {SIM_ROUTES.map((r) => {
              const halted = brokenIds.includes(r.id);
              const delayed = delayedIds.includes(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRouteId(r.id)}
                  className={`rounded-xl border p-3 text-left text-xs transition ${
                    r.id === selectedRouteId
                      ? 'border-purple-500 bg-purple-500/15'
                      : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: r.color }} />
                      {r.busNo}
                    </span>
                    <span
                      className={`text-[10px] uppercase ${
                        halted ? 'text-rose-400' : delayed ? 'text-amber-300' : 'text-emerald-400'
                      }`}
                    >
                      {halted ? 'Breakdown' : delayed ? 'Delayed' : 'On Time'}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--text-muted)]">{r.routeName}</div>
                </button>
              );
            })}
          </div>

          <div className="campus-card-glow p-4 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">ETA to Campus</span>
              <span className="font-mono-num text-base font-extrabold text-sky-300">{etaMins}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">Next Stop</span>
              <span className="font-semibold">{activeRoute.stops[activePos.stopIdx].name}</span>
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border-card)] pt-2">
              <span className="text-[var(--text-muted)]">Driver</span>
              <span className="font-semibold">{activeRoute.driver}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                <Phone className="h-3 w-3" /> Contact
              </span>
              <span className="font-mono-num text-emerald-300">{activeRoute.phone}</span>
            </div>
            {isBroken && (
              <div className="rounded-lg bg-rose-500/20 px-2.5 py-2 text-[11px] font-semibold text-rose-200">
                Backup shuttle dispatch notified for {activeRoute.busNo}.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 2. ONLINE EXAM / QUIZ & HALL TICKET PDF SIMULATOR
// ============================================================
const QUIZ_QUESTIONS = [
  {
    q: 'Which data structure uses FIFO (First-In First-Out) ordering?',
    options: ['Stack', 'Queue', 'Binary Tree', 'Adjacency Matrix'],
    answer: 1,
  },
  {
    q: 'What is the time complexity of Binary Search on a sorted array of n items?',
    options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'],
    answer: 1,
  },
  {
    q: 'In DBMS, which normal form eliminates transitive dependency?',
    options: ['1NF', '2NF', '3NF', 'Unnormalized'],
    answer: 2,
  },
  {
    q: 'Which HTTP status code properly denies unauthorized cross-tenant access?',
    options: ['200 OK', '302 Found', '403 Forbidden', '404 Redirect'],
    answer: 2,
  },
  {
    q: 'Which protocol secures web traffic with TLS encryption?',
    options: ['HTTP', 'FTP', 'HTTPS', 'Telnet'],
    answer: 2,
  },
];

export function OnlineExamHallTicketSimulator({
  college,
  student,
}: {
  college: CollegeSummary;
  student?: StudentRecord;
}) {
  const sName = student?.fullName || 'Demo Student';
  const sRoll = student?.rollNo || `${college.slug.toUpperCase().slice(0, 4)}26101`;
  const sDept = student?.department || 'CSE';
  const sSem = student?.semester || 4;

  const [examActive, setExamActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submittedResult, setSubmittedResult] = useState<{
    score: number;
    total: number;
    pct: number;
    grade: string;
  } | null>(null);

  const finishExam = () => {
    let score = 0;
    QUIZ_QUESTIONS.forEach((item, idx) => {
      if (answers[idx] === item.answer) score += 1;
    });
    const pct = Math.round((score / QUIZ_QUESTIONS.length) * 100);
    const grade = pct >= 90 ? 'O' : pct >= 80 ? 'A+' : pct >= 70 ? 'A' : pct >= 55 ? 'B' : pct >= 40 ? 'C' : 'F';
    setSubmittedResult({ score, total: QUIZ_QUESTIONS.length, pct, grade });
    setExamActive(false);
  };

  useEffect(() => {
    if (!examActive) return;
    const t = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          finishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [examActive, answers]);

  const startExam = () => {
    setAnswers({});
    setSubmittedResult(null);
    setSecondsLeft(180);
    setExamActive(true);
  };

  const subjectsSchedule = [
    { code: 'CS401', title: 'Design & Analysis of Algorithms', date: '2027-01-12', time: '09:30 AM' },
    { code: 'CS402', title: 'Database Management Systems', date: '2027-01-14', time: '09:30 AM' },
    { code: 'CS403', title: 'Operating Systems', date: '2027-01-16', time: '09:30 AM' },
    { code: 'CS404', title: 'Artificial Intelligence Foundations', date: '2027-01-18', time: '09:30 AM' },
  ];

  return (
    <div className="space-y-4">
      {SIM_BANNER('Online Exam & Hall Ticket')}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold">Timed MCQ Exam &amp; Hall Ticket Simulator</h3>
          <p className="text-xs text-[var(--text-muted)]">
            {sName} · {sRoll} · Download PDF Hall Ticket, attempt timed quiz, get auto-graded Grade Memo PDF.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              downloadHallTicketPdf({
                collegeName: college.name,
                studentName: sName,
                rollNo: sRoll,
                department: sDept,
                semester: sSem,
                hallCode: 'Block B • Hall 204',
                subjects: subjectsSchedule,
              })
            }
            className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <Download className="h-3.5 w-3.5" /> Hall Ticket PDF
          </button>
          {!examActive && (
            <button
              type="button"
              onClick={startExam}
              className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
            >
              <Timer className="h-3.5 w-3.5" /> {submittedResult ? 'Retake Quiz' : 'Start Timed Quiz'}
            </button>
          )}
        </div>
      </div>

      {examActive && (
        <div className="campus-card-glow p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--border-card)] pb-3">
            <span className="text-sm font-bold">Internal Mock Assessment ({QUIZ_QUESTIONS.length} MCQs)</span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3 py-1 font-mono-num text-xs font-bold text-rose-200">
              <Timer className="h-3.5 w-3.5" />
              {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
            </span>
          </div>
          <div className="space-y-4">
            {QUIZ_QUESTIONS.map((item, idx) => (
              <div key={item.q} className="rounded-xl bg-[var(--bg-surface-elevated)] p-4 text-xs space-y-2">
                <div className="font-bold text-[var(--text-primary)]">
                  Q{idx + 1}. {item.q}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {item.options.map((opt, optIdx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswers((p) => ({ ...p, [idx]: optIdx }))}
                      className={`rounded-lg border px-3 py-2 text-left transition ${
                        answers[idx] === optIdx
                          ? 'border-purple-400 bg-purple-500/25 text-white font-semibold'
                          : 'border-[var(--border-card)] bg-black/15 text-[var(--text-secondary)]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={finishExam} className="campus-btn-primary rounded-xl px-5 py-2.5 text-xs font-bold">
              Submit &amp; Auto-Grade
            </button>
          </div>
        </div>
      )}

      {submittedResult && (
        <div className="campus-card-glow p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase text-emerald-400">Auto-Graded Result Ready</div>
            <div className="font-mono-num text-3xl font-extrabold">
              {submittedResult.score}/{submittedResult.total} ({submittedResult.pct}%) · Grade {submittedResult.grade}
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Instant transcript generated locally for demonstration.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadGradeMemoPdf({
                collegeName: college.name,
                studentName: sName,
                rollNo: sRoll,
                department: sDept,
                semester: sSem,
                quizTitle: 'Core CS Assessment',
                score: submittedResult.score,
                total: submittedResult.total,
                percentage: submittedResult.pct,
                grade: submittedResult.grade,
                subjects: [
                  { title: 'Design & Analysis of Algorithms', marks: 86, max: 100, grade: 'A+' },
                  { title: 'Database Management Systems', marks: 82, max: 100, grade: 'A' },
                  { title: 'Operating Systems', marks: 79, max: 100, grade: 'A' },
                  { title: 'Mock Online Assessment', marks: submittedResult.pct, max: 100, grade: submittedResult.grade },
                ],
              })
            }
            className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
          >
            <Download className="h-4 w-4" /> Download Grade Memo PDF
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================
// 3. DIGITAL CERTIFICATES & QR VERIFICATION SIMULATOR
// ============================================================
interface CertSimItem {
  id: string;
  type: 'Bonafide' | 'Study' | 'Transfer';
  purpose: string;
  verifyCode: string;
  status: 'pending' | 'approved';
  issuedAt: string;
}

export function DigitalCertificatesSimulator({
  college,
  student,
  activeRole,
}: {
  college: CollegeSummary;
  student?: StudentRecord;
  activeRole: PortalRole;
}) {
  const sName = student?.fullName || 'Demo Student';
  const sRoll = student?.rollNo || `${college.slug.toUpperCase().slice(0, 4)}26101`;
  const sDept = student?.department || 'CSE';
  const sSem = student?.semester || 4;
  const canApprove = ['admin', 'principal', 'management', 'vice_principal', 'hod'].includes(activeRole);

  const [certs, setCerts] = useState<CertSimItem[]>([
    {
      id: 'CERT-1',
      type: 'Bonafide',
      purpose: 'Education Loan Verification',
      verifyCode: `VER-${college.slug.toUpperCase().slice(0, 4)}-8821`,
      status: 'approved',
      issuedAt: '2026-12-18T09:30:00Z',
    },
  ]);
  const [reqType, setReqType] = useState<'Bonafide' | 'Study' | 'Transfer'>('Study');
  const [reqPurpose, setReqPurpose] = useState('Scholarship Renewal');
  const [verifyInput, setVerifyInput] = useState(`VER-${college.slug.toUpperCase().slice(0, 4)}-8821`);
  const [verifyResult, setVerifyResult] = useState<CertSimItem | 'not_found' | null>(null);

  const submitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqPurpose.trim()) return;
    const newItem: CertSimItem = {
      id: `CERT-${Date.now()}`,
      type: reqType,
      purpose: reqPurpose.trim(),
      verifyCode: `VER-${college.slug.toUpperCase().slice(0, 4)}-${Math.floor(1000 + Math.random() * 9000)}`,
      status: canApprove ? 'approved' : 'pending',
      issuedAt: new Date().toISOString(),
    };
    setCerts((p) => [newItem, ...p]);
    setReqPurpose('');
  };

  const approveCert = (id: string) =>
    setCerts((p) => p.map((c) => (c.id === id ? { ...c, status: 'approved' } : c)));

  const handleVerify = () => {
    const match = certs.find(
      (c) => c.verifyCode.toLowerCase() === verifyInput.trim().toLowerCase() && c.status === 'approved'
    );
    setVerifyResult(match || 'not_found');
  };

  return (
    <div className="space-y-4">
      {SIM_BANNER('Digital Certificates & QR Verification')}
      <div className="grid gap-4 lg:grid-cols-12">
        <form onSubmit={submitRequest} className="campus-card p-5 space-y-3 lg:col-span-5 text-xs">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <FileBadge2 className="h-4 w-4 text-purple-300" /> Request Certificate
          </h3>
          <select value={reqType} onChange={(e) => setReqType(e.target.value as CertSimItem['type'])} className="campus-input w-full px-3 py-2">
            <option value="Bonafide">Bonafide Certificate</option>
            <option value="Study">Study / Conduct Certificate</option>
            <option value="Transfer">Transfer Certificate (TC)</option>
          </select>
          <input value={reqPurpose} onChange={(e) => setReqPurpose(e.target.value)} placeholder="Purpose (e.g., Passport, Scholarship)" className="campus-input w-full px-3 py-2" required />
          <button type="submit" className="campus-btn-primary w-full rounded-xl py-2.5 font-bold">
            Submit Request
          </button>

          <div className="border-t border-[var(--border-card)] pt-3 space-y-2">
            <div className="font-bold flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5 text-emerald-400" /> Public QR Verification Check
            </div>
            <div className="flex gap-2">
              <input value={verifyInput} onChange={(e) => setVerifyInput(e.target.value)} placeholder="Enter VER-XXXX-0000" className="campus-input flex-1 px-3 py-2 font-mono-num" />
              <button type="button" onClick={handleVerify} className="campus-btn-secondary rounded-lg px-3 py-2 font-bold">
                Verify
              </button>
            </div>
            {verifyResult === 'not_found' && (
              <div className="rounded-lg bg-rose-500/15 px-3 py-2 text-rose-300">No approved certificate matches that verification code.</div>
            )}
            {verifyResult && verifyResult !== 'not_found' && (
              <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 text-emerald-200">
                <div className="font-bold flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" /> Authentic (Simulated)</div>
                <div>{verifyResult.type} Certificate · {sName} ({sRoll})</div>
              </div>
            )}
          </div>
        </form>

        <div className="campus-card p-5 space-y-3 lg:col-span-7">
          <h3 className="text-sm font-bold">Issued &amp; Pending Requests ({certs.length})</h3>
          <div className="space-y-2.5">
            {certs.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-surface-elevated)] p-3.5 text-xs">
                <div>
                  <div className="font-bold">{c.type} Certificate <span className="font-mono-num text-purple-300">({c.verifyCode})</span></div>
                  <div className="text-[11px] text-[var(--text-muted)]">{c.purpose}</div>
                </div>
                <div className="flex items-center gap-2">
                  {c.status === 'pending' ? (
                    <button
                      type="button"
                      onClick={() => approveCert(c.id)}
                      className="rounded-lg bg-emerald-600/25 px-3 py-1.5 font-bold text-emerald-200 hover:bg-emerald-600/40"
                    >
                      Approve
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        downloadCertificatePdf({
                          collegeName: college.name,
                          certType: c.type,
                          verifyCode: c.verifyCode,
                          studentName: sName,
                          rollNo: sRoll,
                          department: sDept,
                          semester: sSem,
                          purpose: c.purpose,
                          approvedBy: 'Office of the Principal',
                          issuedAt: c.issuedAt,
                        })
                      }
                      className="campus-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 4. QR / BIOMETRIC ATTENDANCE SCANNER SIMULATOR
// ============================================================
export function QrAttendanceScannerSimulator({
  college,
  students,
}: {
  college: CollegeSummary;
  students: StudentRecord[];
}) {
  const [token, setToken] = useState(() => `QR-${Math.floor(100000 + Math.random() * 900000)}`);
  const [ttl, setTtl] = useState(15);
  const [punchLog, setPunchLog] = useState<
    { id: string; studentName: string; rollNo: string; mode: 'QR Scan' | 'RFID Biometric'; ts: string }[]
  >([]);
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.studentId || '');

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTtl((prev) => {
        if (prev <= 1) {
          setToken(`QR-${Math.floor(100000 + Math.random() * 900000)}`);
          return 15;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const recordScan = (mode: 'QR Scan' | 'RFID Biometric') => {
    const stu = students.find((s) => s.studentId === selectedStudentId) || students[0];
    if (!stu) return;
    if (punchLog.some((p) => p.rollNo === stu.rollNo)) return;
    setPunchLog((prev) => [
      { id: `${Date.now()}`, studentName: stu.fullName, rollNo: stu.rollNo, mode, ts: new Date().toLocaleTimeString('en-IN') },
      ...prev,
    ]);
  };

  return (
    <div className="space-y-4">
      {SIM_BANNER('QR & Biometric Attendance')}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="campus-card-glow flex flex-col items-center p-6 text-center lg:col-span-5 space-y-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-purple-300">
            <Radio className="h-3.5 w-3.5 animate-pulse" /> Projector Live QR Session
          </div>
          <DeterministicQrSvg seed={`${college.collegeId}-${token}`} size={156} />
          <div className="font-mono-num text-sm font-extrabold">{token}</div>
          <div className="text-xs text-[var(--text-muted)]">
            Rotates automatically in <strong className="font-mono-num text-amber-300">{ttl}s</strong> (anti-proxy)
          </div>
          <button
            type="button"
            onClick={() => {
              setToken(`QR-${Math.floor(100000 + Math.random() * 900000)}`);
              setTtl(15);
            }}
            className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Rotate Token Now
          </button>
        </div>

        <div className="campus-card p-5 space-y-4 lg:col-span-7">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <ScanLine className="h-4 w-4 text-emerald-400" /> Simulate Student Check-In
          </h3>
          <div className="flex flex-wrap gap-2 text-xs">
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="campus-input flex-1 min-w-[200px] px-3 py-2"
            >
              {students.slice(0, 15).map((s) => (
                <option key={s.studentId} value={s.studentId}>
                  {s.fullName} ({s.rollNo})
                </option>
              ))}
            </select>
            <button type="button" onClick={() => recordScan('QR Scan')} className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold">
              <QrCode className="h-3.5 w-3.5" /> Student QR Scan
            </button>
            <button type="button" onClick={() => recordScan('RFID Biometric')} className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-semibold">
              <Smartphone className="h-3.5 w-3.5" /> RFID Punch
            </button>
          </div>

          <div className="text-xs font-semibold text-[var(--text-muted)]">
            Live Session Log ({punchLog.length} unique check-ins — duplicate scans blocked)
          </div>
          <div className="max-h-56 space-y-2 overflow-y-auto">
            {punchLog.length === 0 ? (
              <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-6 text-center text-xs text-[var(--text-muted)]">
                No scans yet. Select a student and trigger a QR Scan or RFID Biometric Punch.
              </div>
            ) : (
              punchLog.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between rounded-xl bg-[var(--bg-surface-elevated)] px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="font-bold">{entry.studentName}</span>{' '}
                    <span className="font-mono-num text-[var(--text-muted)]">({entry.rollNo})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      {entry.mode}
                    </span>
                    <span className="font-mono-num text-[10px] text-[var(--text-muted)]">{entry.ts}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 5. SMS / WHATSAPP / EMAIL ALERT SIMULATOR
// ============================================================
interface AlertMsgItem {
  id: string;
  channel: 'WhatsApp' | 'SMS' | 'Email';
  recipient: string;
  template: string;
  body: string;
  status: 'Queued' | 'Sent' | 'Delivered';
  ts: string;
}

export function MessagingAlertSimulator({ college }: { college: CollegeSummary }) {
  const [channel, setChannel] = useState<'WhatsApp' | 'SMS' | 'Email'>('WhatsApp');
  const [template, setTemplate] = useState<'attendance' | 'fee' | 'exam'>('attendance');
  const [recipient, setRecipient] = useState('Parent of Meera Varma (+91 98480 12345)');
  const [inbox, setInbox] = useState<AlertMsgItem[]>([]);

  const templateCopy: Record<typeof template, string> = {
    attendance: `[${college.name}] Attendance Alert: Your ward's attendance is currently below 75%. Please contact the faculty advisor to avoid exam detention.`,
    fee: `[${college.name}] Fee Reminder: Semester dues remain pending. Complete payment conveniently via the CampusOS Student Fee Portal.`,
    exam: `[${college.name}] Exam Advisory: Hall tickets are ready for download. Carry your institutional ID card 15 minutes before exam start.`,
  };

  const triggerAlert = async () => {
    const id = `MSG-${Date.now()}`;
    const item: AlertMsgItem = {
      id,
      channel,
      recipient,
      template: template.toUpperCase(),
      body: templateCopy[template],
      status: 'Queued',
      ts: new Date().toLocaleTimeString('en-IN'),
    };
    setInbox((p) => [item, ...p]);
    window.setTimeout(
      () => setInbox((p) => p.map((m) => (m.id === id ? { ...m, status: 'Sent' } : m))),
      450
    );
    window.setTimeout(
      () => setInbox((p) => p.map((m) => (m.id === id ? { ...m, status: 'Delivered' } : m))),
      1050
    );
  };

  return (
    <div className="space-y-4">
      {SIM_BANNER('SMS / WhatsApp / Email Alert')}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="campus-card p-5 space-y-3 text-xs lg:col-span-5">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Bell className="h-4 w-4 text-pink-400" /> Dispatch Parent Alert
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {(['WhatsApp', 'SMS', 'Email'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannel(ch)}
                className={`inline-flex items-center justify-center gap-1 rounded-xl border py-2 font-bold ${
                  channel === ch
                    ? 'border-purple-500 bg-purple-500/20 text-purple-100'
                    : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]'
                }`}
              >
                {ch === 'Email' ? <Mail className="h-3.5 w-3.5" /> : <MessageSquare className="h-3.5 w-3.5" />}
                {ch}
              </button>
            ))}
          </div>
          <select value={template} onChange={(e) => setTemplate(e.target.value as typeof template)} className="campus-input w-full px-3 py-2">
            <option value="attendance">&lt;75% Attendance Warning</option>
            <option value="fee">Pending Fee Reminder</option>
            <option value="exam">Upcoming Exam Hall Ticket Alert</option>
          </select>
          <input value={recipient} onChange={(e) => setRecipient(e.target.value)} className="campus-input w-full px-3 py-2" />
          <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-[11px] text-[var(--text-secondary)]">
            {templateCopy[template]}
          </div>
          <button type="button" onClick={triggerAlert} className="campus-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 font-bold">
            <Send className="h-3.5 w-3.5" /> Simulate Dispatch ({channel})
          </button>
        </div>

        {/* Simulated Phone Inbox */}
        <div className="campus-card p-5 lg:col-span-7 space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Smartphone className="h-4 w-4 text-emerald-400" /> Simulated Phone Inbox &amp; Delivery Log ({inbox.length})
          </h3>
          <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {inbox.length === 0 ? (
              <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-8 text-center text-xs text-[var(--text-muted)]">
                Trigger an alert on the left to watch live Queued → Sent → Delivered status updates.
              </div>
            ) : (
              inbox.map((m) => (
                <div key={m.id} className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-3.5 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-purple-200">{m.channel} · {m.recipient}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        m.status === 'Delivered'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : m.status === 'Sent'
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {m.status === 'Delivered' && <CheckCircle2 className="h-3 w-3" />}
                      {m.status}
                    </span>
                  </div>
                  <p className="text-[var(--text-secondary)]">{m.body}</p>
                  <div className="font-mono-num text-[10px] text-[var(--text-muted)]">{m.ts} · Template: {m.template}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
