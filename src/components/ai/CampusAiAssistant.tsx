import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  Download,
  Globe,
  Mic,
  Paperclip,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import {
  AiLanguage,
  AiModelId,
  AuthMode,
  CampusAiMessage,
  PortalRole,
} from '../../types/campus';
import {
  loadChatHistory,
  loadCollegeAiSettings,
  ROLE_SUGGESTED_PROMPTS,
  saveChatHistory,
  sendCampusAiChat,
} from '../../lib/aiServices';

interface CampusAiAssistantProps {
  authMode: AuthMode;
  activeRole: PortalRole;
  collegeId?: string;
  collegeLabel: string;
  department?: string;
  currentPage?: string;
  anonymizedMetrics: {
    studentCount: number;
    facultyCount: number;
    attendanceAvg: number;
    pendingApprovals: number;
    atRiskCount?: number;
  };
  onOpenSearchHub?: () => void;
  onOpenVoiceStudio?: () => void;
  compact?: boolean;
}

const LANG_LABELS: Record<AiLanguage, string> = {
  en: 'English',
  te: 'తెలుగు (Telugu)',
  hi: 'हिन्दी (Hindi)',
};

export function CampusAiAssistant({
  authMode,
  activeRole,
  collegeId = 'srec-demo',
  collegeLabel,
  department,
  currentPage,
  anonymizedMetrics,
  onOpenSearchHub,
  onOpenVoiceStudio,
  compact = false,
}: CampusAiAssistantProps) {
  const collegeSettings = loadCollegeAiSettings(collegeId);
  const [language, setLanguage] = useState<AiLanguage>(collegeSettings.defaultLanguage || 'en');
  const [model, setModel] = useState<AiModelId>(collegeSettings.preferredModel || 'gemini-helium');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentSummary, setAttachmentSummary] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CampusAiMessage[]>(() => {
    const saved = loadChatHistory(collegeId, activeRole);
    if (saved.length > 0) return saved;
    return [
      {
        id: 'welcome',
        role: 'assistant',
        text: `Welcome! I'm your centralized **CampusOS AI Assistant** scoped to **${activeRole.replace(/_/g, ' ')}** at **${collegeLabel}**.\n\n- **Verified College Context (non-PII):** ${anonymizedMetrics.studentCount} students · ${anonymizedMetrics.facultyCount} faculty · ${anonymizedMetrics.attendanceAvg}% avg attendance.\n- **Safety:** Personal identifiers are stripped before any live request, and **human confirmation** is always required before changing institutional records.`,
        source: 'local-fallback',
        dataTag: 'verified-college-data',
        timestamp: new Date().toISOString(),
      },
    ];
  });

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveChatHistory(collegeId, activeRole, messages);
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, collegeId, activeRole]);

  const prompts =
    ROLE_SUGGESTED_PROMPTS[activeRole] || ROLE_SUGGESTED_PROMPTS.student || [];

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentName(file.name);
    if (file.type.startsWith('text/') || file.name.endsWith('.csv') || file.name.endsWith('.md')) {
      const reader = new FileReader();
      reader.onload = () => {
        const snippet = String(reader.result || '').slice(0, 600);
        setAttachmentSummary(`Text file "${file.name}" (${file.size} bytes). Preview:\n${snippet}`);
      };
      reader.readAsText(file);
    } else {
      setAttachmentSummary(
        `Attached file "${file.name}" (type: ${file.type || 'unknown'}, ${Math.round(file.size / 1024)} KB). Note: Only filename/metadata is shared in zero-cost mode — summarize key text below if needed.`
      );
    }
  };

  const handleSend = async (customPrompt?: string) => {
    const text = (customPrompt ?? input).trim();
    if (!text || loading) return;
    if (!collegeSettings.enableChatbot) {
      setErrorMsg('Chatbot is currently disabled in College AI Settings.');
      return;
    }
    setErrorMsg('');
    const userMsg: CampusAiMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text,
      language,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await sendCampusAiChat({
        prompt: text,
        authMode,
        role: activeRole,
        model,
        language,
        tenantId: collegeId,
        collegeLabel,
        department,
        currentPage,
        knowledgeBaseNotes: collegeSettings.knowledgeBaseNotes,
        attachmentSummary: attachmentSummary || undefined,
        history: nextHistory
          .filter((m) => m.id !== 'welcome')
          .slice(-6)
          .map((m) => ({ role: m.role, text: m.text })),
        anonymizedMetrics,
      });

      const assistantMsg: CampusAiMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        source: res.source,
        model: res.model,
        language,
        dataTag: 'ai-suggestion',
        requiresHumanConfirmation: res.requiresHumanConfirmation,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      if (attachmentName) {
        setAttachmentName('');
        setAttachmentSummary('');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to reach AI assistant. Switched to offline notice.'
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `f_${Date.now()}`,
          role: 'assistant',
          text: `**Offline Local Summary (${activeRole.replace(/_/g, ' ')} — ${collegeLabel})**\n\nAggregate snapshot shows **${anonymizedMetrics.studentCount}** students, **${anonymizedMetrics.facultyCount}** faculty, and **${anonymizedMetrics.attendanceAvg}%** average attendance. Reconnect to reach live Gemini AI.`,
          source: 'local-fallback',
          dataTag: 'verified-college-data',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (msg: CampusAiMessage) => {
    void navigator.clipboard?.writeText(msg.text);
    setCopiedId(msg.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleExport = () => {
    const md = messages
      .map(
        (m) =>
          `### ${m.role === 'user' ? 'User' : 'CampusOS AI'} (${new Date(m.timestamp).toLocaleString()})\n\n${m.text}\n`
      )
      .join('\n---\n\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campusos-ai-${activeRole}-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFeedback = (id: string, vote: 'up' | 'down') => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, feedback: vote } : m)));
  };

  const handleClear = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: `Conversation cleared. Ready to assist **${activeRole.replace(/_/g, ' ')}** at **${collegeLabel}** with anonymized context only.`,
        source: 'local-fallback',
        dataTag: 'verified-college-data',
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  return (
    <div
      className={`campus-card-glow flex flex-col p-4 sm:p-5 ${
        compact ? 'h-[540px]' : 'min-h-[660px] h-[calc(100vh-140px)] max-h-[820px]'
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-card)] pb-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED]/30 to-[#2563EB]/30 text-[#C084FC]">
            <Bot className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-[var(--text-primary)]">
              CampusOS AI Assistant
            </h2>
            <p className="truncate text-[11px] text-[var(--text-muted)]">
              Role: <strong className="capitalize">{activeRole.replace(/_/g, ' ')}</strong> · {collegeLabel}
              {currentPage ? ` · ${currentPage}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenSearchHub && (
            <button
              onClick={onOpenSearchHub}
              className="campus-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
            >
              <Globe className="h-3.5 w-3.5 text-sky-400" /> Search Hub
            </button>
          )}
          {onOpenVoiceStudio && (
            <button
              onClick={onOpenVoiceStudio}
              className="campus-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
            >
              <Mic className="h-3.5 w-3.5 text-emerald-400" /> Live Voice
            </button>
          )}
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as AiLanguage)}
            className="campus-input rounded-lg px-2 py-1 text-[11px]"
            aria-label="Response language"
          >
            {(['en', 'te', 'hi'] as AiLanguage[]).map((l) => (
              <option key={l} value={l}>
                {LANG_LABELS[l]}
              </option>
            ))}
          </select>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value as AiModelId)}
            className="campus-input rounded-lg px-2 py-1 text-[11px]"
            aria-label="AI Model"
          >
            <option value="gemini-helium">gemini-helium (General)</option>
            <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast)</option>
          </select>
          <button
            onClick={handleExport}
            className="rounded-lg border border-[var(--border-card)] p-1.5 text-[var(--text-muted)] hover:text-white"
            title="Download conversation Markdown"
            aria-label="Download chat"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={handleClear}
            className="rounded-lg border border-[var(--border-card)] p-1.5 text-[var(--text-muted)] hover:text-rose-300"
            title="Clear history"
            aria-label="Clear chat"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Paid Model / Privacy Transparency Strip */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5 text-[10px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" /> PII Stripped · Zero Confidential Leakage · Human Confirmation Gate
        </span>
        <span className="text-[var(--text-muted)]">
          Zero-cost default: <code>gemini-helium</code> / <code>flash-lite</code> (paid tiers like <code>gemini-4-carbon</code> / <code>gemini-4-neon</code> are optional).
        </span>
      </div>

      {/* Error Notice */}
      {errorMsg && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} aria-label="Dismiss error">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Messages */}
      <div className="my-3 flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
              m.role === 'user'
                ? 'ml-auto bg-gradient-to-r from-[#7C3AED] to-[#4F46E5] text-white'
                : 'bg-[var(--bg-surface-elevated)] border border-[var(--border-card)] text-[var(--text-primary)]'
            }`}
          >
            {m.role === 'assistant' && (
              <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[10px] font-semibold">
                <span className="inline-flex items-center gap-1 text-[#C084FC]">
                  <Sparkles className="h-3 w-3" />
                  {m.source === 'gemini-live' ? `Live Gemini (${m.model})` : 'Local Deterministic Assistant'}
                </span>
                <span
                  className={
                    m.dataTag === 'verified-college-data'
                      ? 'text-emerald-400'
                      : 'text-sky-300'
                  }
                >
                  {m.dataTag === 'verified-college-data' ? 'Verified Aggregate Data' : 'AI Suggestion'}
                </span>
              </div>
            )}

            <div className="prose prose-invert prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5 prose-table:text-xs prose-th:border prose-th:border-white/15 prose-th:px-2 prose-th:py-1 prose-td:border prose-td:border-white/10 prose-td:px-2 prose-td:py-1">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown>
            </div>

            {m.requiresHumanConfirmation && (
              <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong>Human Confirmation Required:</strong> The assistant does not modify attendance, marks, fees, approvals, or user roles automatically. Apply changes manually in the authorized module after review.
                </span>
              </div>
            )}

            {m.role === 'assistant' && (
              <div className="mt-2 flex items-center justify-end gap-1.5 border-t border-white/5 pt-1.5 text-[10px] text-[var(--text-muted)]">
                <button
                  onClick={() => handleCopy(m)}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-white/10 hover:text-white"
                  title="Copy response"
                >
                  {copiedId === m.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedId === m.id ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={() => handleFeedback(m.id, 'up')}
                  className={`rounded p-1 hover:bg-white/10 ${m.feedback === 'up' ? 'text-emerald-400' : ''}`}
                  aria-label="Helpful"
                >
                  <ThumbsUp className="h-3 w-3" />
                </button>
                <button
                  onClick={() => handleFeedback(m.id, 'down')}
                  className={`rounded p-1 hover:bg-white/10 ${m.feedback === 'down' ? 'text-rose-400' : ''}`}
                  aria-label="Not helpful"
                >
                  <ThumbsDown className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="max-w-xs rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] px-4 py-3 text-xs text-[var(--text-muted)]">
            Generating role-scoped response with anonymized context...
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Role-Specific Suggested Prompts */}
      <div className="mb-2.5 flex flex-wrap gap-1.5">
        {prompts.map((chip) => (
          <button
            key={chip}
            onClick={() => void handleSend(chip)}
            disabled={loading}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[#A855F7] hover:text-white disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Attachment Indicator */}
      {attachmentName && (
        <div className="mb-2 flex items-center justify-between rounded-lg border border-purple-500/35 bg-purple-500/10 px-3 py-1.5 text-[11px] text-purple-200">
          <span className="truncate">Attached: {attachmentName}</span>
          <button
            onClick={() => {
              setAttachmentName('');
              setAttachmentSummary('');
            }}
            aria-label="Remove attachment"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="flex items-center gap-2"
      >
        <label
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] hover:border-[#A855F7] hover:text-white"
          title="Attach text/CSV/document metadata (no private PII)"
        >
          <Paperclip className="h-4 w-4" />
          <input type="file" onChange={handleFileAttach} className="hidden" accept=".txt,.csv,.md,.pdf,.png,.jpg,.jpeg" />
        </label>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about analytics, notices, study plans, compliance (never paste passwords or student PII)..."
          className="campus-input flex-1 px-4 py-2.5 text-xs sm:text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold disabled:opacity-60"
        >
          <Send className="h-4 w-4" /> <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
