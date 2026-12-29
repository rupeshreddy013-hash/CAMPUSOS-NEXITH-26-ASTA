import React, { useState } from 'react';
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  Tooltip,
} from 'recharts';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Cloud,
  CreditCard,
  Globe,
  GraduationCap,
  IndianRupee,
  LayoutDashboard,
  Layers,
  Lock,
  MessageSquare,
  Monitor,
  Play,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  X,
  Zap,
  Bell,
  FileText,
  BookOpen,
  Settings,
} from 'lucide-react';
import { AppTopRoute, CollegeSummary, PortalRole } from '../../types/campus';
import { CAMPUS_ASSETS } from '../../data/demoSeed';
import { PUBLIC_FAQS } from '../../data/fullCampusData';
import { NeonWaveBackground, ResilientImage } from '../shared/CampusBrand';

const ACADEMIC_PREVIEW_DATA = [
  { month: 'Jan', score: 62 },
  { month: 'Feb', score: 78 },
  { month: 'Mar', score: 71 },
  { month: 'Apr', score: 91 },
  { month: 'May', score: 85 },
  { month: 'Jun', score: 94 },
];

const WHY_CARDS = [
  {
    icon: Monitor,
    title: 'College Website',
    desc: 'Create a professional, branded 25-page website dynamically without modifying source code.',
  },
  {
    icon: Layers,
    title: 'Complete ERP',
    desc: 'Manage academics, attendance, exams, fees, library and core operations in one place.',
  },
  {
    icon: Users,
    title: 'Role-Based Portals',
    desc: 'Separate workspaces for management, faculty, students, parents, admins and staff.',
  },
  {
    icon: Sparkles,
    title: 'AI Assistant',
    desc: 'Role-aware guidance powered by Gemini with anonymized context and local offline fallback.',
  },
  {
    icon: BarChart3,
    title: 'Analytics & Reports',
    desc: 'Real-time academic attendance trends and institutional aggregate performance.',
  },
  {
    icon: Cloud,
    title: 'Secure & Scalable',
    desc: 'Multi-tenant cloud infrastructure with strict institutional data isolation and access control.',
  },
];

const FEATURE_CARDS = [
  {
    id: 'website',
    icon: Monitor,
    title: 'College Website Builder',
    desc: 'Create a professional, responsive and branded college website in minutes with customizable templates and Draft/Publish.',
    details: [
      '25 pre-wired pages served dynamically under /campus/{slug}',
      'Per-college colors, logo initials, messages & enabled page toggles',
      'Draft → Preview → Publish workflow separating public & private data',
    ],
  },
  {
    id: 'erp',
    icon: Layers,
    title: 'Complete ERP',
    desc: 'An all-in-one enterprise platform to manage academics, admissions, exams, finance, library, hostel and more.',
    details: [
      '15 dedicated role portals with shared layout and Ctrl+K search',
      'Deep core workflows alongside modular campus extensions',
      'Interactive CSV data import with column mapping & validation',
    ],
  },
  {
    id: 'students',
    icon: GraduationCap,
    title: 'Student Management',
    desc: 'Handle the complete student lifecycle — admissions, profiles, academic records, attendance and progress.',
    details: [
      'Invite-only onboarding preventing self-assigned privileged roles',
      'Online admission forms feed directly into College Admin review',
      'Strict student-to-student privacy isolation enforced by rules',
    ],
  },
  {
    id: 'faculty',
    icon: UserCheck,
    title: 'Faculty Management',
    desc: 'Manage faculty profiles, workloads, timetables, attendance marking, leaves and academic responsibilities.',
    details: [
      'Live attendance updates sync immediately to Student & Principal views',
      'Department-scoped records separated from other colleges',
      'Faculty leave, assignments, study materials & marks entry',
    ],
  },
  {
    id: 'attendance',
    icon: CalendarCheck,
    title: 'Attendance & Academics',
    desc: 'Track attendance, create timetables, manage courses, assignments, internal marks and overall academic flow.',
    details: [
      'Real-time Present / Late / Absent marking per class session',
      'Aggregate percentages update dashboards immediately',
      'Semester regulation setup inside the 12-Step Onboarding Wizard',
    ],
  },
  {
    id: 'finance',
    icon: CreditCard,
    title: 'Finance & Fees',
    desc: 'Manage fee structures, receipts, scholarships, expenses and reports securely with clear status tracking.',
    details: [
      'Confidential payroll & ledger records locked to institutional leadership',
      'Clear fee status tracking across Paid, Partial, and Pending',
      'Structured receipt workflows ready for institutional accounts',
    ],
  },
  {
    id: 'ai',
    icon: Bot,
    title: 'Campus AI Assistant',
    desc: 'An intelligent assistant for students, faculty and management — get answers, draft notices and study plans.',
    details: [
      'Server-side Express proxy with Firebase ID token verification',
      'PII stripped before calling Gemini Helium (store: false)',
      'Deterministic local fallback assistant when offline or quota-limited',
    ],
  },
  {
    id: 'analytics',
    icon: BarChart3,
    title: 'Analytics & Reports',
    desc: 'Real-time insights and data-driven summaries on academics, attendance, admissions and institutional growth.',
    details: [
      'Clean tabular-num KPI counters and smooth Recharts area graphs',
      'Platform Super Admin views aggregate operational metadata only',
      'Exportable CSV workflows for institutional reporting',
    ],
  },
  {
    id: 'security',
    icon: ShieldCheck,
    title: 'Security & Privacy',
    desc: 'Deny-by-default Firestore rules with role-based access, tenant isolation, audit logs and support access gates.',
    details: [
      'Normal Super Admins denied student, faculty, marks, payroll & finance data',
      'Time-limited, college-approved, revocable Support Access Requests',
      'Verified Emulator test suite covering all 12 security assertions',
    ],
  },
  {
    id: 'comms',
    icon: MessageSquare,
    title: 'Communication Hub',
    desc: 'Keep your campus connected with notices, announcements, messages, event alerts and parent communication.',
    details: [
      'Audience-targeted notice publishing (All / Faculty / Students / Parents)',
      'Unified Notifications, Messages & Calendar common screens',
      'Private grievance submission routing directly to College Leadership',
    ],
  },
];

interface PublicSiteProps {
  activeRoute: AppTopRoute;
  colleges: CollegeSummary[];
  onNavigate: (route: AppTopRoute, sub?: string) => void;
  onOpenCollegeSite: (slug: string) => void;
  onEnterDemoSandbox: (role?: PortalRole, collegeId?: string) => void;
}

export function PublicSite({
  activeRoute,
  colleges,
  onNavigate,
  onOpenCollegeSite,
  onEnterDemoSandbox,
}: PublicSiteProps) {
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState<(typeof FEATURE_CARDS)[0] | null>(null);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);

  return (
    <div className="relative flex-1 overflow-x-clip">
      {/* HOME PAGE — 100% matching uploaded Image 1 */}
      {activeRoute === 'home' && (
        <>
          <section className="relative overflow-hidden pb-14 pt-10 lg:pt-14">
            <NeonWaveBackground />
            <div className="relative z-10 mx-auto max-w-[1380px] px-5 lg:px-8">
              <div className="grid items-center gap-10 lg:grid-cols-12">
                {/* Hero Left */}
                <div className="lg:col-span-6">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#A855F7]/35 bg-[#11162B]/80 px-4 py-1.5 text-xs font-medium text-[#E9D5FF] backdrop-blur-md">
                    <Rocket className="h-3.5 w-3.5 text-[#D946EF]" />
                    <span>Digital Campus for Modern Colleges</span>
                  </div>

                  <h1 className="mt-5 text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl xl:text-[62px]">
                    <span className="campus-text-gradient block">CampusOS</span>
                    <span className="mt-1 block text-[var(--text-primary)]">
                      Your Complete Digital Campus
                    </span>
                  </h1>

                  <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                    Create your college website, manage academics, students, faculty, attendance,
                    exams, fees and more — all in one smart platform.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      onClick={() => onNavigate('wizard')}
                      className="campus-btn-primary inline-flex items-center gap-2.5 rounded-xl px-7 py-3.5 text-sm font-bold whitespace-nowrap"
                    >
                      Create Your Digital Campus <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setShowDemoModal(true)}
                      className="campus-btn-secondary inline-flex items-center gap-2.5 rounded-xl px-6 py-3.5 text-sm font-semibold whitespace-nowrap backdrop-blur-md"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[var(--text-primary)]/40">
                        <Play className="h-2.5 w-2.5 fill-current" />
                      </span>
                      Watch Demo (2 min)
                    </button>
                  </div>

                  <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-2">
                      <Zap className="h-4 w-4 text-[#A855F7]" /> Setup in Minutes
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#A855F7]" /> Secure &amp; Scalable
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <IndianRupee className="h-4 w-4 text-[#A855F7]" /> Affordable Digital Transformation
                    </span>
                  </div>
                </div>

                {/* Hero Right — Tilted Glowing Principal Portal Preview */}
                <div className="lg:col-span-6">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onEnterDemoSandbox('principal')}
                    onKeyDown={(e) => e.key === 'Enter' && onEnterDemoSandbox('principal')}
                    className="group relative cursor-pointer transition-transform duration-300 lg:[transform:perspective(1400px)_rotateY(-7deg)_rotateX(2deg)] hover:lg:[transform:perspective(1400px)_rotateY(-2deg)_rotateX(0deg)]"
                    aria-label="Open Principal Portal Demo Sandbox"
                  >
                    <div className="neon-frame-glow overflow-hidden rounded-[22px] border border-[#A855F7]/60 bg-[#0B1022]/95 text-slate-100">
                      <div className="grid grid-cols-12">
                        {/* Mini Sidebar */}
                        <div className="hidden sm:flex col-span-4 flex-col border-r border-white/10 bg-[#0d1226] p-3.5">
                          <div className="flex items-center gap-2 pb-4">
                            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#7C3AED] to-[#2563EB]">
                              <GraduationCap className="h-4 w-4 text-white" />
                            </div>
                            <div className="leading-none">
                              <div className="text-xs font-bold text-white">CampusOS</div>
                              <div className="mt-0.5 text-[9px] text-slate-400">SREC · Principal Portal</div>
                            </div>
                          </div>
                          {[
                            { icon: LayoutDashboard, label: 'Dashboard', active: true },
                            { icon: Users, label: 'Students' },
                            { icon: UserCheck, label: 'Faculty' },
                            { icon: BookOpen, label: 'Academics' },
                            { icon: CalendarCheck, label: 'Attendance' },
                            { icon: FileText, label: 'Examinations' },
                            { icon: IndianRupee, label: 'Finance' },
                            { icon: BarChart3, label: 'Reports' },
                            { icon: Settings, label: 'Settings' },
                          ].map((item) => (
                            <div
                              key={item.label}
                              className={`mb-1 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                                item.active
                                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white shadow'
                                  : 'text-slate-400'
                              }`}
                            >
                              <item.icon className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </div>
                          ))}
                        </div>

                        {/* Mini Main Area */}
                        <div className="col-span-12 sm:col-span-8 p-4">
                          <div className="mb-4 flex items-center justify-between gap-2">
                            <div className="flex flex-1 items-center gap-2 rounded-lg border border-white/10 bg-[#151b33] px-2.5 py-1.5 text-[11px] text-slate-400">
                              <Search className="h-3 w-3 shrink-0" />
                              <span className="truncate">Search students, reports...</span>
                              <span className="ml-auto hidden rounded bg-white/10 px-1.5 py-0.5 text-[9px] md:inline">
                                Ctrl+K
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <div className="relative rounded-lg bg-[#151b33] p-1.5">
                                <Bell className="h-3.5 w-3.5 text-slate-300" />
                                <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#D946EF] text-[8px] font-bold">
                                  3
                                </span>
                              </div>
                              <ResilientImage
                                src={CAMPUS_ASSETS.principalAvatar}
                                alt="Demo Principal Avatar"
                                className="h-7 w-7 rounded-full border border-[#A855F7]/60 object-cover"
                              />
                            </div>
                          </div>

                          <div className="flex items-end justify-between gap-2">
                            <div>
                              <h3 className="text-lg font-bold leading-tight text-white">
                                Welcome, <span className="text-[#C084FC]">Principal!</span>
                              </h3>
                              <p className="text-[11px] text-slate-400">
                                SREC Demo Campus · Fictional Preview Data
                              </p>
                            </div>
                            <span className="rounded-md border border-[#A855F7]/40 bg-[#7C3AED]/20 px-2 py-0.5 text-[10px] font-medium text-[#E9D5FF]">
                              Try Live →
                            </span>
                          </div>

                          <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {[
                              { label: 'Students', value: '50', note: 'Demo batch', color: '#A855F7' },
                              { label: 'Faculty', value: '10', note: 'Active demo', color: '#38BDF8' },
                              { label: 'Attendance', value: '91%', note: '+2% week', color: '#10B981' },
                              { label: 'Departments', value: '5', note: 'Active', color: '#C084FC' },
                            ].map((kpi) => (
                              <div
                                key={kpi.label}
                                className="rounded-xl border border-white/10 bg-[#141a31] p-2.5"
                              >
                                <div className="text-[10px] text-slate-400">{kpi.label}</div>
                                <div className="font-mono-num mt-1 text-lg font-bold text-white">
                                  {kpi.value}
                                </div>
                                <div className="mt-0.5 text-[9px]" style={{ color: kpi.color }}>
                                  {kpi.note}
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="mt-3 grid gap-2.5 sm:grid-cols-12">
                            <div className="sm:col-span-7 rounded-xl border border-white/10 bg-[#141a31] p-3">
                              <div className="mb-1 text-[11px] font-semibold text-slate-200">
                                Academic Overview
                              </div>
                              <div className="h-[106px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                  <AreaChart data={ACADEMIC_PREVIEW_DATA}>
                                    <defs>
                                      <linearGradient id="heroChartGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#A855F7" stopOpacity={0.65} />
                                        <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.02} />
                                      </linearGradient>
                                    </defs>
                                    <XAxis
                                      dataKey="month"
                                      stroke="#64748b"
                                      fontSize={9}
                                      tickLine={false}
                                      axisLine={false}
                                    />
                                    <Tooltip
                                      contentStyle={{
                                        background: '#080d1c',
                                        border: '1px solid rgba(168,85,247,0.4)',
                                        borderRadius: 8,
                                        fontSize: 11,
                                      }}
                                    />
                                    <Area
                                      type="monotone"
                                      dataKey="score"
                                      stroke="#C084FC"
                                      strokeWidth={2.5}
                                      fill="url(#heroChartGrad)"
                                    />
                                  </AreaChart>
                                </ResponsiveContainer>
                              </div>
                            </div>
                            <div className="sm:col-span-5 rounded-xl border border-white/10 bg-[#141a31] p-3">
                              <div className="mb-2 flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-slate-200">
                                  Upcoming Events
                                </span>
                                <span className="text-[9px] text-[#C084FC]">View All →</span>
                              </div>
                              <div className="space-y-2">
                                {[
                                  { title: 'Internal Exams', date: 'Oct 10 – Oct 18' },
                                  { title: 'Tech Fest 2026', date: 'Oct 24 – Oct 25' },
                                ].map((ev) => (
                                  <div
                                    key={ev.title}
                                    className="flex items-center gap-2 rounded-lg bg-[#1d2442] px-2.5 py-2"
                                  >
                                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#7C3AED]/30 text-[#C084FC]">
                                      <Calendar className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="truncate text-[11px] font-semibold text-white">
                                        {ev.title}
                                      </div>
                                      <div className="text-[9px] text-slate-400">{ev.date}</div>
                                    </div>
                                    <ChevronRight className="h-3 w-3 text-slate-500" />
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Stat Strip Bar */}
              <div className="campus-card-glow mt-12 grid grid-cols-2 divide-y divide-[var(--border-card)] md:grid-cols-4 md:divide-x md:divide-y-0">
                {[
                  { icon: Building2, value: '45,473+', label: 'Colleges in India' },
                  { icon: Users, value: '4.33 Crore+', label: 'Higher Education Enrolment' },
                  { icon: Layers, value: '15+', label: 'Integrated Role Portals' },
                  { icon: Rocket, value: '25 Pages', label: 'Auto-Generated College Site' },
                ].map((stat) => (
                  <div key={stat.label} className="flex items-center gap-3.5 px-6 py-5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#7C3AED]/20 text-[#C084FC]">
                      <stat.icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-mono-num text-xl font-bold text-[var(--text-primary)]">
                        {stat.value}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">{stat.label}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Why CampusOS? */}
          <section className="mx-auto max-w-[1380px] px-5 pb-14 pt-6 lg:px-8">
            <div className="mb-8 text-center">
              <div className="flex items-center justify-center gap-4">
                <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#A855F7]/70" />
                <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl text-[var(--text-primary)]">
                  Why <span className="campus-text-gradient">CampusOS?</span>
                </h2>
                <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#A855F7]/70" />
              </div>
              <p className="mt-2 text-sm text-[var(--text-muted)]">
                A single, intelligent platform to run your entire campus digitally.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {WHY_CARDS.map((card) => (
                <button
                  key={card.title}
                  onClick={() => onNavigate('features')}
                  className="campus-card-glow flex flex-col items-center p-5 text-center cursor-pointer"
                >
                  <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl bg-[#7C3AED]/20 text-[#C084FC]">
                    <card.icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{card.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                    {card.desc}
                  </p>
                </button>
              ))}
            </div>
          </section>

        </>
      )}

      {/* FEATURES PAGE — 100% matching uploaded Image 2 */}
      {activeRoute === 'features' && (
        <section className="relative overflow-hidden pb-16 pt-10 lg:pt-12">
          <NeonWaveBackground className="max-h-[430px]" />
          <div className="relative z-10 mx-auto max-w-[1380px] px-5 lg:px-8">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#A855F7]/35 bg-[#11162B]/80 px-4 py-1.5 text-xs font-medium text-[#E9D5FF]">
                  <Layers className="h-3.5 w-3.5 text-[#C084FC]" />
                  <span>Platform Features</span>
                </div>
                <h1 className="mt-5 text-balance text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl text-[var(--text-primary)]">
                  Powerful Features for a Complete{' '}
                  <span className="campus-text-gradient">Digital Campus</span>
                </h1>
                <p className="mt-4 max-w-xl text-base text-[var(--text-secondary)]">
                  Everything your college needs to operate, manage, engage and grow — all in one
                  secure, intelligent cloud platform.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-4">
                  <button
                    onClick={() => onNavigate('wizard')}
                    className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-7 py-3 text-sm font-bold"
                  >
                    Create Your Digital Campus <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setShowDemoModal(true)}
                    className="campus-btn-secondary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
                  >
                    <Play className="h-3.5 w-3.5" /> Watch Full Demo (5 min)
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="neon-frame-glow mx-auto max-w-[560px] overflow-hidden rounded-t-2xl border border-[#A855F7]/50 bg-[#0b1022] p-4 text-slate-100">
                  <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
                    <span className="text-sm font-bold text-white">Welcome to CampusOS</span>
                    <span className="text-[10px] text-[#C084FC]">Live ERP Preview</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { k: 'Students', v: '50' },
                      { k: 'Faculty', v: '10' },
                      { k: 'Attendance', v: '91%' },
                      { k: 'Portals', v: '15' },
                    ].map((m) => (
                      <div key={m.k} className="rounded-lg bg-[#161d38] p-2.5 text-center">
                        <div className="text-[9px] text-slate-400">{m.k}</div>
                        <div className="font-mono-num text-base font-bold text-white">{m.v}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 grid grid-cols-12 gap-2.5">
                    <div className="col-span-8 h-28 rounded-xl bg-[#161d38] p-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={ACADEMIC_PREVIEW_DATA}>
                          <Area type="monotone" dataKey="score" stroke="#A855F7" strokeWidth={2} fill="#7C3AED" fillOpacity={0.28} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="col-span-4 space-y-1.5 rounded-xl bg-[#161d38] p-2.5 text-[10px] text-slate-300">
                      <div className="font-semibold text-white">Quick Actions</div>
                      <div>✓ Mark Attendance</div>
                      <div>✓ Add Student</div>
                      <div>✓ Create Notice</div>
                      <div>✓ Publish Site</div>
                    </div>
                  </div>
                </div>
                <div className="mx-auto h-3 max-w-[620px] rounded-b-xl bg-gradient-to-r from-[#475569] via-[#94a3b8] to-[#475569]" />
              </div>
            </div>

            {/* 2×5 Feature Cards Grid */}
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {FEATURE_CARDS.map((card) => (
                <div key={card.id} className="campus-card-glow flex flex-col justify-between p-5">
                  <div>
                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#7C3AED]/20 text-[#C084FC]">
                      <card.icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-[15px] font-bold text-[var(--text-primary)]">{card.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                      {card.desc}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedFeature(card)}
                    className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#A855F7]/40 bg-[#7C3AED]/10 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[#7C3AED]/25 transition-colors"
                  >
                    Learn More <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Bottom CTA Banner */}
            <div className="campus-card-glow mt-10 flex flex-wrap items-center justify-between gap-4 p-6 lg:px-8">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7C3AED]/25 text-[#D946EF]">
                  <Rocket className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">
                    Ready to Transform Your Campus?
                  </h3>
                  <p className="text-sm text-[var(--text-muted)]">
                    Explore all features with a live demo sandbox or start your digital campus today.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => setShowDemoModal(true)}
                  className="campus-btn-secondary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
                >
                  <Play className="h-3.5 w-3.5" /> Book a Live Demo
                </button>
                <button
                  onClick={() => onNavigate('wizard')}
                  className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold"
                >
                  Create Your Campus <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SOLUTIONS PAGE */}
      {activeRoute === 'solutions' && (
        <section className="mx-auto max-w-[1380px] px-5 py-14 lg:px-8">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-extrabold sm:text-4xl text-[var(--text-primary)]">
              Multi-Tenant Solutions for <span className="campus-text-gradient">Every Institution</span>
            </h1>
            <p className="mt-3 text-base text-[var(--text-secondary)]">
              One shared CampusOS platform dynamically serves engineering colleges, management institutes, and universities with strict tenant separation.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {colleges
              .filter((c) => c.status === 'active')
              .map((c) => (
                <div key={c.collegeId} className="campus-card-glow flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-xl text-sm font-bold text-white"
                        style={{ backgroundColor: c.primaryColor }}
                      >
                        {c.slug.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-[var(--text-primary)]">{c.name}</h3>
                        <p className="text-xs text-[var(--text-muted)]">{c.type}</p>
                      </div>
                    </div>
                    <p className="mt-4 text-sm text-[var(--text-secondary)]">
                      Dedicated campus space with <span className="font-mono-num font-semibold">{c.studentCount.toLocaleString()}</span> students, <span className="font-mono-num font-semibold">{c.facultyCount.toLocaleString()}</span> faculty &amp; staff, and a live public website at <span className="font-mono-num text-[#C084FC]">/campus/{c.slug}</span>.
                    </p>
                  </div>
                  <div className="mt-5 flex gap-2.5">
                    <button
                      onClick={() => onOpenCollegeSite(c.slug)}
                      className="campus-btn-primary flex-1 rounded-xl py-2.5 text-xs font-semibold"
                    >
                      Open Website
                    </button>
                    <button
                      onClick={() => onEnterDemoSandbox('principal', c.collegeId)}
                      className="campus-btn-secondary flex-1 rounded-xl py-2.5 text-xs font-semibold"
                    >
                      Open ERP Portal
                    </button>
                  </div>
                </div>
              ))}
          </div>
          <div className="mt-12 campus-card p-6 lg:p-8">
            <h2 className="text-xl font-bold text-[var(--text-primary)]">How a New College Goes Live</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              End-to-end onboarding pipeline enforced by security rules (no self-activation allowed).
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { step: '01', title: 'Register', desc: 'Institution submits 12-step setup wizard (status: pending).' },
                { step: '02', title: 'Verify', desc: 'Representative details & official domain checked.' },
                { step: '03', title: 'Approve', desc: 'Super Admin activates college slug & tenant record.' },
                { step: '04', title: 'Generate Site', desc: '25-page branded website publishes to /campus/{slug}.' },
                { step: '05', title: 'Launch ERP', desc: 'Invite faculty & students across 15 isolated role portals.' },
              ].map((item) => (
                <div key={item.step} className="rounded-xl bg-[var(--bg-surface-elevated)] p-4">
                  <div className="font-mono-num text-xs font-extrabold text-[#C084FC]">STEP {item.step}</div>
                  <div className="mt-1 text-sm font-bold text-[var(--text-primary)]">{item.title}</div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* PRICING PAGE */}
      {activeRoute === 'pricing' && (
        <section className="mx-auto max-w-[1200px] px-5 py-14 lg:px-8">
          <div className="text-center">
            <h1 className="text-3xl font-extrabold sm:text-4xl text-[var(--text-primary)]">
              Affordable Plans for <span className="campus-text-gradient">Every Institution</span>
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-[var(--text-secondary)]">
              Flexible institutional subscription tiers designed for growing colleges, autonomous campuses, and university groups. Figures below are illustrative preview plans.
            </p>
            <div className="mt-6 inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
              <button
                onClick={() => setBillingCycle('monthly')}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${billingCycle === 'monthly' ? 'bg-[#7C3AED] text-white' : 'text-[var(--text-muted)]'}`}
              >
                Monthly
              </button>
              <button
                onClick={() => setBillingCycle('annual')}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${billingCycle === 'annual' ? 'bg-[#7C3AED] text-white' : 'text-[var(--text-muted)]'}`}
              >
                Annual (Save 20%)
              </button>
            </div>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                name: 'Starter Campus',
                audience: 'For emerging colleges launching online',
                price: billingCycle === 'annual' ? '₹2,499' : '₹3,125',
                period: 'per month (illustrative)',
                features: ['Dynamic 25-page branded website', 'Core Admin, Principal, Faculty & Student portals', 'Verified Google & Email sign-in', 'Attendance tracking & shortage calculator', 'Online admissions & notice boards'],
              },
              {
                name: 'Professional Suite',
                audience: 'For autonomous campuses & multi-dept groups',
                price: billingCycle === 'annual' ? '₹6,999' : '₹8,750',
                period: 'per month (illustrative)',
                highlighted: true,
                features: ['All 15 stakeholder portal workspaces', 'Website Draft / Preview / Publish workflow', 'Interactive CSV import & duplicate checks', 'Campus Intelligence & role-aware AI assistant', 'College Privacy Control Center'],
              },
              {
                name: 'Institution Enterprise',
                audience: 'For universities & multi-campus trusts',
                price: 'Custom',
                period: 'tailored institutional rollout',
                features: ['Multi-campus governance console', 'Custom institutional domain onboarding', 'Dedicated migration & training support', 'Custom ERP module integrations', 'SLA & scheduled cloud backup options'],
              },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`flex flex-col justify-between p-6 ${plan.highlighted ? 'campus-card-glow neon-frame-glow' : 'campus-card'}`}
              >
                <div>
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">{plan.name}</h3>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">{plan.audience}</p>
                  <div className="mt-5 font-mono-num text-3xl font-extrabold text-[var(--text-primary)]">
                    {plan.price}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">{plan.period}</div>
                  <ul className="mt-6 space-y-2.5 text-sm text-[var(--text-secondary)]">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  onClick={() => onNavigate('wizard')}
                  className={`mt-7 w-full rounded-xl py-2.5 text-sm font-semibold ${plan.highlighted ? 'campus-btn-primary' : 'campus-btn-secondary'}`}
                >
                  Select in Quick Launch
                </button>
              </div>
            ))}
          </div>
          <div className="campus-card mt-10 overflow-x-auto">
            <div className="border-b border-[var(--border-card)] p-5 text-sm font-bold text-[var(--text-primary)]">
              Plan Feature Comparison Matrix
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3">Capability</th>
                  <th className="px-5 py-3">Starter Campus</th>
                  <th className="px-5 py-3">Professional Suite</th>
                  <th className="px-5 py-3">Enterprise</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {[
                  ['25-Page Auto-Generated Website', 'Included', 'Included', 'Included'],
                  ['15 Role-Based ERP Portals', 'Core 4', 'All 15', 'All 15 + Custom'],
                  ['Validated CSV Student Import', 'Included', 'Included', 'Included'],
                  ['Multi-Tenant Privacy & Support Gates', 'Included', 'Included', 'Included'],
                  ['Campus Intelligence & AI Assistant', 'Standard', 'Full Suite', 'Custom Policy'],
                  ['Custom Domain & Gateway Integration', 'Optional', 'Optional', 'Included'],
                  ['Automated Cloud Backups', 'JSON Export', 'JSON Export', 'Scheduled SLA'],
                ].map(([cap, a, b, c]) => (
                  <tr key={cap}>
                    <td className="px-5 py-3 font-medium text-[var(--text-primary)]">{cap}</td>
                    <td className="px-5 py-3 text-[#10B981] font-semibold">{a}</td>
                    <td className="px-5 py-3 text-[var(--text-secondary)]">{b}</td>
                    <td className="px-5 py-3 text-[#C084FC]">{c}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* RESOURCES PAGE */}
      {activeRoute === 'resources' && (
        <section className="mx-auto max-w-[1200px] px-5 py-14 lg:px-8">
          <h1 className="text-3xl font-extrabold text-[var(--text-primary)]">
            Security, Privacy &amp; <span className="campus-text-gradient">Multi-Tenant Architecture</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-[var(--text-secondary)]">
            Technical transparency on what CampusOS Super Admins can and cannot access inside Firestore Security Rules, plus automated test specifications.
          </p>
          <div className="campus-card-glow mt-8 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-card)] text-xs text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Data Category</th>
                  <th className="px-5 py-3.5 font-semibold">CampusOS Super Admin</th>
                  <th className="px-5 py-3.5 font-semibold">College Admin / Principal</th>
                  <th className="px-5 py-3.5 font-semibold">Storage Zone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {[
                  ['College name, slug & verification status', 'Allowed', 'Allowed (own)', 'Zone B'],
                  ['Subscription plan & aggregate counts', 'Allowed', 'Allowed (own)', 'Zone B'],
                  ['Published public website content', 'Allowed', 'Edit via Draft/Publish', 'Zone A'],
                  ['Student & faculty personal records', 'Denied (gated)', 'Allowed (own)', 'Zone C'],
                  ['Individual attendance & admissions', 'Denied (gated)', 'Allowed (own)', 'Zone C'],
                  ['Marks, results, payroll & finance', 'Denied (gated)', 'Allowed (own)', 'Zone C'],
                  ['Parent contacts, messages & grievances', 'Denied (gated)', 'Allowed (own)', 'Zone C'],
                ].map(([cat, sa, ca, zone]) => (
                  <tr key={cat}>
                    <td className="px-5 py-3 font-medium text-[var(--text-primary)]">{cat}</td>
                    <td className="px-5 py-3">
                      <span className={sa.startsWith('Denied') ? 'font-semibold text-[#F59E0B]' : 'font-semibold text-[#10B981]'}>
                        {sa}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-[var(--text-secondary)]">{ca}</td>
                    <td className="px-5 py-3 font-mono-num text-xs text-[var(--text-muted)]">{zone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-[var(--text-muted)]">
            Disclosure: Firestore Security Rules govern client SDK traffic only. Production Firebase server/Admin IAM credentials bypass client rules and must be tightly restricted externally.
          </p>

          <div className="mt-10 space-y-3">
            <h2 className="text-xl font-bold text-[var(--text-primary)]">Frequently Asked Questions</h2>
            {PUBLIC_FAQS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={faq.q} className="campus-card overflow-hidden">
                  <button
                    onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-bold text-[var(--text-primary)]"
                  >
                    <span>{faq.q}</span>
                    <ChevronRight className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-90 text-[#C084FC]' : 'text-[var(--text-muted)]'}`} />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[var(--border-card)] px-5 py-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ABOUT PAGE */}
      {activeRoute === 'about' && (
        <section className="mx-auto max-w-[1100px] px-5 py-14 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h1 className="text-3xl font-extrabold sm:text-4xl text-[var(--text-primary)]">
                Built to Modernize <span className="campus-text-gradient">Higher Education</span>
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                CampusOS unites automatically generated institutional websites, multi-tenant ERP portals, and role-aware AI assistance inside one scalable cloud platform.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={() => onEnterDemoSandbox('principal')}
                  className="campus-btn-primary rounded-xl px-6 py-2.5 text-sm font-bold"
                >
                  Explore Live Demo
                </button>
                <button
                  onClick={() => onNavigate('wizard')}
                  className="campus-btn-secondary rounded-xl px-6 py-2.5 text-sm font-semibold"
                >
                  Register College
                </button>
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)]">
                <ResilientImage
                  src={CAMPUS_ASSETS.heroBanner}
                  alt="Modern university campus building"
                  className="h-72 w-full object-cover"
                  fallbackTitle="CampusOS Showcase Architecture"
                />
              </div>
            </div>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {[
              { title: 'Scalable Multi-Tenant Architecture', desc: 'Serve independent branded campuses on unified cloud infrastructure with strict tenant data isolation.' },
              { title: '100+ Screens Unified', desc: 'Smart Quick Launch & 12-Step Setup, 18 Super Admin screens, 15 Role Portals, and 25 generated college pages.' },
              { title: 'Privacy-First Governance', desc: 'Deny-by-default data rules, revocable 24-hour support access gates, and full audit trails.' },
            ].map((card) => (
              <div key={card.title} className="campus-card p-6">
                <h3 className="text-base font-bold text-[var(--text-primary)]">{card.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{card.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Demo Launcher Modal */}
      {showDemoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="campus-card-glow w-full max-w-xl p-6">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  CampusOS Interactive Walkthrough
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Jump directly into the isolated Demo Sandbox (fictional data — works offline too).
                </p>
              </div>
              <button
                onClick={() => setShowDemoModal(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                { role: 'principal' as PortalRole, title: 'Principal Portal', desc: 'Executive KPIs, approvals & analytics' },
                { role: 'admin' as PortalRole, title: 'College Admin', desc: 'Website Editor (Draft/Publish) & CSV' },
                { role: 'faculty' as PortalRole, title: 'Faculty Portal', desc: 'Mark live attendance & publish notices' },
                { role: 'student' as PortalRole, title: 'Student Portal', desc: 'Live attendance, results & AI tutor' },
              ].map((item) => (
                <button
                  key={item.role}
                  onClick={() => {
                    setShowDemoModal(false);
                    onEnterDemoSandbox(item.role);
                  }}
                  className="campus-card p-4 text-left hover:border-[#A855F7]"
                >
                  <div className="text-sm font-bold text-[var(--text-primary)]">{item.title}</div>
                  <div className="mt-1 text-xs text-[var(--text-muted)]">{item.desc}</div>
                </button>
              ))}
              <button
                onClick={() => {
                  setShowDemoModal(false);
                  onOpenCollegeSite('srec');
                }}
                className="campus-card p-4 text-left hover:border-[#2563EB]"
              >
                <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                  <Globe className="h-4 w-4 text-[#38BDF8]" /> Generated Site
                </div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">25 pages at /campus/srec</div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feature Detail Drawer Modal */}
      {selectedFeature && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="campus-card-glow w-full max-w-lg p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#7C3AED]/20 text-[#C084FC]">
                  <selectedFeature.icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">{selectedFeature.title}</h3>
              </div>
              <button
                onClick={() => setSelectedFeature(null)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-sm text-[var(--text-secondary)]">{selectedFeature.desc}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-secondary)]">
              {selectedFeature.details.map((d) => (
                <li key={d} className="flex items-start gap-2">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A855F7]" />
                  <span>{d}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                onClick={() => setSelectedFeature(null)}
                className="campus-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setSelectedFeature(null);
                  onEnterDemoSandbox('principal');
                }}
                className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Try in Demo Sandbox
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiet Footer */}
      <footer className="border-t border-[var(--border-card)] bg-[var(--bg-canvas)] py-8">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-4 px-5 text-xs text-[var(--text-muted)] lg:px-8">
          <span>© 2026 CampusOS · Intelligent Multi-Tenant Campus Platform</span>
          <div className="flex flex-wrap items-center gap-5">
            <button onClick={() => onNavigate('guided_demo')} className="hover:text-[var(--text-primary)]">
              Guided Demo
            </button>
            <button onClick={() => onNavigate('resources')} className="hover:text-[var(--text-primary)]">
              Security Docs
            </button>
            <button onClick={() => onNavigate('auth', 'find_college')} className="hover:text-[var(--text-primary)]">
              Find Your College
            </button>
            <button onClick={() => onNavigate('auth', 'accept_invite')} className="hover:text-[var(--text-primary)]">
              Accept Invitation
            </button>
            <button onClick={() => onNavigate('platform_admin_login')} className="hover:text-[var(--text-primary)]">
              Platform Admin Login
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
