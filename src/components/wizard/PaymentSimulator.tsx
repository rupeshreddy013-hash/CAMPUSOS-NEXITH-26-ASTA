import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CreditCard,
  Download,
  Lock,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  buildDemoPaymentIdempotencyKey,
  formatDemoReceiptText,
  generateDemoTransactionId,
  getExistingDemoPayment,
  PricingTierConfig,
  recordSimulatedSubscriptionPayment,
  SimulatedPaymentMethod,
  SimulatedSubscriptionReceipt,
} from '../../lib/subscriptionEngine';

interface PaymentSimulatorProps {
  collegeName: string;
  collegeSlug: string;
  selectedTier: PricingTierConfig;
  billingCycle: 'monthly' | 'annual';
  enabledModules: string[];
  existingReceipt: SimulatedSubscriptionReceipt | null;
  onChangeBillingCycle: (cycle: 'monthly' | 'annual') => void;
  onChangeSubscription: () => void;
  onPaymentSuccess: (receipt: SimulatedSubscriptionReceipt) => void;
  onContinueToGeneration: () => void;
}

type CheckoutView = 'checkout' | 'processing' | 'success' | 'failed' | 'cancelled';
type DemoScenario = 'success' | 'failure' | 'cancel';

const PROCESSING_STEPS = [
  'Initializing simulated transaction',
  'Verifying selected subscription',
  'Simulating payment authorization',
  'Confirming demo transaction',
  'Preparing subscription activation',
  'Displaying animated payment success',
];

const DEMO_BANKS = [
  { id: 'csdb', name: 'Campus State Demo Bank', code: 'CSDB-SIM' },
  { id: 'axis-sim', name: 'Axis Sim Corporate', code: 'AXIS-DEMO' },
  { id: 'autb', name: 'Academic Union Test Bank', code: 'AUTB-TEST' },
  { id: 'hdfc-sb', name: 'HDFC Sandbox Banking', code: 'HDFC-SBX' },
];

const PAYMENT_METHODS: {
  id: SimulatedPaymentMethod;
  label: string;
  badge: string;
  icon: typeof Smartphone;
  summary: string;
}[] = [
  {
    id: 'upi',
    label: 'UPI',
    badge: 'Demo ID / QR',
    icon: Smartphone,
    summary: 'Fictional test UPI handle & non-payment QR graphic',
  },
  {
    id: 'credit_card',
    label: 'Credit Card',
    badge: 'Predefined Test',
    icon: CreditCard,
    summary: 'Read-only fictional Visa demo card ending in 4242',
  },
  {
    id: 'debit_card',
    label: 'Debit Card',
    badge: 'Predefined Test',
    icon: CreditCard,
    summary: 'Read-only fictional RuPay demo card ending in 9010',
  },
  {
    id: 'net_banking',
    label: 'Net Banking',
    badge: 'Demo Bank',
    icon: Building2,
    summary: 'Fictional bank authorization screen (no login required)',
  },
];

function computeSimulatedAmount(tier: PricingTierConfig, cycle: 'monthly' | 'annual'): number {
  if (tier.monthlyPrice === 0) return 0;
  if (cycle === 'monthly') return tier.monthlyPrice;
  return Math.round(tier.monthlyPrice * 12 * (1 - tier.annualDiscountPct / 100));
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function DemoQrGraphic() {
  // Deterministic non-scannable demonstration matrix (never encodes a valid upi:// URI)
  const size = 11;
  const cells: boolean[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTL = r < 3 && c < 3;
      const inTR = r < 3 && c >= size - 3;
      const inBL = r >= size - 3 && c < 3;
      if (inTL || inTR || inBL) {
        const edge =
          r === 0 || r === 2 || r === size - 1 || r === size - 3 ||
          c === 0 || c === 2 || c === size - 1 || c === size - 3;
        cells.push(edge || ((r === 1 || r === size - 2) && (c === 1 || c === size - 2)));
      } else {
        cells.push((r * 7 + c * 11 + r * c) % 3 === 0);
      }
    }
  }
  return (
    <div className="inline-flex flex-col items-center rounded-xl border border-dashed border-[#A855F7]/50 bg-white p-3">
      <div
        className="grid gap-0.5"
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        aria-label="Non-payment demonstration QR graphic"
      >
        {cells.map((filled, idx) => (
          <span
            key={idx}
            className={`h-2.5 w-2.5 rounded-[1px] ${filled ? 'bg-[#1E1B4B]' : 'bg-transparent'}`}
          />
        ))}
      </div>
      <div className="mt-2 text-[9px] font-extrabold uppercase tracking-wider text-rose-600">
        Demo Only — Not Payable
      </div>
    </div>
  );
}

export function PaymentSimulator({
  collegeName,
  collegeSlug,
  selectedTier,
  billingCycle,
  enabledModules,
  existingReceipt,
  onChangeBillingCycle,
  onChangeSubscription,
  onPaymentSuccess,
  onContinueToGeneration,
}: PaymentSimulatorProps) {
  const [method, setMethod] = useState<SimulatedPaymentMethod>('upi');
  const [selectedBankId, setSelectedBankId] = useState<string>(DEMO_BANKS[0].id);
  const [scenario, setScenario] = useState<DemoScenario>('success');
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [failureReason, setFailureReason] = useState<string>('');
  const [duplicateNotice, setDuplicateNotice] = useState<boolean>(false);
  const [downloadedFeedback, setDownloadedFeedback] = useState<boolean>(false);
  const [receipt, setReceipt] = useState<SimulatedSubscriptionReceipt | null>(null);
  const [view, setView] = useState<CheckoutView>('checkout');

  const processingLockRef = useRef<boolean>(false);
  const timersRef = useRef<number[]>([]);

  const idempotencyKey = useMemo(
    () => buildDemoPaymentIdempotencyKey(collegeSlug, selectedTier.id, billingCycle),
    [collegeSlug, selectedTier.id, billingCycle]
  );

  const simulatedSubtotal = useMemo(
    () => computeSimulatedAmount(selectedTier, billingCycle),
    [selectedTier, billingCycle]
  );
  const annualSavings = useMemo(() => {
    if (selectedTier.monthlyPrice === 0 || billingCycle === 'monthly') return 0;
    return selectedTier.monthlyPrice * 12 - simulatedSubtotal;
  }, [selectedTier, billingCycle, simulatedSubtotal]);

  const selectedBank = useMemo(
    () => DEMO_BANKS.find((b) => b.id === selectedBankId) || DEMO_BANKS[0],
    [selectedBankId]
  );

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  // Sync with any existing confirmed payment for the exact same slug + tier + cycle (duplicate prevention)
  useEffect(() => {
    clearTimers();
    processingLockRef.current = false;
    const matchedProp =
      existingReceipt && existingReceipt.idempotencyKey === idempotencyKey ? existingReceipt : null;
    const matchedStored = getExistingDemoPayment(idempotencyKey);
    const prior = matchedProp || matchedStored;
    if (prior) {
      setReceipt(prior);
      setDuplicateNotice(true);
      setView('success');
    } else {
      setReceipt(null);
      setDuplicateNotice(false);
      setView('checkout');
      setActiveStepIdx(0);
    }
  }, [idempotencyKey, existingReceipt]);

  const getMethodMeta = () => {
    if (method === 'upi') {
      return { label: 'UPI (Demo)', detail: 'campusos.demo@okaxis-sim' };
    }
    if (method === 'credit_card') {
      return { label: 'Credit Card (Demo)', detail: 'VISA •••• 4242 · Exp 12/29' };
    }
    if (method === 'debit_card') {
      return { label: 'Debit Card (Demo)', detail: 'RuPay •••• 9010 · Exp 08/28' };
    }
    return { label: 'Net Banking (Demo)', detail: `${selectedBank.name} (${selectedBank.code})` };
  };

  const finalizeSuccess = () => {
    const now = new Date().toISOString();
    const meta = getMethodMeta();
    const txId = generateDemoTransactionId(collegeSlug);
    const candidate: SimulatedSubscriptionReceipt = {
      transactionId: txId,
      idempotencyKey,
      receiptNo: `DEMO-RCPT-${(collegeSlug.slice(0, 4) || 'CMP').toUpperCase()}-${Date.now().toString(36).toUpperCase().slice(-4)}`,
      collegeName: collegeName.trim() || 'Demo College',
      collegeSlug,
      tierId: selectedTier.id,
      planName: selectedTier.name,
      billingCycle,
      simulatedAmount: simulatedSubtotal,
      realAmountDeducted: 0,
      method,
      methodLabel: meta.label,
      methodDetail: meta.detail,
      status: simulatedSubtotal === 0 ? 'free' : 'simulated_paid',
      simulationStatusLabel:
        simulatedSubtotal === 0
          ? 'FREE PREVIEW ACTIVE (DEMO WORKSPACE)'
          : 'SIMULATED ACTIVE — DEMO WORKSPACE ONLY',
      enabledModules,
      createdAt: now,
      disclaimer: 'SIMULATED PAYMENT — NOT A REAL TAX INVOICE',
    };

    const result = recordSimulatedSubscriptionPayment(candidate);
    setReceipt(result.receipt);
    setDuplicateNotice(result.duplicatePrevented);
    setView('success');
    processingLockRef.current = false;
    onPaymentSuccess(result.receipt);
  };

  const handleProceedToPay = () => {
    if (processingLockRef.current) return;

    // Duplicate prevention check before starting simulated gateway animation
    const prior = getExistingDemoPayment(idempotencyKey);
    if (prior) {
      setReceipt(prior);
      setDuplicateNotice(true);
      setView('success');
      onPaymentSuccess(prior);
      return;
    }

    clearTimers();
    processingLockRef.current = true;
    setFailureReason('');
    setActiveStepIdx(0);
    setView('processing');

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const stepDelay = prefersReducedMotion ? 120 : 620;

    if (scenario === 'cancel') {
      const t1 = window.setTimeout(() => setActiveStepIdx(1), stepDelay);
      const t2 = window.setTimeout(() => {
        processingLockRef.current = false;
        setFailureReason('Simulated payment was cancelled by the user before authorization.');
        setView('cancelled');
      }, stepDelay * 2);
      timersRef.current = [t1, t2];
      return;
    }

    if (scenario === 'failure') {
      const t1 = window.setTimeout(() => setActiveStepIdx(1), stepDelay);
      const t2 = window.setTimeout(() => setActiveStepIdx(2), stepDelay * 2);
      const t3 = window.setTimeout(() => {
        processingLockRef.current = false;
        const reason =
          method === 'upi'
            ? 'Simulated UPI test handle timed out. No money was deducted.'
            : method === 'net_banking'
              ? `Simulated authorization declined by ${selectedBank.name}. No money was deducted.`
              : 'Simulated demo card issuer declined the authorization. No money was deducted.';
        setFailureReason(reason);
        setView('failed');
      }, stepDelay * 3 + 120);
      timersRef.current = [t1, t2, t3];
      return;
    }

    // Full 6-stage simulated success sequence
    PROCESSING_STEPS.forEach((_, idx) => {
      if (idx === 0) return;
      const t = window.setTimeout(() => {
        setActiveStepIdx(idx);
        if (idx === PROCESSING_STEPS.length - 1) {
          const finishTimer = window.setTimeout(finalizeSuccess, prefersReducedMotion ? 60 : 380);
          timersRef.current.push(finishTimer);
        }
      }, stepDelay * idx);
      timersRef.current.push(t);
    });
  };

  const handleCancelMidFlight = () => {
    clearTimers();
    processingLockRef.current = false;
    setFailureReason('Simulated transaction cancelled during processing. Real amount deducted: ₹0.');
    setView('cancelled');
  };

  const handleRetry = (forceSuccess = false) => {
    if (forceSuccess) setScenario('success');
    setFailureReason('');
    setActiveStepIdx(0);
    setView('checkout');
  };

  const handleDownloadDemoReceipt = () => {
    if (!receipt) return;
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(receipt.receiptNo)} — Simulated Payment Receipt</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f4f6fc; color: #0f172a; padding: 32px; }
    .card { max-width: 680px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 16px; overflow: hidden; }
    .banner { background: #b91c1c; color: #fff; text-align: center; font-weight: 800; letter-spacing: 0.08em; padding: 12px 16px; font-size: 13px; }
    .hdr { background: linear-gradient(120deg, #1e1b4b, #312e81); color: #fff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; }
    .hdr h1 { margin: 0; font-size: 20px; }
    .hdr .sub { font-size: 12px; opacity: 0.8; margin-top: 4px; }
    .body { padding: 24px 28px; }
    .row { display: flex; justify-content: space-between; padding: 9px 0; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
    .row .k { color: #64748b; }
    .row .v { font-weight: 700; text-align: right; }
    .zero { background: #ecfdf5; border: 1px solid #6ee7b7; color: #065f46; border-radius: 10px; padding: 12px 14px; margin: 18px 0; display: flex; justify-content: space-between; font-weight: 800; }
    .mods { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .mod { font-size: 11px; background: #f1f5f9; border: 1px solid #e2e8f0; padding: 4px 8px; border-radius: 6px; }
    .foot { background: #f8fafc; padding: 14px 28px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="banner">SIMULATED PAYMENT — NOT A REAL TAX INVOICE</div>
    <div class="hdr">
      <div><h1>CampusOS Demo Receipt</h1><div class="sub">Isolated Hackathon / Evaluation Sandbox</div></div>
      <div style="text-align:right;font-family:monospace;font-size:12px;">${escapeHtml(receipt.receiptNo)}</div>
    </div>
    <div class="body">
      <div class="row"><span class="k">College Name</span><span class="v">${escapeHtml(receipt.collegeName)}</span></div>
      <div class="row"><span class="k">Campus Workspace Slug</span><span class="v">/campus/${escapeHtml(receipt.collegeSlug)}</span></div>
      <div class="row"><span class="k">Selected Plan</span><span class="v">${escapeHtml(receipt.planName)}</span></div>
      <div class="row"><span class="k">Billing Cycle</span><span class="v">${receipt.billingCycle === 'annual' ? 'Annual' : 'Monthly'}</span></div>
      <div class="row"><span class="k">Simulated Amount</span><span class="v">₹${receipt.simulatedAmount.toLocaleString('en-IN')}</span></div>
      <div class="row"><span class="k">Demo Transaction ID</span><span class="v" style="font-family:monospace;">${escapeHtml(receipt.transactionId)}</span></div>
      <div class="row"><span class="k">Transaction Date</span><span class="v">${escapeHtml(new Date(receipt.createdAt).toLocaleString('en-IN'))}</span></div>
      <div class="row"><span class="k">Payment Method (Simulated)</span><span class="v">${escapeHtml(receipt.methodLabel)} — ${escapeHtml(receipt.methodDetail)}</span></div>
      <div class="row"><span class="k">Simulation Status</span><span class="v">${escapeHtml(receipt.simulationStatusLabel)}</span></div>
      <div class="zero"><span>Real Amount Deducted</span><span>₹0 (Zero real money charged)</span></div>
      <div style="font-size:12px;color:#475569;font-weight:700;margin-top:12px;">Demo ERP Module Entitlements (${receipt.enabledModules.length})</div>
      <div class="mods">${receipt.enabledModules.map((m) => `<span class="mod">${escapeHtml(m)}</span>`).join('')}</div>
    </div>
    <div class="foot">
      This document is a fictional receipt generated inside CampusOS Demo Mode. No real bank, card, or UPI payment was initiated, and it does not activate a paid subscription or publish a live college workspace.
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receipt.receiptNo.toLowerCase()}-simulated-receipt.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadedFeedback(true);
    window.setTimeout(() => setDownloadedFeedback(false), 3000);
  };

  const handleDownloadPlainText = () => {
    if (!receipt) return;
    const blob = new Blob([formatDemoReceiptText(receipt)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receipt.receiptNo.toLowerCase()}-simulated-receipt.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const progressPct = Math.round(((activeStepIdx + 1) / PROCESSING_STEPS.length) * 100);

  return (
    <div className="mt-6 space-y-5 animate-campus-fade-up">
      {/* Persistent Demo Mode Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-amber-500/15 via-[#171d36] to-[#7C3AED]/15 px-5 py-3 text-xs">
        <div className="flex items-center gap-2.5 text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
          <span>
            <strong className="uppercase tracking-wide text-amber-100">Demo Mode — Simulated Payment Only.</strong>{' '}
            No real cards, CVVs, PINs, bank logins, or UPI apps are used. Real amount deducted is always{' '}
            <strong className="font-mono-num text-emerald-300">₹0</strong>.
          </span>
        </div>
        <span className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 font-mono-num text-[11px] font-bold text-emerald-300">
          ZERO-COST SANDBOX
        </span>
      </div>

      {/* VIEW 1: CHECKOUT FORM */}
      {view === 'checkout' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Payment Methods & Fictional Details */}
          <div className="campus-card space-y-6 p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-extrabold text-white">3. Simulated Payment Checkout</h1>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Select any fictional payment method to test subscription activation for{' '}
                  <strong className="text-white">{collegeName || 'your college'}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={onChangeSubscription}
                className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Change Subscription
              </button>
            </div>

            {/* Payment Method Grid */}
            <div className="grid gap-3 sm:grid-cols-2">
              {PAYMENT_METHODS.map((pm) => {
                const active = method === pm.id;
                const Icon = pm.icon;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setMethod(pm.id)}
                    className={`rounded-xl border p-4 text-left transition-all ${
                      active
                        ? 'border-[#A855F7] bg-[#7C3AED]/15 shadow-lg shadow-purple-950/30'
                        : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
                        <Icon className={`h-4 w-4 ${active ? 'text-[#C084FC]' : 'text-slate-400'}`} />
                        {pm.label}
                      </span>
                      <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#E9D5FF]">
                        {pm.badge}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                      {pm.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Method Fictional Preview Panel */}
            <div className="rounded-2xl border border-[#A855F7]/25 bg-[#0B1022] p-5">
              {method === 'upi' && (
                <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
                  <div className="space-y-2.5 text-xs">
                    <div className="inline-flex items-center gap-1.5 font-bold text-[#C084FC]">
                      <QrCode className="h-4 w-4" /> Fictional Test UPI Details
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#11162B] px-3.5 py-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">
                        Test UPI ID (Read-only Demo)
                      </div>
                      <div className="mt-0.5 font-mono-num text-sm font-bold text-white">
                        campusos.demo@okaxis-sim
                      </div>
                    </div>
                    <p className="max-w-sm text-[11px] leading-relaxed text-slate-400">
                      Do not scan with a real banking app or enter any UPI PIN. Click{' '}
                      <strong className="text-white">Proceed to Pay</strong> to simulate instant UPI confirmation.
                    </p>
                  </div>
                  <DemoQrGraphic />
                </div>
              )}

              {(method === 'credit_card' || method === 'debit_card') && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#C084FC]">
                      Predefined Fictional {method === 'credit_card' ? 'Credit' : 'Debit'} Card
                    </span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      NO REAL INPUT REQUIRED
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[#A855F7]/30 bg-gradient-to-br from-[#312E81] via-[#1E1B4B] to-[#0F172A] p-5 shadow-xl">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-purple-200">
                      <span>{method === 'credit_card' ? 'CAMPUSOS DEMO CREDIT' : 'CAMPUSOS DEMO DEBIT'}</span>
                      <span>{method === 'credit_card' ? 'VISA TEST' : 'RUPAY TEST'}</span>
                    </div>
                    <div className="mt-5 font-mono-num text-lg font-extrabold tracking-widest text-white">
                      {method === 'credit_card' ? '•••• •••• •••• 4242' : '•••• •••• •••• 9010'}
                    </div>
                    <div className="mt-4 flex items-center justify-between text-[11px] text-slate-300">
                      <div>
                        <div className="text-[9px] uppercase text-slate-400">Cardholder</div>
                        <div className="font-semibold text-white">CAMPUSOS DEMO ADMIN</div>
                      </div>
                      <div>
                        <div className="text-[9px] uppercase text-slate-400">Expiry</div>
                        <div className="font-mono-num font-semibold text-white">
                          {method === 'credit_card' ? '12/29' : '08/28'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] uppercase text-slate-400">CVV</div>
                        <div className="font-mono-num font-semibold text-emerald-300">N/A (Demo)</div>
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    For your security, CampusOS never accepts real card numbers, CVVs, or card PINs in Demo Mode.
                  </p>
                </div>
              )}

              {method === 'net_banking' && (
                <div className="space-y-3 text-xs">
                  <div className="font-bold text-[#C084FC]">Select a Fictional Demo Bank</div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {DEMO_BANKS.map((bank) => {
                      const active = selectedBankId === bank.id;
                      return (
                        <button
                          key={bank.id}
                          type="button"
                          onClick={() => setSelectedBankId(bank.id)}
                          className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                            active
                              ? 'border-[#A855F7] bg-[#7C3AED]/20 text-white'
                              : 'border-white/10 bg-[#11162B] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="font-bold">{bank.name}</div>
                          <div className="font-mono-num text-[10px] text-slate-400">{bank.code} · Sandbox</div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    A fictional bank authorization screen will appear during checkout. No real credentials are requested.
                  </p>
                </div>
              )}
            </div>

            {/* Scenario Simulator Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] px-4 py-3 text-xs">
              <div>
                <div className="font-bold text-white">Test Checkout Outcome (Evaluator Control)</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Preview success, failure, or cancellation behavior with retry safety.
                </div>
              </div>
              <div className="inline-flex rounded-lg border border-white/10 bg-[#0B1022] p-1 text-[11px] font-semibold">
                {([
                  { id: 'success', label: 'Success' },
                  { id: 'failure', label: 'Failure' },
                  { id: 'cancel', label: 'Cancel' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScenario(opt.id)}
                    className={`rounded-md px-2.5 py-1 transition ${
                      scenario === opt.id
                        ? opt.id === 'success'
                          ? 'bg-emerald-600 text-white'
                          : opt.id === 'failure'
                            ? 'bg-rose-600 text-white'
                            : 'bg-amber-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Order Summary */}
          <aside className="campus-card-glow flex flex-col justify-between space-y-5 p-6 lg:col-span-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-white">Order Summary</h2>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#7C3AED]/25 px-2 py-0.5 text-[10px] font-bold uppercase text-[#E9D5FF]">
                  <Lock className="h-3 w-3" /> Demo Safe
                </span>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0B1022] p-4 text-xs">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Institution</div>
                <div className="mt-0.5 text-sm font-extrabold text-white">{collegeName}</div>
                <div className="font-mono-num text-[11px] text-[#C084FC]">/campus/{collegeSlug}</div>
              </div>

              {/* Billing Cycle Switcher */}
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B1022] p-2 text-xs">
                <button
                  type="button"
                  onClick={() => onChangeBillingCycle('monthly')}
                  className={`flex-1 rounded-lg py-1.5 font-semibold transition ${
                    billingCycle === 'monthly' ? 'bg-[#7C3AED] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => onChangeBillingCycle('annual')}
                  className={`flex-1 rounded-lg py-1.5 font-semibold transition ${
                    billingCycle === 'annual' ? 'bg-[#7C3AED] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Annual ({selectedTier.annualDiscountPct}% off)
                </button>
              </div>

              <div className="space-y-2 border-y border-white/10 py-3.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Selected Subscription</span>
                  <span className="font-bold text-white">{selectedTier.name} Plan</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Billing Cycle</span>
                  <span className="font-semibold text-white">
                    {billingCycle === 'annual' ? 'Annual (12 months)' : 'Monthly'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Subscription Amount (Simulated)</span>
                  <span className="font-mono-num font-bold text-white">
                    ₹{simulatedSubtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                {annualSavings > 0 && (
                  <div className="flex justify-between text-emerald-300">
                    <span>Annual Plan Savings</span>
                    <span className="font-mono-num font-bold">-₹{annualSavings.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[var(--text-muted)]">Payment Gateway Charges</span>
                  <span className="font-mono-num font-semibold text-emerald-300">₹0</span>
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Included Features
                </div>
                <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                  {selectedTier.features.slice(0, 5).map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  Total Simulated Payable
                </span>
                <span className="font-mono-num text-2xl font-extrabold text-white">
                  ₹{simulatedSubtotal.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300">
                <span>Real Amount Deducted</span>
                <span className="font-mono-num">₹0</span>
              </div>

              <button
                type="button"
                onClick={handleProceedToPay}
                className="campus-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold"
              >
                <ShieldCheck className="h-4 w-4" />
                {simulatedSubtotal === 0
                  ? 'Activate Free Demo Preview →'
                  : `Proceed to Pay ₹${simulatedSubtotal.toLocaleString('en-IN')} (Simulated)`}
              </button>

              <button
                type="button"
                onClick={onChangeSubscription}
                className="campus-btn-secondary w-full rounded-xl py-2.5 text-xs font-semibold"
              >
                Change Subscription Plan
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* VIEW 2: 6-STAGE ANIMATED PROCESSING */}
      {view === 'processing' && (
        <div className="campus-card-glow mx-auto max-w-2xl space-y-6 p-7 animate-campus-fade-up">
          <div className="text-center">
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#A855F7]/40 bg-[#7C3AED]/20">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#C084FC] border-t-transparent" />
            </div>
            <h2 className="mt-4 text-xl font-extrabold text-white">
              {PROCESSING_STEPS[activeStepIdx]}...
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Simulated checkout inside Demo Mode · Real money deducted: ₹0
            </p>
          </div>

          {/* Animated Progress Bar */}
          <div className="space-y-1.5">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#10B981] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex justify-between font-mono-num text-[11px] text-[var(--text-muted)]">
              <span>
                Step {activeStepIdx + 1} of {PROCESSING_STEPS.length}
              </span>
              <span>{progressPct}%</span>
            </div>
          </div>

          {/* Fictional Net Banking Authorization Screen */}
          {method === 'net_banking' && activeStepIdx >= 1 && activeStepIdx <= 3 && (
            <div className="rounded-xl border border-blue-400/35 bg-blue-950/35 p-4 text-xs animate-campus-fade-up">
              <div className="flex items-center justify-between gap-2 font-bold text-blue-200">
                <span className="inline-flex items-center gap-2">
                  <Building2 className="h-4 w-4" /> {selectedBank.name} — Simulated Authorization
                </span>
                <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[10px] uppercase">No Login</span>
              </div>
              <p className="mt-1.5 text-[11px] text-blue-100/80">
                Simulating instant corporate token approval for <strong>{collegeName}</strong> (₹
                {simulatedSubtotal.toLocaleString('en-IN')} demo · ₹0 real debit).
              </p>
            </div>
          )}

          {/* 6-Stage Checklist */}
          <ol className="space-y-2.5">
            {PROCESSING_STEPS.map((label, idx) => {
              const done = idx < activeStepIdx;
              const current = idx === activeStepIdx;
              return (
                <li
                  key={label}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition-all ${
                    done
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                      : current
                        ? 'border-[#A855F7]/50 bg-[#7C3AED]/15 font-bold text-white'
                        : 'border-white/5 bg-white/[0.02] text-slate-500'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${
                      done
                        ? 'bg-emerald-500 text-[#052e16]'
                        : current
                          ? 'bg-[#7C3AED] text-white'
                          : 'border border-slate-600'
                    }`}
                  >
                    {done ? <Check className="h-3 w-3" /> : idx + 1}
                  </span>
                  <span>{label}</span>
                </li>
              );
            })}
          </ol>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={handleCancelMidFlight}
              className="campus-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold text-rose-200 hover:border-rose-400/40"
            >
              Cancel Simulated Transaction
            </button>
          </div>
        </div>
      )}

      {/* VIEW 3: PAYMENT FAILED / CANCELLED */}
      {(view === 'failed' || view === 'cancelled') && (
        <div className="campus-card mx-auto max-w-xl space-y-5 p-8 text-center animate-campus-fade-up">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border ${
              view === 'failed'
                ? 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                : 'border-amber-400/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            {view === 'failed' ? (
              <XCircle className="h-8 w-8" />
            ) : (
              <AlertTriangle className="h-8 w-8" />
            )}
          </div>

          <div>
            <h2 className="text-2xl font-extrabold text-white">
              {view === 'failed' ? 'Simulated Payment Failed' : 'Simulated Payment Cancelled'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {failureReason || 'The demo transaction did not complete.'}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300">
            Real amount deducted: <strong className="font-mono-num">₹0</strong> · No subscription was activated.
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => handleRetry(false)}
              className="campus-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry Same Settings
            </button>
            <button
              type="button"
              onClick={() => handleRetry(true)}
              className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold"
            >
              Switch to Success &amp; Retry
            </button>
            <button
              type="button"
              onClick={onChangeSubscription}
              className="campus-btn-secondary rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              Change Plan
            </button>
          </div>
        </div>
      )}

      {/* VIEW 4: ANIMATED PAYMENT SUCCESS SCREEN */}
      {view === 'success' && receipt && (
        <div className="campus-card-glow mx-auto max-w-2xl space-y-6 p-7 animate-campus-fade-up">
          {/* Animated Checkmark + Subtle Ring Pop */}
          <div className="text-center">
            <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
              <span className="animate-campus-ring-pop pointer-events-none absolute inset-0 rounded-full border-2 border-emerald-400" />
              <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/20 shadow-lg shadow-emerald-950/50">
                <svg className="h-10 w-10 text-emerald-300" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                  <path
                    d="M12 25L20.5 33.5L36 16"
                    stroke="currentColor"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-campus-check"
                  />
                </svg>
              </div>
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" /> {receipt.disclaimer}
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-white">Payment Successful</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Simulated subscription entitlements are ready for{' '}
              <strong className="text-white">{receipt.collegeName}</strong> inside its isolated demo workspace.
            </p>
            {duplicateNotice && (
              <p className="mt-2 rounded-lg border border-blue-400/30 bg-blue-500/10 px-3 py-1.5 text-[11px] font-semibold text-blue-200">
                Duplicate transaction prevented — showing your already confirmed demo receipt for this plan and billing cycle.
              </p>
            )}
          </div>

          {/* Complete Receipt Breakdown */}
          <div className="grid gap-3 rounded-2xl border border-white/10 bg-[#0B1022] p-5 text-xs sm:grid-cols-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">College Name</div>
              <div className="mt-0.5 font-bold text-white">{receipt.collegeName}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Selected Subscription</div>
              <div className="mt-0.5 font-bold text-white">{receipt.planName} Plan</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Simulated Transaction Amount</div>
              <div className="mt-0.5 font-mono-num text-sm font-extrabold text-white">
                ₹{receipt.simulatedAmount.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Real Amount Deducted</div>
              <div className="mt-0.5 font-mono-num text-sm font-extrabold text-emerald-300">₹0</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Unique Demo Transaction ID</div>
              <div className="mt-0.5 font-mono-num font-bold text-[#C084FC]">{receipt.transactionId}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Transaction Date</div>
              <div className="mt-0.5 font-mono-num font-semibold text-white">
                {new Date(receipt.createdAt).toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Billing Cycle</div>
              <div className="mt-0.5 font-semibold text-white">
                {receipt.billingCycle === 'annual' ? 'Annual' : 'Monthly'}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Subscription Simulation Status</div>
              <div className="mt-0.5 font-semibold text-emerald-300">{receipt.simulationStatusLabel}</div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadDemoReceipt}
                className="campus-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold"
              >
                <Download className="h-3.5 w-3.5" />
                {downloadedFeedback ? 'Demo Receipt Downloaded ✓' : 'Download Demo Receipt'}
              </button>
              <button
                type="button"
                onClick={handleDownloadPlainText}
                className="campus-btn-secondary rounded-xl px-3 py-2.5 text-[11px] font-semibold text-slate-300"
              >
                .TXT Copy
              </button>
            </div>
            <button
              type="button"
              onClick={onContinueToGeneration}
              className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold"
            >
              Continue to Website Generation <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
