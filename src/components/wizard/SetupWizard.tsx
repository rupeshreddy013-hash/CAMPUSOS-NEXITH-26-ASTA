import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Globe,
  Layers,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  CollegeBrandTheme,
  CollegeDiscoveryMeta,
  CollegeSiteConfig,
  CollegeSummary,
  DiscoveredPhoto,
  DiscoverySectionKey,
  SectionProvenance,
  StudentRecord,
  WEBSITE_PAGES_CATALOG,
} from '../../types/campus';
import {
  getSuggestedDepartments,
  getSuggestedModules,
  sanitizeSlug,
  validateUniqueSlug,
} from '../../lib/campusLogic';
import {
  CollegeRequirementInput,
  loadPricingTiers,
  PricingTierId,
  recommendBestPlan,
  saveTenantSubscription,
  SimulatedSubscriptionReceipt,
  toLegacyFirestorePlan,
} from '../../lib/subscriptionEngine';
import { ensureAccessibleTheme } from '../../lib/brandTheme';
import { CampusLogo } from '../shared/CampusBrand';
import { MaxModeWorkspace } from './MaxModeWorkspace';
import { PaymentSimulator } from './PaymentSimulator';

interface SetupWizardProps {
  existingColleges: CollegeSummary[];
  existingSlugs: string[];
  authMode: 'guest' | 'demo' | 'real';
  onCancel: () => void;
  onCompleteWizard: (
    college: CollegeSummary,
    site: CollegeSiteConfig,
    importedStudents: StudentRecord[]
  ) => Promise<void>;
  onOpenGeneratedSite?: (slug: string) => void;
  onOpenAdminPortal?: (collegeId: string) => void;
}

interface WebsiteCandidate {
  title: string;
  url: string;
  domain: string;
  snippet: string;
  affiliationHint?: string;
  verifiedSource: 'directory' | 'google-search';
}

interface FullDiscoveryResponse {
  collegeName: string;
  sourceUrl: string | null;
  fetchStatus: 'fetched' | 'skipped' | 'blocked';
  retrievedAt: string;
  overview: string;
  history: string;
  vision: string;
  mission: string;
  chairmanName?: string;
  chairmanMessage?: string;
  principalName?: string;
  principalMessage?: string;
  managementSummary?: string;
  accreditation: string;
  departments: string[];
  facilities: string[];
  placementsSummary: string;
  placementsHighlights?: string[];
  achievements: string[];
  events: string[];
  contactEmails: string[];
  contactPhones: string[];
  socialLinks: string[];
  brochureLinks?: string[];
  logoUrl?: string;
  heroImage?: string;
  photos?: DiscoveredPhoto[];
  brandTheme?: CollegeBrandTheme;
  sectionProvenance?: Record<DiscoverySectionKey, SectionProvenance>;
  missingFields: string[];
  crawledPagesCount?: number;
  fetchWarnings?: string[];
  modelUsed?: string;
  sourceMode: string;
  cacheHit?: boolean;
}

const STAGES = [
  { id: 1, title: 'Essential Info', subtitle: 'Identity, scale & official URL' },
  { id: 2, title: 'Smart Plan', subtitle: 'Best-fit subscription recommendation' },
  { id: 3, title: 'Demo Payment', subtitle: 'Simulated checkout (₹0 real charge)' },
  { id: 4, title: 'Generation Mode', subtitle: 'Animated Default vs. Max Builder' },
];

const ERP_MODULE_CHOICES = [
  { id: 'website', label: 'Public Website' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'admissions', label: 'Admissions' },
  { id: 'notices', label: 'Notices & Circulars' },
  { id: 'exams', label: 'Exams & Results' },
  { id: 'fees', label: 'Fees & Receipts' },
  { id: 'library', label: 'Library' },
  { id: 'hostel', label: 'Hostel & Mess' },
  { id: 'transport', label: 'Transport' },
  { id: 'placements', label: 'Placements' },
  { id: 'ai', label: 'AI Assistant & Docs' },
];

const INSTITUTION_TYPES = [
  'Engineering & Technology',
  'Arts & Sciences',
  'Management & Commerce',
  'Medical & Pharmacy',
  'Polytechnic / Diploma',
  'University / Group of Institutions',
];

const DEFAULT_STEPS = [
  'Inspecting official college website & sitemap',
  'Cross-checking verified public institutional facts',
  'Matching official logo & campus photographs',
  'Extracting brand colors & checking readability contrast',
  'Opening complete website in private preview mode',
];

export function SetupWizard({
  existingColleges,
  existingSlugs,
  authMode,
  onCancel,
  onCompleteWizard,
  onOpenGeneratedSite,
}: SetupWizardProps) {
  const [stage, setStage] = useState<number>(1);
  const [globalError, setGlobalError] = useState('');
  const [activeMaxWorkspace, setActiveMaxWorkspace] = useState(false);

  // Stage 1: All essential college information
  const [collegeName, setCollegeName] = useState('');
  const [collegeCode, setCollegeCode] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [universityAffiliation, setUniversityAffiliation] = useState('');
  const [location, setLocation] = useState('');
  const [adminName, setAdminName] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [customSlug, setCustomSlug] = useState('');

  // Official site search state
  const [searchingSite, setSearchingSite] = useState(false);
  const [searchCandidates, setSearchCandidates] = useState<WebsiteCandidate[]>([]);
  const [searchMessage, setSearchMessage] = useState('');
  const [confirmedWebsiteUrl, setConfirmedWebsiteUrl] = useState('');

  // Stage 2: Smart Subscription Selection (also fed by Stage 1 type/students/faculty)
  const tiers = useMemo(() => loadPricingTiers(), []);
  const [requirements, setRequirements] = useState<CollegeRequirementInput>({
    institutionType: 'Engineering & Technology',
    studentCount: 650,
    facultyCount: 50,
    departmentCount: 6,
    campusCount: 1,
    requiredModules: ['website', 'attendance', 'admissions', 'notices'],
    aiLevel: 'basic',
    monthlyBudget: 2500,
    existingErp: 'spreadsheets',
  });
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [selectedTierId, setSelectedTierId] = useState<PricingTierId | null>(null);

  const recommendation = useMemo(
    () => recommendBestPlan(requirements, tiers),
    [requirements, tiers]
  );
  const activeTierId: PricingTierId = selectedTierId || recommendation.recommendedTier;
  const activeTier = useMemo(
    () => tiers.find((t) => t.id === activeTierId) || recommendation.tier,
    [tiers, activeTierId, recommendation.tier]
  );

  // Stage 3: Simulated Payment Receipt state
  const [demoPaymentReceipt, setDemoPaymentReceipt] =
    useState<SimulatedSubscriptionReceipt | null>(null);

  // Stage 4: Default Mode launch state
  const [selectedMode, setSelectedMode] = useState<'default' | 'max'>('default');
  const [manualNotes, setManualNotes] = useState('');
  const [launching, setLaunching] = useState(false);
  const [progressIdx, setProgressIdx] = useState(-1);
  const [statusNote, setStatusNote] = useState('');

  const collegesForCheck = useMemo(() => {
    const list = existingColleges.map((c) => ({
      name: c.name,
      slug: c.slug,
      officialEmail: c.officialEmail,
    }));
    const seen = new Set(list.map((c) => c.slug.toLowerCase()));
    for (const s of existingSlugs) {
      if (!seen.has(s.toLowerCase())) list.push({ name: '', slug: s, officialEmail: '' });
    }
    return list;
  }, [existingColleges, existingSlugs]);

  const effectiveSlug = useMemo(() => {
    const base = customSlug.trim() || collegeCode.trim() || collegeName.trim();
    return sanitizeSlug(base);
  }, [customSlug, collegeCode, collegeName]);

  const slugCheck = useMemo(
    () => validateUniqueSlug(effectiveSlug, collegesForCheck),
    [effectiveSlug, collegesForCheck]
  );

  const logoInitials = useMemo(() => {
    const parts = collegeName.trim().split(/\s+/).filter(Boolean);
    return parts.map((p) => p[0]).join('').slice(0, 2).toUpperCase() || 'CO';
  }, [collegeName]);

  const handleFindOfficialWebsite = async () => {
    setGlobalError('');
    setSearchMessage('');
    if (collegeName.trim().length < 3) {
      setGlobalError('Enter the official college name first before searching for its website.');
      return;
    }
    setSearchingSite(true);
    try {
      const resp = await fetch('/api/discovery/search-official-site', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collegeName: collegeName.trim(), location: location.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Website search failed.');
      setSearchCandidates(Array.isArray(data.candidates) ? data.candidates : []);
      setSearchMessage(data.message || '');
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Unable to search for the official website right now.'
      );
    } finally {
      setSearchingSite(false);
    }
  };

  const handleConfirmCandidate = (cand: WebsiteCandidate) => {
    setWebsiteUrl(cand.url);
    setConfirmedWebsiteUrl(cand.url);
    if (!universityAffiliation.trim() && cand.affiliationHint) {
      setUniversityAffiliation(cand.affiliationHint);
    }
    setSearchMessage(`Confirmed official website: ${cand.domain}`);
  };

  const validateStage1 = (): boolean => {
    if (collegeName.trim().length < 3) {
      setGlobalError('Official college name is required.');
      return false;
    }
    if (!location.trim()) {
      setGlobalError('College location (City, State) is required.');
      return false;
    }
    if (!adminName.trim()) {
      setGlobalError('Authorized representative name is required.');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(officialEmail.trim())) {
      setGlobalError('Enter a valid official email address.');
      return false;
    }
    if (contactNumber.trim().length < 7) {
      setGlobalError('Enter a valid contact phone number.');
      return false;
    }
    if (!slugCheck.valid) {
      setGlobalError(slugCheck.error || 'Choose a unique campus URL slug.');
      return false;
    }
    if (websiteUrl.trim() && !confirmedWebsiteUrl) {
      setConfirmedWebsiteUrl(websiteUrl.trim());
    }
    setGlobalError('');
    return true;
  };

  const toggleRequirementModule = (id: string) => {
    setRequirements((prev) => ({
      ...prev,
      requiredModules: prev.requiredModules.includes(id)
        ? prev.requiredModules.filter((m) => m !== id)
        : [...prev.requiredModules, id],
    }));
  };

  const computePriceForCycle = (tierId: PricingTierId): number => {
    const t = tiers.find((x) => x.id === tierId) || recommendation.tier;
    if (billingCycle === 'monthly') return t.monthlyPrice;
    return Math.round(t.monthlyPrice * 12 * (1 - t.annualDiscountPct / 100));
  };

  const renderTierCardPrice = (tierId: PricingTierId) => {
    const t = tiers.find((x) => x.id === tierId) || recommendation.tier;
    if (t.monthlyPrice === 0) return { main: '₹0', sub: 'Free preview' };
    if (billingCycle === 'monthly') {
      return {
        main: `₹${t.monthlyPrice.toLocaleString('en-IN')}`,
        sub: '/month',
      };
    }
    const monthlyEq = Math.round(t.monthlyPrice * (1 - t.annualDiscountPct / 100));
    return {
      main: `₹${monthlyEq.toLocaleString('en-IN')}`,
      sub: `/mo billed yearly (${t.annualDiscountPct}% off)`,
    };
  };

  const handleLaunchDefaultMode = async (skipNetwork = false) => {
    setGlobalError('');
    if (!slugCheck.valid) {
      setGlobalError(slugCheck.error || 'Choose a unique campus URL slug.');
      return;
    }
    setLaunching(true);
    setProgressIdx(0);
    setStatusNote(skipNetwork ? 'Preparing blank institutional preview...' : DEFAULT_STEPS[0]);

    let timer: number | undefined;
    if (!skipNetwork) {
      timer = window.setInterval(() => {
        setProgressIdx((prev) => {
          const next = Math.min(prev + 1, 3);
          setStatusNote(DEFAULT_STEPS[next]);
          return next;
        });
      }, 2200);
    }

    let discovered: FullDiscoveryResponse | null = null;
    try {
      if (!skipNetwork) {
        const resp = await fetch('/api/discovery/full-crawl', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            collegeName: collegeName.trim(),
            location: location.trim(),
            university: universityAffiliation.trim(),
            url: (confirmedWebsiteUrl || websiteUrl).trim(),
            manualNotes: manualNotes.trim(),
          }),
        });
        const data = (await resp.json()) as FullDiscoveryResponse & { error?: string };
        if (resp.ok) discovered = data;
      }
    } catch {
      setStatusNote('Official site unreachable — opening private preview for quick editing.');
    } finally {
      if (timer) window.clearInterval(timer);
    }

    setProgressIdx(4);
    setStatusNote(DEFAULT_STEPS[4]);

    try {
      const now = new Date().toISOString();
      const collegeId = `${effectiveSlug}-${Date.now().toString(36).slice(-4)}`;
      const selectedModules = Array.from(
        new Set([...getSuggestedModules(requirements.institutionType), ...requirements.requiredModules])
      );
      const discoveredDepts = discovered?.departments?.filter(Boolean) || [];
      const safeDepartments =
        discoveredDepts.length > 0 ? discoveredDepts : getSuggestedDepartments(requirements.institutionType);

      const extractedTheme = ensureAccessibleTheme(
        discovered?.brandTheme || {
          primaryColor: '#1E40AF',
          secondaryColor: '#0F172A',
          accentColor: '#D97706',
          backgroundColor: '#F8FAFC',
          surfaceColor: '#FFFFFF',
          textColor: '#0F172A',
          appearance: 'light',
          fontPreset: 'modern-institutional',
          headerStyle: 'classic',
          footerStyle: 'columns',
          buttonStyle: 'rounded',
        }
      );

      const photos: DiscoveredPhoto[] = Array.isArray(discovered?.photos)
        ? discovered.photos.map((p, idx) => ({
            ...p,
            id: p.id || `photo_${idx}_${collegeId}`,
            approved: p.approved !== false,
            proxyAllowed: p.proxyAllowed !== false,
          }))
        : [];

      const heroImage =
        discovered?.heroImage ||
        photos.find((p) => p.category === 'hero')?.url ||
        photos.find((p) => p.category !== 'logo')?.url ||
        undefined;

      const logoUrl =
        discovered?.logoUrl || photos.find((p) => p.category === 'logo')?.url || undefined;

      const discoveryMeta: CollegeDiscoveryMeta = {
        sourceUrl: discovered?.sourceUrl || confirmedWebsiteUrl || websiteUrl.trim() || null,
        crawledPagesCount: discovered?.crawledPagesCount || 0,
        retrievedAt: discovered?.retrievedAt || now,
        sourceMode: discovered?.sourceMode || (skipNetwork ? 'manual' : 'fallback'),
        modelUsed: discovered?.modelUsed || 'gemini-helium',
        fetchWarnings: discovered?.fetchWarnings || [],
        cacheHit: Boolean(discovered?.cacheHit),
      };

      const college: CollegeSummary = {
        collegeId,
        name: collegeName.trim(),
        slug: effectiveSlug,
        type: requirements.institutionType,
        location: location.trim(),
        officialEmail: officialEmail.trim() || discovered?.contactEmails?.[0] || '',
        affiliation:
          discovered?.accreditation?.trim() ||
          universityAffiliation.trim() ||
          'Pending Verification',
        status: 'pending',
        plan: toLegacyFirestorePlan(activeTier.id),
        primaryColor: extractedTheme.primaryColor,
        templateId: extractedTheme.appearance === 'dark' ? 'neon-modern' : 'academic-classic',
        studentCount: 0,
        facultyCount: 1,
        departmentCount: safeDepartments.length,
        attendanceAvg: 0,
        isDemo: true,
        createdByUid: 'onboarding_admin',
        createdAt: now,
        updatedAt: now,
        modules: selectedModules,
      };

      const site: CollegeSiteConfig = {
        collegeId,
        slug: effectiveSlug,
        name: college.name,
        tagline: `Official Digital Campus of ${college.name}`,
        location: college.location,
        phone: contactNumber.trim() || discovered?.contactPhones?.[0] || '',
        email: college.officialEmail,
        affiliation: college.affiliation,
        primaryColor: extractedTheme.primaryColor,
        secondaryColor: extractedTheme.secondaryColor,
        templateId: college.templateId,
        logoInitials,
        logoUrl,
        heroImage,
        aboutText:
          discovered?.overview?.trim() ||
          `${college.name} is located in ${college.location}. Open Edit Website in the preview toolbar to refine institutional details.`,
        historyText: discovered?.history?.trim() || undefined,
        visionText: discovered?.vision?.trim() || '',
        missionText: discovered?.mission?.trim() || '',
        chairmanName: discovered?.chairmanName?.trim() || '',
        chairmanMessage:
          discovered?.chairmanMessage?.trim() || discovered?.managementSummary?.trim() || '',
        principalName: discovered?.principalName?.trim() || adminName.trim(),
        principalMessage: discovered?.principalMessage?.trim() || '',
        facilitiesSummary: discovered?.facilities?.length ? discovered.facilities : undefined,
        placementsSummary: discovered?.placementsSummary?.trim() || undefined,
        placementsHighlights: discovered?.placementsHighlights?.length
          ? discovered.placementsHighlights
          : undefined,
        achievements: discovered?.achievements?.length ? discovered.achievements : undefined,
        socialLinks: discovered?.socialLinks?.length ? discovered.socialLinks : undefined,
        brochureLinks: discovered?.brochureLinks?.length ? discovered.brochureLinks : undefined,
        discoveredPhotos: photos.length > 0 ? photos : undefined,
        brandTheme: extractedTheme,
        detectedBrandBaseline: extractedTheme,
        sectionProvenance: discovered?.sectionProvenance,
        discoveryMeta,
        generationMode: 'default',
        draftVersions: [
          {
            versionId: `v_${Date.now().toString(36)}`,
            label: 'Initial Default Mode Draft',
            createdAt: now,
            reason: 'Initial quick website generation',
            tagline: `Official Digital Campus of ${college.name}`,
            aboutText: discovered?.overview?.trim() || `${college.name} is located in ${college.location}.`,
            visionText: discovered?.vision?.trim() || '',
            missionText: discovered?.mission?.trim() || '',
            primaryColor: extractedTheme.primaryColor,
            secondaryColor: extractedTheme.secondaryColor,
            brandTheme: extractedTheme,
            facilitiesSummary: discovered?.facilities,
            placementsSummary: discovered?.placementsSummary,
          },
        ],
        enabledPages: WEBSITE_PAGES_CATALOG.map((p) => p.id),
        departments: safeDepartments.map((d, idx) => ({
          id: `${collegeId}_dept_${idx}`,
          name: d,
          code: d.replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase() || `D${idx + 1}`,
          hod: 'To be assigned',
          facultyCount: 0,
          studentCount: 0,
          summary: `Department of ${d} at ${college.name}.`,
        })),
        events: (discovered?.events || []).map((ev, idx) => ({
          id: `${collegeId}_ev_${idx}`,
          title: ev,
          date: 'Verified Update',
          category: 'Announcement',
          location: college.location,
          description: `Source: ${discoveryMeta.sourceUrl || 'Verified public discovery'}.`,
        })),
        showPoweredBy: false,
        isPublished: false,
        representativeVerified: false,
        updatedAt: now,
      };

      const billedAmount = demoPaymentReceipt?.simulatedAmount ?? computePriceForCycle(activeTier.id);
      saveTenantSubscription({
        collegeId,
        tierId: activeTier.id,
        billingCycle,
        status: activeTier.id === 'trial' ? 'trial' : 'active',
        renewalDate: new Date(
          Date.now() + (billingCycle === 'annual' ? 365 : 30) * 86400 * 1000
        )
          .toISOString()
          .slice(0, 10),
        studentLimit: activeTier.maxStudents,
        aiDailyLimit: activeTier.aiDailyRequests,
        isSimulatedDemo: true,
        paymentMethod: demoPaymentReceipt?.method,
        transactionId: demoPaymentReceipt?.transactionId,
        billingHistory: [
          {
            invoiceNo:
              demoPaymentReceipt?.receiptNo ||
              `DEMO-${effectiveSlug.slice(0, 4).toUpperCase()}-2026-001`,
            date: now.slice(0, 10),
            planName: activeTier.name,
            cycle: billingCycle,
            amount: billedAmount,
            status: billedAmount === 0 ? 'free' : 'simulated_paid',
            transactionId: demoPaymentReceipt?.transactionId,
            paymentMethod: demoPaymentReceipt?.methodLabel,
          },
        ],
        updatedAt: now,
      });

      await onCompleteWizard(college, site, []);
      if (onOpenGeneratedSite) {
        onOpenGeneratedSite(college.slug);
      }
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Unable to build your digital campus preview.'
      );
      setLaunching(false);
    }
  };

  if (activeMaxWorkspace && onOpenGeneratedSite) {
    return (
      <MaxModeWorkspace
        authMode={authMode}
        onBack={() => setActiveMaxWorkspace(false)}
        onCompleteWizard={onCompleteWizard}
        onOpenGeneratedSite={onOpenGeneratedSite}
        input={{
          collegeName: collegeName.trim(),
          collegeCode: collegeCode.trim(),
          location: location.trim(),
          affiliation: universityAffiliation.trim(),
          institutionType: requirements.institutionType,
          studentCount: requirements.studentCount,
          facultyCount: requirements.facultyCount,
          adminName: adminName.trim(),
          officialEmail: officialEmail.trim(),
          contactNumber: contactNumber.trim(),
          websiteUrl: (confirmedWebsiteUrl || websiteUrl).trim(),
          slug: effectiveSlug,
          planTierId: activeTier.id,
          planName: activeTier.name,
          billingCycle,
          planAmount: computePriceForCycle(activeTier.id),
          planMaxStudents: activeTier.maxStudents,
          planAiDaily: activeTier.aiDailyRequests,
          requiredModules: requirements.requiredModules,
          demoPaymentReceipt: demoPaymentReceipt
            ? {
                transactionId: demoPaymentReceipt.transactionId,
                receiptNo: demoPaymentReceipt.receiptNo,
                method: demoPaymentReceipt.method,
                methodLabel: demoPaymentReceipt.methodLabel,
                amount: demoPaymentReceipt.simulatedAmount,
                status: demoPaymentReceipt.status,
              }
            : undefined,
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-card)] pb-5">
          <div className="flex items-center gap-4">
            <CampusLogo />
            <div className="border-l border-[var(--border-card)] pl-4">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Sparkles className="h-4 w-4 text-[#C084FC]" />
                CampusOS Dual Website Generator
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                4 steps · Smart Plan · Simulated Payment (₹0) · Default Quick vs. Max Builder
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to CampusOS
          </button>
        </header>

        {/* 4-Step Progress Bar */}
        <nav className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {STAGES.map((st) => {
            const done = stage > st.id;
            const current = stage === st.id;
            return (
              <div
                key={st.id}
                className={`rounded-xl border px-3.5 py-3 transition-all ${
                  current
                    ? 'border-[#A855F7] bg-[#7C3AED]/15 text-white'
                    : done
                      ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#A7F3D0]'
                      : 'border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-extrabold ${
                      current
                        ? 'bg-[#7C3AED] text-white'
                        : done
                          ? 'bg-[#10B981] text-[#052e16]'
                          : 'bg-white/10 text-[var(--text-muted)]'
                    }`}
                  >
                    {done ? <Check className="h-3 w-3" /> : st.id}
                  </span>
                  <span>{st.title}</span>
                </div>
                <div className="mt-0.5 pl-7 text-[11px] opacity-80">{st.subtitle}</div>
              </div>
            );
          })}
        </nav>

        {globalError && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <span>{globalError}</span>
          </div>
        )}

        {/* STAGE 1: ESSENTIAL COLLEGE INFO */}
        {stage === 1 && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="campus-card space-y-5 p-6 lg:col-span-8">
              <div>
                <h1 className="text-xl font-extrabold">1. Essential College Information</h1>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Enter verified institutional essentials. Leave the website URL blank if unsure — we’ll find the official site and ask you to confirm before importing.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Official College Name *
                  </label>
                  <input
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="e.g. Chaitanya Bharathi Institute of Technology"
                    className="campus-input w-full px-4 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    College Code (Optional)
                  </label>
                  <input
                    value={collegeCode}
                    onChange={(e) => setCollegeCode(e.target.value.toUpperCase())}
                    placeholder="e.g. CBIT / SVCE / SREC"
                    className="campus-input w-full px-4 py-2.5 font-mono-num text-sm uppercase"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    College Location (City, State) *
                  </label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Hyderabad, Telangana"
                    className="campus-input w-full px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Official Website URL (Optional)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={websiteUrl}
                      onChange={(e) => {
                        setWebsiteUrl(e.target.value);
                        setConfirmedWebsiteUrl('');
                      }}
                      placeholder="https://www.yourcollege.ac.in"
                      className="campus-input min-w-[220px] flex-1 px-4 py-2.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleFindOfficialWebsite}
                      disabled={searchingSite}
                      className="campus-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-[#C084FC] disabled:opacity-50"
                    >
                      {searchingSite ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Search className="h-3.5 w-3.5" />
                      )}
                      Find Official Website
                    </button>
                  </div>
                </div>

                {searchCandidates.length > 0 && (
                  <div className="sm:col-span-2 space-y-2 rounded-xl border border-[#A855F7]/30 bg-[#7C3AED]/10 p-4">
                    <div className="text-xs font-bold text-[#E9D5FF]">
                      Confirm your official college website before importing:
                    </div>
                    <div className="space-y-2">
                      {searchCandidates.map((cand) => {
                        const isSelected = confirmedWebsiteUrl === cand.url;
                        return (
                          <div
                            key={cand.url}
                            className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs ${
                              isSelected
                                ? 'border-[#10B981] bg-[#10B981]/10'
                                : 'border-white/10 bg-[#0B1022]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-white">{cand.title}</div>
                              <div className="truncate font-mono-num text-[11px] text-[#C084FC]">
                                {cand.url}
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-400">{cand.snippet}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleConfirmCandidate(cand)}
                              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                                isSelected
                                  ? 'bg-[#10B981] text-[#052e16]'
                                  : 'bg-[#7C3AED] text-white hover:brightness-110'
                              }`}
                            >
                              {isSelected ? 'Confirmed' : 'Confirm Site'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {searchMessage && (
                  <div className="sm:col-span-2 text-xs text-[#A7F3D0]">{searchMessage}</div>
                )}

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    University Affiliation / Accreditation
                  </label>
                  <input
                    value={universityAffiliation}
                    onChange={(e) => setUniversityAffiliation(e.target.value)}
                    placeholder="e.g. Osmania University · AICTE Approved · Autonomous"
                    className="campus-input w-full px-4 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Institution Type
                  </label>
                  <select
                    value={requirements.institutionType}
                    onChange={(e) => {
                      setRequirements((r) => ({ ...r, institutionType: e.target.value }));
                      setSelectedTierId(null);
                    }}
                    className="campus-input w-full px-4 py-2.5 text-sm"
                  >
                    {INSTITUTION_TYPES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      Total Students
                    </label>
                    <input
                      type="number"
                      min={10}
                      value={requirements.studentCount}
                      onChange={(e) => {
                        setRequirements((r) => ({
                          ...r,
                          studentCount: Number(e.target.value) || 0,
                        }));
                        setSelectedTierId(null);
                      }}
                      className="campus-input w-full px-3 py-2.5 font-mono-num text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      Faculty &amp; Staff
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={requirements.facultyCount}
                      onChange={(e) =>
                        setRequirements((r) => ({
                          ...r,
                          facultyCount: Number(e.target.value) || 1,
                        }))
                      }
                      className="campus-input w-full px-3 py-2.5 font-mono-num text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Authorized Representative Name *
                  </label>
                  <input
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Dr. / Prof. Full Name"
                    className="campus-input w-full px-4 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Official Email Address *
                  </label>
                  <input
                    type="email"
                    value={officialEmail}
                    onChange={(e) => setOfficialEmail(e.target.value)}
                    placeholder="principal@college.ac.in"
                    className="campus-input w-full px-4 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Contact Number *
                  </label>
                  <input
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder="+91 90000 12345"
                    className="campus-input w-full px-4 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    Public Website Slug
                  </label>
                  <input
                    value={customSlug}
                    onChange={(e) => setCustomSlug(e.target.value)}
                    placeholder={effectiveSlug || 'your-college'}
                    className="campus-input w-full px-4 py-2.5 font-mono-num text-sm"
                  />
                  <div
                    className={`mt-1 text-[11px] font-semibold ${
                      slugCheck.valid ? 'text-[#A7F3D0]' : 'text-rose-300'
                    }`}
                  >
                    {slugCheck.valid
                      ? `/campus/${slugCheck.slug}`
                      : slugCheck.error || 'Choose a unique campus URL'}
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-[var(--border-card)] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    if (validateStage1()) setStage(2);
                  }}
                  className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold"
                >
                  Continue to Smart Plan <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <aside className="space-y-4 lg:col-span-4">
              <div className="campus-card-glow space-y-3 p-5 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#C084FC]">
                  <ShieldCheck className="h-4 w-4" /> Two Distinct Builders
                </div>
                <ul className="space-y-2 leading-relaxed text-[var(--text-secondary)]">
                  <li>• <strong>Default Mode:</strong> Fast discovery &amp; template builder at low cost.</li>
                  <li>• <strong>Max Mode:</strong> Deep multi-page research, 22-category photo library, hardened AI Studio prompt handoff, safe import &amp; bespoke layout composer.</li>
                  <li>• Both keep every college isolated with a single <strong>CampusOS Login</strong>.</li>
                </ul>
              </div>
            </aside>
          </div>
        )}

        {/* STAGE 2: SMART SUBSCRIPTION RECOMMENDATION */}
        {stage === 2 && (
          <div className="mt-6 space-y-6">
            <div className="campus-card space-y-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-xl font-extrabold">2. Smart Plan Recommendation</h1>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Recommends the <strong className="text-white">lowest-priced plan</strong> fitting {requirements.studentCount} students, {requirements.facultyCount} staff, and your selected ERP modules.
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`rounded-lg px-3.5 py-1.5 transition ${
                      billingCycle === 'monthly'
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('annual')}
                    className={`rounded-lg px-3.5 py-1.5 transition ${
                      billingCycle === 'annual'
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    Yearly · Save 15–20%
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    Departments
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={requirements.departmentCount}
                    onChange={(e) =>
                      setRequirements((r) => ({
                        ...r,
                        departmentCount: Number(e.target.value) || 1,
                      }))
                    }
                    className="campus-input w-full px-3 py-2 font-mono-num text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    Monthly Budget (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={requirements.monthlyBudget}
                    onChange={(e) =>
                      setRequirements((r) => ({ ...r, monthlyBudget: Number(e.target.value) || 0 }))
                    }
                    className="campus-input w-full px-3 py-2 font-mono-num text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">
                    AI Feature Level
                  </label>
                  <select
                    value={requirements.aiLevel}
                    onChange={(e) => {
                      setRequirements((r) => ({
                        ...r,
                        aiLevel: e.target.value as CollegeRequirementInput['aiLevel'],
                      }));
                      setSelectedTierId(null);
                    }}
                    className="campus-input w-full px-3 py-2 text-xs"
                  >
                    <option value="none">None / Minimal</option>
                    <option value="basic">Basic Assistant</option>
                    <option value="full">Full AI + Document Studio</option>
                    <option value="advanced">Advanced High-Quota AI</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">
                  Required ERP Modules
                </div>
                <div className="flex flex-wrap gap-2">
                  {ERP_MODULE_CHOICES.map((mod) => {
                    const active = requirements.requiredModules.includes(mod.id);
                    return (
                      <button
                        type="button"
                        key={mod.id}
                        onClick={() => {
                          toggleRequirementModule(mod.id);
                          setSelectedTierId(null);
                        }}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-[#A855F7] bg-[#7C3AED]/20 text-white'
                            : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] hover:text-white'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {mod.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[#A855F7]/40 bg-gradient-to-r from-[#7C3AED]/20 via-[#1E1B4B]/40 to-[#2563EB]/20 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E9D5FF]">
                      <Sparkles className="h-3.5 w-3.5" /> Recommended Lowest-Priced Plan
                    </div>
                    <div className="text-2xl font-extrabold text-white">
                      {recommendation.tier.name}{' '}
                      <span className="font-mono-num text-lg text-[#C084FC]">
                        · ₹{recommendation.monthlyCost.toLocaleString('en-IN')}/mo
                      </span>
                    </div>
                    <p
                      className={`text-xs font-semibold ${
                        recommendation.overBudget ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {recommendation.budgetNote}
                    </p>
                  </div>
                  <div className="rounded-xl bg-black/30 px-4 py-2.5 text-right">
                    <div className="text-[10px] uppercase text-slate-400">Est. Annual Total</div>
                    <div className="font-mono-num text-sm font-bold text-white">
                      ₹{recommendation.annualTotal.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {tiers.map((tier) => {
                const isRecommended = recommendation.recommendedTier === tier.id;
                const isSelected = activeTierId === tier.id;
                const price = renderTierCardPrice(tier.id);
                return (
                  <div
                    key={tier.id}
                    className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                      isSelected
                        ? 'border-[#A855F7] bg-[#7C3AED]/15 shadow-lg shadow-purple-900/30'
                        : tier.highlighted
                          ? 'border-[#6366F1]/50 bg-[#10172F]'
                          : 'border-[var(--border-card)] bg-[var(--bg-surface)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-extrabold text-white">{tier.name}</h3>
                        {isRecommended && (
                          <span className="rounded-md bg-[#7C3AED] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                            Best Fit
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">{tier.tagline}</p>
                      <div className="mt-4 border-b border-white/10 pb-4">
                        <div className="font-mono-num text-3xl font-extrabold text-white">
                          {price.main}
                          {tier.id === 'enterprise' && '+'}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">{price.sub}</div>
                      </div>
                      <ul className="mt-4 space-y-2 text-xs text-[var(--text-secondary)]">
                        {tier.features.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedTierId(tier.id)}
                      className={`mt-5 w-full rounded-xl py-2.5 text-xs font-bold transition ${
                        isSelected
                          ? 'bg-[#10B981] text-[#052e16]'
                          : 'border border-white/15 bg-white/5 text-white hover:bg-white/15'
                      }`}
                    >
                      {isSelected ? `✓ Selected ${tier.name}` : `Choose ${tier.name}`}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="campus-card flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="max-w-xl space-y-1 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#10B981]">
                  <Lock className="h-3.5 w-3.5" /> Security &amp; Data Ownership Included Free
                </div>
                <p className="text-[var(--text-muted)]">
                  Checkout is <strong className="text-white">simulated at ₹0 cost</strong> for hackathon demo mode.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStage(1)}
                  className="campus-btn-secondary rounded-xl px-4 py-2.5 text-xs font-semibold"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => setStage(3)}
                  className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold"
                >
                  <CreditCard className="h-4 w-4" />
                  Proceed to Simulated Checkout →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 3: SIMULATED PAYMENT CHECKOUT */}
        {stage === 3 && (
          <PaymentSimulator
            collegeName={collegeName.trim() || 'Your College'}
            collegeSlug={effectiveSlug || 'demo-campus'}
            selectedTier={activeTier}
            billingCycle={billingCycle}
            enabledModules={Array.from(
              new Set([...getSuggestedModules(requirements.institutionType), ...requirements.requiredModules])
            )}
            existingReceipt={demoPaymentReceipt}
            onChangeBillingCycle={setBillingCycle}
            onChangeSubscription={() => setStage(2)}
            onPaymentSuccess={(rcpt) => setDemoPaymentReceipt(rcpt)}
            onContinueToGeneration={() => setStage(4)}
          />
        )}

        {/* STAGE 4: ANIMATED DUAL WEBSITE GENERATION MODE SELECTOR */}
        {stage === 4 && (
          <div className="mt-6 space-y-6 animate-campus-fade-up">
            {demoPaymentReceipt && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <Check className="h-4 w-4 text-emerald-300" />
                  Simulated payment confirmed for <strong>{demoPaymentReceipt.planName}</strong> (
                  <span className="font-mono-num">{demoPaymentReceipt.transactionId}</span>) · Real charge:{' '}
                  <strong className="font-mono-num text-emerald-300">₹0</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setStage(3)}
                  className="font-bold text-emerald-300 underline hover:opacity-80"
                >
                  View Receipt
                </button>
              </div>
            )}

            <div className="text-center">
              <h1 className="text-2xl font-extrabold text-white">
                4. Choose Website Generation Mode
              </h1>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Simulated subscription entitlements are active in your isolated demo workspace. Select a builder for{' '}
                <strong className="text-white">{collegeName}</strong>.
              </p>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {/* DEFAULT MODE WITH ANIMATED PREVIEW */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => setSelectedMode('default')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelectedMode('default');
                }}
                className={`group cursor-pointer rounded-2xl border p-6 transition-all duration-300 ${
                  selectedMode === 'default'
                    ? 'border-[#10B981] bg-[#10B981]/10 shadow-xl shadow-emerald-950/40 -translate-y-0.5'
                    : 'border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-emerald-400/50 hover:-translate-y-0.5'
                }`}
              >
                {/* Animated Mini Website Preview — Default Mode */}
                <div className="relative mb-5 overflow-hidden rounded-xl border border-white/10 bg-[#0A1024] p-3">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-rose-400/80" />
                      <span className="h-2 w-2 rounded-full bg-amber-400/80" />
                      <span className="h-2 w-2 rounded-full bg-emerald-400/80" />
                    </div>
                    <span className="font-mono-num text-[9px] text-emerald-300">
                      Template Auto-Fill · Fast
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-2">
                    <div className="animate-campus-shimmer h-14 rounded-lg border border-emerald-400/20 p-2.5">
                      <div className="h-2 w-24 rounded bg-emerald-300/70" />
                      <div className="mt-1.5 h-1.5 w-36 rounded bg-white/30" />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className="animate-campus-float rounded-md border border-white/10 bg-white/[0.04] p-2"
                          style={{ animationDelay: `${i * 0.25}s` }}
                        >
                          <div className="h-1.5 w-8 rounded bg-emerald-400/60" />
                          <div className="mt-1 h-1.5 w-full rounded bg-white/20" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                    <Zap className="h-5 w-5" />
                  </div>
                  <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-300">
                    Fast · Low Resource
                  </span>
                </div>
                <h2 className="mt-4 text-xl font-extrabold text-white">Default Mode</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Uses existing CampusOS templates with standard discovery and automatic content placement for quick preview onboarding.
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-200">
                  <li>• Existing proven CampusOS templates</li>
                  <li>• Standard institutional discovery (up to 9 pages)</li>
                  <li>• Automatic content &amp; brand color placement</li>
                  <li>• Instant private preview with edit toolbar</li>
                </ul>
              </div>

              {/* MAX MODE WITH ANIMATED PREVIEW */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedMode('max');
                  if (onOpenGeneratedSite) setActiveMaxWorkspace(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setSelectedMode('max');
                    if (onOpenGeneratedSite) setActiveMaxWorkspace(true);
                  }
                }}
                className={`group cursor-pointer rounded-2xl border p-6 transition-all duration-300 ${
                  selectedMode === 'max'
                    ? 'border-[#A855F7] bg-[#7C3AED]/15 shadow-xl shadow-purple-950/50 -translate-y-0.5'
                    : 'border-[var(--border-card)] bg-[var(--bg-surface)] hover:border-[#A855F7]/60 hover:-translate-y-0.5'
                }`}
              >
                {/* Animated Mini Website Preview — Max Mode */}
                <div className="relative mb-5 overflow-hidden rounded-xl border border-[#A855F7]/25 bg-[#0A0E24] p-3">
                  <div className="animate-campus-scan pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-[#A855F7]/20 to-transparent" />
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#A855F7]" />
                      <span className="h-2 w-2 rounded-full bg-[#6366F1]" />
                      <span className="h-2 w-2 rounded-full bg-cyan-400" />
                    </div>
                    <span className="font-mono-num text-[9px] text-[#E9D5FF]">
                      Deep Crawl · 22 Photo Categories
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-12 gap-2">
                    <div className="col-span-7 space-y-1.5 rounded-lg border border-[#A855F7]/25 bg-[#7C3AED]/15 p-2.5">
                      <div className="h-2 w-20 rounded bg-[#C084FC]" />
                      <div className="h-1.5 w-full rounded bg-white/30" />
                      <div className="h-1.5 w-3/4 rounded bg-white/20" />
                    </div>
                    <div className="col-span-5 grid grid-cols-2 gap-1">
                      {[0, 1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className="animate-campus-float h-6 rounded border border-white/10 bg-gradient-to-br from-[#7C3AED]/30 to-blue-500/20"
                          style={{ animationDelay: `${i * 0.18}s` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#7C3AED]/25 text-[#E9D5FF]">
                    <Layers className="h-5 w-5" />
                  </div>
                  <span className="rounded-lg bg-[#7C3AED]/30 px-2.5 py-1 text-[10px] font-bold uppercase text-[#E9D5FF]">
                    Deep Research · Custom
                  </span>
                </div>
                <h2 className="mt-4 text-xl font-extrabold text-white">Max Mode</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Opens the built-in Max Mode Studio workspace right inside CampusOS, auto-collects real details &amp; images from the college URL, prepares the generation prompt, and publishes straight to the Solutions page.
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-200">
                  <li>• Auto-collects real college info &amp; official photos on open</li>
                  <li>• Built-in Studio Workspace inside CampusOS (no external redirect)</li>
                  <li>• Editable prompt, photo gallery &amp; live preview right on screen</li>
                  <li>• Publishes live card directly to CampusOS Solutions page</li>
                </ul>
                <div className="mt-3 rounded-lg border border-purple-400/35 bg-purple-500/15 px-3 py-2 text-[11px] font-semibold text-purple-100">
                  Click to open Max Mode Workspace inside CampusOS →
                </div>
              </div>
            </div>

            {selectedMode === 'default' ? (
              <div className="campus-card space-y-4 p-6">
                {!launching ? (
                  <>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        Optional Brochure / Official Notes (if the website blocks automated reading)
                      </span>
                      <textarea
                        rows={2}
                        value={manualNotes}
                        onChange={(e) => setManualNotes(e.target.value)}
                        placeholder="Optional: paste verified vision, mission, principal message, or placement summary..."
                        className="campus-input w-full px-4 py-2 text-xs"
                      />
                    </label>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setStage(3)}
                        className="campus-btn-secondary rounded-xl px-4 py-2.5 text-xs font-semibold"
                      >
                        ← Back to Payment Summary
                      </button>
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => void handleLaunchDefaultMode(true)}
                          className="campus-btn-secondary rounded-xl px-4 py-2.5 text-xs font-semibold"
                        >
                          Open Blank Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleLaunchDefaultMode(false)}
                          className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold"
                        >
                          <Globe className="h-4 w-4" />
                          Run Default Builder &amp; Open Preview
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3 rounded-xl border border-[#A855F7]/30 bg-[#0B1022] p-5">
                    <div className="flex items-center gap-2.5 text-sm font-bold text-white">
                      <Loader2 className="h-4 w-4 animate-spin text-[#C084FC]" />
                      {statusNote}
                    </div>
                    <div className="space-y-1.5">
                      {DEFAULT_STEPS.map((label, idx) => (
                        <div
                          key={label}
                          className={`flex items-center gap-2 text-xs ${
                            progressIdx > idx
                              ? 'text-emerald-300'
                              : progressIdx === idx
                                ? 'font-semibold text-white'
                                : 'text-slate-500'
                          }`}
                        >
                          {progressIdx > idx ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <span className="h-3 w-3 rounded-full border border-current" />
                          )}
                          <span>{label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="campus-card flex flex-wrap items-center justify-between gap-4 p-6">
                <div className="max-w-xl text-xs text-[var(--text-secondary)]">
                  Open the dedicated <strong className="text-white">Max Mode Workspace</strong> to run deep institutional research across up to 24 pages, inspect all 22 photo categories, copy/download the Google AI Studio prompt, import a validated bundle, or compose a unique website layout directly inside CampusOS.
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setStage(3)}
                    className="campus-btn-secondary rounded-xl px-4 py-2.5 text-xs font-semibold"
                  >
                    ← Back to Payment Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMaxWorkspace(true)}
                    className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold"
                  >
                    <Sparkles className="h-4 w-4" />
                    Launch Max Mode Workspace →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
