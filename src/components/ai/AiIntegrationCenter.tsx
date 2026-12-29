import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  RefreshCw,
  ShieldCheck,
  Sliders,
  XCircle,
} from 'lucide-react';
import {
  AuthMode,
  AiModelId,
  PlatformAiIntegrationState,
} from '../../types/campus';
import {
  fetchAiSystemStatus,
  DEFAULT_PLATFORM_AI_STATE,
  testAiServiceConnection,
} from '../../lib/aiServices';
import { loadPlatformAiConfig, persistPlatformAiConfig } from '../../lib/firestorePersistence';

export function AiIntegrationCenter({ authMode = 'demo' }: { authMode?: AuthMode }) {
  const [config, setConfig] = useState<PlatformAiIntegrationState>(DEFAULT_PLATFORM_AI_STATE);
  const [statusData, setStatusData] = useState<Awaited<ReturnType<typeof fetchAiSystemStatus>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [testMsg, setTestMsg] = useState<string>('');
  const [testing, setTesting] = useState(false);

  const refreshStatus = async () => {
    setLoading(true);
    try {
      const data = await fetchAiSystemStatus();
      setStatusData(data);
    } catch {
      setStatusData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshStatus();
    loadPlatformAiConfig(authMode).then(setConfig).catch(() => undefined);
  }, [authMode]);

  const updateConfig = (patch: Partial<PlatformAiIntegrationState>) => {
    const next = { ...config, ...patch };
    setConfig(next);
    void persistPlatformAiConfig(authMode, next);
  };

  const runTest = async (service: 'gemini' | 'maps') => {
    setTesting(true);
    setTestMsg(`Running live ${service} check...`);
    try {
      const res = await testAiServiceConnection(service);
      setTestMsg(`${res.ok ? 'PASS' : 'UNAVAILABLE'} (${res.latencyMs} ms): ${res.message}`);
      void refreshStatus();
    } catch {
      setTestMsg('Connection test failed — check server status.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="campus-card-glow p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-300">
              <Sliders className="h-4 w-4" /> Super Admin AI Integration Center
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-[var(--text-primary)]">
              Google AI, Search, Live Voice &amp; Maps Controls
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Manage platform toggles, default models, quotas, and service health. API secrets stay strictly in server-side runtime environment variables and are never shown here.
            </p>
          </div>
          <button
            onClick={() => void refreshStatus()}
            disabled={loading}
            className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh Health
          </button>
        </div>

        {/* Service Health Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Gemini Chatbot', ok: Boolean(statusData?.services?.chatbot?.configured), sub: 'gemini-helium' },
            { label: 'Search Grounding', ok: Boolean(statusData?.services?.searchGrounding?.configured), sub: `Cache: ${statusData?.services?.searchGrounding?.cacheEntries ?? 0}` },
            { label: 'Maps Grounding', ok: Boolean(statusData?.services?.mapsGrounding?.configured), sub: 'google_maps tool' },
            { label: 'Gemini Live Voice', ok: Boolean(statusData?.services?.liveVoice?.configured), sub: 'gemini-4-live (v1beta)' },
            { label: 'Maps JS Platform', ok: Boolean(statusData?.services?.mapsPlatform?.configured), sub: 'Routes + Markers' },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{s.label}</span>
                {s.ok ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <XCircle className="h-4 w-4 text-amber-400" />
                )}
              </div>
              <div className="mt-1 text-[10px] text-[var(--text-muted)]">{s.sub}</div>
              <div className={`mt-1 text-[10px] font-bold uppercase ${s.ok ? 'text-emerald-300' : 'text-amber-300'}`}>
                {s.ok ? 'Configured' : 'Key Missing'}
              </div>
            </div>
          ))}
        </div>

        {/* Database Status Honesty Banner */}
        <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs text-sky-100">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <div>
            <strong>Database Status:</strong> Persistent multi-tenant records run on <strong>Firebase Firestore</strong>. Cloud SQL (PostgreSQL) Developer Edition is not supported in this project&apos;s current region (<code>asia-east1</code>), so Firestore remains the active database.
          </div>
        </div>

        {/* Live Connection Tests */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => void runTest('gemini')}
            disabled={testing}
            className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-60"
          >
            Test Gemini Connection
          </button>
          <button
            onClick={() => void runTest('maps')}
            disabled={testing}
            className="campus-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
          >
            Check Maps Configuration
          </button>
          {testMsg && <span className="text-xs text-purple-200">{testMsg}</span>}
        </div>
      </div>

      {/* Feature Toggles & Limits */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="campus-card p-5 lg:col-span-7 space-y-3">
          <h3 className="text-sm font-bold">Platform Feature Toggles</h3>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(
              [
                { key: 'chatbotEnabled', label: 'Centralized Gemini Chatbot' },
                { key: 'searchGroundingEnabled', label: 'Google Search Grounding' },
                { key: 'mapsPlatformEnabled', label: 'Google Maps Platform' },
                { key: 'mapsGroundingEnabled', label: 'Google Maps Grounding' },
                { key: 'liveVoiceEnabled', label: 'Gemini Live Voice Studio' },
              ] as { key: keyof PlatformAiIntegrationState; label: string }[]
            ).map((t) => {
              const on = Boolean(config[t.key]);
              return (
                <button
                  key={t.key}
                  onClick={() => updateConfig({ [t.key]: !on })}
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-left text-xs transition ${
                    on ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)] opacity-75'
                  }`}
                >
                  <span className="font-semibold text-white">{t.label}</span>
                  <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${on ? 'bg-emerald-500 text-white' : 'bg-black/40 text-slate-400'}`}>
                    {on ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 pt-2 sm:grid-cols-3 text-xs">
            <div>
              <label className="mb-1 block text-[var(--text-muted)]">Default Model Tier</label>
              <select
                value={config.defaultModel}
                onChange={(e) => updateConfig({ defaultModel: e.target.value as AiModelId })}
                className="campus-input w-full px-3 py-2 text-xs"
              >
                <option value="gemini-helium">gemini-helium (General)</option>
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[var(--text-muted)]">Global Daily Cap</label>
              <input
                type="number"
                value={config.globalDailyRequestCap}
                onChange={(e) => updateConfig({ globalDailyRequestCap: Number(e.target.value) || 0 })}
                className="campus-input w-full px-3 py-2 font-mono-num text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[var(--text-muted)]">Per-College Cap</label>
              <input
                type="number"
                value={config.perCollegeDailyCap}
                onChange={(e) => updateConfig({ perCollegeDailyCap: Number(e.target.value) || 0 })}
                className="campus-input w-full px-3 py-2 font-mono-num text-xs"
              />
            </div>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-emerald-400" />
            {statusData?.paidModelsNote || 'Paid reasoning models (gemini-4-carbon, gemini-4-neon) require a paid Gemini API key and are not auto-invoked in zero-cost mode.'}
          </p>
        </div>

        {/* Live Telemetry */}
        <div className="campus-card p-5 lg:col-span-5 space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Activity className="h-4 w-4 text-[#A855F7]" /> Live Usage &amp; Error Counters
          </h3>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {[
              { l: 'Chat Requests', v: statusData?.usage.chatRequests ?? 0 },
              { l: 'Doc Studio Drafts', v: statusData?.usage.documentRequests ?? 0 },
              { l: 'Search Grounding', v: statusData?.usage.searchRequests ?? 0 },
              { l: 'Search Cache Hits', v: statusData?.usage.searchCacheHits ?? 0 },
              { l: 'Maps Grounding', v: statusData?.usage.mapsGroundingRequests ?? 0 },
              { l: 'Live Voice / Quota Blocks', v: `${statusData?.usage.liveVoiceSessions ?? 0} / ${statusData?.usage.quotaBlocks ?? 0}` },
            ].map((m) => (
              <div key={m.l} className="rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                <div className="text-[10px] text-[var(--text-muted)]">{m.l}</div>
                <div className="font-mono-num mt-0.5 text-lg font-extrabold text-white">{m.v}</div>
              </div>
            ))}
          </div>
          <div className="text-[10px] text-[var(--text-muted)]">
            Last latency: <span className="font-mono-num">{statusData?.usage.lastLatencyMs ?? 0} ms</span> · Active users today:{' '}
            <span className="font-mono-num">{statusData?.usage.activeUsersToday ?? 0}</span> · Caps: {statusData?.usage.collegeDailyCap ?? 500}/college, {statusData?.usage.userDailyCap ?? 60}/user
          </div>
          {(statusData?.usage.collegeUsage || []).length > 0 && (
            <div className="space-y-1.5 pt-1 text-[10px]">
              <div className="font-bold uppercase tracking-wide text-purple-300">College-Wise Daily Quota ({statusData?.usage.quotaDayKey})</div>
              {(statusData?.usage.collegeUsage || []).map((q) => (
                <div key={q.key} className="space-y-1 rounded bg-black/25 px-2.5 py-1.5">
                  <div className="flex justify-between font-mono-num">
                    <span>{q.key}</span>
                    <span>{q.count} / {q.limit}</span>
                  </div>
                  <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-purple-400" style={{ width: `${Math.min(100, Math.round((q.count / Math.max(q.limit, 1)) * 100))}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="max-h-32 space-y-1 overflow-y-auto pr-1 text-[10px] font-mono-num">
            {(statusData?.usage.recentEvents || []).slice(0, 8).map((ev, i) => (
              <div key={i} className="flex justify-between rounded bg-black/25 px-2 py-1 text-slate-300">
                <span>{ev.service} ({ev.status})</span>
                <span>{ev.latencyMs}ms</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
