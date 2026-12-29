import React, { useEffect, useState } from 'react';
import { CheckCircle2, Settings, ShieldCheck } from 'lucide-react';
import { AiLanguage, AiModelId, AuthMode, CollegeAiSettings, PORTAL_ROLES } from '../../types/campus';
import { defaultCollegeAiSettings } from '../../lib/aiServices';
import { loadTenantAiSettings, persistTenantAiSettings } from '../../lib/firestorePersistence';

interface CollegeAiSettingsViewProps {
  authMode?: AuthMode;
  collegeId: string;
  collegeLabel: string;
}

export function CollegeAiSettingsView({
  authMode = 'demo',
  collegeId,
  collegeLabel,
}: CollegeAiSettingsViewProps) {
  const [settings, setSettings] = useState<CollegeAiSettings>(() => defaultCollegeAiSettings(collegeId));
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    let active = true;
    loadTenantAiSettings(authMode, collegeId).then((loaded) => {
      if (active) setSettings(loaded);
    });
    return () => {
      active = false;
    };
  }, [authMode, collegeId]);

  const handleSave = async () => {
    try {
      const target = await persistTenantAiSettings(authMode, settings);
      setSavedMsg(
        target === 'firestore'
          ? `Saved permanently to Firestore for ${collegeLabel}.`
          : `Saved to isolated Sandbox storage for ${collegeLabel}.`
      );
      window.setTimeout(() => setSavedMsg(''), 3000);
    } catch (err) {
      setSavedMsg(err instanceof Error ? err.message : 'Unable to save settings.');
    }
  };

  const toggleRole = (roleId: typeof PORTAL_ROLES[number]['id']) => {
    const has = settings.allowedRoles.includes(roleId);
    const next = has
      ? settings.allowedRoles.filter((r) => r !== roleId)
      : [...settings.allowedRoles, roleId];
    setSettings({ ...settings, allowedRoles: next });
  };

  return (
    <div className="campus-card-glow p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-card)] pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-300">
            <Settings className="h-4 w-4" /> College-Level AI Settings
          </div>
          <h2 className="mt-1 text-xl font-extrabold text-[var(--text-primary)]">
            AI Policies, Quotas &amp; Permissions — {collegeLabel}
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Configure enabled AI features, languages, role permissions, voice consent, and retention rules strictly for your institution.
          </p>
        </div>
        <button onClick={handleSave} className="campus-btn-primary rounded-xl px-5 py-2 text-xs font-bold">
          Save College Settings
        </button>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> {savedMsg}
        </div>
      )}

      {/* Feature Toggles */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
        {(
          [
            { key: 'enableChatbot', label: 'Gemini Campus Chatbot' },
            { key: 'enableSearchGrounding', label: 'Google Search Grounding' },
            { key: 'enableMapsGrounding', label: 'Google Maps Grounding' },
            { key: 'enableVoiceLive', label: 'Gemini Live Voice' },
            { key: 'allowStudentVoice', label: 'Allow Student Voice Access' },
            { key: 'requireConsentBeforeVoice', label: 'Require Mic Consent Gate' },
          ] as { key: keyof CollegeAiSettings; label: string }[]
        ).map((item) => {
          const on = Boolean(settings[item.key]);
          return (
            <button
              key={item.key}
              onClick={() => setSettings({ ...settings, [item.key]: !on })}
              className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                on ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)] opacity-75'
              }`}
            >
              <span className="font-semibold text-white">{item.label}</span>
              <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${on ? 'bg-emerald-500 text-white' : 'bg-black/40 text-slate-400'}`}>
                {on ? 'ON' : 'OFF'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quotas, Language & Model */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 text-xs">
        <div>
          <label className="mb-1 block text-[var(--text-muted)]">Default Language</label>
          <select
            value={settings.defaultLanguage}
            onChange={(e) => setSettings({ ...settings, defaultLanguage: e.target.value as AiLanguage })}
            className="campus-input w-full px-3 py-2 text-xs"
          >
            <option value="en">English</option>
            <option value="te">తెలుగు (Telugu)</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[var(--text-muted)]">Preferred Model</label>
          <select
            value={settings.preferredModel}
            onChange={(e) => setSettings({ ...settings, preferredModel: e.target.value as AiModelId })}
            className="campus-input w-full px-3 py-2 text-xs"
          >
            <option value="gemini-helium">gemini-helium</option>
            <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[var(--text-muted)]">Daily Quota / Staff</label>
          <input
            type="number"
            min={5}
            value={settings.dailyQuotaPerUser}
            onChange={(e) => setSettings({ ...settings, dailyQuotaPerUser: Number(e.target.value) || 20 })}
            className="campus-input w-full px-3 py-2 font-mono-num text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-[var(--text-muted)]">Daily Limit / Student</label>
          <input
            type="number"
            min={1}
            value={settings.studentDailyLimit}
            onChange={(e) => setSettings({ ...settings, studentDailyLimit: Number(e.target.value) || 10 })}
            className="campus-input w-full px-3 py-2 font-mono-num text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-[var(--text-muted)]">Chat Retention (Days)</label>
          <input
            type="number"
            min={1}
            max={365}
            value={settings.retainChatHistoryDays}
            onChange={(e) => setSettings({ ...settings, retainChatHistoryDays: Number(e.target.value) || 30 })}
            className="campus-input w-full px-3 py-2 font-mono-num text-xs"
          />
        </div>
      </div>

      {/* Institutional Knowledge Base Notes */}
      <div className="space-y-1.5 text-xs">
        <label className="font-semibold text-[var(--text-primary)]">
          Approved College Knowledge Base Notes (Non-Confidential Public Guidance)
        </label>
        <textarea
          rows={3}
          value={settings.knowledgeBaseNotes}
          onChange={(e) => setSettings({ ...settings, knowledgeBaseNotes: e.target.value })}
          placeholder="Add approved public academic timings, office hours, library rules, or transport desk instructions..."
          className="campus-input w-full px-3.5 py-2 text-xs"
        />
      </div>

      {/* Role-Based AI Access */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
          <ShieldCheck className="h-4 w-4 text-emerald-400" /> Role-Based AI Access ({settings.allowedRoles.length} / {PORTAL_ROLES.length} roles)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PORTAL_ROLES.map((r) => {
            const allowed = settings.allowedRoles.includes(r.id);
            return (
              <button
                key={r.id}
                onClick={() => toggleRole(r.id)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  allowed
                    ? 'border-purple-400/50 bg-purple-500/20 text-purple-100'
                    : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]'
                }`}
              >
                {r.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
