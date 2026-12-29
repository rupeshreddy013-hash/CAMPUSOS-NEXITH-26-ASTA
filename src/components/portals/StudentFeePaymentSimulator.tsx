import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  IndianRupee,
  Landmark,
  Loader2,
  Printer,
  QrCode,
  Receipt,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  AuthMode,
  CollegeSummary,
  FeeItemRecord,
  FeePaymentMethod,
  FeePaymentReceipt,
  PortalRole,
  StudentRecord,
} from '../../types/campus';
import { downloadFeeReceiptPdf } from '../../lib/documentExport';

interface StudentFeePaymentSimulatorProps {
  authMode: AuthMode;
  activeRole: PortalRole;
  college: CollegeSummary;
  student: StudentRecord | undefined;
}

const FEE_SIM_PREFIX = 'campusos_sandbox_v2_fee_sim_';

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function buildStorageKey(authMode: AuthMode, collegeId: string, studentId: string): string {
  return `${FEE_SIM_PREFIX}${authMode}_${collegeId}_${studentId}`;
}

function buildDefaultFees(student: StudentRecord): FeeItemRecord[] {
  const sem = student.semester || 4;
  const base: FeeItemRecord[] = [
    {
      feeId: `tuition_sem_${sem}`,
      title: `Semester ${sem} Tuition Fee`,
      category: 'tuition',
      semester: sem,
      dueDate: '2027-01-15',
      amount: 42500,
      paidAmount: 0,
      mandatory: true,
    },
    {
      feeId: `exam_sem_${sem}`,
      title: `Autonomous Examination Fee (Sem ${sem})`,
      category: 'exam',
      semester: sem,
      dueDate: '2027-01-20',
      amount: 2200,
      paidAmount: 0,
      mandatory: true,
    },
    {
      feeId: `lab_sem_${sem}`,
      title: 'Computing Labs & Innovation Infrastructure',
      category: 'lab',
      semester: sem,
      dueDate: '2027-01-20',
      amount: 4500,
      paidAmount: 0,
      mandatory: true,
    },
    {
      feeId: `library_sem_${sem}`,
      title: 'Central & Digital Library Access Fee',
      category: 'library',
      semester: sem,
      dueDate: '2027-01-25',
      amount: 1500,
      paidAmount: 0,
      mandatory: true,
    },
    {
      feeId: `transport_sem_${sem}`,
      title: 'College Bus Transport (Route Optional)',
      category: 'transport',
      semester: sem,
      dueDate: '2027-01-30',
      amount: 6800,
      paidAmount: 0,
      mandatory: false,
    },
  ];

  if (student.feeStatus === 'paid') {
    return base.map((item) => ({ ...item, paidAmount: item.amount }));
  }
  if (student.feeStatus === 'partial') {
    return base.map((item) =>
      item.feeId === `tuition_sem_${sem}` ? { ...item, paidAmount: 25000 } : item
    );
  }
  return base;
}

function buildDefaultReceipts(
  college: CollegeSummary,
  student: StudentRecord
): FeePaymentReceipt[] {
  const sem = student.semester || 4;
  if (student.feeStatus === 'paid') {
    return [
      {
        receiptId: `rcp_seed_${student.studentId}`,
        receiptNo: `RCP-${college.slug.toUpperCase().slice(0, 4)}-2026-1042`,
        transactionRef: 'SIMTXN20261210A842',
        collegeId: college.collegeId,
        collegeName: college.name,
        studentId: student.studentId,
        studentName: student.fullName,
        rollNo: student.rollNo,
        department: student.department,
        semester: sem,
        method: 'upi',
        methodDetail: 'UPI • student@campusupi',
        items: [
          { feeId: `tuition_sem_${sem}`, title: `Semester ${sem} Tuition Fee`, category: 'tuition', amountPaid: 42500 },
          { feeId: `exam_sem_${sem}`, title: `Autonomous Examination Fee (Sem ${sem})`, category: 'exam', amountPaid: 2200 },
          { feeId: `lab_sem_${sem}`, title: 'Computing Labs & Innovation Infrastructure', category: 'lab', amountPaid: 4500 },
          { feeId: `library_sem_${sem}`, title: 'Central & Digital Library Access Fee', category: 'library', amountPaid: 1500 },
          { feeId: `transport_sem_${sem}`, title: 'College Bus Transport (Route Optional)', category: 'transport', amountPaid: 6800 },
        ],
        subtotal: 57500,
        convenienceFee: 0,
        totalPaid: 57500,
        status: 'success',
        paidAt: '2026-12-10T10:15:00.000Z',
        isSimulated: true,
      },
    ];
  }
  if (student.feeStatus === 'partial') {
    return [
      {
        receiptId: `rcp_seed_${student.studentId}`,
        receiptNo: `RCP-${college.slug.toUpperCase().slice(0, 4)}-2026-1019`,
        transactionRef: 'SIMTXN20261128B319',
        collegeId: college.collegeId,
        collegeName: college.name,
        studentId: student.studentId,
        studentName: student.fullName,
        rollNo: student.rollNo,
        department: student.department,
        semester: sem,
        method: 'netbanking',
        methodDetail: 'Net Banking • SBI Demo Bank',
        items: [
          {
            feeId: `tuition_sem_${sem}`,
            title: `Semester ${sem} Tuition Fee (Installment 1)`,
            category: 'tuition',
            amountPaid: 25000,
          },
        ],
        subtotal: 25000,
        convenienceFee: 0,
        totalPaid: 25000,
        status: 'success',
        paidAt: '2026-11-28T14:40:00.000Z',
        isSimulated: true,
      },
    ];
  }
  return [];
}

interface StoredFeeState {
  fees: FeeItemRecord[];
  receipts: FeePaymentReceipt[];
}

function loadFeeState(
  authMode: AuthMode,
  college: CollegeSummary,
  student: StudentRecord
): StoredFeeState {
  const key = buildStorageKey(authMode, college.collegeId, student.studentId);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredFeeState;
      if (Array.isArray(parsed.fees) && Array.isArray(parsed.receipts)) {
        return parsed;
      }
    }
  } catch {
    // fallback cleanly to defaults
  }
  return {
    fees: buildDefaultFees(student),
    receipts: buildDefaultReceipts(college, student),
  };
}

function saveFeeState(
  authMode: AuthMode,
  collegeId: string,
  studentId: string,
  state: StoredFeeState
): void {
  try {
    localStorage.setItem(buildStorageKey(authMode, collegeId, studentId), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function generateReceiptNo(collegeSlug: string): string {
  const prefix = collegeSlug.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'CAMP';
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RCP-${prefix}-${new Date().getFullYear()}-${rand}`;
}

function generateTxnRef(): string {
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 12);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SIMTXN${stamp}${rand}`;
}

function DemoUpiQrPattern() {
  // Deterministic crisp SVG QR-style visual strictly labeled as simulated
  const grid = [
    '1111101011111',
    '1000100110001',
    '1010101010101',
    '1000100010001',
    '1111101011111',
    '0000001100000',
    '1011010110101',
    '0100101001010',
    '1111100101100',
    '1000101110011',
    '1010100101010',
    '1000101010101',
    '1111101100111',
  ];
  return (
    <div className="inline-flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <svg width="112" height="112" viewBox="0 0 13 13" role="img" aria-label="Simulated UPI QR code">
        <rect width="13" height="13" fill="#ffffff" />
        {grid.map((row, rIdx) =>
          row.split('').map((cell, cIdx) =>
            cell === '1' ? (
              <rect key={`${rIdx}-${cIdx}`} x={cIdx} y={rIdx} width={1} height={1} fill="#1e1b4b" />
            ) : null
          )
        )}
      </svg>
      <span className="mt-1.5 text-[10px] font-bold tracking-wide text-slate-600">
        DEMO QR • NO REAL DEBIT
      </span>
    </div>
  );
}

export function StudentFeePaymentSimulator({
  authMode,
  activeRole,
  college,
  student,
}: StudentFeePaymentSimulatorProps) {
  const effectiveStudent: StudentRecord = student || {
    studentId: 'demo_student_fallback',
    rollNo: `${college.slug.toUpperCase().slice(0, 4)}26101`,
    ownerUid: 'demo_student_uid',
    fullName: 'Aarav Nair',
    email: 'aarav.nair@srec.edu.in',
    department: 'CSE',
    semester: 4,
    section: 'A',
    attendancePct: 88,
    cgpa: 8.4,
    feeStatus: 'pending',
    parentContact: '+91 90000 00000',
    isDemo: true,
  };

  const [feeState, setFeeState] = useState<StoredFeeState>(() =>
    loadFeeState(authMode, college, effectiveStudent)
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customPartialEnabled, setCustomPartialEnabled] = useState(false);
  const [customAmountInput, setCustomAmountInput] = useState('');

  // Checkout Modal State
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [method, setMethod] = useState<FeePaymentMethod>('upi');
  const [upiId, setUpiId] = useState('student@campusupi');
  const [cardNumber, setCardNumber] = useState('4111 1111 1111 4242');
  const [cardName, setCardName] = useState(effectiveStudent.fullName);
  const [cardExpiry, setCardExpiry] = useState('12/29');
  const [cardCvv, setCardCvv] = useState('123');
  const [selectedBank, setSelectedBank] = useState('SBI Demo Bank');
  const [walletRef, setWalletRef] = useState('CampusOS Student Wallet (₹25,000 Demo Bal)');
  const [simulateOutcome, setSimulateOutcome] = useState<'success' | 'failed'>('success');
  const [formError, setFormError] = useState('');

  // Processing & Completion State
  const [processingStep, setProcessingStep] = useState<number>(0); // 0 = idle, 1..3 = steps
  const [latestReceipt, setLatestReceipt] = useState<FeePaymentReceipt | null>(null);

  // Receipts History Filter & Preview
  const [receiptSearch, setReceiptSearch] = useState('');
  const [receiptStatusFilter, setReceiptStatusFilter] = useState<'all' | 'success' | 'failed'>('all');
  const [previewReceipt, setPreviewReceipt] = useState<FeePaymentReceipt | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  // Sync if college or student switches
  useEffect(() => {
    const loaded = loadFeeState(authMode, college, effectiveStudent);
    setFeeState(loaded);
    setSelectedIds([]);
    setLatestReceipt(null);
    setPreviewReceipt(null);
  }, [authMode, college.collegeId, effectiveStudent.studentId]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 3200);
  };

  const totals = useMemo(() => {
    const demand = feeState.fees.reduce((acc, f) => acc + f.amount, 0);
    const paid = feeState.fees.reduce((acc, f) => acc + Math.min(f.paidAmount, f.amount), 0);
    const pending = Math.max(0, demand - paid);
    const overallStatus: 'paid' | 'partial' | 'pending' =
      pending === 0 ? 'paid' : paid > 0 ? 'partial' : 'pending';
    return { demand, paid, pending, overallStatus };
  }, [feeState.fees]);

  const pendingItems = useMemo(
    () => feeState.fees.filter((f) => f.amount - f.paidAmount > 0),
    [feeState.fees]
  );

  const selectedItems = useMemo(
    () => pendingItems.filter((f) => selectedIds.includes(f.feeId)),
    [pendingItems, selectedIds]
  );

  const selectedFullDue = useMemo(
    () => selectedItems.reduce((acc, f) => acc + Math.max(0, f.amount - f.paidAmount), 0),
    [selectedItems]
  );

  const payableAmount = useMemo(() => {
    if (!customPartialEnabled) return selectedFullDue;
    const parsed = Number(customAmountInput);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.min(selectedFullDue, Math.round(parsed * 100) / 100);
  }, [customPartialEnabled, customAmountInput, selectedFullDue]);

  const filteredReceipts = useMemo(() => {
    return feeState.receipts.filter((r) => {
      if (receiptStatusFilter !== 'all' && r.status !== receiptStatusFilter) return false;
      if (!receiptSearch.trim()) return true;
      const q = receiptSearch.trim().toLowerCase();
      return (
        r.receiptNo.toLowerCase().includes(q) ||
        r.transactionRef.toLowerCase().includes(q) ||
        r.method.toLowerCase().includes(q) ||
        r.items.some((i) => i.title.toLowerCase().includes(q))
      );
    });
  }, [feeState.receipts, receiptSearch, receiptStatusFilter]);

  const toggleSelectItem = (feeId: string) => {
    setSelectedIds((prev) =>
      prev.includes(feeId) ? prev.filter((id) => id !== feeId) : [...prev, feeId]
    );
  };

  const selectAllPending = () => {
    if (selectedIds.length === pendingItems.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingItems.map((i) => i.feeId));
    }
  };

  const openCheckout = () => {
    if (selectedItems.length === 0) {
      showToast('Select at least one pending fee item to proceed.');
      return;
    }
    if (customPartialEnabled && payableAmount <= 0) {
      showToast('Enter a valid partial payment amount greater than ₹0.');
      return;
    }
    setFormError('');
    setLatestReceipt(null);
    setProcessingStep(0);
    setCheckoutOpen(true);
  };

  const buildMethodDetail = (): string | null => {
    if (method === 'upi') {
      const cleaned = upiId.trim();
      if (!cleaned || !cleaned.includes('@')) {
        setFormError('Enter a valid demo UPI ID (e.g., student@campusupi).');
        return null;
      }
      return `UPI • ${cleaned}`;
    }
    if (method === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 12 || !cardName.trim() || cardCvv.trim().length < 3) {
        setFormError('Fill valid test card number (12+ digits), name, and 3-digit CVV.');
        return null;
      }
      return `Card •••• ${digits.slice(-4)} (${cardName.trim()})`;
    }
    if (method === 'netbanking') {
      return `Net Banking • ${selectedBank}`;
    }
    return `Wallet • ${walletRef}`;
  };

  const allocatePaymentAcrossSelected = (
    items: FeeItemRecord[],
    targetIds: string[],
    amountToAllocate: number
  ) => {
    let remaining = amountToAllocate;
    const lineItems: FeePaymentReceipt['items'] = [];
    const updatedFees = items.map((item) => {
      if (!targetIds.includes(item.feeId) || remaining <= 0) return item;
      const due = Math.max(0, item.amount - item.paidAmount);
      if (due <= 0) return item;
      const applied = Math.min(due, remaining);
      remaining = Math.round((remaining - applied) * 100) / 100;
      lineItems.push({
        feeId: item.feeId,
        title: applied < due ? `${item.title} (Partial)` : item.title,
        category: item.category,
        amountPaid: applied,
      });
      return {
        ...item,
        paidAmount: Math.round((item.paidAmount + applied) * 100) / 100,
      };
    });
    return { updatedFees, lineItems };
  };

  const handleSimulatedPay = async () => {
    setFormError('');
    const detail = buildMethodDetail();
    if (!detail) return;

    const amount = payableAmount;
    if (amount <= 0) {
      setFormError('Payable amount must be greater than ₹0.');
      return;
    }

    // Animated 3-stage simulated gateway processing
    setProcessingStep(1);
    await new Promise((r) => window.setTimeout(r, 450));
    setProcessingStep(2);
    await new Promise((r) => window.setTimeout(r, 550));
    setProcessingStep(3);
    await new Promise((r) => window.setTimeout(r, 450));

    const { updatedFees, lineItems } = allocatePaymentAcrossSelected(
      feeState.fees,
      selectedIds,
      amount
    );

    const isSuccess = simulateOutcome === 'success';
    const receipt: FeePaymentReceipt = {
      receiptId: `rcp_${Date.now()}`,
      receiptNo: generateReceiptNo(college.slug),
      transactionRef: generateTxnRef(),
      collegeId: college.collegeId,
      collegeName: college.name,
      studentId: effectiveStudent.studentId,
      studentName: effectiveStudent.fullName,
      rollNo: effectiveStudent.rollNo,
      department: effectiveStudent.department,
      semester: effectiveStudent.semester || 4,
      method,
      methodDetail: detail,
      items: lineItems,
      subtotal: amount,
      convenienceFee: 0,
      totalPaid: isSuccess ? amount : 0,
      status: isSuccess ? 'success' : 'failed',
      failureReason: isSuccess
        ? undefined
        : 'Simulated gateway decline: bank authorization timed out. No amount debited.',
      paidAt: new Date().toISOString(),
      isSimulated: true,
    };

    const nextState: StoredFeeState = {
      fees: isSuccess ? updatedFees : feeState.fees,
      receipts: [receipt, ...feeState.receipts],
    };

    setFeeState(nextState);
    saveFeeState(authMode, college.collegeId, effectiveStudent.studentId, nextState);
    setProcessingStep(0);
    setLatestReceipt(receipt);

    if (isSuccess) {
      setSelectedIds([]);
      setCustomPartialEnabled(false);
      setCustomAmountInput('');
      showToast(`Simulated payment of ${formatInr(amount)} succeeded. Receipt issued.`);
    } else {
      showToast('Simulated payment declined. Retry anytime—no fees were modified.');
    }
  };

  const handleResetSimulator = () => {
    const fresh: StoredFeeState = {
      fees: buildDefaultFees({ ...effectiveStudent, feeStatus: 'pending' }),
      receipts: [],
    };
    setFeeState(fresh);
    saveFeeState(authMode, college.collegeId, effectiveStudent.studentId, fresh);
    setSelectedIds([]);
    setCustomPartialEnabled(false);
    setCustomAmountInput('');
    setLatestReceipt(null);
    showToast('Fee simulator reset to unpaid semester dues for fresh demo.');
  };

  const handleExportReceiptsCsv = () => {
    const header = [
      'Receipt No',
      'Transaction Ref',
      'Date',
      'Student',
      'Roll No',
      'Method',
      'Status',
      'Amount (INR)',
      'Type',
    ];
    const rows = feeState.receipts.map((r) => [
      r.receiptNo,
      r.transactionRef,
      new Date(r.paidAt).toISOString(),
      `"${r.studentName}"`,
      r.rollNo,
      r.method.toUpperCase(),
      r.status.toUpperCase(),
      String(r.status === 'success' ? r.totalPaid : r.subtotal),
      'SIMULATED_DEMO',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${college.slug}-${effectiveStudent.rollNo}-simulated-receipts.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported simulated payment receipts CSV.');
  };

  const statusBadgeClass = (status: 'paid' | 'partial' | 'pending') => {
    if (status === 'paid') return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
    if (status === 'partial') return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
    return 'border-rose-500/40 bg-rose-500/15 text-rose-300';
  };

  return (
    <div className="space-y-6">
      {/* Simulator Safety Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <strong className="font-bold text-amber-100">
              Online Fee Payment Simulator:
            </strong>{' '}
            No live banking gateway is connected and <strong>no real money is charged</strong>.
            Simulated receipts are saved locally in your browser without altering production
            financial ledgers.
          </div>
        </div>
        <button
          type="button"
          onClick={handleResetSimulator}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-500/25"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset Dues for Demo
        </button>
      </div>

      {/* Inline Toast */}
      {toastMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {toastMsg}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/35 bg-purple-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-purple-200">
            <IndianRupee className="h-3 w-3" /> {activeRole === 'parent' ? 'Ward Fee Portal' : 'Student Fee Portal'}
          </div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight">
            Online Fee Payment &amp; E-Receipts
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {effectiveStudent.fullName} · Roll No:{' '}
            <span className="font-mono-num text-[var(--text-secondary)]">{effectiveStudent.rollNo}</span> ·{' '}
            {effectiveStudent.department} · Semester {effectiveStudent.semester}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase ${statusBadgeClass(
              totals.overallStatus
            )}`}
          >
            {totals.overallStatus === 'paid' ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Receipt className="h-3.5 w-3.5" />
            )}
            Status: {totals.overallStatus}
          </span>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="campus-card-glow p-5">
          <div className="text-xs text-[var(--text-muted)]">Total Semester Demand</div>
          <div className="font-mono-num mt-1.5 text-2xl font-extrabold text-[var(--text-primary)]">
            {formatInr(totals.demand)}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
            {feeState.fees.length} itemized heads
          </div>
        </div>
        <div className="campus-card-glow p-5">
          <div className="text-xs text-[var(--text-muted)]">Paid to Date</div>
          <div className="font-mono-num mt-1.5 text-2xl font-extrabold text-emerald-400">
            {formatInr(totals.paid)}
          </div>
          <div className="mt-1 text-[11px] text-emerald-300/80">
            {totals.demand > 0 ? Math.round((totals.paid / totals.demand) * 100) : 100}% cleared
          </div>
        </div>
        <div className="campus-card-glow p-5">
          <div className="text-xs text-[var(--text-muted)]">Pending Balance</div>
          <div
            className={`font-mono-num mt-1.5 text-2xl font-extrabold ${
              totals.pending > 0 ? 'text-amber-300' : 'text-emerald-400'
            }`}
          >
            {formatInr(totals.pending)}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
            {pendingItems.length} head{pendingItems.length === 1 ? '' : 's'} remaining
          </div>
        </div>
        <div className="campus-card-glow p-5">
          <div className="text-xs text-[var(--text-muted)]">Receipts Issued</div>
          <div className="font-mono-num mt-1.5 text-2xl font-extrabold text-purple-300">
            {feeState.receipts.length}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
            Instant PDF &amp; print ready
          </div>
        </div>
      </div>

      {/* Main Split: Fee Breakdown Table + Pay Summary Panel */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="campus-card overflow-hidden lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] px-5 py-4">
            <div>
              <h3 className="text-sm font-bold">Itemized Fee Ledger</h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Select one or more pending heads to run a simulated online payment.
              </p>
            </div>
            {pendingItems.length > 0 && (
              <button
                type="button"
                onClick={selectAllPending}
                className="campus-btn-secondary rounded-lg px-3 py-1.5 text-[11px] font-semibold"
              >
                {selectedIds.length === pendingItems.length ? 'Clear Selection' : 'Select All Pending'}
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-card)] bg-[var(--bg-surface-elevated)]/60 text-[var(--text-muted)]">
                <tr>
                  <th className="w-10 px-4 py-3">Pay</th>
                  <th className="px-4 py-3">Fee Head</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {feeState.fees.map((item) => {
                  const balance = Math.max(0, item.amount - item.paidAmount);
                  const status: 'paid' | 'partial' | 'pending' =
                    balance === 0 ? 'paid' : item.paidAmount > 0 ? 'partial' : 'pending';
                  const checked = selectedIds.includes(item.feeId);
                  return (
                    <tr
                      key={item.feeId}
                      onClick={() => balance > 0 && toggleSelectItem(item.feeId)}
                      className={`transition-colors ${
                        balance > 0 ? 'cursor-pointer hover:bg-purple-500/5' : 'opacity-80'
                      } ${checked ? 'bg-purple-500/10' : ''}`}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          disabled={balance === 0}
                          checked={checked}
                          onChange={() => {}}
                          className="h-4 w-4 rounded accent-purple-500"
                          aria-label={`Select ${item.title}`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--text-primary)]">{item.title}</div>
                        <div className="text-[10px] uppercase text-[var(--text-muted)]">
                          {item.category} · {item.mandatory ? 'Mandatory' : 'Optional'}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)]">
                        {item.dueDate}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num">
                        {formatInr(item.amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-emerald-400">
                        {formatInr(item.paidAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num font-bold text-[var(--text-primary)]">
                        {formatInr(balance)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${statusBadgeClass(
                            status
                          )}`}
                        >
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sticky Payment Checkout Summary Card */}
        <div className="campus-card-glow flex flex-col justify-between p-5 lg:col-span-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> Payment Summary
              </h3>
              <span className="text-[10px] font-semibold uppercase text-purple-300">
                0% Convenience Fee
              </span>
            </div>

            {pendingItems.length === 0 ? (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-center text-xs text-emerald-200">
                <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-400" />
                <div className="font-bold">All semester dues cleared!</div>
                <p className="mt-1 text-[11px] text-emerald-200/80">
                  Download your PDF receipts below or reset dues to run another demo.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-2 rounded-xl bg-[var(--bg-surface-elevated)] p-3.5 text-xs">
                  <div className="flex justify-between text-[var(--text-muted)]">
                    <span>Selected items</span>
                    <span className="font-mono-num font-bold text-[var(--text-primary)]">
                      {selectedItems.length}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--text-muted)]">
                    <span>Full balance selected</span>
                    <span className="font-mono-num">{formatInr(selectedFullDue)}</span>
                  </div>
                  <div className="flex justify-between text-[var(--text-muted)]">
                    <span>Convenience fee</span>
                    <span className="font-mono-num text-emerald-400">₹0</span>
                  </div>
                  <div className="border-t border-[var(--border-card)] pt-2 flex justify-between text-sm font-extrabold">
                    <span>Payable Now</span>
                    <span className="font-mono-num text-purple-300">{formatInr(payableAmount)}</span>
                  </div>
                </div>

                {/* Partial Payment Option */}
                {selectedItems.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-[var(--border-card)] p-3 text-xs">
                    <label className="flex cursor-pointer items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={customPartialEnabled}
                        onChange={(e) => {
                          setCustomPartialEnabled(e.target.checked);
                          if (e.target.checked && !customAmountInput) {
                            setCustomAmountInput(String(Math.min(5000, selectedFullDue)));
                          }
                        }}
                        className="h-3.5 w-3.5 accent-purple-500"
                      />
                      Pay custom partial amount (installment)
                    </label>
                    {customPartialEnabled && (
                      <div>
                        <input
                          type="number"
                          min={1}
                          max={selectedFullDue}
                          value={customAmountInput}
                          onChange={(e) => setCustomAmountInput(e.target.value)}
                          placeholder={`Max ${selectedFullDue}`}
                          className="campus-input w-full px-3 py-2 font-mono-num text-xs"
                        />
                        <div className="mt-1 text-[10px] text-[var(--text-muted)]">
                          Must be between ₹1 and {formatInr(selectedFullDue)}.
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 text-[10px] text-[var(--text-muted)]">
                  <span className="rounded bg-[var(--bg-surface-elevated)] px-2 py-1">UPI / QR</span>
                  <span className="rounded bg-[var(--bg-surface-elevated)] px-2 py-1">Test Card</span>
                  <span className="rounded bg-[var(--bg-surface-elevated)] px-2 py-1">Net Banking</span>
                  <span className="rounded bg-[var(--bg-surface-elevated)] px-2 py-1">Campus Wallet</span>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={pendingItems.length === 0 || selectedItems.length === 0 || payableAmount <= 0}
            onClick={openCheckout}
            className="campus-btn-primary mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <CreditCard className="h-4 w-4" />
            {payableAmount > 0 ? `Proceed to Pay ${formatInr(payableAmount)}` : 'Select Dues to Pay'}
          </button>
        </div>
      </div>

      {/* Payment History & Receipts */}
      <div className="campus-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-card)] px-5 py-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Receipt className="h-4 w-4 text-purple-300" /> Payment History &amp; Receipts (
              {filteredReceipts.length})
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Preview, print, or download PDF e-receipts for all simulated transactions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                value={receiptSearch}
                onChange={(e) => setReceiptSearch(e.target.value)}
                placeholder="Search receipt / txn..."
                className="campus-input pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <select
              value={receiptStatusFilter}
              onChange={(e) =>
                setReceiptStatusFilter(e.target.value as 'all' | 'success' | 'failed')
              }
              className="campus-input px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Status</option>
              <option value="success">Success</option>
              <option value="failed">Failed</option>
            </select>
            {feeState.receipts.length > 0 && (
              <button
                type="button"
                onClick={handleExportReceiptsCsv}
                className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
              </button>
            )}
          </div>
        </div>

        {filteredReceipts.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-[var(--text-muted)]">
            No simulated receipts match your filter yet. Select pending fee heads above to complete a payment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-card)] bg-[var(--bg-surface-elevated)]/60 text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">Receipt No</th>
                  <th className="px-4 py-3">Transaction Ref</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {filteredReceipts.map((r) => (
                  <tr key={r.receiptId} className="hover:bg-purple-500/5">
                    <td className="px-4 py-3 font-mono-num font-bold text-[var(--text-primary)]">
                      {r.receiptNo}
                    </td>
                    <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)]">
                      {r.transactionRef}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">
                      {new Date(r.paidAt).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <span className="uppercase font-semibold">{r.method}</span>
                      <div className="text-[10px] text-[var(--text-muted)] truncate max-w-[180px]">
                        {r.methodDetail}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold">
                      {formatInr(r.status === 'success' ? r.totalPaid : r.subtotal)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          r.status === 'success'
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewReceipt(r)}
                          className="campus-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                        >
                          <Eye className="h-3 w-3" /> View
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadFeeReceiptPdf(r)}
                          className="inline-flex items-center gap-1 rounded-lg bg-purple-600/25 px-2.5 py-1 text-[11px] font-semibold text-purple-200 hover:bg-purple-600/35"
                        >
                          <Download className="h-3 w-3" /> PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Simulated Payment Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="campus-card-glow max-h-[92vh] w-full max-w-2xl overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-card)] pb-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Simulated Payment Gateway • Demo Only
                </div>
                <h3 className="mt-1 text-lg font-extrabold">
                  {latestReceipt
                    ? latestReceipt.status === 'success'
                      ? 'Payment Successful (Simulated)'
                      : 'Payment Declined (Simulated)'
                    : 'Complete Fee Payment'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-white/10"
                aria-label="Close checkout"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {processingStep > 0 ? (
              <div className="py-12 text-center space-y-5">
                <Loader2 className="mx-auto h-12 w-12 animate-spin text-purple-400" />
                <div className="space-y-2">
                  <div className="text-base font-bold">
                    {processingStep === 1 && 'Connecting to Simulated Gateway...'}
                    {processingStep === 2 && 'Verifying Payment Authorization...'}
                    {processingStep === 3 && 'Generating Institutional E-Receipt...'}
                  </div>
                  <div className="mx-auto flex max-w-sm items-center gap-2">
                    {[1, 2, 3].map((step) => (
                      <div
                        key={step}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                          processingStep >= step ? 'bg-purple-500' : 'bg-white/10'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    No real card or bank account is being charged.
                  </p>
                </div>
              </div>
            ) : latestReceipt ? (
              <div className="mt-5 space-y-5">
                <div
                  className={`rounded-2xl border p-5 text-center ${
                    latestReceipt.status === 'success'
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-rose-500/40 bg-rose-500/10'
                  }`}
                >
                  {latestReceipt.status === 'success' ? (
                    <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
                  ) : (
                    <XCircle className="mx-auto h-12 w-12 text-rose-400" />
                  )}
                  <div className="font-mono-num mt-3 text-2xl font-extrabold">
                    {formatInr(
                      latestReceipt.status === 'success'
                        ? latestReceipt.totalPaid
                        : latestReceipt.subtotal
                    )}
                  </div>
                  <div className="mt-1 text-xs text-[var(--text-secondary)]">
                    {latestReceipt.status === 'success'
                      ? 'Fee balance updated in your local simulator ledger.'
                      : latestReceipt.failureReason}
                  </div>
                  <div className="mt-4 grid gap-2 rounded-xl bg-black/25 p-3 text-left text-xs sm:grid-cols-2">
                    <div>
                      <span className="text-[var(--text-muted)]">Receipt No:</span>{' '}
                      <strong className="font-mono-num">{latestReceipt.receiptNo}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">Txn Ref:</span>{' '}
                      <strong className="font-mono-num">{latestReceipt.transactionRef}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">Method:</span>{' '}
                      <strong>{latestReceipt.methodDetail}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">Timestamp:</span>{' '}
                      <strong>
                        {new Date(latestReceipt.paidAt).toLocaleTimeString('en-IN', {
                          timeStyle: 'short',
                        })}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutOpen(false);
                      setPreviewReceipt(latestReceipt);
                    }}
                    className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
                  >
                    <Eye className="h-4 w-4" /> Preview Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadFeeReceiptPdf(latestReceipt)}
                    className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
                  >
                    <Download className="h-4 w-4" /> Download PDF Receipt
                  </button>
                  {latestReceipt.status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSimulateOutcome('success');
                        setLatestReceipt(null);
                      }}
                      className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      Retry as Success
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                {/* Payment Method Selector */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { id: 'upi' as const, label: 'UPI / QR', icon: Smartphone },
                    { id: 'card' as const, label: 'Test Card', icon: CreditCard },
                    { id: 'netbanking' as const, label: 'Net Banking', icon: Landmark },
                    { id: 'wallet' as const, label: 'Wallet', icon: Wallet },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = method === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setMethod(tab.id);
                          setFormError('');
                        }}
                        className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-bold transition-all ${
                          active
                            ? 'border-purple-500 bg-purple-500/20 text-purple-100'
                            : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Method Form Fields */}
                <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)]/70 p-4">
                  {method === 'upi' && (
                    <div className="grid items-center gap-4 sm:grid-cols-12">
                      <div className="space-y-3 sm:col-span-7">
                        <label className="block text-xs font-semibold">
                          Enter Demo UPI ID (VPA)
                          <input
                            value={upiId}
                            onChange={(e) => setUpiId(e.target.value)}
                            placeholder="name@campusupi"
                            className="campus-input mt-1.5 w-full px-3 py-2 text-xs"
                          />
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {['student@campusupi', 'parent@demookaxis', 'srec@ybl'].map((vpa) => (
                            <button
                              key={vpa}
                              type="button"
                              onClick={() => setUpiId(vpa)}
                              className="rounded-lg border border-purple-500/30 bg-purple-500/10 px-2 py-1 text-[10px] font-mono-num text-purple-200 hover:bg-purple-500/20"
                            >
                              {vpa}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-col items-center sm:col-span-5">
                        <DemoUpiQrPattern />
                      </div>
                    </div>
                  )}

                  {method === 'card' && (
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--text-secondary)]">
                          Demo Card Details (Do not enter real card numbers)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCardNumber('4111 1111 1111 4242');
                            setCardExpiry('12/29');
                            setCardCvv('123');
                            setCardName(effectiveStudent.fullName);
                          }}
                          className="text-[11px] font-semibold text-purple-300 hover:underline"
                        >
                          Fill Test Card
                        </button>
                      </div>
                      <input
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="Test Card Number"
                        className="campus-input w-full px-3 py-2 font-mono-num"
                      />
                      <div className="grid gap-3 sm:grid-cols-3">
                        <input
                          value={cardName}
                          onChange={(e) => setCardName(e.target.value)}
                          placeholder="Cardholder Name"
                          className="campus-input sm:col-span-1 px-3 py-2"
                        />
                        <input
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="MM/YY"
                          className="campus-input px-3 py-2 font-mono-num"
                        />
                        <input
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          placeholder="CVV"
                          maxLength={4}
                          className="campus-input px-3 py-2 font-mono-num"
                        />
                      </div>
                    </div>
                  )}

                  {method === 'netbanking' && (
                    <div className="space-y-2 text-xs">
                      <div className="font-semibold">Select Simulated Bank</div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {[
                          'SBI Demo Bank',
                          'HDFC Demo Bank',
                          'ICICI Demo Bank',
                          'Canara Demo Bank',
                        ].map((bank) => (
                          <button
                            key={bank}
                            type="button"
                            onClick={() => setSelectedBank(bank)}
                            className={`flex items-center gap-2 rounded-xl border p-3 text-left font-semibold ${
                              selectedBank === bank
                                ? 'border-purple-500 bg-purple-500/20 text-purple-100'
                                : 'border-[var(--border-card)] bg-black/15 text-[var(--text-secondary)]'
                            }`}
                          >
                            <Building2 className="h-4 w-4 shrink-0 text-purple-300" />
                            <span>{bank}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {method === 'wallet' && (
                    <div className="space-y-2 text-xs">
                      <div className="font-semibold">Select Simulated Wallet / e-Challan</div>
                      <select
                        value={walletRef}
                        onChange={(e) => setWalletRef(e.target.value)}
                        className="campus-input w-full px-3 py-2.5"
                      >
                        <option value="CampusOS Student Wallet (₹25,000 Demo Bal)">
                          CampusOS Student Wallet (Simulated Balance)
                        </option>
                        <option value="E-Challan Demo Ref #CH2026-8841">
                          Bank E-Challan Verification (Simulated)
                        </option>
                        <option value="Scholarship Adjustment Voucher">
                          Scholarship Adjustment Voucher (Simulated)
                        </option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Outcome Simulator Control (Great for live jury demos) */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-purple-500/25 bg-purple-500/10 px-4 py-3 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-purple-100">
                    <QrCode className="h-4 w-4 text-purple-300" />
                    Demo Outcome Selector:
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSimulateOutcome('success')}
                      className={`rounded-lg px-3 py-1 font-bold ${
                        simulateOutcome === 'success'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-black/25 text-[var(--text-muted)]'
                      }`}
                    >
                      Approve (Success)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimulateOutcome('failed')}
                      className={`rounded-lg px-3 py-1 font-bold ${
                        simulateOutcome === 'failed'
                          ? 'bg-rose-600 text-white'
                          : 'bg-black/25 text-[var(--text-muted)]'
                      }`}
                    >
                      Simulate Failure
                    </button>
                  </div>
                </div>

                {formError && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                    {formError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-card)] pt-4">
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Total Payable</div>
                    <div className="font-mono-num text-xl font-extrabold text-[var(--text-primary)]">
                      {formatInr(payableAmount)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCheckoutOpen(false)}
                      className="campus-btn-secondary rounded-xl px-4 py-2.5 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSimulatedPay}
                      className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Confirm Simulated Payment
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable Institutional Receipt Preview Modal */}
      {previewReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white text-slate-900 shadow-2xl">
            {/* Non-print action bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 print:hidden">
              <div className="text-xs font-bold text-slate-700">
                Receipt Preview · {previewReceipt.receiptNo}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Printer className="h-3.5 w-3.5" /> Print
                </button>
                <button
                  type="button"
                  onClick={() => downloadFeeReceiptPdf(previewReceipt)}
                  className="inline-flex items-center gap-1 rounded-lg bg-purple-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-800"
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewReceipt(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
                  aria-label="Close receipt preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Paper Receipt Body */}
            <div className="relative overflow-hidden p-8">
              <div className="h-2 w-full rounded-full bg-gradient-to-r from-purple-700 to-blue-600 mb-5" />
              <div className="mb-5 rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-center text-[11px] font-bold tracking-wide text-amber-800">
                SIMULATED PAYMENT RECEIPT • DEMO ONLY • NO REAL MONEY CHARGED
              </div>

              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                  <h2 className="text-xl font-extrabold text-indigo-950">
                    {previewReceipt.collegeName}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    CampusOS Accounts &amp; Fee Management Cell · Official E-Receipt (Prototype)
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                    previewReceipt.status === 'success'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {previewReceipt.status === 'success' ? 'PAID (DEMO)' : 'FAILED'}
                </span>
              </div>

              <div className="mt-5 grid gap-3 text-xs sm:grid-cols-2">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Receipt Number</div>
                  <div className="font-mono-num font-bold">{previewReceipt.receiptNo}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Transaction Reference
                  </div>
                  <div className="font-mono-num font-bold">{previewReceipt.transactionRef}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Student Name</div>
                  <div className="font-semibold">{previewReceipt.studentName}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Roll Number</div>
                  <div className="font-mono-num font-semibold">{previewReceipt.rollNo}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Department &amp; Semester
                  </div>
                  <div>
                    {previewReceipt.department} · Semester {previewReceipt.semester}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Date &amp; Time</div>
                  <div>
                    {new Date(previewReceipt.paidAt).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Payment Method</div>
                  <div className="uppercase font-semibold">{previewReceipt.method}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Detail</div>
                  <div>{previewReceipt.methodDetail}</div>
                </div>
              </div>

              <table className="mt-6 w-full text-left text-xs">
                <thead className="border-y border-slate-200 bg-slate-100 text-[10px] uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Fee Description</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {previewReceipt.items.map((item, idx) => (
                    <tr key={`${item.feeId}-${idx}`}>
                      <td className="px-3 py-2.5">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-medium">{item.title}</td>
                      <td className="px-3 py-2.5 uppercase text-slate-500">{item.category}</td>
                      <td className="px-3 py-2.5 text-right font-mono-num">
                        {formatInr(item.amountPaid)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-5 flex justify-end">
                <div className="w-60 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-mono-num">{formatInr(previewReceipt.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Convenience Fee</span>
                    <span className="font-mono-num">{formatInr(previewReceipt.convenienceFee)}</span>
                  </div>
                  <div className="flex justify-between border-t-2 border-purple-700 pt-2 text-sm font-extrabold text-indigo-950">
                    <span>Total Paid</span>
                    <span className="font-mono-num">{formatInr(previewReceipt.totalPaid)}</span>
                  </div>
                </div>
              </div>

              {previewReceipt.failureReason && (
                <div className="mt-5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  {previewReceipt.failureReason}
                </div>
              )}

              <div className="mt-8 border-t border-slate-200 pt-4 text-[10px] italic text-slate-500">
                Computer-generated simulated receipt created by CampusOS for demonstration purposes.
                No live banking transaction occurred.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
