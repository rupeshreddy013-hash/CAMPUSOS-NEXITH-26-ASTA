import React, { useState } from 'react';
import {
  ArrowLeft,
  Barcode,
  BedDouble,
  Bell,
  Briefcase,
  Bus,
  CreditCard,
  FileBadge2,
  FileText,
  GraduationCap,
  IndianRupee,
  KeyRound,
  Layers,
  QrCode,
  Sparkles,
  Timer,
} from 'lucide-react';
import {
  AuthMode,
  CollegeSummary,
  FacultyRecord,
  PortalRole,
  StudentRecord,
} from '../../types/campus';
import { StudentFeePaymentSimulator } from '../portals/StudentFeePaymentSimulator';
import {
  DigitalCertificatesSimulator,
  LiveBusGpsSimulator,
  MessagingAlertSimulator,
  OnlineExamHallTicketSimulator,
  QrAttendanceScannerSimulator,
} from './HighImpactSimulators';
import {
  AdmissionAllotmentSimulator,
  HostelGatePassSimulator,
  LibraryBarcodeSimulator,
  PayrollReconciliationSimulator,
  PlacementDriveSimulator,
} from './CampusOpsSimulators';
import {
  SaasBillingSimulator,
  SmsOtpDemoSimulator,
  StudyMaterialVaultSimulator,
} from './PlatformSimulators';

export type SimulatorId =
  | 'fees'
  | 'bus_gps'
  | 'exam_quiz'
  | 'certificates'
  | 'qr_attendance'
  | 'alerts'
  | 'payroll'
  | 'library'
  | 'hostel'
  | 'placements'
  | 'admissions'
  | 'saas_billing'
  | 'sms_otp'
  | 'study_vault';

const CATALOG: {
  id: SimulatorId;
  title: string;
  group: 'High Impact' | 'Departmental' | 'Platform';
  desc: string;
  roles: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'fees', title: 'Online Fee Payment & E-Receipts', group: 'High Impact', desc: 'UPI/QR, test card, net banking, partial installment & PDF receipt.', roles: 'Student · Parent', icon: CreditCard },
  { id: 'bus_gps', title: 'Live Bus GPS Tracker', group: 'High Impact', desc: 'Animated routes, live ETAs, delay & breakdown drills, driver card.', roles: 'Transport · Student', icon: Bus },
  { id: 'exam_quiz', title: 'Timed MCQ Exam & Hall Ticket', group: 'High Impact', desc: 'Countdown quiz, auto-grading, PDF Hall Ticket & Grade Memo.', roles: 'Exam Cell · Student', icon: Timer },
  { id: 'certificates', title: 'Digital Certificates & QR Check', group: 'High Impact', desc: 'Bonafide/Study/TC request, approval, QR verification & PDF.', roles: 'Student · Principal', icon: FileBadge2 },
  { id: 'qr_attendance', title: 'QR & Biometric Attendance', group: 'High Impact', desc: 'Rotating projector QR token, student scan & RFID punch log.', roles: 'Faculty · Student', icon: QrCode },
  { id: 'alerts', title: 'SMS / WhatsApp / Email Alerts', group: 'High Impact', desc: 'Attendance, fee & exam alerts with phone inbox delivery pipeline.', roles: 'Principal · Parent', icon: Bell },
  { id: 'payroll', title: 'Payroll, Reconciliation & Scholarships', group: 'Departmental', desc: 'Faculty payslip PDF, bank match toggle & tuition waiver calc.', roles: 'Accountant · Principal', icon: IndianRupee },
  { id: 'library', title: 'Library Barcode & Fine Scanner', group: 'Departmental', desc: 'Issue/return scan, overdue fine auto-calc & fee simulator link.', roles: 'Librarian · Student', icon: Barcode },
  { id: 'hostel', title: 'Hostel Rooms, Gate Pass & Mess Poll', group: 'Departmental', desc: 'Bed picker, digital outpass QR approval & live meal ratings.', roles: 'Warden · Student', icon: BedDouble },
  { id: 'placements', title: 'Placement Drive & Offer Letter', group: 'Departmental', desc: 'Auto eligibility filter, interview pipeline & Offer Letter PDF.', roles: 'Placement · Student', icon: Briefcase },
  { id: 'admissions', title: 'Admission Merit & Seat Allotment', group: 'Departmental', desc: 'Entrance rank cutoff check, Seat Allotment PDF & fee link.', roles: 'Admissions · Public', icon: GraduationCap },
  { id: 'saas_billing', title: 'SaaS Subscription Billing', group: 'Platform', desc: 'Trial → Standard → Enterprise checkout & Invoice PDF.', roles: 'Super Admin', icon: Layers },
  { id: 'sms_otp', title: 'SMS OTP Verification', group: 'Platform', desc: 'Phone OTP dispatch, virtual SMS inbox, expiry & auto-fill.', roles: 'Onboarding · Security', icon: KeyRound },
  { id: 'study_vault', title: 'Study Material Upload & Scan', group: 'Platform', desc: 'Simulated upload, malware scan check & watermarked PDF.', roles: 'Faculty · Student', icon: FileText },
];

interface SimulatorsHubProps {
  authMode: AuthMode;
  activeRole: PortalRole;
  college: CollegeSummary;
  students: StudentRecord[];
  faculty: FacultyRecord[];
  initialSimulator?: SimulatorId | null;
}

export function SimulatorsHub({
  authMode,
  activeRole,
  college,
  students,
  faculty,
  initialSimulator = null,
}: SimulatorsHubProps) {
  const [selected, setSelected] = useState<SimulatorId | null>(initialSimulator);
  const [groupFilter, setGroupFilter] = useState<'All' | 'High Impact' | 'Departmental' | 'Platform'>('All');

  const ownStudent = students[0];
  const visible = groupFilter === 'All' ? CATALOG : CATALOG.filter((c) => c.group === groupFilter);

  if (selected) {
    const meta = CATALOG.find((c) => c.id === selected);
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to All 14 Simulators
          </button>
          <span className="text-xs font-semibold text-purple-300">
            {meta?.title} · {meta?.roles}
          </span>
        </div>

        {selected === 'fees' && (
          <StudentFeePaymentSimulator authMode={authMode} activeRole={activeRole} college={college} student={ownStudent} />
        )}
        {selected === 'bus_gps' && <LiveBusGpsSimulator college={college} />}
        {selected === 'exam_quiz' && <OnlineExamHallTicketSimulator college={college} student={ownStudent} />}
        {selected === 'certificates' && (
          <DigitalCertificatesSimulator college={college} student={ownStudent} activeRole={activeRole} />
        )}
        {selected === 'qr_attendance' && (
          <QrAttendanceScannerSimulator college={college} students={students} />
        )}
        {selected === 'alerts' && <MessagingAlertSimulator college={college} />}
        {selected === 'payroll' && <PayrollReconciliationSimulator college={college} faculty={faculty} />}
        {selected === 'library' && (
          <LibraryBarcodeSimulator student={ownStudent} onOpenFees={() => setSelected('fees')} />
        )}
        {selected === 'hostel' && <HostelGatePassSimulator activeRole={activeRole} />}
        {selected === 'placements' && <PlacementDriveSimulator college={college} student={ownStudent} />}
        {selected === 'admissions' && (
          <AdmissionAllotmentSimulator college={college} onOpenFees={() => setSelected('fees')} />
        )}
        {selected === 'saas_billing' && <SaasBillingSimulator college={college} />}
        {selected === 'sms_otp' && <SmsOtpDemoSimulator />}
        {selected === 'study_vault' && <StudyMaterialVaultSimulator college={college} />}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/35 bg-purple-500/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-purple-200">
            <Sparkles className="h-3 w-3" /> Interactive Simulator Suite (14 Live Modules)
          </div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight">CampusOS Simulators Hub</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Every workflow runs interactively with downloadable PDFs where applicable.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['All', 'High Impact', 'Departmental', 'Platform'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                groupFilter === g
                  ? 'bg-purple-600 text-white'
                  : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item.id)}
              className="campus-card-glow flex flex-col items-start gap-2.5 p-5 text-left transition hover:-translate-y-0.5 hover:border-purple-400/50"
            >
              <div className="flex w-full items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/20 text-purple-300">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="rounded-full bg-[var(--bg-surface-elevated)] px-2.5 py-0.5 text-[10px] font-bold uppercase text-purple-200">
                  {item.group}
                </span>
              </div>
              <div className="text-sm font-extrabold text-[var(--text-primary)]">{item.title}</div>
              <p className="text-xs text-[var(--text-muted)] flex-1">{item.desc}</p>
              <div className="w-full border-t border-[var(--border-card)] pt-2 flex items-center justify-between text-[10px] font-semibold">
                <span className="text-[var(--text-secondary)]">{item.roles}</span>
                <span className="text-purple-300">Launch →</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
