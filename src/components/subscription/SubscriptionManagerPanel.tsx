import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  FileDown,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CollegeSummary, StudentRecord } from '../../types/campus';
import {
  DEFAULT_PRICING_TIERS,
  getTierById,
  loadPricingTiers,
  loadTenantSubscription,
  PricingTierConfig,
  PricingTierId,
  savePricingTiers,
  saveTenantSubscription,
  TenantSubscriptionRecord,
} from '../../lib/subscriptionEngine';
import { downloadSaasInvoicePdf } from '../../lib/simulatorPdfs';

interface SubscriptionManagerPanelProps {
  mode: 'college_admin' | 'super_admin';
  college?: CollegeSummary;
  students?: StudentRecord[];
  onExportJsonData?: () => void;
}

export function SubscriptionManagerPanel({
  mode,
  college,
  students = [],
  onExportJsonData,
}: SubscriptionManagerPanelProps) {
  const [tiers, setTiers] = useState<PricingTierConfig[]>(() => loadPricingTiers());
  const [toast, setToast] = useState('');

  // College Admin state
  const [sub, setSub] = useState<TenantSubscriptionRecord | null>(() =>
    college ? loadTenantSubscription(college.collegeId, college.plan) : null
  );
  const [entitlementCheck, setEntitlementCheck] = useState<{
    maxStudents: number;
    aiDaily: number;
    withinStudentLimit: boolean;
    securityEnabled: boolean;
    dataExportEnabled: boolean;
  } | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const currentTier = useMemo(
    () => (sub ? getTierById(sub.tierId, tiers) : tiers[0]),
    [sub, tiers]
  );

  // ---------- Super Admin Pricing Configurator ----------
  if (mode === 'super_admin') {
    const updateTierField = <K extends keyof PricingTierConfig>(
      idx: number,
      field: K,
      value: PricingTierConfig[K]
    ) => {
      setTiers((prev) =>
        prev.map((t, i) => (i === idx ? { ...t, [field]: value } : t))
      );
    };

    const handleSaveConfig = () => {
      savePricingTiers(tiers);
      flash('Saved global CampusOS pricing tiers & limits (live in Onboarding Wizard).');
    };

    const handleResetDefaults = () => {
      setTiers(DEFAULT_PRICING_TIERS);
      savePricingTiers(DEFAULT_PRICING_TIERS);
      flash('Restored default affordable Indian college pricing tiers.');
    };

    return (
      <div className="space-y-4 border-t border-[var(--border-card)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              Configurable Plan Pricing, Discounts &amp; Limits
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Changes immediately update the Smart Subscription recommender inside Create Your Digital Campus.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
            </button>
            <button
              type="button"
              onClick={handleSaveConfig}
              className="campus-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold"
            >
              <Save className="h-3.5 w-3.5" /> Save Pricing Rules
            </button>
          </div>
        </div>

        {toast && (
          <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
            {toast}
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {tiers.map((tier, idx) => (
            <div
              key={tier.id}
              className="space-y-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-4 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">{tier.name}</span>
                <span className="font-mono-num text-[10px] uppercase text-[#C084FC]">
                  {tier.id}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="block text-[10px] text-[var(--text-muted)]">Price (₹/mo)</span>
                  <input
                    type="number"
                    min={0}
                    value={tier.monthlyPrice}
                    onChange={(e) =>
                      updateTierField(idx, 'monthlyPrice', Math.max(0, Number(e.target.value) || 0))
                    }
                    className="campus-input w-full px-2 py-1 font-mono-num text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="block text-[10px] text-[var(--text-muted)]">Yearly Disc %</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={tier.annualDiscountPct}
                    onChange={(e) =>
                      updateTierField(
                        idx,
                        'annualDiscountPct',
                        Math.min(60, Math.max(0, Number(e.target.value) || 0))
                      )
                    }
                    className="campus-input w-full px-2 py-1 font-mono-num text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="block text-[10px] text-[var(--text-muted)]">Max Students</span>
                  <input
                    type="number"
                    min={10}
                    value={tier.maxStudents}
                    onChange={(e) =>
                      updateTierField(idx, 'maxStudents', Math.max(10, Number(e.target.value) || 10))
                    }
                    className="campus-input w-full px-2 py-1 font-mono-num text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="block text-[10px] text-[var(--text-muted)]">AI Req / Day</span>
                  <input
                    type="number"
                    min={10}
                    value={tier.aiDailyRequests}
                    onChange={(e) =>
                      updateTierField(
                        idx,
                        'aiDailyRequests',
                        Math.max(10, Number(e.target.value) || 10)
                      )
                    }
                    className="campus-input w-full px-2 py-1 font-mono-num text-xs"
                  />
                </label>
              </div>
              <div className="rounded-lg bg-[#10B981]/10 px-2.5 py-1.5 text-[10px] text-[#A7F3D0]">
                Security, Auth &amp; Export: Always Enabled
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---------- College Admin Subscription Manager ----------
  if (!college || !sub) return null;

  const actualStudents = Math.max(students.length, college.studentCount || 0);
  const studentUsagePct = Math.min(
    100,
    Math.round((actualStudents / Math.max(1, sub.studentLimit)) * 100)
  );
  const simulatedAiUsed = 24;
  const aiUsagePct = Math.min(
    100,
    Math.round((simulatedAiUsed / Math.max(1, sub.aiDailyLimit)) * 100)
  );

  const handleChangePlan = (tierId: PricingTierId) => {
    const nextTier = getTierById(tierId, tiers);
    const now = new Date().toISOString();
    const amount =
      sub.billingCycle === 'annual'
        ? Math.round(nextTier.monthlyPrice * 12 * (1 - nextTier.annualDiscountPct / 100))
        : nextTier.monthlyPrice;
    const invoiceNo = `INV-${college.slug.slice(0, 4).toUpperCase()}-${Date.now().toString().slice(-4)}`;
    const updated: TenantSubscriptionRecord = {
      ...sub,
      tierId,
      status: tierId === 'trial' ? 'trial' : 'active',
      studentLimit: nextTier.maxStudents,
      aiDailyLimit: nextTier.aiDailyRequests,
      renewalDate: new Date(
        Date.now() + (sub.billingCycle === 'annual' ? 365 : 30) * 86400 * 1000
      )
        .toISOString()
        .slice(0, 10),
      billingHistory: [
        {
          invoiceNo,
          date: now.slice(0, 10),
          planName: nextTier.name,
          cycle: sub.billingCycle,
          amount,
          status: amount === 0 ? 'free' : 'simulated_paid',
        },
        ...sub.billingHistory,
      ],
      updatedAt: now,
    };
    setSub(updated);
    saveTenantSubscription(updated);
    flash(`Simulated checkout complete: switched to ${nextTier.name} (₹0 hackathon demo).`);
  };

  const handleCancelPlan = () => {
    const updated: TenantSubscriptionRecord = {
      ...sub,
      status: 'cancelled',
      updatedAt: new Date().toISOString(),
    };
    setSub(updated);
    saveTenantSubscription(updated);
    flash('Subscription marked cancelled. All institutional data & JSON export remain unlocked.');
  };

  const handleVerifyServerEntitlement = async () => {
    try {
      const resp = await fetch('/api/subscription/check-entitlement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tierId: sub.tierId, studentCount: actualStudents }),
      });
      const data = await resp.json();
      setEntitlementCheck(data);
      flash('Server-side entitlement check completed.');
    } catch {
      flash('Could not reach backend entitlement endpoint.');
    }
  };

  const handleDownloadJsonExport = () => {
    if (onExportJsonData) {
      onExportJsonData();
      return;
    }
    const payload = {
      exportedAt: new Date().toISOString(),
      college,
      subscription: sub,
      studentCount: students.length,
      students,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${college.slug}-data-export.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash(`Exported ${college.slug}-data-export.json.`);
  };

  return (
    <div className="space-y-6">
      <div className="campus-card-glow flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C084FC]">
            <Sparkles className="h-3.5 w-3.5" /> Subscription &amp; Billing (Simulated ₹0 Mode)
          </div>
          <h2 className="mt-1 text-2xl font-extrabold text-white">
            {currentTier.name} Plan{' '}
            <span className="text-sm font-semibold uppercase text-[#10B981]">
              · {sub.status}
            </span>
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Renewal date: <strong className="font-mono-num text-white">{sub.renewalDate}</strong> · Billing cycle:{' '}
            <strong className="capitalize text-white">{sub.billingCycle}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleVerifyServerEntitlement}
            className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <ShieldCheck className="h-4 w-4 text-[#10B981]" /> Verify Entitlements
          </button>
          <button
            type="button"
            onClick={handleDownloadJsonExport}
            className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <FileDown className="h-4 w-4 text-[#C084FC]" /> Export College Data
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300">
          {toast}
        </div>
      )}

      {/* Usage Meters & Entitlement Result */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="campus-card space-y-2 p-5 text-xs">
          <div className="flex justify-between font-bold text-white">
            <span>Student Capacity</span>
            <span className="font-mono-num text-[#C084FC]">
              {actualStudents.toLocaleString('en-IN')} / {sub.studentLimit.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[#7C3AED]" style={{ width: `${studentUsagePct}%` }} />
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">{studentUsagePct}% of plan limit used</div>
        </div>
        <div className="campus-card space-y-2 p-5 text-xs">
          <div className="flex justify-between font-bold text-white">
            <span>Daily AI Quota</span>
            <span className="font-mono-num text-[#A7F3D0]">
              {simulatedAiUsed} / {sub.aiDailyLimit}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[#10B981]" style={{ width: `${aiUsagePct}%` }} />
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">Resets daily at midnight IST</div>
        </div>
        <div className="campus-card space-y-1.5 p-5 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-[#10B981]">
            <Lock className="h-3.5 w-3.5" /> Core Protections Active
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Authentication, role checks, tenant isolation &amp; full data export remain permanently enabled regardless of plan tier.
          </p>
        </div>
      </div>

      {entitlementCheck && (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100">
          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
          <span>
            Server verified: Max Students <strong>{entitlementCheck.maxStudents}</strong> · AI Daily{' '}
            <strong>{entitlementCheck.aiDaily}</strong> · Security:{' '}
            <strong>{entitlementCheck.securityEnabled ? 'Enabled' : 'No'}</strong> · Data Export:{' '}
            <strong>{entitlementCheck.dataExportEnabled ? 'Enabled' : 'No'}</strong>
          </span>
        </div>
      )}

      {/* Upgrade / Downgrade Plan Grid */}
      <div className="campus-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">Change Plan (Simulated Checkout)</h3>
            <p className="text-xs text-[var(--text-muted)]">
              No payment gateway is charged during hackathon demo mode.
            </p>
          </div>
          {sub.status !== 'cancelled' && (
            <button
              type="button"
              onClick={handleCancelPlan}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
            >
              <XCircle className="h-3.5 w-3.5" /> Cancel Plan
            </button>
          )}
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {tiers.map((tier) => {
            const isCurrent = tier.id === sub.tierId && sub.status !== 'cancelled';
            return (
              <div
                key={tier.id}
                className={`flex flex-col justify-between rounded-xl border p-4 text-xs ${
                  isCurrent
                    ? 'border-[#10B981] bg-[#10B981]/10'
                    : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">{tier.name}</span>
                    {isCurrent && (
                      <span className="rounded bg-[#10B981] px-2 py-0.5 text-[10px] font-bold text-[#052e16]">
                        Current
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-mono-num text-lg font-extrabold text-[#C084FC]">
                    ₹{tier.monthlyPrice.toLocaleString('en-IN')}
                    <span className="text-[11px] font-normal text-[var(--text-muted)]">/mo</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    Up to {tier.maxStudents.toLocaleString('en-IN')} students · {tier.aiDailyRequests} AI/day
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => handleChangePlan(tier.id)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-40"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  {isCurrent ? 'Active Plan' : `Switch to ${tier.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Billing History & Simulated Invoice PDF */}
      <div className="campus-card overflow-x-auto">
        <div className="border-b border-[var(--border-card)] p-4">
          <h3 className="text-sm font-bold text-white">Billing History &amp; Simulated Invoices</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
            <tr>
              <th className="px-4 py-3">Invoice</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Amount (Sim.)</th>
              <th className="px-4 py-3 text-right">PDF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-card)]">
            {sub.billingHistory.map((row) => (
              <tr key={row.invoiceNo}>
                <td className="px-4 py-3 font-mono-num font-bold text-[#C084FC]">{row.invoiceNo}</td>
                <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)]">{row.date}</td>
                <td className="px-4 py-3">
                  {row.planName} ({row.cycle})
                </td>
                <td className="px-4 py-3 font-mono-num font-semibold">
                  ₹{row.amount.toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      downloadSaasInvoicePdf({
                        invoiceNo: row.invoiceNo,
                        collegeName: college.name,
                        planName: row.planName,
                        billingCycle: row.cycle,
                        amount: row.amount,
                        paidAt: row.date,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/15"
                  >
                    <Download className="h-3.5 w-3.5" /> Invoice PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
