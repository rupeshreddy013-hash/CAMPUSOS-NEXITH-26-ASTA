import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  KeyRound,
  Layers,
  Loader2,
  ShieldCheck,
  Smartphone,
  UploadCloud,
} from 'lucide-react';
import { CollegeSummary } from '../../types/campus';
import {
  downloadSaasInvoicePdf,
  downloadStudyMaterialPdf,
} from '../../lib/simulatorPdfs';

const PLAT_BANNER = (label: string) => (
  <div className="flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-[11px] text-amber-200">
    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
    <span>
      <strong>{label} Simulator (Demo Only):</strong> No real billing gateway, SMS carrier, or
      paid cloud storage is invoked.
    </span>
  </div>
);

// ============================================================
// 11. SAAS SUBSCRIPTION BILLING & INVOICE PDF SIMULATOR
// ============================================================
const PLANS = [
  { id: 'trial', name: 'Starter (Spark ₹0)', price: 0, desc: 'Website + Notices + Attendance + Sandbox' },
  { id: 'standard', name: 'Standard Campus', price: 4999, desc: 'All 18 Role Portals + Doc Studio + AI Assistant' },
  { id: 'enterprise', name: 'Enterprise University', price: 12999, desc: 'Multi-Campus Analytics + Custom Policies + SLA' },
];

export function SaasBillingSimulator({ college }: { college: CollegeSummary }) {
  const [selectedPlanId, setSelectedPlanId] = useState<'trial' | 'standard' | 'enterprise'>(
    college.plan === 'enterprise' ? 'enterprise' : college.plan === 'standard' ? 'standard' : 'standard'
  );
  const [cycle, setCycle] = useState<'Monthly' | 'Annual (15% off)'>('Monthly');
  const [invoices, setInvoices] = useState<
    { invoiceNo: string; planName: string; cycle: string; amount: number; paidAt: string }[]
  >([]);

  const planObj = PLANS.find((p) => p.id === selectedPlanId) || PLANS[1];
  const amount =
    cycle === 'Monthly' ? planObj.price : Math.round(planObj.price * 12 * 0.85);

  const runUpgrade = () => {
    const inv = {
      invoiceNo: `INV-COS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      planName: planObj.name,
      cycle,
      amount,
      paidAt: new Date().toISOString(),
    };
    setInvoices((p) => [inv, ...p]);
  };

  return (
    <div className="space-y-4">
      {PLAT_BANNER('SaaS Subscription Billing')}
      <div className="grid gap-3 md:grid-cols-3">
        {PLANS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelectedPlanId(p.id as 'trial' | 'standard' | 'enterprise')}
            className={`rounded-2xl border p-4 text-left transition ${
              selectedPlanId === p.id
                ? 'border-purple-500 bg-purple-500/20'
                : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)]'
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-sm">
              <Layers className="h-4 w-4 text-purple-300" /> {p.name}
            </div>
            <div className="font-mono-num mt-2 text-2xl font-extrabold">₹{p.price.toLocaleString('en-IN')}<span className="text-xs font-normal text-[var(--text-muted)]">/mo</span></div>
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">{p.desc}</p>
          </button>
        ))}
      </div>

      <div className="campus-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          {(['Monthly', 'Annual (15% off)'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCycle(c)}
              className={`rounded-lg px-3 py-1.5 font-bold ${cycle === c ? 'bg-purple-600 text-white' : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]'}`}
            >
              {c}
            </button>
          ))}
        </div>
        <button type="button" onClick={runUpgrade} className="campus-btn-primary rounded-xl px-5 py-2.5 font-bold">
          Simulate Checkout (₹{amount.toLocaleString('en-IN')})
        </button>
      </div>

      <div className="campus-card p-5 space-y-2.5 text-xs">
        <h4 className="font-bold">Simulated Billing Invoices ({invoices.length})</h4>
        {invoices.length === 0 ? (
          <div className="text-[var(--text-muted)]">Select a tier and click Simulate Checkout to generate a downloadable invoice PDF.</div>
        ) : (
          invoices.map((inv) => (
            <div key={inv.invoiceNo} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface-elevated)] p-3">
              <div>
                <strong className="font-mono-num">{inv.invoiceNo}</strong> · {inv.planName} ({inv.cycle})
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono-num font-bold text-emerald-300">₹{inv.amount.toLocaleString('en-IN')}</span>
                <button
                  type="button"
                  onClick={() =>
                    downloadSaasInvoicePdf({
                      invoiceNo: inv.invoiceNo,
                      collegeName: college.name,
                      planName: inv.planName,
                      billingCycle: inv.cycle,
                      amount: inv.amount,
                      paidAt: inv.paidAt,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-purple-600/25 px-3 py-1 font-bold text-purple-200 hover:bg-purple-600/40"
                >
                  <Download className="h-3.5 w-3.5" /> Invoice PDF
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ============================================================
// 12. SMS OTP VERIFICATION SIMULATOR (DEMO MODE ONLY)
// ============================================================
export function SmsOtpDemoSimulator() {
  const [phone, setPhone] = useState('+91 98480 12345');
  const [sentOtp, setSentOtp] = useState<string | null>(null);
  const [inputOtp, setInputOtp] = useState('');
  const [ttl, setTtl] = useState(0);
  const [status, setStatus] = useState<'idle' | 'verified' | 'invalid'>('idle');

  useEffect(() => {
    if (ttl <= 0) return;
    const t = window.setInterval(() => setTtl((p) => Math.max(0, p - 1)), 1000);
    return () => window.clearInterval(t);
  }, [ttl]);

  const sendOtp = () => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setSentOtp(code);
    setInputOtp('');
    setStatus('idle');
    setTtl(60);
  };

  const verifyOtp = () => {
    if (sentOtp && ttl > 0 && inputOtp.trim() === sentOtp) {
      setStatus('verified');
    } else {
      setStatus('invalid');
    }
  };

  return (
    <div className="space-y-4">
      {PLAT_BANNER('SMS OTP Verification')}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="campus-card p-5 space-y-3 text-xs lg:col-span-6">
          <h3 className="flex items-center gap-2 text-sm font-bold"><KeyRound className="h-4 w-4 text-sky-400" /> Demo Phone OTP Flow</h3>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className="campus-input w-full px-3 py-2 font-mono-num" />
          <button type="button" onClick={sendOtp} className="campus-btn-primary w-full rounded-xl py-2.5 font-bold">
            Send Simulated SMS OTP
          </button>
          {sentOtp && (
            <div className="flex gap-2">
              <input value={inputOtp} onChange={(e) => setInputOtp(e.target.value)} placeholder="Enter 6-digit OTP" maxLength={6} className="campus-input flex-1 px-3 py-2 font-mono-num" />
              <button type="button" onClick={verifyOtp} className="campus-btn-secondary rounded-xl px-4 py-2 font-bold">Verify</button>
            </div>
          )}
          {status === 'verified' && <div className="rounded-xl bg-emerald-500/15 px-3 py-2 font-bold text-emerald-300 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Phone Verified Successfully!</div>}
          {status === 'invalid' && <div className="rounded-xl bg-rose-500/15 px-3 py-2 font-bold text-rose-300">Invalid or expired OTP code.</div>}
        </div>

        <div className="campus-card-glow flex flex-col justify-center p-5 text-xs lg:col-span-6">
          <div className="flex items-center gap-2 font-bold text-purple-200 mb-2">
            <Smartphone className="h-4 w-4" /> Simulated SMS Inbox Preview
          </div>
          {sentOtp ? (
            <div className="rounded-2xl border border-purple-500/35 bg-black/30 p-4 space-y-1">
              <div className="text-[10px] uppercase text-[var(--text-muted)]">From: CAMPUSOS-DEMO · To: {phone}</div>
              <div className="text-sm font-semibold">
                Your CampusOS verification OTP is <span className="font-mono-num text-emerald-300">{sentOtp}</span>. Valid for <span className="font-mono-num">{ttl}s</span>.
              </div>
              <button type="button" onClick={() => setInputOtp(sentOtp)} className="mt-2 text-[11px] font-bold text-purple-300 underline">
                Auto-fill OTP
              </button>
            </div>
          ) : (
            <div className="text-[var(--text-muted)]">Click &ldquo;Send Simulated SMS OTP&rdquo; to preview a virtual phone message here.</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 13. STUDY MATERIAL UPLOAD, VIRUS SCAN & PREVIEW VAULT
// ============================================================
interface VaultItem {
  id: string;
  title: string;
  subject: string;
  author: string;
  scanStatus: 'scanning' | 'clean';
  summary: string;
}

export function StudyMaterialVaultSimulator({ college }: { college: CollegeSummary }) {
  const [items, setItems] = useState<VaultItem[]>([
    {
      id: 'MAT-1',
      title: 'Unit 2: Trees, BST & AVL Balancing Notes',
      subject: 'Data Structures',
      author: 'Dr. Faculty Coordinator',
      scanStatus: 'clean',
      summary: 'Covers binary tree traversals (inorder, preorder, postorder), BST insertion/deletion complexity O(log n) average, and AVL LL/RR/LR/RL rotation rules with worked examples.',
    },
    {
      id: 'MAT-2',
      title: 'SQL Normalization Cheat Sheet (1NF–BCNF)',
      subject: 'DBMS',
      author: 'Prof. Anitha Rao',
      scanStatus: 'clean',
      summary: 'Concise exam revision guide explaining functional dependencies, partial dependency removal (2NF), transitive dependency removal (3NF), and Boyce-Codd Normal Form.',
    },
  ]);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Machine Learning');
  const [previewItem, setPreviewItem] = useState<VaultItem | null>(null);

  const simulateUpload = (e: React.FormEvent) => {
    e.preventDefault();
    const docTitle = title.trim() || `Lecture Notes — ${subject}`;
    const id = `MAT-${Date.now()}`;
    const newItem: VaultItem = {
      id,
      title: docTitle,
      subject,
      author: 'Simulated Upload',
      scanStatus: 'scanning',
      summary: `Simulated study material uploaded for ${subject} at ${college.name}. Automatically scanned clean (zero malware signatures detected) and ready for watermarked PDF preview.`,
    };
    setItems((p) => [newItem, ...p]);
    setTitle('');
    window.setTimeout(
      () => setItems((p) => p.map((m) => (m.id === id ? { ...m, scanStatus: 'clean' } : m))),
      1200
    );
  };

  return (
    <div className="space-y-4">
      {PLAT_BANNER('Study Material Upload & Scan Vault')}
      <form onSubmit={simulateUpload} className="campus-card p-5 grid gap-3 sm:grid-cols-12 text-xs items-center">
        <div className="sm:col-span-5 flex items-center gap-2 rounded-xl border border-dashed border-purple-500/40 bg-purple-500/5 px-3 py-2.5">
          <UploadCloud className="h-4 w-4 text-purple-300 shrink-0" />
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Material title (simulated upload)" className="w-full bg-transparent focus:outline-none" />
        </div>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="campus-input sm:col-span-4 px-3 py-2.5" />
        <button type="submit" className="campus-btn-primary sm:col-span-3 rounded-xl py-2.5 font-bold">
          Upload &amp; Scan
        </button>
      </form>

      <div className="grid gap-3 md:grid-cols-2">
        {items.map((m) => (
          <div key={m.id} className="campus-card p-4 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold flex items-center gap-1.5"><FileText className="h-4 w-4 text-sky-400" /> {m.title}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{m.subject} · {m.author}</div>
              </div>
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${m.scanStatus === 'clean' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                {m.scanStatus === 'scanning' ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShieldCheck className="h-3 w-3" />}
                {m.scanStatus === 'scanning' ? 'Scanning' : 'Verified Clean'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">{m.summary}</p>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setPreviewItem(m)} className="campus-btn-secondary rounded-lg px-3 py-1 font-semibold">
                Preview
              </button>
              <button
                type="button"
                disabled={m.scanStatus !== 'clean'}
                onClick={() =>
                  downloadStudyMaterialPdf({
                    collegeName: college.name,
                    title: m.title,
                    subject: m.subject,
                    author: m.author,
                    summary: m.summary,
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-purple-600/25 px-3 py-1 font-semibold text-purple-200 disabled:opacity-40"
              >
                <Download className="h-3 w-3" /> Watermarked PDF
              </button>
            </div>
          </div>
        ))}
      </div>

      {previewItem && (
        <div className="campus-card-glow p-5 text-xs space-y-2 border border-purple-500/40">
          <div className="flex items-center justify-between">
            <strong className="text-sm">{previewItem.title}</strong>
            <button type="button" onClick={() => setPreviewItem(null)} className="text-purple-300 font-bold">Close</button>
          </div>
          <p className="text-[var(--text-secondary)] leading-relaxed">{previewItem.summary}</p>
        </div>
      )}
    </div>
  );
}
