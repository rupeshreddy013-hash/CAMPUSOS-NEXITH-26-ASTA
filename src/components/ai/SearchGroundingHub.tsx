import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Clock,
  ExternalLink,
  Globe,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AiLanguage, AuthMode, GroundedSource, PortalRole } from '../../types/campus';
import { runGroundedSearch } from '../../lib/aiServices';

interface SearchGroundingHubProps {
  authMode: AuthMode;
  activeRole: PortalRole;
  collegeLabel: string;
}

const SEARCH_CATEGORIES = [
  'Scholarships',
  'Internships',
  'Placements',
  'Government Jobs',
  'Private Tech Jobs',
  'Government Schemes',
  'Competitive Exams',
  'Research Papers',
  'Funding & Grants',
  'Hackathons',
  'Conferences',
  'Workshops',
  'Faculty Development (FDP)',
  'Certifications',
  'Career Guidance',
  'Higher Education',
  'Startups & Incubation',
  'AICTE Updates',
  'UGC Updates',
  'NAAC Updates',
  'NBA Updates',
  'University Notifications',
  'Education News',
  'Library & Learning Resources',
];

export function SearchGroundingHub({
  authMode,
  activeRole,
  collegeLabel,
}: SearchGroundingHubProps) {
  const [category, setCategory] = useState('Scholarships');
  const [query, setQuery] = useState('Latest B.Tech scholarships in Andhra Pradesh and India 2026');
  const [location, setLocation] = useState('India / Andhra Pradesh');
  const [eligibility, setEligibility] = useState('B.Tech Engineering Students');
  const [deadlineWindow, setDeadlineWindow] = useState('Upcoming 90 days');
  const [language, setLanguage] = useState<AiLanguage>('en');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    reply: string;
    citations: GroundedSource[];
    verifiedAt: string;
    cached: boolean;
    model: string;
    latencyMs?: number;
  } | null>(null);

  const handleSearch = async (e?: React.FormEvent, preset?: { cat: string; q: string }) => {
    if (e) e.preventDefault();
    const targetCat = preset?.cat || category;
    const targetQ = (preset?.q || query).trim();
    if (!targetQ || loading) return;
    if (preset) {
      setCategory(preset.cat);
      setQuery(preset.q);
    }

    setError('');
    setLoading(true);
    try {
      const data = await runGroundedSearch({
        query: targetQ,
        category: targetCat,
        location,
        eligibility,
        deadlineWindow,
        language,
        authMode,
        role: activeRole,
      });
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to fetch grounded live web results right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="campus-card-glow p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400">
              <Globe className="h-4 w-4" /> Google Search Grounding Hub
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-[var(--text-primary)]">
              Live Verified Opportunities &amp; Regulatory Updates
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Powered by <code>gemini-helium</code> with live Google Search citations. Prioritizes official government, AICTE, UGC, NAAC, NBA, and university portals for {collegeLabel}.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Public Queries Only · No Private College Data Sent
          </span>
        </div>

        {/* Form */}
        <form onSubmit={(e) => void handleSearch(e)} className="mt-5 space-y-3">
          <div className="grid gap-3 md:grid-cols-12">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="campus-input md:col-span-3 px-3 py-2.5 text-xs"
              aria-label="Search category"
            >
              {SEARCH_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search scholarships, AICTE circulars, hackathons, FDPs, exams..."
              className="campus-input md:col-span-7 px-3.5 py-2.5 text-xs sm:text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="campus-btn-primary md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60"
            >
              <Search className="h-4 w-4" /> {loading ? 'Searching...' : 'Search Web'}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location (e.g. Tirupati / India)"
              className="campus-input px-3 py-2 text-xs"
            />
            <input
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value)}
              placeholder="Eligibility (e.g. B.Tech CSE / Faculty)"
              className="campus-input px-3 py-2 text-xs"
            />
            <input
              value={deadlineWindow}
              onChange={(e) => setDeadlineWindow(e.target.value)}
              placeholder="Deadline window"
              className="campus-input px-3 py-2 text-xs"
            />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as AiLanguage)}
              className="campus-input px-3 py-2 text-xs"
            >
              <option value="en">English</option>
              <option value="te">తెలుగు (Telugu)</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>
        </form>

        {/* Quick presets */}
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { cat: 'AICTE Updates', q: 'Latest AICTE official guidelines and circulars for engineering colleges 2026' },
            { cat: 'Hackathons', q: 'Upcoming national engineering hackathons in India with student registration' },
            { cat: 'Internships', q: 'AICTE internship portal and major tech summer internships India 2026' },
            { cat: 'NAAC Updates', q: 'Latest NAAC accreditation framework updates for autonomous colleges' },
            { cat: 'Faculty Development (FDP)', q: 'AICTE ATAL FDP programs for AI and engineering faculty' },
            { cat: 'Funding & Grants', q: 'SERB ANRF and DST research funding grants for Indian engineering faculty' },
          ].map((p) => (
            <button
              key={p.cat}
              onClick={() => void handleSearch(undefined, p)}
              disabled={loading}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-sky-400 hover:text-white"
            >
              {p.cat}
            </button>
          ))}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="font-bold">Live Search Grounding Unavailable</div>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="campus-card p-5 lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] pb-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#C084FC]">
                <Sparkles className="h-3.5 w-3.5" /> Grounded Summary ({result.model})
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono-num text-[var(--text-muted)]">
                <Clock className="h-3.5 w-3.5" />
                Verified: {new Date(result.verifiedAt).toLocaleString()}
                {result.cached && <span className="ml-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-300">Cached</span>}
              </span>
            </div>

            <div className="prose prose-invert prose-sm max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5 prose-table:text-xs prose-th:border prose-th:border-white/15 prose-th:px-2 prose-th:py-1 prose-td:border prose-td:border-white/10 prose-td:px-2 prose-td:py-1">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.reply}</ReactMarkdown>
            </div>
            <p className="pt-2 text-[10px] text-amber-300/90">
              Always re-verify exact dates, eligibility, and application links directly on the cited official websites below before submitting.
            </p>
          </div>

          <div className="campus-card p-5 lg:col-span-4 space-y-3">
            <h3 className="text-sm font-bold">Verified Web Sources ({result.citations.length})</h3>
            {result.citations.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No external citation URLs were returned for this query. Try broadening your search terms.
              </p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {result.citations.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-3 text-xs transition hover:border-sky-400/60"
                  >
                    <div className="flex items-start justify-between gap-2 font-semibold text-white">
                      <span className="line-clamp-2">{src.title}</span>
                      <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                    </div>
                    {src.domain && (
                      <div className="mt-1 font-mono-num text-[10px] text-sky-300">{src.domain}</div>
                    )}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
