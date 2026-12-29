import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  ExternalLink,
  Globe,
  Layers,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Terminal,
  TrendingUp,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';

export interface GuidedDemoStage {
  id: number;
  title: string;
  shortTitle: string;
  duration: string;
  mode: 'Live Firebase' | 'Isolated Sandbox' | 'Hybrid';
  summary: string;
  talkingPoints: string[];
  actionLabel: string;
  targetHint: string;
}

export const GUIDED_DEMO_STAGES: GuidedDemoStage[] = [
  {
    id: 1,
    title: 'Problem, Solution & CampusOS Innovation',
    shortTitle: 'Overview',
    duration: '0:40',
    mode: 'Hybrid',
    summary:
      'Higher-education colleges juggle fragmented ERPs, static websites, spreadsheets, and weak tenant isolation. CampusOS unifies multi-tenant portals, automated institutional websites, and role-scoped AI into one cloud platform.',
    talkingPoints: [
      'Single multi-tenant SaaS operating system serving 15 distinct institutional roles.',
      'Independent public websites generated automatically from structured college metadata.',
      'Zero-trust tenant separation enforced by Firestore Security Rules and verified server auth.',
    ],
    actionLabel: 'Open Platform Home',
    targetHint: 'Home & Architecture',
  },
  {
    id: 2,
    title: '6-Stage Quick Launch & 12-Step Advanced Onboarding',
    shortTitle: 'Onboarding',
    duration: '0:50',
    mode: 'Hybrid',
    summary:
      'Experience the Smart Campus Quick Launch wizard with autosaved drafts, duplicate detection, atomic unique URL slug validation, live website preview, and strict verification gates before submission.',
    talkingPoints: [
      'Users can switch between 6-stage Quick Launch and 12-step Advanced Setup without losing data.',
      'Real authenticated mode reserves /slugs/{slug} atomically inside a Firestore transaction.',
      'New registrations always enter pending approval — clients cannot self-activate.',
    ],
    actionLabel: 'Launch Registration Wizard',
    targetHint: 'Quick Launch Wizard',
  },
  {
    id: 3,
    title: 'Independent Branded College Website',
    shortTitle: 'Campus Site',
    duration: '0:45',
    mode: 'Isolated Sandbox',
    summary:
      'Every approved college receives an independent, responsive public website at /campus/{slug} with its own branding, theme colors, grouped dropdown menus, content, and Portal Login — free of CampusOS clutter.',
    talkingPoints: [
      'Direct URL navigation and browser refresh resolve published sites cleanly.',
      'Draft preview bars appear strictly for authorized college admins inside preview mode.',
      'Optional “Powered by CampusOS” footer badge is controlled by the college administrator.',
    ],
    actionLabel: 'Open /campus/srec',
    targetHint: 'Published Website',
  },
  {
    id: 4,
    title: 'Multi-Role Portal Suite Tour',
    shortTitle: 'Role Portals',
    duration: '0:45',
    mode: 'Isolated Sandbox',
    summary:
      'Switch smoothly across Principal, College Admin, Faculty, and Student workspaces inside the sandbox to inspect tailored navigation, operational metrics, and institutional controls.',
    talkingPoints: [
      '15 role portals share modular components governed by active role and tenant context.',
      'College Admins control website content, CSV bulk imports, and privacy/support approvals.',
      'Sandbox switches are strictly isolated and never write to production Firestore.',
    ],
    actionLabel: 'Open Principal Portal',
    targetHint: 'Principal Workspace',
  },
  {
    id: 5,
    title: 'Live Attendance Sync & Shortage Analytics',
    shortTitle: 'Attendance',
    duration: '0:50',
    mode: 'Hybrid',
    summary:
      'Mark session-aware attendance with deterministic record IDs and duplicate-entry protection. Watch attendance percentages and shortage alerts reflect immediately across Faculty and Student portals.',
    talkingPoints: [
      'Deterministic record IDs prevent duplicate marks for the same student, date, subject, and session.',
      'Attendance Shortage Calculator shows classes needed to reach 75% compliance.',
      'Authenticated faculty write to Firestore; sandbox mode updates in-memory state only.',
    ],
    actionLabel: 'Mark Attendance (Faculty)',
    targetHint: 'Faculty Attendance',
  },
  {
    id: 6,
    title: 'Role-Scoped Campus AI & Academic Intelligence',
    shortTitle: 'Campus AI',
    duration: '0:45',
    mode: 'Hybrid',
    summary:
      'Inspect the Campus Intelligence dashboard for department attendance risk bands, then test the role-scoped AI assistant backed by server-verified identity, PII redaction, and deterministic offline fallback.',
    talkingPoints: [
      'Backend /api/ai/chat validates Bearer tokens and strips confidential identifiers before prompting.',
      'If API quota is exhausted or offline, a deterministic local engine answers cleanly.',
      'Students never receive institution-wide confidential records or other students’ marks.',
    ],
    actionLabel: 'Open Campus Intelligence',
    targetHint: 'Intelligence & AI',
  },
  {
    id: 7,
    title: 'Multi-Tenant Security & Restricted Super Admin',
    shortTitle: 'Security',
    duration: '0:45',
    mode: 'Live Firebase',
    summary:
      'Verify that the CampusOS Super Admin sees only approved platform metadata (college names, status, usage, subscriptions) — never student PII, attendance, marks, payroll, or private grievances.',
    talkingPoints: [
      'Temporary Support Access requires explicit college-admin approval with expiring timestamps.',
      'Security enforcement lives inside deployed firestore.rules, not UI hiding alone.',
      'Local rules emulator tests require Java JDK 21+ and Node.js 20/22+ (documented transparently).',
    ],
    actionLabel: 'Open Security Center',
    targetHint: 'Super Admin Security',
  },
  {
    id: 8,
    title: 'Impact, Affordability, Scalability & Roadmap',
    shortTitle: 'Impact',
    duration: '0:40',
    mode: 'Hybrid',
    summary:
      'Review CampusOS’s zero-additional-cost prototype architecture, honest feature readiness matrix, verified test execution results, and phased production roadmap.',
    talkingPoints: [
      'Runs on Firebase Spark free plan + server-side Gemini proxy with zero mandatory paid billing.',
      'Clear distinction between live cloud operations, local workspace records, and optional integrations.',
      'Ready to scale multi-tenant colleges on the same unified schema and deployment pipeline.',
    ],
    actionLabel: 'View Impact & Matrix',
    targetHint: 'NEXITH ’26 Summary',
  },
];

interface CapabilityRow {
  area: string;
  status: 'Live Firebase' | 'Isolated Sandbox' | 'Deferred / Paid Service';
  detail: string;
}

const READINESS_MATRIX: CapabilityRow[] = [
  {
    area: 'Authentication & Session Verification',
    status: 'Live Firebase',
    detail: 'Email/Password & Google Sign-In via Firebase Auth, verified email checks, and server-side ID token verification on /api/ai/chat.',
  },
  {
    area: 'Atomic College Registration & Slug Reservation',
    status: 'Live Firebase',
    detail: 'Firestore runTransaction reserves /slugs/{slug}, creates pending /colleges/{id}, and logs an audit entry atomically.',
  },
  {
    area: 'Tenant Isolation & Restricted Super Admin Rules',
    status: 'Live Firebase',
    detail: 'Enforced in firestore.rules (no Super Admin access to PII, marks, payroll, grievances, or individual attendance).',
  },
  {
    area: 'Site Draft / Preview / Publish & Attendance Sync',
    status: 'Live Firebase',
    detail: 'Authenticated College Admins publish /campus/{slug}; Faculty mark attendance with deterministic IDs & parentUid read scope.',
  },
  {
    area: 'Pre-Seeded Multi-College Preview (15 Roles)',
    status: 'Isolated Sandbox',
    detail: 'Pre-populated SREC, Deccan, Kaveri, and Nalanda Horizon records stored locally for instant exploration.',
  },
  {
    area: 'CSV Import, Intelligence Charts & Shortage Calc',
    status: 'Isolated Sandbox',
    detail: 'Client-side CSV parsing, interactive column mapping, validation, duplicate detection, and Recharts analytics run locally.',
  },
  {
    area: 'Gemini AI Assistant with Offline Fallback',
    status: 'Live Firebase',
    detail: 'Server proxy verifies role/tenant and strips PII; falls back to deterministic local intelligence when quota or network is unavailable.',
  },
  {
    area: 'SMS OTP, Paid Cloud Storage & Razorpay Billing',
    status: 'Deferred / Paid Service',
    detail: 'UI previews only — excluded from live execution to preserve zero additional expenditure on the Firebase Spark free plan.',
  },
];

function modeBadgeClasses(mode: GuidedDemoStage['mode'] | CapabilityRow['status']) {
  if (mode === 'Live Firebase') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (mode === 'Isolated Sandbox') {
    return 'bg-blue-500/15 text-blue-300 border-blue-500/30';
  }
  if (mode === 'Deferred / Paid Service') {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  }
  return 'bg-purple-500/15 text-purple-200 border-purple-500/30';
}

interface GuidedDemoOverviewProps {
  active: boolean;
  currentStage: number;
  isOffline: boolean;
  onStartWalkthrough: (stageIndex?: number) => void;
  onExitDemo: () => void;
  onResetSandbox: () => void;
  onOpenRoute: (route: string) => void;
}

export const GuidedDemoOverview: React.FC<GuidedDemoOverviewProps> = ({
  active,
  currentStage,
  isOffline,
  onStartWalkthrough,
  onExitDemo,
  onResetSandbox,
  onOpenRoute,
}) => {
  return (
    <div className="min-h-screen bg-[#080D1C] text-slate-100 pb-28">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080D1C]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => onOpenRoute('home')}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to CampusOS
            </button>
            <span className="rounded-md border border-purple-400/30 bg-purple-500/15 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-purple-200 uppercase">
              NEXITH ’26 Guided Demo
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                isOffline
                  ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                  : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {isOffline ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />}
              {isOffline ? 'Offline Fallback Ready' : 'Online'}
            </span>
            {active && (
              <button
                onClick={onExitDemo}
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 transition"
              >
                Exit Bar
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-12 px-4 pt-10 sm:px-6">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-2xl border border-purple-500/25 bg-gradient-to-br from-[#131936] via-[#0F142B] to-[#0A0F22] p-6 sm:p-10 shadow-2xl shadow-purple-950/30">
          <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-purple-600/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl" />

          <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-5 lg:col-span-8">
              <div className="inline-flex items-center gap-2 rounded-md border border-fuchsia-400/30 bg-fuchsia-500/15 px-3 py-1 text-xs font-semibold text-fuchsia-200">
                <Sparkles className="h-3.5 w-3.5" />
                NEXITH ’26 Competition Walkthrough • ~6 Minutes
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                CampusOS Interactive Evaluation Guide
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                Walk through the complete multi-tenant platform in 8 structured stages — from atomic
                college onboarding and independent published websites to session-aware attendance
                sync, role-scoped AI, and restricted Super Admin security. Built with zero-cost
                Firebase Spark compatibility.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={() => onStartWalkthrough(active ? currentStage : 0)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-purple-900/40 hover:brightness-110 transition"
                >
                  <Play className="h-4 w-4" />
                  {active ? `Resume Stage ${currentStage + 1}` : 'Launch 8-Stage Walkthrough'}
                </button>
                <button
                  onClick={onResetSandbox}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 transition"
                >
                  <RotateCcw className="h-4 w-4" />
                  Refresh Records
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:col-span-4">
              {[
                { label: 'Guided Stages', value: '8', sub: '5–6 min total', icon: Layers },
                { label: 'Role Portals', value: '15', sub: 'Shared SaaS shell', icon: Users },
                { label: 'Extra Infra Cost', value: '₹0', sub: 'Firebase Spark plan', icon: TrendingUp },
                { label: 'Security Layers', value: '3', sub: 'Rules + Server + UI', icon: ShieldCheck },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-white/10 bg-[#080D1C]/70 p-4 backdrop-blur"
                  >
                    <Icon className="mb-2 h-4 w-4 text-purple-300" />
                    <div className="text-2xl font-bold text-white">{stat.value}</div>
                    <div className="text-xs font-medium text-slate-300">{stat.label}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{stat.sub}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 8-Stage Timeline */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white sm:text-2xl">8-Stage Walkthrough Timeline</h2>
              <p className="text-sm text-slate-400">
                Jump directly into any stage. Launching a stage opens the real screen alongside the
                collapsible walkthrough bar.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className={`rounded-md border px-2.5 py-1 font-medium ${modeBadgeClasses('Live Firebase')}`}>
                Live Firebase
              </span>
              <span className={`rounded-md border px-2.5 py-1 font-medium ${modeBadgeClasses('Isolated Sandbox')}`}>
                Isolated Sandbox
              </span>
              <span className={`rounded-md border px-2.5 py-1 font-medium ${modeBadgeClasses('Hybrid')}`}>
                Hybrid (Auth + Sandbox)
              </span>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {GUIDED_DEMO_STAGES.map((stage, idx) => {
              const isCurrent = active && idx === currentStage;
              return (
                <div
                  key={stage.id}
                  className={`flex flex-col justify-between rounded-xl border p-5 transition ${
                    isCurrent
                      ? 'border-purple-400/60 bg-purple-950/25 shadow-lg shadow-purple-950/40'
                      : 'border-white/10 bg-[#11162B]/80 hover:border-purple-500/35'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#7C3AED] to-[#2563EB] text-xs font-bold text-white">
                          {stage.id}
                        </span>
                        <div>
                          <h3 className="text-sm font-semibold text-white sm:text-base">{stage.title}</h3>
                          <div className="text-[11px] text-slate-400">Est. {stage.duration} • {stage.targetHint}</div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${modeBadgeClasses(
                          stage.mode
                        )}`}
                      >
                        {stage.mode}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">{stage.summary}</p>

                    <ul className="space-y-1.5 text-xs text-slate-400">
                      {stage.talkingPoints.map((pt) => (
                        <li key={pt} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-purple-400" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                    <span className="text-[11px] text-slate-500">Stage {stage.id} of {GUIDED_DEMO_STAGES.length}</span>
                    <button
                      onClick={() => onStartWalkthrough(idx)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-600/80 transition"
                    >
                      {stage.actionLabel}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Architecture Flow */}
        <section className="rounded-2xl border border-white/10 bg-[#11162B]/80 p-6 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-white">Architecture & Zero-Cost Enforcement Flow</h2>
            <p className="text-sm text-slate-400">
              How requests stay isolated, verifiable, and within the Firebase Spark free tier.
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            {[
              {
                icon: Globe,
                title: '1. Lazy React SPA',
                desc: 'Route-based code splitting serves public site, independent /campus/{slug} websites, wizard, and role portals cleanly.',
              },
              {
                icon: Building2,
                title: '2. Auth & Mode Guard',
                desc: 'Sandbox mode runs purely in memory. Real mode verifies Firebase Auth tokens and blocks privileged role spoofing.',
              },
              {
                icon: Database,
                title: '3. Firestore Rules',
                desc: 'Atomic /slugs/{slug} transactions, tenantId matching, parentUid read scope, and restricted Super Admin visibility.',
              },
              {
                icon: Cpu,
                title: '4. Server AI Proxy',
                desc: '/api/ai/chat verifies Bearer tokens, strips PII identifiers, invokes Gemini, and falls back deterministically offline.',
              },
            ].map((node) => {
              const Icon = node.icon;
              return (
                <div key={node.title} className="rounded-xl border border-white/10 bg-[#080D1C] p-4 space-y-2">
                  <Icon className="h-5 w-5 text-purple-300" />
                  <h3 className="text-sm font-semibold text-white">{node.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-400">{node.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Honesty Matrix */}
        <section className="rounded-2xl border border-white/10 bg-[#11162B]/80 overflow-hidden">
          <div className="border-b border-white/10 p-6">
            <h2 className="text-xl font-bold text-white">Live vs. Sandbox vs. Deferred Matrix</h2>
            <p className="text-sm text-slate-400">
              Transparent disclosure of what executes against live Firebase today, what runs in the
              isolated preview sandbox, and what requires paid external services.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#080D1C]/80 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-6 py-3">Capability</th>
                  <th className="px-6 py-3">Execution Mode</th>
                  <th className="px-6 py-3">Technical Truth</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {READINESS_MATRIX.map((row) => (
                  <tr key={row.area} className="hover:bg-white/[0.02]">
                    <td className="px-6 py-3.5 font-medium text-white whitespace-nowrap">{row.area}</td>
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      <span className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold ${modeBadgeClasses(row.status)}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-300 leading-relaxed">{row.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Local Verification & Emulator Notice */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#11162B]/80 p-6 space-y-3">
            <div className="flex items-center gap-2 text-purple-300">
              <Terminal className="h-5 w-5" />
              <h3 className="text-base font-bold text-white">Local Verification Commands</h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Verified container versions: Node.js v22.24.0, firebase-tools 15.39.0. Pure logic tests run
              directly without a JVM. Firestore Emulator rules tests require{' '}
              <span className="font-semibold text-white">Java JDK 21+</span> and{' '}
              <span className="font-semibold text-white">Node.js 20/22+</span>.
            </p>
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#080D1C] p-3.5 font-mono text-xs text-slate-200 overflow-x-auto">
              <div># Pure validation, CSV, slug & shortage unit tests</div>
              <div className="text-purple-300">npx tsx tests/campus-logic.test.ts</div>
              <div className="pt-2"># Firestore Security Rules Emulator (requires Java JDK 21+)</div>
              <div className="text-emerald-300">
                firebase emulators:exec --only firestore &quot;npx tsx tests/firestore.rules.test.ts&quot;
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-500/25 bg-amber-950/15 p-6 space-y-3">
            <div className="flex items-center gap-2 text-amber-300">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="text-base font-bold text-white">Transparent Environment Limitation</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Java JDK 21 is not pre-installed inside this cloud build container, so the local
              Firestore Emulator rules suite (<code className="text-amber-200">tests/firestore.rules.test.ts</code>)
              is marked <span className="font-semibold text-amber-200">Not Executed</span> here rather than
              reported as passed.
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Pure TypeScript domain tests, static linting, production Vite bundle splitting, and live
              <code className="text-slate-200"> firestore.rules</code> deployment are executed directly.
              Run the emulator command locally with Java JDK 21+ installed to verify every rule assertion.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};

interface GuidedDemoBarProps {
  active: boolean;
  stageIndex: number;
  isOffline: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSkipTo: (index: number) => void;
  onRestart: () => void;
  onExit: () => void;
  onResetSandbox: () => void;
  onJumpToStageScreen: (index: number) => void;
  onOpenOverview: () => void;
}

export const GuidedDemoBar: React.FC<GuidedDemoBarProps> = ({
  active,
  stageIndex,
  isOffline,
  onPrev,
  onNext,
  onSkipTo,
  onRestart,
  onExit,
  onResetSandbox,
  onJumpToStageScreen,
  onOpenOverview,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  if (!active) return null;

  const stage = GUIDED_DEMO_STAGES[stageIndex] ?? GUIDED_DEMO_STAGES[0];
  const progressPct = ((stageIndex + 1) / GUIDED_DEMO_STAGES.length) * 100;

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen may be restricted inside nested iframes — ignore gracefully.
    }
  };

  return (
    <div
      className="fixed right-3 bottom-3 left-3 z-50 mx-auto max-w-5xl rounded-2xl border border-purple-500/40 bg-[#0B1024]/95 text-slate-100 shadow-2xl shadow-purple-950/70 backdrop-blur-xl"
      role="region"
      aria-label="NEXITH ’26 Guided Demo Walkthrough Controls"
    >
      {/* Progress bar */}
      <div className="h-1 w-full overflow-hidden rounded-t-2xl bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#2563EB] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="shrink-0 rounded-md border border-fuchsia-400/35 bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-fuchsia-200 uppercase">
            NEXITH ’26
          </span>
          <span className="shrink-0 text-xs font-bold text-purple-300">
            {stage.id}/{GUIDED_DEMO_STAGES.length}
          </span>
          <span className="truncate text-xs font-semibold text-white sm:text-sm">{stage.title}</span>
          <span
            className={`hidden shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold sm:inline-flex ${modeBadgeClasses(
              stage.mode
            )}`}
          >
            {stage.mode}
          </span>
          {isOffline && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onOpenOverview}
            className="hidden rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 md:inline-flex"
            title="Open Guided Demo Overview"
          >
            Overview
          </button>
          <button
            onClick={() => onJumpToStageScreen(stageIndex)}
            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#2563EB] px-2.5 py-1 text-[11px] font-semibold text-white hover:brightness-110 transition"
          >
            {stage.actionLabel}
            <ExternalLink className="h-3 w-3" />
          </button>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg border border-white/10 bg-white/5 p-1 text-slate-300 hover:bg-white/10"
            title={collapsed ? 'Expand walkthrough bar' : 'Collapse walkthrough bar'}
            aria-label={collapsed ? 'Expand walkthrough bar' : 'Collapse walkthrough bar'}
          >
            {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            onClick={onExit}
            className="rounded-lg border border-white/10 bg-white/5 p-1 text-slate-300 hover:bg-rose-500/20 hover:text-rose-200"
            title="Exit Guided Demo"
            aria-label="Exit Guided Demo"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Expandable body */}
      {!collapsed && (
        <div className="space-y-3 border-t border-white/10 px-3 py-3 sm:px-4">
          <p className="text-xs leading-relaxed text-slate-300">{stage.summary}</p>

          {/* Stage quick-skip dots */}
          <div className="flex flex-wrap items-center gap-1.5">
            {GUIDED_DEMO_STAGES.map((item, idx) => (
              <button
                key={item.id}
                onClick={() => onSkipTo(idx)}
                className={`rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                  idx === stageIndex
                    ? 'bg-purple-600 text-white'
                    : idx < stageIndex
                      ? 'bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.id}. {item.shortTitle}
              </button>
            ))}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <button
                onClick={onPrev}
                disabled={stageIndex === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <button
                onClick={onNext}
                disabled={stageIndex >= GUIDED_DEMO_STAGES.length - 1}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => onSkipTo(Math.min(GUIDED_DEMO_STAGES.length - 1, stageIndex + 1))}
                disabled={stageIndex >= GUIDED_DEMO_STAGES.length - 1}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10 disabled:opacity-40"
              >
                <SkipForward className="h-3.5 w-3.5" />
                Skip
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={onRestart}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-white/10"
              >
                <RotateCcw className="h-3 w-3" />
                Restart Demo
              </button>
              <button
                onClick={onResetSandbox}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20"
              >
                Refresh Records
              </button>
              <button
                onClick={toggleFullscreen}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-white/10"
                title="Toggle fullscreen"
              >
                {isFullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
                {isFullscreen ? 'Exit Full' : 'Fullscreen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
