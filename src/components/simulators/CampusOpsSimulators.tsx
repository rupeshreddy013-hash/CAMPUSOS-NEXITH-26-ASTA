import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  BedDouble,
  BookOpen,
  Briefcase,
  CheckCircle2,
  CreditCard,
  Download,
  GraduationCap,
  IndianRupee,
  QrCode,
  Star,
  UserCheck,
  Utensils,
} from 'lucide-react';
import { CollegeSummary, FacultyRecord, PortalRole, StudentRecord } from '../../types/campus';
import {
  downloadOfferLetterPdf,
  downloadPayslipPdf,
  downloadSeatAllotmentPdf,
} from '../../lib/simulatorPdfs';

const OPS_BANNER = (name: string) => (
  <div className="flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-[11px] text-amber-200">
    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
    <span>
      <strong>{name} Simulator (Demo Only):</strong> Local interactive simulation—no real bank,
      payroll, or admission registry records are modified.
    </span>
  </div>
);

// ============================================================
// 6. PAYROLL, BANK RECONCILIATION & SCHOLARSHIP SIMULATOR
// ============================================================
export function PayrollReconciliationSimulator({
  college,
  faculty,
}: {
  college: CollegeSummary;
  faculty: FacultyRecord[];
}) {
  const [selectedFacultyId, setSelectedFacultyId] = useState(faculty[0]?.facultyId || '');
  const [month, setMonth] = useState('December 2026');
  const [baseSalary, setBaseSalary] = useState(58000);
  const [scholarshipFamilyIncome, setScholarshipFamilyIncome] = useState(180000);
  const [scholarshipCgpa, setScholarshipCgpa] = useState(8.7);
  const [txns, setTxns] = useState([
    { id: 'BNK-901', ref: 'UTR261201A', student: 'Meera Varma', amount: 42500, matched: true },
    { id: 'BNK-902', ref: 'UTR261202B', student: 'Kiran Kumar', amount: 25000, matched: false },
    { id: 'BNK-903', ref: 'UTR261203C', student: 'Ananya Rao', amount: 50700, matched: false },
  ]);

  const hra = Math.round(baseSalary * 0.2);
  const da = Math.round(baseSalary * 0.12);
  const deductions = Math.round(baseSalary * 0.08);
  const netPay = baseSalary + hra + da - deductions;

  const scholarshipPct =
    scholarshipFamilyIncome <= 200000 && scholarshipCgpa >= 8.5
      ? 50
      : scholarshipFamilyIncome <= 300000 && scholarshipCgpa >= 7.5
        ? 25
        : scholarshipCgpa >= 9.0
          ? 20
          : 0;

  const activeFaculty = faculty.find((f) => f.facultyId === selectedFacultyId) || faculty[0];

  return (
    <div className="space-y-4">
      {OPS_BANNER('Payroll, Reconciliation & Scholarship')}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Payslip PDF */}
        <div className="campus-card p-5 space-y-3 text-xs lg:col-span-5">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <IndianRupee className="h-4 w-4 text-emerald-400" /> Monthly Faculty Payslip PDF
          </h3>
          <select value={selectedFacultyId} onChange={(e) => setSelectedFacultyId(e.target.value)} className="campus-input w-full px-3 py-2">
            {faculty.map((f) => (
              <option key={f.facultyId} value={f.facultyId}>
                {f.fullName} ({f.designation})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input value={month} onChange={(e) => setMonth(e.target.value)} className="campus-input px-3 py-2" />
            <input type="number" value={baseSalary} onChange={(e) => setBaseSalary(Number(e.target.value) || 0)} className="campus-input px-3 py-2 font-mono-num" />
          </div>
          <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3 space-y-1 font-mono-num">
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">HRA (20%)</span><span>₹{hra.toLocaleString('en-IN')}</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">DA (12%)</span><span>₹{da.toLocaleString('en-IN')}</span></div>
            <div className="flex justify-between text-rose-300"><span>Deductions (8%)</span><span>-₹{deductions.toLocaleString('en-IN')}</span></div>
            <div className="flex justify-between border-t border-[var(--border-card)] pt-1.5 font-extrabold text-emerald-300">
              <span>Net Pay</span><span>₹{netPay.toLocaleString('en-IN')}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadPayslipPdf({
                collegeName: college.name,
                facultyName: activeFaculty?.fullName || 'Dr. Faculty Member',
                designation: activeFaculty?.designation || 'Assistant Professor',
                department: activeFaculty?.department || 'CSE',
                month,
                basic: baseSalary,
                hra,
                da,
                deductions,
                netPay,
              })
            }
            className="campus-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 font-bold"
          >
            <Download className="h-3.5 w-3.5" /> Download Payslip PDF
          </button>
        </div>

        {/* Reconciliation + Scholarship */}
        <div className="space-y-4 lg:col-span-7">
          <div className="campus-card p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold">Bank Settlement Reconciliation</h3>
            <div className="space-y-2">
              {txns.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface-elevated)] px-3.5 py-2.5">
                  <div>
                    <div className="font-bold">{t.student} <span className="font-mono-num text-[var(--text-muted)]">({t.ref})</span></div>
                    <div className="font-mono-num text-[11px] text-purple-300">₹{t.amount.toLocaleString('en-IN')}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTxns((p) => p.map((x) => (x.id === t.id ? { ...x, matched: !x.matched } : x)))}
                    className={`rounded-lg px-3 py-1 text-[11px] font-bold ${
                      t.matched ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {t.matched ? 'Matched ✓' : 'Match Settlement'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="campus-card p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold">Scholarship Concession Auto-Calculator</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1">
                <span className="text-[var(--text-muted)]">Family Income (₹/yr)</span>
                <input type="number" value={scholarshipFamilyIncome} onChange={(e) => setScholarshipFamilyIncome(Number(e.target.value) || 0)} className="campus-input w-full px-3 py-2 font-mono-num" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--text-muted)]">Student CGPA</span>
                <input type="number" step="0.1" max={10} value={scholarshipCgpa} onChange={(e) => setScholarshipCgpa(Number(e.target.value) || 0)} className="campus-input w-full px-3 py-2 font-mono-num" />
              </label>
              <div className="flex flex-col justify-center rounded-xl border border-purple-500/35 bg-purple-500/15 px-3 py-2">
                <div className="text-[10px] uppercase text-purple-200">Eligible Waiver</div>
                <div className="font-mono-num text-lg font-extrabold text-white">{scholarshipPct}% Tuition</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 7. LIBRARY BARCODE ISSUE / RETURN & FINE SIMULATOR
// ============================================================
interface LibBookSim {
  barcode: string;
  title: string;
  author: string;
  status: 'available' | 'issued';
  borrower?: string;
  overdueDays: number;
}

export function LibraryBarcodeSimulator({
  student,
  onOpenFees,
}: {
  student?: StudentRecord;
  onOpenFees?: () => void;
}) {
  const [scanInput, setScanInput] = useState('LIB-1001');
  const [books, setBooks] = useState<LibBookSim[]>([
    { barcode: 'LIB-1001', title: 'Introduction to Algorithms (CLRS)', author: 'Cormen et al.', status: 'available', overdueDays: 0 },
    { barcode: 'LIB-1002', title: 'Database System Concepts', author: 'Silberschatz', status: 'issued', borrower: student?.fullName || 'Demo Student', overdueDays: 4 },
    { barcode: 'LIB-1003', title: 'Artificial Intelligence: A Modern Approach', author: 'Russell & Norvig', status: 'available', overdueDays: 0 },
    { barcode: 'LIB-1004', title: 'Operating System Concepts', author: 'Galvin', status: 'issued', borrower: student?.fullName || 'Demo Student', overdueDays: 0 },
  ]);
  const [msg, setMsg] = useState('');

  const finePerDay = 10;
  const totalFine = books.reduce((sum, b) => sum + b.overdueDays * finePerDay, 0);

  const handleScan = (action: 'issue' | 'return') => {
    const code = scanInput.trim().toUpperCase();
    const target = books.find((b) => b.barcode === code);
    if (!target) {
      setMsg(`Barcode "${code}" not found in catalog.`);
      return;
    }
    if (action === 'issue') {
      if (target.status === 'issued') {
        setMsg(`${target.title} is already issued.`);
        return;
      }
      setBooks((p) => p.map((b) => (b.barcode === code ? { ...b, status: 'issued', borrower: student?.fullName || 'Demo Student', overdueDays: 0 } : b)));
      setMsg(`Issued "${target.title}" via simulated barcode scan.`);
    } else {
      if (target.status === 'available') {
        setMsg(`${target.title} is already on the shelf.`);
        return;
      }
      const fine = target.overdueDays * finePerDay;
      setBooks((p) => p.map((b) => (b.barcode === code ? { ...b, status: 'available', borrower: undefined, overdueDays: 0 } : b)));
      setMsg(`Returned "${target.title}". ${fine > 0 ? `Overdue fine calculated: ₹${fine}.` : 'No overdue fine.'}`);
    }
  };

  return (
    <div className="space-y-4">
      {OPS_BANNER('Library Barcode & Fine')}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="campus-card p-5 space-y-3 text-xs lg:col-span-5">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Barcode className="h-4 w-4 text-pink-400" /> Simulated Barcode Scanner
          </h3>
          <input value={scanInput} onChange={(e) => setScanInput(e.target.value)} placeholder="Scan or type LIB-1001" className="campus-input w-full px-3 py-2.5 font-mono-num" />
          <div className="flex flex-wrap gap-1.5">
            {books.map((b) => (
              <button key={b.barcode} type="button" onClick={() => setScanInput(b.barcode)} className="rounded bg-[var(--bg-surface-elevated)] px-2 py-1 font-mono-num text-[10px] hover:bg-purple-500/20">
                {b.barcode}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => handleScan('issue')} className="campus-btn-primary rounded-xl py-2.5 font-bold">Issue Book</button>
            <button type="button" onClick={() => handleScan('return')} className="campus-btn-secondary rounded-xl py-2.5 font-bold">Return Book</button>
          </div>
          {msg && <div className="rounded-lg bg-emerald-500/15 px-3 py-2 text-emerald-200">{msg}</div>}
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] uppercase text-amber-200">Accrued Overdue Fine (₹10/day)</div>
              <div className="font-mono-num text-lg font-extrabold text-white">₹{totalFine}</div>
            </div>
            {onOpenFees && totalFine > 0 && (
              <button type="button" onClick={onOpenFees} className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 font-bold text-slate-950">
                <CreditCard className="h-3.5 w-3.5" /> Pay in Fees
              </button>
            )}
          </div>
        </div>

        <div className="campus-card p-5 space-y-2.5 lg:col-span-7">
          <h3 className="flex items-center gap-2 text-sm font-bold"><BookOpen className="h-4 w-4 text-sky-400" /> Catalog Status</h3>
          {books.map((b) => (
            <div key={b.barcode} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-xs">
              <div>
                <div className="font-bold">{b.title} <span className="font-mono-num text-purple-300">({b.barcode})</span></div>
                <div className="text-[11px] text-[var(--text-muted)]">{b.author}{b.borrower ? ` · Issued to ${b.borrower}` : ''}</div>
              </div>
              <div className="flex items-center gap-2">
                {b.overdueDays > 0 && <span className="font-mono-num text-[10px] font-bold text-rose-300">{b.overdueDays}d overdue (₹{b.overdueDays * finePerDay})</span>}
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${b.status === 'available' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                  {b.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 8. HOSTEL ROOM ALLOCATION, GATE PASS QR & MESS POLL SIMULATOR
// ============================================================
export function HostelGatePassSimulator({ activeRole }: { activeRole: PortalRole }) {
  const [rooms, setRooms] = useState([
    { id: 'G-101', beds: ['occupied', 'free', 'free', 'occupied'] },
    { id: 'G-102', beds: ['occupied', 'occupied', 'free', 'free'] },
    { id: 'G-201', beds: ['free', 'occupied', 'occupied', 'occupied'] },
  ]);
  const [selectedRoom, setSelectedRoom] = useState<string>('G-101 · Bed 2');
  const [passStatus, setPassStatus] = useState<'none' | 'pending' | 'approved'>('none');
  const [passReason, setPassReason] = useState('Weekend home visit');
  const [ratings, setRatings] = useState([12, 24, 18, 8]); // 5-star to 2-star demo counts
  const [voted, setVoted] = useState(false);

  const toggleBed = (roomId: string, idx: number) => {
    setRooms((p) =>
      p.map((r) =>
        r.id === roomId
          ? {
              ...r,
              beds: r.beds.map((b, i) => (i === idx ? (b === 'free' ? 'occupied' : 'free') : b)),
            }
          : r
      )
    );
    setSelectedRoom(`${roomId} · Bed ${idx + 1}`);
  };

  const canApprove = ['hostel_warden', 'admin', 'principal'].includes(activeRole);
  const avgRating = useMemo(() => {
    const total = ratings.reduce((a, b) => a + b, 0);
    const sum = ratings[0] * 5 + ratings[1] * 4 + ratings[2] * 3 + ratings[3] * 2;
    return total ? (sum / total).toFixed(1) : '4.0';
  }, [ratings]);

  return (
    <div className="space-y-4">
      {OPS_BANNER('Hostel, Gate Pass & Mess Poll')}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="campus-card p-5 space-y-3 text-xs lg:col-span-5">
          <h3 className="flex items-center gap-2 text-sm font-bold"><BedDouble className="h-4 w-4 text-orange-400" /> Interactive Room / Bed Picker</h3>
          <div className="space-y-2.5">
            {rooms.map((r) => (
              <div key={r.id} className="rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                <div className="mb-2 font-bold">Room {r.id}</div>
                <div className="grid grid-cols-4 gap-2">
                  {r.beds.map((b, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleBed(r.id, idx)}
                      className={`rounded-lg py-2 font-bold ${
                        b === 'free' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35' : 'bg-slate-700/60 text-slate-300'
                      }`}
                    >
                      B{idx + 1}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">Last toggled: <strong className="text-purple-200">{selectedRoom}</strong></div>
        </div>

        <div className="space-y-4 lg:col-span-7">
          <div className="campus-card p-5 space-y-3 text-xs">
            <h3 className="flex items-center gap-2 text-sm font-bold"><QrCode className="h-4 w-4 text-purple-300" /> Digital Outpass / Gate Pass Flow</h3>
            <div className="flex flex-wrap gap-2">
              <input value={passReason} onChange={(e) => setPassReason(e.target.value)} className="campus-input flex-1 px-3 py-2" />
              <button type="button" onClick={() => setPassStatus(canApprove ? 'approved' : 'pending')} className="campus-btn-primary rounded-xl px-4 py-2 font-bold">
                Request Outpass
              </button>
              {passStatus === 'pending' && (
                <button type="button" onClick={() => setPassStatus('approved')} className="rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white">
                  Approve (Warden Demo)
                </button>
              )}
            </div>
            {passStatus !== 'none' && (
              <div className={`rounded-xl border p-3 flex items-center justify-between ${passStatus === 'approved' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200' : 'border-amber-500/40 bg-amber-500/10 text-amber-200'}`}>
                <div>
                  <div className="font-bold uppercase">Gate Pass {passStatus}</div>
                  <div>{passReason} · QR Token: GP-{new Date().getFullYear()}-4421</div>
                </div>
                {passStatus === 'approved' && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
              </div>
            )}
          </div>

          <div className="campus-card p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold"><Utensils className="h-4 w-4 text-amber-400" /> Live Mess Meal Poll</h3>
              <span className="font-mono-num text-sm font-extrabold text-amber-300">★ {avgRating} / 5.0</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {[5, 4, 3, 2].map((stars, i) => (
                <button
                  key={stars}
                  type="button"
                  disabled={voted}
                  onClick={() => {
                    setRatings((prev) => prev.map((v, idx) => (idx === i ? v + 1 : v)));
                    setVoted(true);
                  }}
                  className="campus-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold disabled:opacity-50"
                >
                  <Star className="h-3.5 w-3.5 text-amber-400" /> {stars} Stars ({ratings[i]})
                </button>
              ))}
            </div>
            {voted && <div className="text-[11px] text-emerald-300">Thanks! Your demo meal rating was recorded.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 9. PLACEMENT DRIVE, ELIGIBILITY & OFFER LETTER PDF SIMULATOR
// ============================================================
const SIM_DRIVES = [
  { id: 'DRV-1', company: 'Infosys', role: 'Systems Engineer', ctc: '6.5 LPA', minCgpa: 7.0, minAtt: 75, date: '2027-01-22' },
  { id: 'DRV-2', company: 'TCS Digital', role: 'Software Developer', ctc: '7.5 LPA', minCgpa: 7.5, minAtt: 75, date: '2027-01-28' },
  { id: 'DRV-3', company: 'Zoho Corp', role: 'Product Engineer', ctc: '10.2 LPA', minCgpa: 8.2, minAtt: 80, date: '2027-02-05' },
];

export function PlacementDriveSimulator({
  college,
  student,
}: {
  college: CollegeSummary;
  student?: StudentRecord;
}) {
  const sName = student?.fullName || 'Demo Student';
  const sRoll = student?.rollNo || `${college.slug.toUpperCase().slice(0, 4)}26101`;
  const [cgpa, setCgpa] = useState(student?.cgpa ?? 8.4);
  const [att, setAtt] = useState(student?.attendancePct ?? 88);
  const [backlogs, setBacklogs] = useState(0);
  const [stageByDrive, setStageByDrive] = useState<Record<string, number>>({}); // 0=Not applied, 1=Applied, 2=Aptitude, 3=Technical, 4=Offer

  const stageNames = ['Not Applied', 'Applied', 'Aptitude Cleared', 'Technical Cleared', 'Offer Issued'];

  return (
    <div className="space-y-4">
      {OPS_BANNER('Placement Eligibility & Offer Letter')}
      <div className="campus-card p-5 grid gap-3 sm:grid-cols-3 text-xs">
        <label className="space-y-1">
          <span className="text-[var(--text-muted)]">Candidate CGPA</span>
          <input type="number" step="0.1" max={10} value={cgpa} onChange={(e) => setCgpa(Number(e.target.value) || 0)} className="campus-input w-full px-3 py-2 font-mono-num" />
        </label>
        <label className="space-y-1">
          <span className="text-[var(--text-muted)]">Attendance %</span>
          <input type="number" max={100} value={att} onChange={(e) => setAtt(Number(e.target.value) || 0)} className="campus-input w-full px-3 py-2 font-mono-num" />
        </label>
        <label className="space-y-1">
          <span className="text-[var(--text-muted)]">Active Backlogs</span>
          <input type="number" min={0} value={backlogs} onChange={(e) => setBacklogs(Number(e.target.value) || 0)} className="campus-input w-full px-3 py-2 font-mono-num" />
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {SIM_DRIVES.map((d) => {
          const eligible = backlogs === 0 && cgpa >= d.minCgpa && att >= d.minAtt;
          const stage = stageByDrive[d.id] || 0;
          return (
            <div key={d.id} className="campus-card-glow p-5 space-y-3 text-xs">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-extrabold">
                    <Briefcase className="h-4 w-4 text-emerald-400" /> {d.company}
                  </div>
                  <div className="text-[var(--text-muted)]">{d.role} · {d.ctc}</div>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${eligible ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                  {eligible ? 'Eligible' : 'Ineligible'}
                </span>
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Criteria: CGPA ≥ {d.minCgpa} · Att ≥ {d.minAtt}% · 0 Backlogs
              </div>
              <div className="rounded-lg bg-[var(--bg-surface-elevated)] px-3 py-2 font-bold text-purple-200">
                Pipeline: {stageNames[stage]}
              </div>
              {eligible && stage < 4 && (
                <button
                  type="button"
                  onClick={() => setStageByDrive((p) => ({ ...p, [d.id]: stage + 1 }))}
                  className="campus-btn-primary w-full rounded-xl py-2 font-bold"
                >
                  {stage === 0 ? 'Apply to Drive' : `Advance → ${stageNames[stage + 1]}`}
                </button>
              )}
              {stage === 4 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadOfferLetterPdf({
                      collegeName: college.name,
                      studentName: sName,
                      rollNo: sRoll,
                      company: d.company,
                      roleTitle: d.role,
                      packageLpa: d.ctc,
                      driveDate: d.date,
                    })
                  }
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 font-bold text-white hover:bg-emerald-500"
                >
                  <Download className="h-3.5 w-3.5" /> Offer Letter PDF
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// 10. ADMISSION APPLICATION & SEAT ALLOTMENT PDF SIMULATOR
// ============================================================
export function AdmissionAllotmentSimulator({
  college,
  onOpenFees,
}: {
  college: CollegeSummary;
  onOpenFees?: () => void;
}) {
  const [name, setName] = useState('Aarav Reddy');
  const [rank, setRank] = useState(14200);
  const [category, setCategory] = useState('OC / General');
  const [program, setProgram] = useState('CSE (Artificial Intelligence & ML)');
  const [allotment, setAllotment] = useState<{
    applicationId: string;
    status: string;
    annualFee: number;
  } | null>(null);

  const evaluateSeat = (e: React.FormEvent) => {
    e.preventDefault();
    const cutoff = program.includes('CSE') ? 22000 : program.includes('ECE') ? 38000 : 55000;
    const status = rank <= cutoff ? 'SEAT ALLOTTED' : 'WAITLISTED';
    setAllotment({
      applicationId: `ADM-${college.slug.toUpperCase().slice(0, 3)}-${Math.floor(1000 + Math.random() * 9000)}`,
      status,
      annualFee: 85000,
    });
  };

  return (
    <div className="space-y-4">
      {OPS_BANNER('Admission Merit & Seat Allotment')}
      <div className="grid gap-4 lg:grid-cols-12">
        <form onSubmit={evaluateSeat} className="campus-card p-5 space-y-3 text-xs lg:col-span-6">
          <h3 className="flex items-center gap-2 text-sm font-bold"><UserCheck className="h-4 w-4 text-sky-400" /> Online Admission Form</h3>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Applicant Full Name" className="campus-input w-full px-3 py-2" required />
          <div className="grid gap-2 sm:grid-cols-2">
            <input type="number" min={1} value={rank} onChange={(e) => setRank(Number(e.target.value) || 1)} placeholder="Entrance Rank" className="campus-input px-3 py-2 font-mono-num" required />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="campus-input px-3 py-2">
              <option>OC / General</option>
              <option>BC / OBC</option>
              <option>SC / ST</option>
              <option>EWS</option>
            </select>
          </div>
          <select value={program} onChange={(e) => setProgram(e.target.value)} className="campus-input w-full px-3 py-2">
            <option>CSE (Artificial Intelligence &amp; ML)</option>
            <option>CSE (Core)</option>
            <option>Electronics &amp; Communication (ECE)</option>
            <option>Mechanical Engineering</option>
          </select>
          <button type="submit" className="campus-btn-primary w-full rounded-xl py-2.5 font-bold">
            Run Merit Cutoff &amp; Evaluate Seat
          </button>
        </form>

        <div className="campus-card-glow flex flex-col justify-center p-5 text-xs lg:col-span-6">
          {!allotment ? (
            <div className="text-center text-[var(--text-muted)] space-y-2 py-6">
              <GraduationCap className="mx-auto h-10 w-10 text-purple-300/60" />
              <div>Submit an entrance rank to simulate automatic cutoff scoring and seat allotment PDF generation.</div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className={`rounded-xl border p-4 ${allotment.status === 'SEAT ALLOTTED' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200' : 'border-amber-500/40 bg-amber-500/10 text-amber-200'}`}>
                <div className="text-sm font-extrabold">{allotment.status}</div>
                <div className="mt-1">Applicant: <strong>{name}</strong> · ID: <span className="font-mono-num">{allotment.applicationId}</span></div>
                <div>Program: {program} · Rank #{rank.toLocaleString('en-IN')}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadSeatAllotmentPdf({
                      collegeName: college.name,
                      applicantName: name,
                      applicationId: allotment.applicationId,
                      rank,
                      program,
                      category,
                      status: allotment.status,
                      annualFee: allotment.annualFee,
                    })
                  }
                  className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold"
                >
                  <Download className="h-3.5 w-3.5" /> Allotment Letter PDF
                </button>
                {onOpenFees && allotment.status === 'SEAT ALLOTTED' && (
                  <button type="button" onClick={onOpenFees} className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold">
                    <CreditCard className="h-3.5 w-3.5" /> Pay Acceptance Fee
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
