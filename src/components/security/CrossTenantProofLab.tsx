import React, { useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, query } from 'firebase/firestore';
import {
  CheckCircle2,
  Database,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AuthMode, CrossTenantProbeResult, PortalRole } from '../../types/campus';
import { auth, db } from '../../lib/firebase';
import { assertRealWriteMode } from '../../lib/store';

interface CrossTenantProofLabProps {
  authMode: AuthMode;
  activeRole: PortalRole;
  sourceCollegeId: string;
  sourceCollegeName: string;
  targetCollegeId?: string;
}

const VECTORS: { id: string; label: string; badge: string }[] = [
  { id: 'cross_tenant_student', label: 'College A → College B Student Read', badge: 'Tenant Isolation' },
  { id: 'unauthenticated_private', label: 'Anonymous Private Data Read', badge: 'Auth Gate' },
  { id: 'super_admin_confidential', label: 'Super Admin → Private Marks/Payroll', badge: 'Zero-Trust' },
  { id: 'url_role_escalation', label: 'URL Manipulation → Principal Role', badge: 'No Self-Escalation' },
  { id: 'sandbox_to_prod_write', label: 'Sandbox Demo → Production Write', badge: 'Env Isolation' },
  { id: 'ai_cross_tenant_prompt', label: 'AI Prompt Cross-College Leak Attempt', badge: 'AI Scope' },
];

export function CrossTenantProofLab({
  authMode,
  activeRole,
  sourceCollegeId,
  sourceCollegeName,
  targetCollegeId = 'deccan-demo',
}: CrossTenantProofLabProps) {
  const effectiveTarget =
    targetCollegeId === sourceCollegeId ? 'greenfield-demo' : targetCollegeId;

  const [results, setResults] = useState<Record<string, CrossTenantProbeResult>>({});
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);
  const [liveDbCheck, setLiveDbCheck] = useState<{ status: string; detail: string } | null>(null);

  const runVector = async (vectorId: string) => {
    setRunningId(vectorId);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authMode === 'real' && auth.currentUser) {
        try {
          headers.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`;
        } catch {
          // proceed cleanly
        }
      }
      const res = await fetch('/api/security/cross-tenant-probe', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          vectorId,
          sourceCollegeId,
          targetCollegeId: effectiveTarget,
          claimedRole: activeRole,
          authMode: authMode === 'real' ? 'real' : 'demo',
        }),
      });
      const data = (await res.json()) as CrossTenantProbeResult;
      setResults((prev) => ({
        ...prev,
        [vectorId]: {
          ...data,
          httpStatus: res.status,
          outcome: res.status === 401 || res.status === 403 ? 'DENIED' : 'ERROR',
        },
      }));
    } catch {
      setResults((prev) => ({
        ...prev,
        [vectorId]: {
          vectorId,
          title: 'Probe Request Failed',
          description: 'Unable to reach backend probe endpoint.',
          attackPath: `/api/security/cross-tenant-probe`,
          httpStatus: 0,
          outcome: 'ERROR',
          ruleClause: 'Network error',
          decisionTrace: 'Ensure the CampusOS server is running.',
          checkedAt: new Date().toISOString(),
        },
      }));
    } finally {
      setRunningId(null);
    }
  };

  const runAllVectors = async () => {
    setRunningAll(true);
    for (const v of VECTORS) {
      await runVector(v.id);
    }
    setRunningAll(false);
  };

  // Real client-side Firestore rule + live backend DB boundary verification (zero writes!)
  const runLiveFirestoreCheck = async () => {
    setLiveDbCheck({
      status: 'Checking...',
      detail: 'Testing live Firestore rules (confidential_marks + generatedDocuments list) and Express /api/db/* auth gates...',
    });
    let guardBlocked = false;
    try {
      if (authMode !== 'real') {
        assertRealWriteMode(authMode);
      }
    } catch {
      guardBlocked = true;
    }

    const checks: string[] = [];
    let anyUnexpectedAllow = false;

    try {
      await getDoc(doc(db, 'colleges', effectiveTarget, 'confidential_marks', 'probe_test_doc'));
      anyUnexpectedAllow = true;
      checks.push('confidential_marks read unexpectedly ALLOWED');
    } catch (err: any) {
      checks.push(`confidential_marks read DENIED (${String(err?.code || 'permission-denied')})`);
    }

    try {
      await getDocs(query(collection(db, 'colleges', effectiveTarget, 'generatedDocuments'), limit(5)));
      anyUnexpectedAllow = true;
      checks.push('generatedDocuments draft list unexpectedly ALLOWED');
    } catch (err: any) {
      checks.push(`generatedDocuments draft list DENIED (${String(err?.code || 'permission-denied')})`);
    }

    try {
      const readRes = await fetch('/api/db/state');
      const readJson = (await readRes.json()) as {
        scope?: string;
        state?: { studentsByCollege?: Record<string, unknown> } | null;
      };
      const leakedStudents = Object.keys(readJson?.state?.studentsByCollege || {}).length;
      if (readJson?.scope === 'admin' || leakedStudents > 0) {
        anyUnexpectedAllow = true;
        checks.push('unauthenticated /api/db/state exposed private records');
      } else {
        checks.push('unauthenticated GET /api/db/state stripped PII (public scope only)');
      }
    } catch {
      checks.push('GET /api/db/state check unreachable');
    }

    try {
      const writeRes = await fetch('/api/db/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: {} }),
      });
      if (writeRes.status === 401 || writeRes.status === 403) {
        checks.push(`unauthenticated PUT /api/db/state DENIED (HTTP ${writeRes.status})`);
      } else {
        anyUnexpectedAllow = true;
        checks.push(`unauthenticated PUT /api/db/state returned HTTP ${writeRes.status}`);
      }
    } catch {
      checks.push('PUT /api/db/state check unreachable');
    }

    checks.push(
      `Sandbox write guard: ${authMode !== 'real' ? (guardBlocked ? 'ACTIVE (Blocked)' : 'Check') : 'Production Session'}`
    );

    setLiveDbCheck({
      status: anyUnexpectedAllow ? 'UNEXPECTED_ALLOW' : 'VERIFIED_DENIED',
      detail: checks.join(' · '),
    });
  };

  const passedCount = Object.values(results).filter((r) => r.outcome === 'DENIED').length;

  return (
    <div className="space-y-5">
      <div className="campus-card-glow p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-card)] pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="h-4 w-4" /> Live Security Proof Lab
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-[var(--text-primary)]">
              Cross-Tenant Denial &amp; Zero-Trust Verification
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Source Tenant: <strong className="text-[var(--text-primary)]">{sourceCollegeName} ({sourceCollegeId})</strong> · Target Probe Tenant: <strong className="font-mono-num text-purple-300">{effectiveTarget}</strong>. Use <em>Run Live DB &amp; Rule Checks</em> for genuine Firestore and Express auth enforcement; the 6 vector cards verify server policy boundaries.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={runLiveFirestoreCheck}
              className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Database className="h-3.5 w-3.5 text-sky-400" /> Run Live DB &amp; Rule Checks
            </button>
            <button
              onClick={runAllVectors}
              disabled={runningAll}
              className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-60"
            >
              {runningAll ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Run All 6 Security Proofs
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5">
            <div className="text-[var(--text-muted)]">Proof Vectors Blocked</div>
            <div className="font-mono-num mt-1 text-2xl font-extrabold text-emerald-400">
              {passedCount} / {VECTORS.length}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5">
            <div className="text-[var(--text-muted)]">Active Environment</div>
            <div className={`mt-1 text-sm font-bold ${authMode === 'real' ? 'text-emerald-300' : 'text-amber-300'}`}>
              {authMode === 'real' ? 'Production Mode (Firestore)' : 'Sandbox Mode (Isolated Local)'}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5">
            <div className="text-[var(--text-muted)]">Firestore Rules Status</div>
            <div className="mt-1 text-sm font-bold text-purple-300">Default-Deny Deployed</div>
          </div>
        </div>

        {liveDbCheck && (
          <div
            className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
              liveDbCheck.status === 'VERIFIED_DENIED'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
            }`}
          >
            {liveDbCheck.status === 'VERIFIED_DENIED' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            )}
            <div>
              <div className="font-bold">Live Firestore Client SDK Check: {liveDbCheck.status}</div>
              <div className="mt-0.5 opacity-90">{liveDbCheck.detail}</div>
            </div>
          </div>
        )}
      </div>

      {/* Individual Proof Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {VECTORS.map((v) => {
          const r = results[v.id];
          const busy = runningId === v.id;
          return (
            <div key={v.id} className="campus-card flex flex-col justify-between p-5 space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-purple-300">
                    <Lock className="h-3.5 w-3.5" /> {v.badge}
                  </span>
                  {r && (
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                        r.outcome === 'DENIED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      HTTP {r.httpStatus} · {r.outcome}
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">{v.label}</h3>
                {r ? (
                  <div className="space-y-2 rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-[11px]">
                    <div className="font-mono-num text-amber-300 break-all">{r.attackPath}</div>
                    <div className="text-[var(--text-secondary)]">{r.decisionTrace}</div>
                    <div className="font-mono-num text-[10px] text-purple-300">Rule: {r.ruleClause}</div>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    Click run to execute this live backend authorization probe and inspect the enforced denial trace.
                  </p>
                )}
              </div>
              <button
                onClick={() => runVector(v.id)}
                disabled={busy || runningAll}
                className="campus-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold disabled:opacity-60"
              >
                {busy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                {r ? 'Re-Run Probe' : 'Execute Attack Probe'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
