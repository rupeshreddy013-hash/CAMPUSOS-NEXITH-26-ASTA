import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Globe,
  GraduationCap,
  Home,
  Image as ImageIcon,
  Info,
  Mail,
  MapPin,
  Menu,
  MessageSquareWarning,
  Mic,
  Phone,
  Save,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  AdmissionRecord,
  CollegeSiteConfig,
  FacultyRecord,
  GrievanceRecord,
} from '../../types/campus';
import { CAMPUS_ASSETS } from '../../data/demoSeed';
import {
  SREC_DISCLOSURES,
  SREC_FACILITIES,
  SREC_GALLERY,
  SREC_HIGHLIGHTS,
  SREC_IDEA_LAB_DOMAINS,
  SREC_LEADERSHIP,
  SREC_LIBRARY_STATS,
  SREC_PLACEMENTS_2025,
  SREC_PLACEMENTS_2026,
  SREC_PROFILE,
  SREC_PROGRAMS,
  SREC_REAL_ASSETS,
  SREC_RECRUITER_LOGOS,
} from '../../data/srecRealData';
import {
  CAMPUS_FACILITIES,
  DIGITAL_RESOURCES,
  INITIAL_ALUMNI,
  INITIAL_BOOKS,
  INITIAL_HOSTEL_ROOMS,
  INITIAL_PLACEMENT_DRIVES,
  INITIAL_TRANSPORT_ROUTES,
  MANDATORY_DISCLOSURES,
  RESEARCH_PAPERS,
  WEEKLY_MESS_MENU,
} from '../../data/fullCampusData';
import { ResilientImage } from '../shared/CampusBrand';
import { CampusMapsModule } from '../maps/CampusMapsModule';
import { GeminiLiveVoice } from '../ai/GeminiLiveVoice';
import { PreviewReviewToolbar } from './PreviewReviewToolbar';
import { buildDefaultThemeFromSite, buildSiteThemeStyle } from '../../lib/brandTheme';
import { prepareSandboxedPreviewHtml } from '../../lib/previewHtml';

interface GeneratedCollegeWebsiteProps {
  site: CollegeSiteConfig;
  allPublishedSlugs?: { slug: string; name: string; color: string }[];
  faculty: FacultyRecord[];
  isDraftPreview?: boolean;
  onBackToPlatform: () => void;
  onSwitchSlug?: (slug: string) => void;
  onOpenPortalLogin: () => void;
  onSubmitAdmission: (app: Omit<AdmissionRecord, 'applicationId' | 'createdAt' | 'status'>) => void;
  onSubmitGrievance: (g: Omit<GrievanceRecord, 'grievanceId' | 'createdAt' | 'status'>) => void;
  onBackToEditor?: () => void;
  onSaveDraft?: () => void;
  onPublishSite?: () => void;
  onUpdateDraftSite?: (updated: CollegeSiteConfig) => void;
  onReverifySources?: () => Promise<void>;
  reverifying?: boolean;
}

interface NavGroup {
  label: string;
  items: { id: string; label: string }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'About',
    items: [
      { id: 'about', label: 'About the College' },
      { id: 'vision', label: 'Vision & Mission' },
      { id: 'chairman', label: "Chairman's Message" },
      { id: 'principal', label: "Principal's Message" },
      { id: 'accreditation', label: 'Accreditations' },
      { id: 'disclosures', label: 'Mandatory Disclosures' },
    ],
  },
  {
    label: 'Academics',
    items: [
      { id: 'departments', label: 'Departments' },
      { id: 'courses', label: 'Courses & Programs' },
      { id: 'faculty', label: 'Faculty Directory' },
      { id: 'research', label: 'Research & Innovation' },
    ],
  },
  {
    label: 'Admissions',
    items: [
      { id: 'admissions', label: 'Admissions Overview' },
      { id: 'apply', label: 'Online Application' },
    ],
  },
  {
    label: 'Campus Life',
    items: [
      { id: 'facilities', label: 'Facilities & Labs' },
      { id: 'library', label: 'Central Library' },
      { id: 'hostel', label: 'Hostels & Dining' },
      { id: 'transport', label: 'Transport & Routes' },
      { id: 'events', label: 'Events & News' },
      { id: 'gallery', label: 'Gallery' },
    ],
  },
  {
    label: 'Outcomes',
    items: [
      { id: 'placements', label: 'Placements' },
      { id: 'alumni', label: 'Alumni Network' },
    ],
  },
  {
    label: 'Contact',
    items: [
      { id: 'contact', label: 'Contact & Location' },
      { id: 'grievance', label: 'Grievance & Feedback' },
    ],
  },
];

export function GeneratedCollegeWebsite({
  site,
  faculty,
  isDraftPreview = false,
  onBackToPlatform,
  onOpenPortalLogin,
  onSubmitAdmission,
  onSubmitGrievance,
  onBackToEditor,
  onSaveDraft,
  onPublishSite,
  onUpdateDraftSite,
  onReverifySources,
  reverifying = false,
}: GeneratedCollegeWebsiteProps) {
  const [page, setPage] = useState<string>('home');
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [selectedDeptId, setSelectedDeptId] = useState<string>(site.departments[0]?.id || '');

  // Admission form state
  const [appName, setAppName] = useState('');
  const [appEmail, setAppEmail] = useState('');
  const [appPhone, setAppPhone] = useState('');
  const [appProgram, setAppProgram] = useState(site.departments[0]?.name || 'Computer Science');
  const [appScore, setAppScore] = useState('');
  const [appSaved, setAppSaved] = useState(false);

  // Grievance form state
  const [grvCategory, setGrvCategory] = useState('Academics');
  const [grvSubject, setGrvSubject] = useState('');
  const [grvDesc, setGrvDesc] = useState('');
  const [grvSaved, setGrvSaved] = useState(false);

  // Search filters
  const [bookQuery, setBookQuery] = useState('');
  const [researchQuery, setResearchQuery] = useState('');
  const [placementYear, setPlacementYear] = useState<'2026' | '2025'>('2026');
  const [showVoiceReceptionist, setShowVoiceReceptionist] = useState(false);
  const [viewMode, setViewMode] = useState<'native' | 'imported-html'>(() =>
    site.importedBundle?.sanitizedHtmlPreview ? 'imported-html' : 'native'
  );
  const [galleryCategory, setGalleryCategory] = useState<string>('all');

  const isSrec = site.slug === 'srec' || site.collegeId === 'srec-demo';
  const activeBrandTheme = useMemo(() => buildDefaultThemeFromSite(site), [site]);
  const siteThemeStyle = useMemo(() => buildSiteThemeStyle(activeBrandTheme), [activeBrandTheme]);
  const approvedPhotos = useMemo(
    () => (site.discoveredPhotos || []).filter((p) => p.approved && p.category !== 'logo'),
    [site.discoveredPhotos]
  );
  const galleryCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of approvedPhotos) {
      counts.set(p.category, (counts.get(p.category) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [approvedPhotos]);
  const filteredGalleryPhotos = useMemo(
    () => (galleryCategory === 'all' ? approvedPhotos : approvedPhotos.filter((p) => p.category === galleryCategory)),
    [approvedPhotos, galleryCategory]
  );
  const hasImportedHtml = Boolean(site.importedBundle?.sanitizedHtmlPreview);
  const customLayout = !isSrec ? site.customLayout : undefined;
  const densityGapClass =
    customLayout?.visualDensity === 'airy'
      ? 'space-y-11 py-10'
      : customLayout?.visualDensity === 'compact'
        ? 'space-y-5 py-6'
        : 'space-y-8 py-8';
  const cardVariantClass =
    customLayout?.cardStyle === 'bordered'
      ? 'rounded-2xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)]'
      : customLayout?.cardStyle === 'editorial-flat'
        ? 'rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)]/70'
        : 'campus-card';
  const formatCategoryLabel = (cat: string) =>
    cat
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  const heroImage = isSrec
    ? SREC_REAL_ASSETS.heroBuilding
    : site.heroImage || approvedPhotos[0]?.url || CAMPUS_ASSETS.heroBanner;
  const heroAltSources = useMemo(
    () => (isSrec ? [] : approvedPhotos.map((p) => p.url)),
    [isSrec, approvedPhotos]
  );

  const enabledSet = useMemo(
    () => new Set(site.enabledPages.length > 0 ? site.enabledPages : ['home']),
    [site.enabledPages]
  );

  const filteredGroups = useMemo(
    () =>
      NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((item) => enabledSet.has(item.id)),
      })).filter((g) => g.items.length > 0),
    [enabledSet]
  );

  const activeDept = site.departments.find((d) => d.id === selectedDeptId) || site.departments[0];

  const navigatePage = (id: string) => {
    setPage(id);
    setOpenMenu(null);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdmissionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appName.trim() || !appEmail.trim()) return;
    onSubmitAdmission({
      collegeId: site.collegeId,
      applicantName: appName.trim(),
      email: appEmail.trim(),
      phone: appPhone.trim(),
      program: appProgram,
      score: appScore.trim() || 'Pending',
    });
    setAppSaved(true);
    setAppName('');
    setAppEmail('');
    setAppPhone('');
    setAppScore('');
  };

  const handleGrievanceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!grvSubject.trim() || !grvDesc.trim()) return;
    onSubmitGrievance({
      collegeId: site.collegeId,
      submittedByName: 'Website Visitor',
      category: grvCategory,
      subject: grvSubject.trim(),
      description: grvDesc.trim(),
    });
    setGrvSaved(true);
    setGrvSubject('');
    setGrvDesc('');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#060914]">
      {/* Compact Administrator Review Toolbar — Shown EXCLUSIVELY in Private Preview Mode */}
      {isDraftPreview && (
        <PreviewReviewToolbar
          site={site}
          viewport={previewViewport}
          onChangeViewport={setPreviewViewport}
          onUpdateSite={(updated) => onUpdateDraftSite?.(updated)}
          onSaveDraft={() => onSaveDraft?.()}
          onPublish={() => onPublishSite?.()}
          onBackToEditor={onBackToEditor}
          onNavigateSection={(pageId) => navigatePage(pageId)}
          onReverifySources={onReverifySources}
          reverifying={reverifying}
        />
      )}

      <div
        className={`mx-auto flex min-h-screen w-full flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-all ${
          isDraftPreview && previewViewport === 'mobile'
            ? 'my-4 max-w-[390px] overflow-hidden rounded-3xl border border-white/15 shadow-2xl'
            : ''
        }`}
        style={siteThemeStyle}
      >
        {/* Standalone Branded College Navigation Bar */}
        <header
          className={`sticky ${isDraftPreview ? 'top-[48px]' : 'top-0'} z-40 border-b border-[var(--border-card)] bg-[var(--bg-surface)]/95 backdrop-blur-md`}
          style={{ borderTop: `3px solid ${activeBrandTheme.primaryColor}` }}
        >
          <div className="mx-auto flex h-[72px] max-w-[1320px] items-center justify-between gap-4 px-5 lg:px-8">
            <button
              onClick={() => navigatePage('home')}
              className="flex items-center gap-3 text-left"
            >
              {isSrec ? (
                <div className="shrink-0 rounded-xl bg-white/95 px-2.5 py-1.5 shadow-lg">
                  <ResilientImage
                    src={SREC_REAL_ASSETS.logo}
                    alt="Sree Rama Engineering College Official Logo"
                    className="h-8 w-auto object-contain sm:h-9"
                    fallbackTitle="SREC"
                  />
                </div>
              ) : site.logoUrl ? (
                <div className="shrink-0 rounded-xl bg-white/95 p-1 shadow-md">
                  <ResilientImage
                    src={site.logoUrl}
                    alt={`${site.name} Official Logo`}
                    proxyFallback={true}
                    className="h-8 w-8 object-contain sm:h-9 sm:w-9"
                    fallbackTitle={site.logoInitials}
                  />
                </div>
              ) : (
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white shadow-lg"
                  style={{ backgroundColor: activeBrandTheme.primaryColor }}
                >
                  {site.logoInitials}
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold leading-tight text-[var(--text-primary)] sm:text-base">
                  {site.name}
                </div>
                <div className="truncate text-[11px] text-[var(--text-muted)]">
                  {isSrec ? `Est. ${SREC_PROFILE.established} · EAPCET Code: ${SREC_PROFILE.counsellingCode} · Tirupati` : site.affiliation}
                </div>
              </div>
            </button>

          {/* Desktop Grouped Dropdown Navigation */}
          <nav className="hidden items-center gap-1 lg:flex">
            <button
              onClick={() => navigatePage('home')}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                page === 'home' ? 'text-white' : 'text-[var(--text-secondary)] hover:bg-white/5'
              }`}
              style={page === 'home' ? { backgroundColor: site.primaryColor } : undefined}
            >
              Home
            </button>

            {filteredGroups.map((group) => {
              const isActive = group.items.some((i) => i.id === page);
              return (
                <div
                  key={group.label}
                  className="relative"
                  onMouseEnter={() => setOpenMenu(group.label)}
                  onMouseLeave={() => setOpenMenu(null)}
                >
                  <button
                    onClick={() => setOpenMenu(openMenu === group.label ? null : group.label)}
                    className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]'
                    }`}
                    style={isActive ? { backgroundColor: site.primaryColor } : undefined}
                  >
                    {group.label}
                    <ChevronDown className="h-3.5 w-3.5 opacity-75" />
                  </button>
                  {openMenu === group.label && (
                    <div className="absolute left-0 top-full pt-2">
                      <div className="min-w-[210px] rounded-xl border border-[var(--border-subtle)] bg-[#0f162d] p-1.5 shadow-2xl">
                        {group.items.map((item) => (
                          <button
                            key={item.id}
                            onClick={() => navigatePage(item.id)}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                              page === item.id
                                ? 'font-bold text-white'
                                : 'text-slate-300 hover:bg-white/10 hover:text-white'
                            }`}
                            style={page === item.id ? { backgroundColor: site.primaryColor } : undefined}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenPortalLogin}
              className="hidden rounded-xl px-4 py-2 text-xs font-bold text-white shadow-md transition-opacity hover:opacity-90 sm:inline-flex"
              style={{ backgroundColor: site.primaryColor }}
            >
              CampusOS Login
            </button>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg border border-[var(--border-card)] p-2 text-[var(--text-secondary)] lg:hidden"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileOpen && (
          <div className="max-h-[75vh] overflow-y-auto border-t border-[var(--border-card)] bg-[var(--bg-surface)] px-5 py-4 lg:hidden">
            <button
              onClick={() => navigatePage('home')}
              className="mb-2 block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-white/5"
            >
              Home
            </button>
            {filteredGroups.map((g) => (
              <div key={g.label} className="mb-3">
                <div className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {g.label}
                </div>
                {g.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => navigatePage(item.id)}
                    className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${
                      page === item.id ? 'font-bold text-white' : 'text-[var(--text-secondary)] hover:bg-white/5'
                    }`}
                    style={page === item.id ? { backgroundColor: site.primaryColor } : undefined}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ))}
            <button
              onClick={() => {
                setMobileOpen(false);
                onOpenPortalLogin();
              }}
              className="mt-2 w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white"
              style={{ backgroundColor: site.primaryColor }}
            >
              CampusOS Login
            </button>
          </div>
        )}
      </header>

      {/* Main Content Area — Full-Width Clean Institutional Layout */}
      <main className={`mx-auto w-full max-w-[1320px] flex-1 px-5 lg:px-8 ${densityGapClass}`}>
        {hasImportedHtml && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3 text-xs">
            <div className="flex items-center gap-2 text-[var(--text-secondary)]">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>
                Custom built website active (<strong className="text-[var(--text-primary)]">{site.importedBundle?.fileName}</strong>). Rendered inside a strict script-free sandbox.
              </span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl bg-[var(--bg-surface-elevated)] p-1">
              <button
                onClick={() => setViewMode('imported-html')}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  viewMode === 'imported-html' ? 'text-white' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
                style={viewMode === 'imported-html' ? { backgroundColor: site.primaryColor } : undefined}
              >
                Custom Website View
              </button>
              <button
                onClick={() => setViewMode('native')}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  viewMode === 'native' ? 'text-white' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
                style={viewMode === 'native' ? { backgroundColor: site.primaryColor } : undefined}
              >
                CampusOS Portal Pages
              </button>
            </div>
          </div>
        )}

        {hasImportedHtml && viewMode === 'imported-html' ? (
          <section className="space-y-3">
            {site.importedBundle && (site.importedBundle.blockedItems.length > 0 || site.importedBundle.warnings.length > 0) && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <strong className="font-bold">Sanitizer Notice:</strong>{' '}
                {site.importedBundle.blockedItems.length > 0 && `Blocked ${site.importedBundle.blockedItems.join(', ')}. `}
                {site.importedBundle.warnings.join(' · ')}
              </div>
            )}
            <iframe
              title="Imported Website Preview"
              sandbox=""
              referrerPolicy="no-referrer"
              srcDoc={prepareSandboxedPreviewHtml(site.importedBundle?.sanitizedHtmlPreview || '', false)}
              className="h-[82vh] w-full rounded-2xl border border-[var(--border-card)] bg-white"
            />
          </section>
        ) : (
        <>
        {page === 'home' && (
          <>
            {isDraftPreview && customLayout && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-4 py-2 text-[11px] text-[var(--text-muted)]">
                <span>
                  Layout: <strong className="text-[var(--text-primary)]">{customLayout.layoutName}</strong> ·{' '}
                  {customLayout.generatorLabel === 'ai-studio-import'
                    ? 'Imported Bundle'
                    : 'Direct CampusOS Layout Composer (Gemini)'}
                  {' · '}Hero: <span className="capitalize">{customLayout.heroStyle.replace(/-/g, ' ')}</span>
                  {' · '}Cards: <span className="capitalize">{customLayout.cardStyle}</span>
                </span>
                <span className="truncate max-w-md">{customLayout.designRationale}</span>
              </div>
            )}

            {/* Hero Composition — Supports 4 distinct variants for Max Mode custom layouts */}
            {!isSrec && customLayout?.heroStyle === 'editorial-split' ? (
              <section className={`${cardVariantClass} overflow-hidden`}>
                <div className="grid gap-0 lg:grid-cols-12">
                  <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-6">
                    <div
                      className="inline-block w-fit rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white"
                      style={{ backgroundColor: site.primaryColor }}
                    >
                      {customLayout.headlineTag || site.location || 'Official Institution'}
                    </div>
                    <h1 className="mt-4 text-3xl font-extrabold leading-tight text-[var(--text-primary)] sm:text-5xl">
                      {site.name}
                    </h1>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">{site.tagline}</p>
                    <p className="mt-2 text-xs text-[var(--text-muted)]">{site.affiliation}</p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <button
                        onClick={() => navigatePage('apply')}
                        className="rounded-xl px-6 py-3 text-xs font-bold text-white shadow-lg transition-opacity hover:opacity-90 sm:text-sm"
                        style={{ backgroundColor: site.primaryColor }}
                      >
                        Apply for Admissions →
                      </button>
                      <button
                        onClick={() => navigatePage('departments')}
                        className="rounded-xl border border-[var(--border-subtle)] px-6 py-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-white/5 sm:text-sm"
                      >
                        Explore Programs
                      </button>
                    </div>
                  </div>
                  <div className="relative min-h-[280px] lg:col-span-6">
                    <ResilientImage
                      src={heroImage}
                      alt={`${site.name} Campus`}
                      proxyFallback={true}
                      altSources={heroAltSources}
                      className="h-full w-full object-cover"
                      fallbackTitle={site.name}
                    />
                  </div>
                </div>
              </section>
            ) : !isSrec && customLayout?.heroStyle === 'stats-showcase' ? (
              <section className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <div className="relative">
                  <ResilientImage
                    src={heroImage}
                    alt={`${site.name} Campus`}
                    proxyFallback={true}
                    altSources={heroAltSources}
                    className="h-72 w-full object-cover sm:h-96"
                    fallbackTitle={site.name}
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#080d1c]/70 p-6 text-center backdrop-blur-[1px]">
                    <div
                      className="rounded-md px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white"
                      style={{ backgroundColor: site.primaryColor }}
                    >
                      {customLayout.headlineTag || site.affiliation}
                    </div>
                    <h1 className="mt-3 max-w-3xl text-3xl font-extrabold leading-tight text-white sm:text-5xl">
                      {site.name}
                    </h1>
                    <p className="mt-3 max-w-2xl text-sm text-slate-200 sm:text-base">{site.tagline}</p>
                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                      <button
                        onClick={() => navigatePage('apply')}
                        className="rounded-xl px-6 py-3 text-xs font-bold text-white shadow-lg transition-opacity hover:opacity-90 sm:text-sm"
                        style={{ backgroundColor: site.primaryColor }}
                      >
                        Apply for Admissions →
                      </button>
                      <button
                        onClick={() => navigatePage('departments')}
                        className="rounded-xl border border-white/25 bg-black/40 px-6 py-3 text-xs font-semibold text-white hover:bg-black/60 sm:text-sm"
                      >
                        Academic Programs
                      </button>
                    </div>
                  </div>
                </div>
                {(customLayout.verifiedStats?.length > 0 || site.departments.length > 0) && (
                  <div className="grid divide-y divide-[var(--border-card)] border-t border-[var(--border-card)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                    {(customLayout.verifiedStats?.length > 0
                      ? customLayout.verifiedStats.slice(0, 4)
                      : [
                          { label: 'Departments', value: String(site.departments.length) },
                          { label: 'Official Photos', value: String(approvedPhotos.length) },
                          { label: 'Facilities', value: String(site.facilitiesSummary?.length || 0) },
                          { label: 'Events', value: String(site.events.length) },
                        ]
                    ).map((s) => (
                      <div key={s.label} className="p-5 text-center">
                        <div className="font-mono-num text-2xl font-extrabold" style={{ color: activeBrandTheme.primaryColor }}>
                          {s.value}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--text-muted)]">{s.label}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : !isSrec && customLayout?.heroStyle === 'asymmetric-campus' ? (
              <section className="grid gap-4 lg:grid-cols-12">
                <div className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] lg:col-span-8">
                  <ResilientImage
                    src={heroImage}
                    alt={`${site.name} Campus`}
                    proxyFallback={true}
                    altSources={heroAltSources}
                    className="h-80 w-full object-cover sm:h-[420px]"
                    fallbackTitle={site.name}
                  />
                  <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#080d1c]/95 via-[#080d1c]/50 to-transparent p-6 sm:p-9">
                    <div
                      className="inline-block w-fit rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white"
                      style={{ backgroundColor: site.primaryColor }}
                    >
                      {customLayout.headlineTag || site.location || 'Official Campus'}
                    </div>
                    <h1 className="mt-3 text-3xl font-extrabold leading-tight text-white sm:text-4xl">{site.name}</h1>
                    <p className="mt-2 max-w-xl text-sm text-slate-200">{site.tagline}</p>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <button
                        onClick={() => navigatePage('apply')}
                        className="rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-lg"
                        style={{ backgroundColor: site.primaryColor }}
                      >
                        Apply Now →
                      </button>
                      <button
                        onClick={() => navigatePage('gallery')}
                        className="rounded-xl border border-white/25 bg-black/40 px-5 py-2.5 text-xs font-semibold text-white"
                      >
                        Campus Gallery ({approvedPhotos.length})
                      </button>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 lg:col-span-4 lg:grid-cols-1">
                  {(approvedPhotos.slice(1, 3).length > 0 ? approvedPhotos.slice(1, 3) : []).map((photo) => (
                    <div key={photo.id} className="relative h-40 overflow-hidden rounded-2xl border border-[var(--border-card)] lg:h-[202px]">
                      <ResilientImage
                        src={photo.url}
                        alt={photo.alt}
                        proxyFallback={true}
                        className="h-full w-full object-cover"
                        fallbackTitle={photo.alt}
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 text-[11px] font-semibold text-white">
                        {formatCategoryLabel(photo.category)}
                      </div>
                    </div>
                  ))}
                  {approvedPhotos.slice(1, 3).length === 0 && (
                    <div className={`${cardVariantClass} flex flex-col justify-center p-6 lg:col-span-1`}>
                      <div className="text-xs font-bold uppercase tracking-wider" style={{ color: activeBrandTheme.primaryColor }}>
                        Affiliation
                      </div>
                      <div className="mt-2 text-sm font-bold text-[var(--text-primary)]">{site.affiliation}</div>
                      <div className="mt-1 text-xs text-[var(--text-muted)]">{site.location}</div>
                    </div>
                  )}
                </div>
              </section>
            ) : (
            <section className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)]">
              <ResilientImage
                src={heroImage}
                alt={`${site.name} Campus`}
                proxyFallback={!isSrec}
                altSources={heroAltSources}
                className="h-80 w-full object-cover sm:h-[440px]"
                fallbackTitle={site.name}
              />
              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#080d1c]/95 via-[#080d1c]/55 to-transparent p-6 sm:p-10">
                <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
                  <div className="max-w-2xl">
                    <div
                      className="inline-block rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white"
                      style={{ backgroundColor: site.primaryColor }}
                    >
                      {isSrec
                        ? `Est. ${SREC_PROFILE.established} · Rami Reddy Nagar, Tirupati · Code: ${SREC_PROFILE.counsellingCode}`
                        : customLayout?.headlineTag || site.location || 'Official Institutional Website'}
                    </div>
                    <h1 className="mt-3 text-3xl font-extrabold leading-tight text-white sm:text-5xl">
                      {site.name}
                    </h1>
                    <p className="mt-3 text-sm text-slate-200 sm:text-base">{site.tagline}</p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <button
                        onClick={() => navigatePage('apply')}
                        className="rounded-xl px-6 py-3 text-xs font-bold text-white shadow-lg transition-opacity hover:opacity-90 sm:text-sm"
                        style={{ backgroundColor: site.primaryColor }}
                      >
                        Apply for Admissions →
                      </button>
                      <button
                        onClick={() => navigatePage('departments')}
                        className="rounded-xl border border-white/25 bg-black/40 px-6 py-3 text-xs font-semibold text-white backdrop-blur-md hover:bg-black/60 sm:text-sm"
                      >
                        Explore Programs
                      </button>
                      {isSrec && (
                        <a
                          href={SREC_PROFILE.website}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/40 px-5 py-3 text-xs font-semibold text-white backdrop-blur-md hover:bg-black/60 sm:text-sm"
                        >
                          <Globe className="h-3.5 w-3.5" /> Official Portal
                        </a>
                      )}
                    </div>
                  </div>
                  {isSrec && (
                    <div className="flex flex-wrap items-center gap-2.5">
                      {[
                        { src: SREC_REAL_ASSETS.naacLogo, alt: 'NAAC Accredited A Grade' },
                        { src: SREC_REAL_ASSETS.nbaLogo, alt: 'NBA Accredited Programs' },
                        { src: SREC_REAL_ASSETS.autonomousLogo, alt: 'UGC Autonomous' },
                      ].map((badge) => (
                        <div key={badge.alt} className="rounded-xl bg-white/95 p-2 shadow-xl" title={badge.alt}>
                          <ResilientImage src={badge.src} alt={badge.alt} className="h-10 w-auto object-contain sm:h-12" fallbackTitle={badge.alt} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
            )}

            {/* Dynamic Verified Section Ordering for non-SREC Max Mode layouts */}
            {!isSrec && customLayout ? (
              <div className="space-y-8">
                {(customLayout.sectionOrder?.length > 0
                  ? customLayout.sectionOrder
                  : (['stats', 'about', 'departments', 'facilities', 'placements', 'gallery', 'events'] as const)
                ).map((secKey) => {
                  if (secKey === 'stats' && customLayout.heroStyle !== 'stats-showcase') {
                    const stats =
                      customLayout.verifiedStats?.length > 0
                        ? customLayout.verifiedStats
                        : [
                            { label: 'Academic Departments', value: String(site.departments.length) },
                            { label: 'Verified Photos', value: String(approvedPhotos.length) },
                            { label: 'Facilities Listed', value: String(site.facilitiesSummary?.length || 0) },
                            { label: 'Campus Events', value: String(site.events.length) },
                          ];
                    return (
                      <section key={secKey} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {stats.map((st) => (
                          <div key={st.label} className={`${cardVariantClass} p-5`}>
                            <div className="font-mono-num text-2xl font-extrabold" style={{ color: activeBrandTheme.primaryColor }}>
                              {st.value}
                            </div>
                            <div className="mt-1 text-xs text-[var(--text-muted)]">{st.label}</div>
                          </div>
                        ))}
                      </section>
                    );
                  }
                  if (secKey === 'about') {
                    return (
                      <section key={secKey} className="grid gap-6 md:grid-cols-2">
                        <div className={`${cardVariantClass} flex flex-col justify-between p-7`}>
                          <div>
                            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">About {site.name}</h2>
                            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">{site.aboutText}</p>
                            {site.visionText && (
                              <p className="mt-3 rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                                <strong className="text-[var(--text-primary)]">Vision:</strong> {site.visionText}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => navigatePage('about')}
                            className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold"
                            style={{ color: activeBrandTheme.primaryColor }}
                          >
                            Read Institutional Profile <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className={`${cardVariantClass} p-7`}>
                          <h2 className="text-lg font-extrabold text-[var(--text-primary)]">Leadership Message</h2>
                          <div className="mt-3 text-xs font-bold uppercase tracking-wider" style={{ color: activeBrandTheme.primaryColor }}>
                            {site.principalName || 'Principal'}
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                            {site.principalMessage || 'Leadership message can be reviewed and updated inside the preview toolbar.'}
                          </p>
                        </div>
                      </section>
                    );
                  }
                  if (secKey === 'departments' && site.departments.length > 0) {
                    return (
                      <section key={secKey} className="space-y-4">
                        <div className="flex items-end justify-between gap-2">
                          <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">Academic Departments</h2>
                          <button onClick={() => navigatePage('departments')} className="text-xs font-bold" style={{ color: activeBrandTheme.primaryColor }}>
                            View All ({site.departments.length}) →
                          </button>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {site.departments.slice(0, 6).map((d) => (
                            <div key={d.id} className={`${cardVariantClass} p-5`}>
                              <span
                                className="inline-block rounded-md px-2 py-0.5 font-mono-num text-[11px] font-bold text-white"
                                style={{ backgroundColor: site.primaryColor }}
                              >
                                {d.code}
                              </span>
                              <h3 className="mt-2.5 text-sm font-bold text-[var(--text-primary)]">{d.name}</h3>
                              <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">{d.summary}</p>
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  }
                  if (secKey === 'facilities' && site.facilitiesSummary && site.facilitiesSummary.length > 0) {
                    return (
                      <section key={secKey} className="space-y-4">
                        <div className="flex items-end justify-between gap-2">
                          <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">Campus Facilities &amp; Labs</h2>
                          <button onClick={() => navigatePage('facilities')} className="text-xs font-bold" style={{ color: activeBrandTheme.primaryColor }}>
                            All Facilities →
                          </button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {site.facilitiesSummary.slice(0, 6).map((item, idx) => (
                            <div key={`${item}_${idx}`} className={`${cardVariantClass} p-4 text-xs font-semibold text-[var(--text-primary)]`}>
                              {item}
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  }
                  if (secKey === 'placements' && (site.placementsSummary || (site.placementsHighlights && site.placementsHighlights.length > 0))) {
                    return (
                      <section key={secKey} className={`${cardVariantClass} space-y-3 p-6`}>
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="flex items-center gap-2 text-xl font-extrabold text-[var(--text-primary)]">
                            <Briefcase className="h-5 w-5" style={{ color: activeBrandTheme.primaryColor }} /> Training &amp; Placements
                          </h2>
                          <button onClick={() => navigatePage('placements')} className="text-xs font-bold" style={{ color: activeBrandTheme.primaryColor }}>
                            Placement Details →
                          </button>
                        </div>
                        {site.placementsSummary && (
                          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{site.placementsSummary}</p>
                        )}
                      </section>
                    );
                  }
                  if (secKey === 'research' && site.researchHighlights && site.researchHighlights.length > 0) {
                    return (
                      <section key={secKey} className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">Research &amp; Innovation</h2>
                          <button onClick={() => navigatePage('research')} className="text-xs font-bold" style={{ color: activeBrandTheme.primaryColor }}>
                            Explore Research →
                          </button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {site.researchHighlights.slice(0, 6).map((r, i) => (
                            <div key={`${r}_${i}`} className={`${cardVariantClass} p-4 text-xs text-[var(--text-secondary)]`}>
                              {r}
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  }
                  if (secKey === 'gallery' && approvedPhotos.length > 0) {
                    return (
                      <section key={secKey} className="space-y-4">
                        <div className="flex items-end justify-between gap-2">
                          <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">Official Campus Gallery</h2>
                          <button onClick={() => navigatePage('gallery')} className="text-xs font-bold" style={{ color: activeBrandTheme.primaryColor }}>
                            View All {approvedPhotos.length} Photos →
                          </button>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {approvedPhotos.slice(0, 6).map((item) => (
                            <div key={item.id} className={`${cardVariantClass} overflow-hidden`}>
                              <ResilientImage
                                src={item.url}
                                alt={item.alt}
                                proxyFallback={true}
                                className="h-44 w-full object-cover"
                                fallbackTitle={item.alt}
                              />
                              <div className="p-3">
                                <div className="text-xs font-bold text-[var(--text-primary)]">{formatCategoryLabel(item.category)}</div>
                                <div className="truncate text-[11px] text-[var(--text-muted)]">{item.alt}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  }
                  if (secKey === 'events' && site.events.length > 0) {
                    return (
                      <section key={secKey} className={`${cardVariantClass} p-6`}>
                        <h2 className="text-lg font-extrabold text-[var(--text-primary)]">Recent Events &amp; Announcements</h2>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          {site.events.slice(0, 4).map((ev) => (
                            <div key={ev.id} className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5">
                              <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-primary)]">
                                <span>{ev.title}</span>
                                <span className="font-mono-num shrink-0" style={{ color: activeBrandTheme.primaryColor }}>{ev.date}</span>
                              </div>
                              <p className="mt-1 text-xs text-[var(--text-muted)]">{ev.location} · {ev.description}</p>
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  }
                  return null;
                })}
              </div>
            ) : (
            <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(isSrec
                ? [
                    { icon: Building2, label: 'B.Tech / M.Tech / MBA Intake', val: '1,137' },
                    { icon: Award, label: 'Campus Area (Green)', val: '35 Acres' },
                    { icon: BookOpen, label: 'Central Library Volumes', val: SREC_LIBRARY_STATS.volumes },
                    { icon: GraduationCap, label: '2026 Batch Offers', val: '134' },
                  ]
                : [
                    { icon: Building2, label: 'Academic Departments', val: site.departments.length },
                    { icon: ImageIcon, label: 'Verified Photos', val: approvedPhotos.length },
                    { icon: Calendar, label: 'Campus Events', val: site.events.length },
                    { icon: Building2, label: 'Facilities Listed', val: site.facilitiesSummary?.length || 0 },
                  ]
              ).map((stat) => (
                <div key={stat.label} className="campus-card flex items-center gap-3.5 p-5">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${site.primaryColor}28`, color: site.primaryColor }}
                  >
                    <stat.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-mono-num text-2xl font-extrabold text-[var(--text-primary)]">{stat.val}</div>
                    <div className="text-xs text-[var(--text-muted)]">{stat.label}</div>
                  </div>
                </div>
              ))}
            </section>

            {isSrec && (
              <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                {[
                  { label: 'UGC Autonomous', sub: '2024–25 to 2033–34' },
                  { label: 'NAAC "A" Grade', sub: 'Accredited Institution' },
                  { label: 'NBA Accredited', sub: 'B.Tech CSE & ECE' },
                  { label: 'ISO Certified', sub: '9001:2015 & 14001:2015' },
                  { label: 'AICTE IDEA Lab', sub: '₹90 Lakhs Sanctioned' },
                  { label: 'EAPCET Code: SRET', sub: '₹51,400 / yr Convener' },
                ].map((item) => (
                  <div key={item.label} className="campus-card border-l-2 p-3.5" style={{ borderLeftColor: site.primaryColor }}>
                    <div className="text-xs font-extrabold text-[var(--text-primary)]">{item.label}</div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{item.sub}</div>
                  </div>
                ))}
              </section>
            )}

            <section className="grid gap-6 md:grid-cols-2">
              <div className="campus-card flex flex-col justify-between p-7">
                <div>
                  <h2 className="text-lg font-extrabold text-[var(--text-primary)]">About {site.name}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">{site.aboutText}</p>
                  {isSrec && (
                    <div className="mt-4 grid gap-2 rounded-xl bg-[var(--bg-surface-elevated)] p-3.5 text-xs sm:grid-cols-2">
                      <div><span className="text-[var(--text-muted)]">Founded By:</span> <span className="font-semibold">Sri Mannem Rami Reddy</span></div>
                      <div><span className="text-[var(--text-muted)]">Society:</span> <span className="font-semibold">{SREC_PROFILE.society}</span></div>
                      <div><span className="text-[var(--text-muted)]">Affiliation:</span> <span className="font-semibold">JNTUA, Anantapur</span></div>
                      <div><span className="text-[var(--text-muted)]">Approvals:</span> <span className="font-semibold">AICTE &amp; Govt. of AP</span></div>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => navigatePage('about')}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold"
                  style={{ color: site.primaryColor }}
                >
                  Read Institutional Profile <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="campus-card p-7">
                <h2 className="text-lg font-extrabold text-[var(--text-primary)]">Upcoming Events &amp; News</h2>
                <div className="mt-4 space-y-3">
                  {site.events.map((ev) => (
                    <div key={ev.id} className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-primary)]">
                        <span>{ev.title}</span>
                        <span className="font-mono-num shrink-0" style={{ color: site.primaryColor }}>{ev.date}</span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">{ev.location} · {ev.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
            </>
            )}

            {isSrec && (
              <>
                {/* Official Vision & Mission */}
                <section className="grid gap-5 md:grid-cols-2">
                  <div className="campus-card p-6">
                    <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: site.primaryColor }}>Institutional Vision</div>
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">{SREC_PROFILE.vision}</p>
                  </div>
                  <div className="campus-card p-6">
                    <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: site.primaryColor }}>Institutional Mission</div>
                    <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {SREC_PROFILE.mission.map((m, idx) => (
                        <li key={idx} className="flex gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: site.primaryColor }} />
                          <span>{m}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>

                {/* Real Campus Highlights */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">Campus Highlights &amp; AICTE IDEA Lab</h2>
                      <p className="text-xs text-[var(--text-muted)]">Real infrastructure and student innovation facilities at Rami Reddy Nagar, Tirupati.</p>
                    </div>
                    <button onClick={() => navigatePage('facilities')} className="text-xs font-bold" style={{ color: site.primaryColor }}>
                      View All Facilities →
                    </button>
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {SREC_HIGHLIGHTS.map((h) => (
                      <div key={h.title} className="campus-card overflow-hidden flex flex-col">
                        <div className="h-40 w-full bg-[#0a0f20]">
                          <ResilientImage
                            src={h.image}
                            alt={h.title}
                            className={`h-full w-full ${h.image === SREC_REAL_ASSETS.ideaLab ? 'object-contain bg-white p-1' : 'object-cover'}`}
                            fallbackTitle={h.title}
                          />
                        </div>
                        <div className="p-4 flex-1 flex flex-col">
                          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: site.primaryColor }}>{h.subtitle}</div>
                          <h3 className="mt-1 text-sm font-bold text-[var(--text-primary)]">{h.title}</h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{h.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="campus-card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: site.primaryColor }}>SRET–AICTE IDEA Lab Focus Domains (₹90 Lakhs Grant)</span>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">Supporting Aatma Nirbhar Bharat, Start-up India, Smart Village &amp; Make in India initiatives.</p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {SREC_IDEA_LAB_DOMAINS.map((domain) => (
                        <span key={domain} className="rounded-lg border border-white/10 bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                          {domain}
                        </span>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Official Leadership Messages */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">Leadership &amp; Administration</h2>
                      <p className="text-xs text-[var(--text-muted)]">Official leadership team guiding Sree Rama Educational Society &amp; SRET Tirupati.</p>
                    </div>
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {SREC_LEADERSHIP.map((leader) => (
                      <div key={leader.id} className="campus-card overflow-hidden flex flex-col">
                        <ResilientImage
                          src={leader.photo}
                          alt={leader.name}
                          className="h-52 w-full object-cover object-top"
                          fallbackTitle={leader.name}
                        />
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: site.primaryColor }}>{leader.role}</div>
                            <h3 className="mt-1 text-sm font-bold text-[var(--text-primary)]">{leader.name}</h3>
                            <div className="text-[11px] text-[var(--text-muted)]">{leader.qualifications}</div>
                            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">&ldquo;{leader.excerpt}&rdquo;</p>
                          </div>
                          {(leader.id === 'chairman' || leader.id === 'principal') && (
                            <button
                              onClick={() => navigatePage(leader.id)}
                              className="inline-flex items-center gap-1 text-xs font-bold"
                              style={{ color: site.primaryColor }}
                            >
                              Read Full Message <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* UG & PG Academic Programmes with Real Department Photos & Sanctioned Intake */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">Academic Departments &amp; Sanctioned Intake</h2>
                      <p className="text-xs text-[var(--text-muted)]">7 B.Tech specializations (975 seats), MBA (60 seats) &amp; 4 M.Tech programmes (72 seats).</p>
                    </div>
                    <button onClick={() => navigatePage('departments')} className="text-xs font-bold" style={{ color: site.primaryColor }}>
                      All Departments →
                    </button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {SREC_PROGRAMS.ug.map((dept) => (
                      <div key={dept.code} className="campus-card overflow-hidden flex flex-col">
                        <ResilientImage src={dept.image} alt={dept.name} className="h-36 w-full object-cover" fallbackTitle={dept.code} />
                        <div className="p-4 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-md px-2 py-0.5 font-mono-num text-[11px] font-bold text-white" style={{ backgroundColor: site.primaryColor }}>
                                {dept.code}
                              </span>
                              <span className="text-[10px] font-semibold text-emerald-400">{dept.accredited}</span>
                            </div>
                            <h3 className="mt-2.5 text-sm font-bold text-[var(--text-primary)]">{dept.name}</h3>
                            <p className="mt-1 text-[11px] text-[var(--text-muted)]">HOD: {dept.hod}</p>
                          </div>
                          <div className="mt-3 flex items-center justify-between border-t border-[var(--border-card)] pt-2.5 text-xs">
                            <span className="text-[var(--text-muted)]">Annual Intake</span>
                            <span className="font-mono-num font-bold text-[var(--text-primary)]">{dept.intake} Seats</span>
                          </div>
                        </div>
                      </div>
                    ))}
                    <div className="campus-card flex flex-col justify-between p-4">
                      <div>
                        <span className="rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white">PG Programmes</span>
                        <h3 className="mt-2.5 text-sm font-bold text-[var(--text-primary)]">M.Tech &amp; MBA</h3>
                        <ul className="mt-2.5 space-y-1.5 text-[11px] text-[var(--text-secondary)]">
                          {SREC_PROGRAMS.pg.map((pg) => (
                            <li key={pg.code} className="flex items-center justify-between gap-2">
                              <span className="truncate">{pg.code}: {pg.name}</span>
                              <span className="font-mono-num shrink-0 font-bold text-white">{pg.intake}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        onClick={() => navigatePage('apply')}
                        className="mt-3 w-full rounded-lg py-2 text-xs font-bold text-white"
                        style={{ backgroundColor: site.primaryColor }}
                      >
                        Apply for Admission
                      </button>
                    </div>
                  </div>
                </section>

                {/* Central Library, Hostel & Transport Showcase */}
                <section className="grid gap-5 lg:grid-cols-3">
                  <div className="campus-card overflow-hidden flex flex-col">
                    <ResilientImage src={SREC_REAL_ASSETS.libraryMain} alt="SREC Central Library" className="h-48 w-full object-cover" fallbackTitle="Central Library" />
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="flex items-center gap-2 text-base font-extrabold"><BookOpen className="h-4 w-4" style={{ color: site.primaryColor }} /> Central &amp; Digital Library</h3>
                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                          <div className="rounded-lg bg-[var(--bg-surface-elevated)] p-2.5"><div className="font-mono-num font-bold">{SREC_LIBRARY_STATS.volumes}</div><div className="text-[10px] text-[var(--text-muted)]">Books / Volumes</div></div>
                          <div className="rounded-lg bg-[var(--bg-surface-elevated)] p-2.5"><div className="font-mono-num font-bold">{SREC_LIBRARY_STATS.titles}</div><div className="text-[10px] text-[var(--text-muted)]">Titles</div></div>
                          <div className="rounded-lg bg-[var(--bg-surface-elevated)] p-2.5"><div className="font-mono-num font-bold">{SREC_LIBRARY_STATS.eJournals}</div><div className="text-[10px] text-[var(--text-muted)]">E-Journals</div></div>
                          <div className="rounded-lg bg-[var(--bg-surface-elevated)] p-2.5"><div className="font-mono-num font-bold">{SREC_LIBRARY_STATS.eBooks}</div><div className="text-[10px] text-[var(--text-muted)]">E-Books</div></div>
                        </div>
                        <p className="mt-2.5 text-[11px] text-[var(--text-muted)]">Memberships: {SREC_LIBRARY_STATS.memberships.join(', ')}. Librarian: {SREC_LIBRARY_STATS.librarian}</p>
                      </div>
                      <button onClick={() => navigatePage('library')} className="mt-3 text-left text-xs font-bold" style={{ color: site.primaryColor }}>Explore Library →</button>
                    </div>
                  </div>
                  <div className="campus-card overflow-hidden flex flex-col">
                    <ResilientImage src={SREC_REAL_ASSETS.hostel} alt="SREC On-Campus Girls Hostel" className="h-48 w-full object-cover" fallbackTitle="Girls Hostel" />
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="flex items-center gap-2 text-base font-extrabold"><Home className="h-4 w-4" style={{ color: site.primaryColor }} /> Residential Hostel</h3>
                        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                          Dedicated on-campus Girls&apos; Hostel with spacious, well-furnished, self-contained rooms, incoming telecom facility, recreation, and strict welfare regulations.
                        </p>
                        <div className="mt-3 rounded-lg bg-[var(--bg-surface-elevated)] p-2.5 text-xs">
                          <span className="text-[var(--text-muted)]">Estimated Fee:</span> <span className="font-mono-num font-bold">{SREC_PROFILE.hostelFeeInfo}</span>
                        </div>
                      </div>
                      <button onClick={() => navigatePage('hostel')} className="mt-3 text-left text-xs font-bold" style={{ color: site.primaryColor }}>Hostel Details →</button>
                    </div>
                  </div>
                  <div className="campus-card overflow-hidden flex flex-col">
                    <ResilientImage src={SREC_REAL_ASSETS.transport} alt="SREC Bus Transport Fleet" className="h-48 w-full object-cover" fallbackTitle="Transport Fleet" />
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="flex items-center gap-2 text-base font-extrabold"><Bus className="h-4 w-4" style={{ color: site.primaryColor }} /> College Transport Fleet</h3>
                        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                          Sree Rama Engineering College operates its own fleet of college buses connecting major hubs across Tirupati and surrounding towns for safe daily commuting of students and staff.
                        </p>
                        <div className="mt-3 rounded-lg bg-[var(--bg-surface-elevated)] p-2.5 text-xs">
                          <span className="text-[var(--text-muted)]">Campus Hub:</span> <span className="font-semibold">Karakambadi Rd, Mangalam</span>
                        </div>
                      </div>
                      <button onClick={() => navigatePage('transport')} className="mt-3 text-left text-xs font-bold" style={{ color: site.primaryColor }}>Transport Routes →</button>
                    </div>
                  </div>
                </section>

                {/* Official Placements 2026 & 2025 + Real Recruiter Logos */}
                <section className="campus-card space-y-5 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-2xl font-extrabold text-[var(--text-primary)]">
                        <Briefcase className="h-5 w-5" style={{ color: site.primaryColor }} /> Placements &amp; Top Recruiters
                      </h2>
                      <p className="text-xs text-[var(--text-muted)]">Official placement records from sreerama.ac.in (2026 &amp; 2025 batches).</p>
                    </div>
                    <div className="flex gap-1.5">
                      {(['2026', '2025'] as const).map((yr) => (
                        <button
                          key={yr}
                          onClick={() => setPlacementYear(yr)}
                          className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${placementYear === yr ? 'text-white' : 'border border-[var(--border-card)] text-[var(--text-secondary)]'}`}
                          style={placementYear === yr ? { backgroundColor: site.primaryColor } : undefined}
                        >
                          {yr} Batch
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-white/10">
                    <ResilientImage src={SREC_REAL_ASSETS.slidePlacements} alt="SREC Placements 2026 Batch" className="aspect-[21/7] w-full object-cover" fallbackTitle="Placements 2026 Batch" />
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {SREC_RECRUITER_LOGOS.map((rec) => (
                      <div key={rec.name} className="flex h-16 items-center justify-center rounded-xl bg-white/95 p-2 shadow-sm">
                        <ResilientImage src={rec.src} alt={rec.name} className="max-h-11 w-auto object-contain" fallbackTitle={rec.name} />
                      </div>
                    ))}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                        <tr>
                          <th className="py-2 pr-3">Company</th>
                          <th className="py-2 pr-3">Students Placed</th>
                          <th className="py-2 pr-3">Sector</th>
                          <th className="py-2 pr-3">Job Role</th>
                          <th className="py-2 text-right">Package (LPA)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-card)]">
                        {(placementYear === '2026' ? SREC_PLACEMENTS_2026 : SREC_PLACEMENTS_2025).map((p) => (
                          <tr key={p.company}>
                            <td className="py-2.5 pr-3 font-bold text-[var(--text-primary)]">{p.company}</td>
                            <td className="py-2.5 pr-3 font-mono-num font-bold text-purple-300">{p.placed}</td>
                            <td className="py-2.5 pr-3 text-[var(--text-muted)]">{p.type}</td>
                            <td className="py-2.5 pr-3 text-[var(--text-secondary)]">{p.role}</td>
                            <td className="py-2.5 text-right font-mono-num font-bold text-emerald-400">{p.packageLpa}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Official Gallery Strip */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 className="text-2xl font-extrabold text-[var(--text-primary)]">Official Campus Gallery &amp; Milestones</h2>
                      <p className="text-xs text-[var(--text-muted)]">Authentic photographs from Sree Rama Engineering College, Tirupati.</p>
                    </div>
                    <button onClick={() => navigatePage('gallery')} className="text-xs font-bold" style={{ color: site.primaryColor }}>
                      Full Gallery →
                    </button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {SREC_GALLERY.slice(0, 6).map((item) => (
                      <div key={item.title} className="campus-card overflow-hidden">
                        <ResilientImage
                          src={item.image}
                          alt={item.title}
                          className={`h-44 w-full ${item.image === SREC_REAL_ASSETS.ideaLab ? 'object-contain bg-white p-1' : 'object-cover'}`}
                          fallbackTitle={item.title}
                        />
                        <div className="p-3.5">
                          <div className="text-xs font-bold text-[var(--text-primary)]">{item.title}</div>
                          <div className="text-[11px] text-[var(--text-muted)]">{item.subtitle}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Campus & Corporate Office Contact */}
                <section className="grid gap-5 md:grid-cols-2">
                  <div className="campus-card space-y-2.5 p-6 text-xs">
                    <h3 className="text-base font-extrabold text-[var(--text-primary)]">College Campus Address</h3>
                    <div className="flex items-start gap-2 text-[var(--text-secondary)]"><MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {SREC_PROFILE.address}</div>
                    <div className="flex items-start gap-2 text-[var(--text-secondary)]"><Phone className="mt-0.5 h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {SREC_PROFILE.phones}</div>
                    <div className="flex items-center gap-2 text-[var(--text-secondary)]"><Mail className="h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {SREC_PROFILE.email} · {SREC_PROFILE.principalEmail}</div>
                  </div>
                  <div className="campus-card space-y-2.5 p-6 text-xs">
                    <h3 className="text-base font-extrabold text-[var(--text-primary)]">Corporate Office (Sree Rama Educational Society)</h3>
                    <div className="flex items-start gap-2 text-[var(--text-secondary)]"><MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {SREC_PROFILE.corporateOffice}</div>
                    <div className="flex items-start gap-2 text-[var(--text-secondary)]"><Phone className="mt-0.5 h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {SREC_PROFILE.corporatePhones}</div>
                    <div className="flex items-center gap-2 text-[var(--text-secondary)]"><Mail className="h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {SREC_PROFILE.corporateEmail}</div>
                  </div>
                </section>
              </>
            )}
          </>
        )}

        {page === 'about' && (
          <section className="campus-card space-y-5 p-7">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide" style={{ color: site.primaryColor }}>
              <Info className="h-4 w-4" /> About the Institution
            </div>
            <h1 className="text-3xl font-extrabold">{site.name}</h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{site.aboutText}</p>
            <ResilientImage
              src={isSrec ? SREC_REAL_ASSETS.heroBuilding : CAMPUS_ASSETS.engineeringLab}
              alt="Campus Facilities"
              className="h-72 w-full rounded-2xl object-cover"
              fallbackTitle="Campus Facilities"
            />
          </section>
        )}

        {page === 'vision' && (
          <section className="grid gap-6 md:grid-cols-2">
            <div className="campus-card p-7">
              <h2 className="text-xl font-extrabold">Our Vision</h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">{site.visionText}</p>
            </div>
            <div className="campus-card p-7">
              <h2 className="text-xl font-extrabold">Our Mission</h2>
              {isSrec ? (
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {SREC_PROFILE.mission.map((m, i) => <li key={i}>• {m}</li>)}
                </ul>
              ) : (
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">{site.missionText}</p>
              )}
            </div>
          </section>
        )}

        {(page === 'chairman' || page === 'principal') && (
          <section className="campus-card p-7">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              <ResilientImage
                src={
                  isSrec
                    ? page === 'chairman'
                      ? SREC_REAL_ASSETS.chairman
                      : SREC_REAL_ASSETS.principal
                    : CAMPUS_ASSETS.principalAvatar
                }
                alt={page === 'chairman' ? site.chairmanName : site.principalName}
                className="h-36 w-32 shrink-0 rounded-2xl object-cover object-top"
              />
              <div>
                <div className="text-xs font-bold uppercase tracking-wide" style={{ color: site.primaryColor }}>
                  {page === 'chairman' ? "Chairman's Message" : "Principal's Message"}
                </div>
                <h1 className="mt-1 text-2xl font-extrabold">
                  {page === 'chairman' ? site.chairmanName : site.principalName}
                </h1>
                {isSrec && (
                  <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {page === 'chairman' ? SREC_LEADERSHIP[0].qualifications : SREC_LEADERSHIP[3].qualifications}
                  </div>
                )}
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {page === 'chairman' ? site.chairmanMessage : site.principalMessage}
                </p>
              </div>
            </div>
          </section>
        )}

        {(page === 'departments' || page === 'courses') && (
          <section className="space-y-5">
            <h1 className="text-3xl font-extrabold">
              {page === 'courses' ? 'Courses & Programs' : 'Academic Departments'}
            </h1>
            {!isSrec && site.programList && site.programList.length > 0 && (
              <div className={`${cardVariantClass} p-5`}>
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: activeBrandTheme.primaryColor }}>
                  Verified Programs Offered ({site.programList.length})
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {site.programList.map((prog, idx) => (
                    <span
                      key={`${prog}_${idx}`}
                      className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      {prog}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {site.departments.map((d) => (
                <div key={d.id} className={`${cardVariantClass} flex flex-col justify-between p-6`}>
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className="rounded-md px-2.5 py-1 font-mono-num text-xs font-bold text-white"
                        style={{ backgroundColor: site.primaryColor }}
                      >
                        {d.code}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">{d.hod}</span>
                    </div>
                    <h2 className="mt-4 text-base font-bold">{d.name}</h2>
                    <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{d.summary}</p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedDeptId(d.id);
                      navigatePage('department_detail');
                    }}
                    className="mt-5 inline-flex items-center gap-1 text-xs font-bold"
                    style={{ color: site.primaryColor }}
                  >
                    Department Details <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {page === 'department_detail' && activeDept && (
          <section className="campus-card space-y-5 p-7">
            <button
              onClick={() => navigatePage('departments')}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Departments
            </button>
            <h1 className="text-3xl font-extrabold">
              Department of {activeDept.name} ({activeDept.code})
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">{activeDept.summary}</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Head of Department</div>
                <div className="mt-1 text-sm font-bold">{activeDept.hod}</div>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Faculty</div>
                <div className="font-mono-num mt-1 text-xl font-bold">{activeDept.facultyCount}</div>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Students</div>
                <div className="font-mono-num mt-1 text-xl font-bold">{activeDept.studentCount}</div>
              </div>
            </div>
          </section>
        )}

        {page === 'faculty' && (
          <section className="space-y-5">
            <h1 className="text-3xl font-extrabold">Faculty Directory</h1>
            {!isSrec && site.publicFacultyList && site.publicFacultyList.length > 0 && (
              <div className={`${cardVariantClass} p-6`}>
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: activeBrandTheme.primaryColor }}>
                  Publicly Listed Faculty Profiles ({site.publicFacultyList.length})
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {site.publicFacultyList.map((entry, idx) => (
                    <div key={`${entry}_${idx}`} className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5 text-xs text-[var(--text-primary)]">
                      {entry}
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {faculty.map((f) => (
                <div key={f.facultyId} className={`${cardVariantClass} p-5`}>
                  <div className="text-sm font-bold">{f.fullName}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {f.designation} · {f.department}
                  </div>
                  <div className="mt-2 text-xs text-[var(--text-secondary)]">
                    Subjects: {f.subjects.join(', ')} · {f.experienceYears} yrs experience
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {page === 'admissions' && (
          <section className="space-y-5">
            <div className={`${cardVariantClass} space-y-4 p-7`}>
              <h1 className="text-3xl font-extrabold">Admissions 2026–27</h1>
              <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
                Submit your online inquiry directly to the {site.name} Admissions Office. Applicant details are handled privately by authorized institutional staff.
              </p>
              <button
                onClick={() => navigatePage('apply')}
                className="rounded-xl px-6 py-3 text-sm font-bold text-white"
                style={{ backgroundColor: site.primaryColor }}
              >
                Start Online Application →
              </button>
            </div>
            {!isSrec && (site.feesOverview || site.scholarshipsInfo) && (
              <div className="grid gap-5 md:grid-cols-2">
                {site.feesOverview && (
                  <div className={`${cardVariantClass} p-6`}>
                    <h2 className="text-base font-extrabold text-[var(--text-primary)]">Fee Structure Overview</h2>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{site.feesOverview}</p>
                  </div>
                )}
                {site.scholarshipsInfo && (
                  <div className={`${cardVariantClass} p-6`}>
                    <h2 className="text-base font-extrabold text-[var(--text-primary)]">Scholarships &amp; Financial Aid</h2>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{site.scholarshipsInfo}</p>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {page === 'apply' && (
          <section className="campus-card mx-auto max-w-2xl p-7">
            <h1 className="text-2xl font-extrabold">Online Admission Application</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Submissions route directly to {site.name}&apos;s private Admissions queue.
            </p>
            {appSaved && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3 text-sm text-[#10B981]">
                <CheckCircle2 className="h-4 w-4" />
                Application received! Our Admissions Office will review your inquiry.
              </div>
            )}
            <form onSubmit={handleAdmissionSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
              <input required value={appName} onChange={(e) => setAppName(e.target.value)} placeholder="Full Name" className="campus-input px-4 py-2.5 text-sm" />
              <input required type="email" value={appEmail} onChange={(e) => setAppEmail(e.target.value)} placeholder="Email Address" className="campus-input px-4 py-2.5 text-sm" />
              <input value={appPhone} onChange={(e) => setAppPhone(e.target.value)} placeholder="Phone Number" className="campus-input px-4 py-2.5 text-sm" />
              <select value={appProgram} onChange={(e) => setAppProgram(e.target.value)} className="campus-input px-4 py-2.5 text-sm">
                {site.departments.map((d) => (
                  <option key={d.id} value={d.name}>{d.name}</option>
                ))}
              </select>
              <input value={appScore} onChange={(e) => setAppScore(e.target.value)} placeholder="Qualifying Score / Percentage" className="campus-input px-4 py-2.5 text-sm sm:col-span-2" />
              <button type="submit" className="rounded-xl px-6 py-3 text-sm font-bold text-white sm:col-span-2" style={{ backgroundColor: site.primaryColor }}>
                Submit Application
              </button>
            </form>
          </section>
        )}

        {page === 'library' && (
          <section className="space-y-5">
            <div className="campus-card space-y-4 p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-lg font-extrabold">
                  <BookOpen className="h-5 w-5" style={{ color: site.primaryColor }} /> Central Library
                </div>
                <input value={bookQuery} onChange={(e) => setBookQuery(e.target.value)} placeholder="Search catalog..." className="campus-input px-3 py-1.5 text-xs" />
              </div>
              <ResilientImage src={isSrec ? SREC_REAL_ASSETS.libraryMain : CAMPUS_ASSETS.centralLibrary} alt="Central Library" className="h-60 w-full rounded-2xl object-cover" />
              {isSrec && (
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-xs"><div className="font-mono-num text-lg font-extrabold">{SREC_LIBRARY_STATS.volumes}</div><div className="text-[var(--text-muted)]">Volumes / Books</div></div>
                  <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-xs"><div className="font-mono-num text-lg font-extrabold">{SREC_LIBRARY_STATS.titles}</div><div className="text-[var(--text-muted)]">Unique Titles</div></div>
                  <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-xs"><div className="font-mono-num text-lg font-extrabold">{SREC_LIBRARY_STATS.eJournals}</div><div className="text-[var(--text-muted)]">E-Journals</div></div>
                  <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-xs"><div className="font-mono-num text-lg font-extrabold">{SREC_LIBRARY_STATS.eBooks}</div><div className="text-[var(--text-muted)]">E-Books</div></div>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-3">Title</th>
                      <th className="py-2 pr-3">Author</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3">Shelf</th>
                      <th className="py-2 text-right">Available</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-card)]">
                    {INITIAL_BOOKS.filter(
                      (b) =>
                        b.title.toLowerCase().includes(bookQuery.toLowerCase()) ||
                        b.author.toLowerCase().includes(bookQuery.toLowerCase())
                    ).map((b) => (
                      <tr key={b.id}>
                        <td className="py-2.5 pr-3 font-semibold">{b.title}</td>
                        <td className="py-2.5 pr-3 text-[var(--text-secondary)]">{b.author}</td>
                        <td className="py-2.5 pr-3 text-[var(--text-muted)]">{b.category}</td>
                        <td className="py-2.5 pr-3 font-mono-num">{b.shelf}</td>
                        <td className="py-2.5 text-right font-mono-num font-bold text-[#10B981]">
                          {b.available}/{b.copies}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {DIGITAL_RESOURCES.map((dr) => (
                <div key={dr.name} className="campus-card p-4 text-xs">
                  <div className="font-bold">{dr.name}</div>
                  <div className="mt-1 text-[var(--text-muted)]">{dr.type}</div>
                  <div className="font-mono-num mt-2 font-semibold" style={{ color: site.primaryColor }}>{dr.count}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {(page === 'gallery' || page === 'events') && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="flex items-center gap-2 text-3xl font-extrabold">
                <ImageIcon className="h-6 w-6" style={{ color: site.primaryColor }} />
                {page === 'gallery' ? 'Campus Gallery' : 'Events & News'}
              </h1>
              {!isSrec && page === 'gallery' && approvedPhotos.length > 0 && (
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  Showing {filteredGalleryPhotos.length} of {approvedPhotos.length} verified official photographs
                </span>
              )}
            </div>
            {isSrec ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {SREC_GALLERY.map((item) => (
                  <div key={item.title} className="campus-card overflow-hidden">
                    <ResilientImage
                      src={item.image}
                      alt={item.title}
                      className={`h-52 w-full ${item.image === SREC_REAL_ASSETS.ideaLab ? 'object-contain bg-white p-1' : 'object-cover'}`}
                    />
                    <div className="p-3.5">
                      <div className="text-sm font-bold">{item.title}</div>
                      <div className="text-xs text-[var(--text-muted)]">{item.subtitle}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : page === 'gallery' && approvedPhotos.length > 0 ? (
              <div className="space-y-4">
                {galleryCategories.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setGalleryCategory('all')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        galleryCategory === 'all'
                          ? 'text-white'
                          : 'border border-[var(--border-card)] text-[var(--text-secondary)] hover:bg-white/5'
                      }`}
                      style={galleryCategory === 'all' ? { backgroundColor: site.primaryColor } : undefined}
                    >
                      All ({approvedPhotos.length})
                    </button>
                    {galleryCategories.map(([cat, count]) => (
                      <button
                        key={cat}
                        onClick={() => setGalleryCategory(cat)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          galleryCategory === cat
                            ? 'text-white'
                            : 'border border-[var(--border-card)] text-[var(--text-secondary)] hover:bg-white/5'
                        }`}
                        style={galleryCategory === cat ? { backgroundColor: site.primaryColor } : undefined}
                      >
                        {formatCategoryLabel(cat)} ({count})
                      </button>
                    ))}
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredGalleryPhotos.map((item) => (
                    <div key={item.id} className={`${cardVariantClass} overflow-hidden`}>
                      <ResilientImage
                        src={item.url}
                        alt={item.alt}
                        proxyFallback={true}
                        className="h-52 w-full object-cover"
                        fallbackTitle={item.alt}
                      />
                      <div className="p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-bold">{formatCategoryLabel(item.category)}</div>
                          {item.aspectHint && (
                            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                              {item.aspectHint}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-[var(--text-muted)]">{item.alt}</div>
                        {item.attribution && (
                          <div className="mt-1 truncate text-[10px] text-[var(--text-muted)]/80">
                            Source: {item.attribution}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : page === 'events' && site.events.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {site.events.map((ev) => (
                  <div key={ev.id} className={`${cardVariantClass} space-y-1.5 p-5`}>
                    <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: activeBrandTheme.primaryColor }}>
                      {ev.category} · {ev.date}
                    </div>
                    <div className="text-base font-bold">{ev.title}</div>
                    <p className="text-xs text-[var(--text-secondary)]">{ev.description}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="campus-card p-8 text-center text-sm text-[var(--text-muted)]">
                No verified {page === 'gallery' ? 'official campus photographs' : 'events or announcements'} were found automatically yet. Use{' '}
                <strong className="text-[var(--text-primary)]">Edit Website</strong> inside the preview toolbar to add authentic college media.
              </div>
            )}
          </section>
        )}

        {page === 'grievance' && (
          <section className="campus-card mx-auto max-w-2xl p-7">
            <h1 className="flex items-center gap-2 text-2xl font-extrabold">
              <MessageSquareWarning className="h-5 w-5" style={{ color: site.primaryColor }} />
              Grievance &amp; Feedback
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Private submissions are delivered exclusively to {site.name} administration.
            </p>
            {grvSaved && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3 text-sm text-[#10B981]">
                <CheckCircle2 className="h-4 w-4" />
                Feedback submitted privately.
              </div>
            )}
            <form onSubmit={handleGrievanceSubmit} className="mt-4 space-y-3">
              <select value={grvCategory} onChange={(e) => setGrvCategory(e.target.value)} className="campus-input w-full px-4 py-2.5 text-sm">
                <option value="Academics">Academics</option>
                <option value="Facilities">Facilities</option>
                <option value="Hostel & Transport">Hostel &amp; Transport</option>
                <option value="General Feedback">General Feedback</option>
              </select>
              <input required value={grvSubject} onChange={(e) => setGrvSubject(e.target.value)} placeholder="Subject" className="campus-input w-full px-4 py-2.5 text-sm" />
              <textarea required rows={4} value={grvDesc} onChange={(e) => setGrvDesc(e.target.value)} placeholder="Describe your feedback..." className="campus-input w-full px-4 py-2.5 text-sm" />
              <button type="submit" className="rounded-xl px-6 py-2.5 text-sm font-bold text-white" style={{ backgroundColor: site.primaryColor }}>
                Submit Privately
              </button>
            </form>
          </section>
        )}

        {page === 'contact' && (
          <section className="mx-auto max-w-4xl space-y-5">
            <h1 className="text-2xl font-extrabold">Contact &amp; Location</h1>
            <div className={`grid gap-5 ${isSrec ? 'md:grid-cols-2' : ''}`}>
              <div className="campus-card space-y-3 p-6 text-sm">
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: site.primaryColor }}>
                  College Campus Address
                </div>
                <div className="flex items-start gap-2.5 text-[var(--text-secondary)]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {site.location || 'Campus Address'}
                </div>
                <div className="flex items-start gap-2.5 text-[var(--text-secondary)]">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {site.phone || 'Contact Office'}
                </div>
                <div className="flex items-start gap-2.5 text-[var(--text-secondary)]">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {isSrec ? `${SREC_PROFILE.email} · ${SREC_PROFILE.principalEmail}` : site.email || 'info@institution.edu'}
                </div>
              </div>
              {isSrec && (
                <div className="campus-card space-y-3 p-6 text-sm">
                  <div className="text-xs font-bold uppercase tracking-wider" style={{ color: site.primaryColor }}>
                    Corporate Office ({SREC_PROFILE.society})
                  </div>
                  <div className="flex items-start gap-2.5 text-[var(--text-secondary)]">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {SREC_PROFILE.corporateOffice}
                  </div>
                  <div className="flex items-start gap-2.5 text-[var(--text-secondary)]">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {SREC_PROFILE.corporatePhones}
                  </div>
                  <div className="flex items-start gap-2.5 text-[var(--text-secondary)]">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0" style={{ color: site.primaryColor }} /> {SREC_PROFILE.corporateEmail}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2">
              <CampusMapsModule
                authMode="demo"
                activeRole="student"
                collegeId={site.collegeId}
                collegeName={site.name}
                isSrec={isSrec}
                compactPublic
              />
            </div>

            <div className="campus-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold">
                    <Mic className="h-4 w-4" style={{ color: site.primaryColor }} />
                    Voice Campus Receptionist (Optional Live Audio)
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Ask admissions, programs, campus facilities, or visitor questions in English, Telugu, or Hindi. Microphone access is only requested when you start a session.
                  </p>
                </div>
                <button
                  onClick={() => setShowVoiceReceptionist((v) => !v)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-white"
                  style={{ backgroundColor: site.primaryColor }}
                >
                  {showVoiceReceptionist ? 'Hide Voice Desk' : 'Open Voice Desk'}
                </button>
              </div>
              {showVoiceReceptionist && (
                <GeminiLiveVoice
                  activeRole="student"
                  collegeLabel={site.name}
                  defaultMode="receptionist"
                  compact
                />
              )}
            </div>
          </section>
        )}

        {page === 'facilities' && (
          <section className="space-y-5">
            <h1 className="text-3xl font-extrabold">Campus Facilities &amp; Labs</h1>
            {isSrec ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {SREC_FACILITIES.map((f) => (
                  <div key={f.title} className="campus-card space-y-2 p-5">
                    <h2 className="text-sm font-bold">{f.title}</h2>
                    <p className="text-xs text-[var(--text-secondary)]">{f.detail}</p>
                    <div className="font-mono-num text-[11px]" style={{ color: activeBrandTheme.primaryColor }}>Hours: {f.hours}</div>
                  </div>
                ))}
              </div>
            ) : site.facilitiesSummary && site.facilitiesSummary.length > 0 ? (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {site.facilitiesSummary.map((item, idx) => (
                    <div key={`${item}_${idx}`} className={`${cardVariantClass} space-y-2 p-5`}>
                      <h2 className="text-sm font-bold">{item}</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Verified facility listed in publicly available institutional records for {site.name}.
                      </p>
                    </div>
                  ))}
                </div>
                {(site.sportsInfo || site.cafeteriaInfo) && (
                  <div className="grid gap-4 md:grid-cols-2">
                    {site.sportsInfo && (
                      <div className={`${cardVariantClass} p-5`}>
                        <h3 className="text-sm font-bold text-[var(--text-primary)]">Sports &amp; Recreation</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{site.sportsInfo}</p>
                      </div>
                    )}
                    {site.cafeteriaInfo && (
                      <div className={`${cardVariantClass} p-5`}>
                        <h3 className="text-sm font-bold text-[var(--text-primary)]">Cafeteria &amp; Dining</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{site.cafeteriaInfo}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="campus-card p-8 text-center text-sm text-[var(--text-muted)]">
                No verified campus facilities or laboratories were extracted yet. Use{' '}
                <strong className="text-[var(--text-primary)]">Edit Website</strong> in the preview toolbar to add authentic facilities.
              </div>
            )}
          </section>
        )}

        {page === 'hostel' && (
          <section className="space-y-5">
            <h1 className="flex items-center gap-2 text-3xl font-extrabold">
              <Home className="h-6 w-6" style={{ color: site.primaryColor }} /> Hostels &amp; Dining
            </h1>
            {isSrec && (
              <div className="campus-card overflow-hidden">
                <ResilientImage src={SREC_REAL_ASSETS.hostel} alt="SREC On-Campus Girls Hostel" className="h-64 w-full object-cover" fallbackTitle="SREC Girls Hostel" />
                <div className="p-5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <div className="text-sm font-bold text-[var(--text-primary)]">On-Campus Girls&apos; Hostel — Sree Rama Engineering College</div>
                  <p className="mt-1.5">Dedicated residential hostel for female students featuring spacious, well-furnished, self-contained rooms, telecom facility for incoming calls, recreation, and strict welfare regulations. Estimated annual hostel fee: <span className="font-semibold text-[var(--text-primary)]">{SREC_PROFILE.hostelFeeInfo}</span>.</p>
                </div>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {INITIAL_HOSTEL_ROOMS.map((r) => (
                <div key={r.id} className="campus-card space-y-1.5 p-4 text-xs">
                  <div className="flex items-center justify-between font-bold">
                    <span>{r.block}</span>
                    <span className={r.status === 'Available' ? 'text-[#10B981]' : 'text-[#F59E0B]'}>{r.status}</span>
                  </div>
                  <div className="font-mono-num text-sm font-extrabold">{r.roomNo} · {r.type}</div>
                  <div className="text-[var(--text-muted)]">Occupancy: {r.occupied}/{r.capacity} · Warden: {r.warden}</div>
                </div>
              ))}
            </div>
            <div className="campus-card overflow-x-auto p-5">
              <h2 className="mb-3 text-sm font-bold">Weekly Dining Hall Schedule</h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                  <tr><th className="py-2 pr-3">Day</th><th className="py-2 pr-3">Breakfast</th><th className="py-2 pr-3">Lunch</th><th className="py-2 pr-3">Snacks</th><th className="py-2">Dinner</th></tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-card)]">
                  {WEEKLY_MESS_MENU.map((m) => (
                    <tr key={m.day}>
                      <td className="py-2.5 pr-3 font-bold">{m.day}</td>
                      <td className="py-2.5 pr-3 text-[var(--text-secondary)]">{m.breakfast}</td>
                      <td className="py-2.5 pr-3 text-[var(--text-secondary)]">{m.lunch}</td>
                      <td className="py-2.5 pr-3 text-[var(--text-muted)]">{m.snacks}</td>
                      <td className="py-2.5 text-[var(--text-secondary)]">{m.dinner}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {page === 'transport' && (
          <section className="space-y-4">
            <h1 className="flex items-center gap-2 text-3xl font-extrabold">
              <Bus className="h-6 w-6" style={{ color: site.primaryColor }} /> Transport &amp; Routes
            </h1>
            {isSrec && (
              <div className="campus-card overflow-hidden">
                <ResilientImage src={SREC_REAL_ASSETS.transport} alt="SREC College Bus Fleet" className="h-64 w-full object-cover" fallbackTitle="SREC Transport Fleet" />
                <div className="p-5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <div className="text-sm font-bold text-[var(--text-primary)]">Sree Rama Engineering College Bus Fleet</div>
                  <p className="mt-1.5">Our college operates its own fleet of buses connecting major parts of Tirupati and surrounding towns to cater to the daily commuting needs of both students and staff.</p>
                </div>
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              {INITIAL_TRANSPORT_ROUTES.map((tr) => (
                <div key={tr.id} className="campus-card space-y-2 p-5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="rounded-md px-2.5 py-1 font-mono-num font-bold text-white" style={{ backgroundColor: site.primaryColor }}>{tr.routeNo}</span>
                    <span className="font-mono-num font-semibold text-[#10B981]">₹{tr.feePerSem.toLocaleString()} / Sem</span>
                  </div>
                  <div className="text-sm font-bold">Bus {tr.busNo} · Departs {tr.departure}</div>
                  <div className="text-[var(--text-secondary)]">Stops: {tr.stops.join(' → ')}</div>
                  <div className="text-[var(--text-muted)]">Driver: {tr.driver} · Seats: {tr.allocated}/{tr.capacity}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {page === 'placements' && (
          <section className="space-y-5">
            <h1 className="flex items-center gap-2 text-3xl font-extrabold">
              <Briefcase className="h-6 w-6" style={{ color: site.primaryColor }} /> Training &amp; Placements
            </h1>
            {isSrec ? (
              <>
                <div className="overflow-hidden rounded-2xl border border-white/10">
                  <ResilientImage src={SREC_REAL_ASSETS.slidePlacements} alt="SREC Placements 2026" className="aspect-[21/7] w-full object-cover" />
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {SREC_RECRUITER_LOGOS.map((rec) => (
                    <div key={rec.name} className="flex h-16 items-center justify-center rounded-xl bg-white/95 p-2 shadow-sm">
                      <ResilientImage src={rec.src} alt={rec.name} className="max-h-11 w-auto object-contain" fallbackTitle={rec.name} />
                    </div>
                  ))}
                </div>
                <div className="campus-card overflow-x-auto p-5">
                  <h2 className="mb-3 text-sm font-bold">2026 Batch Placement Summary (134 Total Placed)</h2>
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                      <tr><th className="py-2 pr-3">Company</th><th className="py-2 pr-3">Placed</th><th className="py-2 pr-3">Sector</th><th className="py-2 pr-3">Role</th><th className="py-2 text-right">Package</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-card)]">
                      {SREC_PLACEMENTS_2026.map((p) => (
                        <tr key={p.company}>
                          <td className="py-2.5 pr-3 font-bold">{p.company}</td>
                          <td className="py-2.5 pr-3 font-mono-num">{p.placed}</td>
                          <td className="py-2.5 pr-3 text-[var(--text-muted)]">{p.type}</td>
                          <td className="py-2.5 pr-3 text-[var(--text-secondary)]">{p.role}</td>
                          <td className="py-2.5 text-right font-mono-num font-bold text-[#10B981]">{p.packageLpa}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : site.placementsSummary || (site.placementsHighlights && site.placementsHighlights.length > 0) ? (
              <div className="space-y-4">
                {site.placementsSummary && (
                  <div className="campus-card p-6 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {site.placementsSummary}
                  </div>
                )}
                {site.placementsHighlights && site.placementsHighlights.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {site.placementsHighlights.map((hl, idx) => (
                      <div key={`${hl}_${idx}`} className="campus-card p-4 text-xs font-semibold text-[var(--text-primary)]">
                        {hl}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="campus-card p-8 text-center text-sm text-[var(--text-muted)]">
                No verified placement summary was publicly available during discovery. Use{' '}
                <strong className="text-[var(--text-primary)]">Edit Website</strong> inside the preview toolbar to add official placement figures.
              </div>
            )}
          </section>
        )}

        {page === 'research' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-3xl font-extrabold">Research &amp; Innovation</h1>
              <input value={researchQuery} onChange={(e) => setResearchQuery(e.target.value)} placeholder="Filter publications..." className="campus-input px-3 py-1.5 text-xs" />
            </div>
            {!isSrec && site.researchHighlights && site.researchHighlights.length > 0 && (
              <div className={`${cardVariantClass} p-6`}>
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: activeBrandTheme.primaryColor }}>
                  Verified Research Highlights ({site.researchHighlights.length})
                </div>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2 text-xs text-[var(--text-secondary)]">
                  {site.researchHighlights.map((hl, idx) => (
                    <li key={`${hl}_${idx}`} className="rounded-lg bg-[var(--bg-surface-elevated)] p-3 text-[var(--text-primary)]">
                      {hl}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="space-y-3">
              {RESEARCH_PAPERS.filter(
                (rp) =>
                  rp.title.toLowerCase().includes(researchQuery.toLowerCase()) ||
                  rp.domain.toLowerCase().includes(researchQuery.toLowerCase())
              ).map((rp) => (
                <div key={rp.id} className="campus-card space-y-1.5 p-5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: site.primaryColor }}>{rp.department} · {rp.domain}</span>
                    <span className="font-mono-num text-[var(--text-muted)]">{rp.year}</span>
                  </div>
                  <h2 className="text-sm font-bold">{rp.title}</h2>
                  <p className="text-xs text-[var(--text-secondary)]">{rp.authors} — <em>{rp.journal}</em></p>
                </div>
              ))}
            </div>
          </section>
        )}

        {(page === 'accreditation' || page === 'disclosures') && (
          <section className="campus-card overflow-x-auto space-y-4 p-7">
            <div className="flex items-center gap-2 text-lg font-extrabold">
              {page === 'accreditation' ? <Award className="h-5 w-5" style={{ color: activeBrandTheme.primaryColor }} /> : <ShieldCheck className="h-5 w-5" style={{ color: activeBrandTheme.primaryColor }} />}
              <span>{page === 'accreditation' ? 'Accreditations & Approvals' : 'Mandatory Public Disclosures'}</span>
            </div>
            {isSrec ? (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                  <tr><th className="py-2 pr-3">Document Title</th><th className="py-2 pr-3">Authority</th><th className="py-2 pr-3">Year</th><th className="py-2 pr-3">Ref No.</th><th className="py-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-card)]">
                  {SREC_DISCLOSURES.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 pr-3 font-semibold">{d.title}</td>
                      <td className="py-3 pr-3 text-[var(--text-secondary)]">{d.authority}</td>
                      <td className="py-3 pr-3 font-mono-num">{d.academicYear}</td>
                      <td className="py-3 pr-3 font-mono-num text-[var(--text-muted)]">{d.refNo}</td>
                      <td className="py-3 font-semibold text-[#10B981]">{d.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="space-y-4 text-sm text-[var(--text-secondary)]">
                <p>
                  <strong className="text-[var(--text-primary)]">Affiliation &amp; Recognition:</strong>{' '}
                  {site.affiliation || 'Pending verification from official college disclosures.'}
                </p>
                {site.achievements && site.achievements.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">Verified Achievements &amp; Awards</div>
                    <ul className="list-disc space-y-1 pl-5 text-xs">
                      {site.achievements.map((a, idx) => (
                        <li key={`${a}_${idx}`}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {site.brochureLinks && site.brochureLinks.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">Official Public Brochures &amp; Documents</div>
                    <ul className="space-y-1 text-xs">
                      {site.brochureLinks.map((url) => (
                        <li key={url}>
                          <a href={url} target="_blank" rel="noopener noreferrer" className="underline hover:opacity-80" style={{ color: activeBrandTheme.primaryColor }}>
                            {url}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {page === 'alumni' && (
          <section className="space-y-4">
            <h1 className="flex items-center gap-2 text-3xl font-extrabold">
              <GraduationCap className="h-6 w-6" style={{ color: site.primaryColor }} /> Alumni Network
            </h1>
            {!isSrec && site.alumniHighlights && site.alumniHighlights.length > 0 && (
              <div className={`${cardVariantClass} p-6`}>
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: activeBrandTheme.primaryColor }}>
                  Verified Alumni Highlights ({site.alumniHighlights.length})
                </div>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2 text-xs">
                  {site.alumniHighlights.map((hl, idx) => (
                    <li key={`${hl}_${idx}`} className="rounded-lg bg-[var(--bg-surface-elevated)] p-3 text-[var(--text-primary)]">
                      {hl}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {INITIAL_ALUMNI.map((al) => (
                <div key={al.id} className="campus-card space-y-1.5 p-5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">{al.name}</span>
                    <span className="font-mono-num text-[var(--text-muted)]">{al.batch}</span>
                  </div>
                  <div className="font-semibold" style={{ color: site.primaryColor }}>{al.role} · {al.company}</div>
                  <div className="text-[var(--text-muted)]">{al.department} · {al.location}</div>
                </div>
              ))}
            </div>
          </section>
        )}
        </>
        )}
      </main>

      {/* Independent Institutional Footer */}
      <footer className="mt-12 border-t border-[var(--border-card)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-[1320px] px-5 py-10 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <div className="flex items-center gap-3">
                {isSrec ? (
                  <div className="rounded-lg bg-white/95 px-2 py-1">
                    <ResilientImage src={SREC_REAL_ASSETS.logo} alt="SREC Logo" className="h-7 w-auto object-contain" fallbackTitle="SREC" />
                  </div>
                ) : site.logoUrl ? (
                  <div className="rounded-lg bg-white/95 px-2 py-1">
                    <ResilientImage
                      src={site.logoUrl}
                      alt={`${site.name} Logo`}
                      proxyFallback={true}
                      className="h-7 w-auto max-w-[120px] object-contain"
                      fallbackTitle={site.logoInitials}
                    />
                  </div>
                ) : (
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-extrabold text-white"
                    style={{ backgroundColor: activeBrandTheme.primaryColor }}
                  >
                    {site.logoInitials}
                  </div>
                )}
                <div>
                  <div className="text-sm font-bold">{site.name}</div>
                  <div className="text-xs text-[var(--text-muted)]">{site.affiliation}</div>
                </div>
              </div>
              <p className="mt-3 max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
                {site.tagline}
              </p>
              {site.socialLinks && site.socialLinks.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {site.socialLinks.slice(0, 5).map((url) => {
                    let label = 'Official Link';
                    try {
                      label = new URL(url).hostname.replace(/^www\./, '');
                    } catch {
                      label = url;
                    }
                    return (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-[var(--border-card)] px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-80"
                        style={{ color: activeBrandTheme.primaryColor }}
                      >
                        {label}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">Quick Links</div>
              <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
                <li><button onClick={() => navigatePage('about')} className="hover:text-[var(--text-primary)]">About Us</button></li>
                <li><button onClick={() => navigatePage('departments')} className="hover:text-[var(--text-primary)]">Departments</button></li>
                <li><button onClick={() => navigatePage('admissions')} className="hover:text-[var(--text-primary)]">Admissions</button></li>
                <li><button onClick={() => navigatePage('disclosures')} className="hover:text-[var(--text-primary)]">Mandatory Disclosures</button></li>
              </ul>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">Campus Contact</div>
              <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
                <li>{site.location || 'Campus Location'}</li>
                <li>{site.phone || 'Admissions Desk'}</li>
                <li>{site.email || 'info@institution.edu'}</li>
                <li>
                  <button onClick={onOpenPortalLogin} className="font-semibold" style={{ color: site.primaryColor }}>
                    CampusOS Login →
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-card)] pt-5 text-xs text-[var(--text-muted)]">
            <span>&copy; {new Date().getFullYear()} {site.name}. All rights reserved.</span>
            {site.showPoweredBy !== false && (
              <button
                onClick={onBackToPlatform}
                className="transition-colors hover:text-[var(--text-primary)]"
              >
                Powered by <span className="font-semibold text-[#C084FC]">CampusOS</span>
              </button>
            )}
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
}
