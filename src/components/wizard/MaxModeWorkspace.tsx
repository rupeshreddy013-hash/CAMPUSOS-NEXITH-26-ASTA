import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  Image as ImageIcon,
  Info,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  CollegeBrandTheme,
  CollegeDiscoveryMeta,
  CollegeSiteConfig,
  CollegeSummary,
  CustomLayoutBlueprint,
  DiscoveredPhoto,
  DiscoverySectionKey,
  ImportedBundleMeta,
  MaxResearchReport,
  SectionProvenance,
  StudentRecord,
} from '../../types/campus';
import { WEBSITE_PAGES_CATALOG } from '../../types/campus';
import {
  getSuggestedDepartments,
  getSuggestedModules,
} from '../../lib/campusLogic';
import { ensureAccessibleTheme } from '../../lib/brandTheme';
import {
  PricingTierId,
  saveTenantSubscription,
  toLegacyFirestorePlan,
} from '../../lib/subscriptionEngine';
import { CampusLogo, ResilientImage } from '../shared/CampusBrand';
import { prepareSandboxedPreviewHtml } from '../../lib/previewHtml';

export interface MaxModeInput {
  collegeName: string;
  collegeCode: string;
  location: string;
  affiliation: string;
  institutionType: string;
  studentCount: number;
  facultyCount: number;
  adminName: string;
  officialEmail: string;
  contactNumber: string;
  websiteUrl: string;
  slug: string;
  planTierId: PricingTierId;
  planName: string;
  billingCycle: 'monthly' | 'annual';
  planAmount: number;
  planMaxStudents: number;
  planAiDaily: number;
  requiredModules: string[];
  demoPaymentReceipt?: {
    transactionId: string;
    receiptNo: string;
    method: 'upi' | 'credit_card' | 'debit_card' | 'net_banking';
    methodLabel: string;
    amount: number;
    status: 'simulated_paid' | 'free';
  };
}

interface FeasibilityData {
  googleAiStudioBuildMode: {
    programmaticApiSupported: boolean;
    promptQueryParamSupported: boolean;
    embeddableIframeSupported: boolean;
    programmaticZipExportSupported: boolean;
    launchUrl: string;
    summary: string;
    supportedWorkflow: string[];
  };
  directGeminiLayoutComposer: {
    available: boolean;
    modelConfigured: string;
    label: string;
    freeTierCompatible: boolean;
    note: string;
  };
}

interface MaxResearchPayload {
  collegeName: string;
  sourceUrl: string | null;
  retrievedAt: string;
  overview: string;
  history: string;
  vision: string;
  mission: string;
  chairmanName: string;
  chairmanMessage: string;
  principalName: string;
  principalMessage: string;
  accreditation: string;
  departments: string[];
  programs: string[];
  publicFaculty: string[];
  facilities: string[];
  feesOverview: string;
  scholarshipsInfo: string;
  researchHighlights: string[];
  sportsInfo: string;
  cafeteriaInfo: string;
  placementsSummary: string;
  placementsHighlights: string[];
  achievements: string[];
  alumniHighlights: string[];
  events: string[];
  contactEmails: string[];
  contactPhones: string[];
  socialLinks: string[];
  brochureLinks: string[];
  logoUrl: string;
  heroImage: string;
  photos: DiscoveredPhoto[];
  brandTheme: CollegeBrandTheme;
  sectionProvenance: Record<DiscoverySectionKey, SectionProvenance>;
  googleSearchSummary?: string;
  searchSources?: Array<{ url: string; title?: string }>;
  maxResearch: MaxResearchReport;
}

interface MaxModeWorkspaceProps {
  input: MaxModeInput;
  authMode: 'guest' | 'demo' | 'real';
  onBack: () => void;
  onCompleteWizard: (
    college: CollegeSummary,
    site: CollegeSiteConfig,
    importedStudents: StudentRecord[]
  ) => Promise<void>;
  onOpenGeneratedSite: (slug: string) => void;
}

const MAX_STAGES = [
  'Discovering official college identity',
  'Researching public institutional sources',
  'Collecting detailed college information',
  'Discovering & classifying official photographs',
  'Extracting official branding & colors',
  'Preparing hardened website generation prompt',
  'Selecting generation workflow (AI Studio Export / Direct Composer)',
  'Validating generated layout, content & assets',
  'Connecting CampusOS Login & tenant isolation',
  'Preparing complete private preview',
];

export function MaxModeWorkspace({
  input,
  authMode,
  onBack,
  onCompleteWizard,
  onOpenGeneratedSite,
}: MaxModeWorkspaceProps) {
  const [feasibility, setFeasibility] = useState<FeasibilityData | null>(null);
  const [maxPages, setMaxPages] = useState(18);
  const [manualNotes, setManualNotes] = useState('');
  const [phase, setPhase] = useState<'idle' | 'researching' | 'ready' | 'building' | 'error'>('idle');
  const [completedStageCount, setCompletedStageCount] = useState(0);
  const [activeStageIndex, setActiveStageIndex] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [research, setResearch] = useState<MaxResearchPayload | null>(null);
  const [copied, setCopied] = useState(false);

  // Import validation state for Track A (Actual Google AI Studio Export / Import)
  const [importBusy, setImportBusy] = useState(false);
  const [importResult, setImportResult] = useState<{
    validationStatus: 'validated' | 'validated-with-warnings';
    bundleType: 'json-config' | 'html-snapshot';
    fileName: string;
    validatedFiles: string[];
    warnings: string[];
    blockedItems: string[];
    sanitizedPatch?: Record<string, unknown>;
    sanitizedHtmlPreview?: string;
    importedAt: string;
  } | null>(null);
  const [importError, setImportError] = useState('');
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<'prompt' | 'data' | 'preview'>('prompt');
  const [editablePrompt, setEditablePrompt] = useState('');
  const [generatingHtml, setGeneratingHtml] = useState(false);
  const [useProxyImages, setUseProxyImages] = useState(false);
  const [generatedSite, setGeneratedSite] = useState<{
    html: string;
    sources: Array<{ url: string; title?: string }>;
    generatedAt: string;
    blockedItems: string[];
    warnings: string[];
    modelUsed?: string;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const autoStartedRef = useRef(false);
  const studioRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void fetch('/api/max/feasibility')
      .then((r) => r.json())
      .then((d: FeasibilityData) => setFeasibility(d))
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (autoStartedRef.current) return;
    if (!input.collegeName.trim()) return;
    autoStartedRef.current = true;
    void handleStartResearch(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCancelResearch = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPhase('idle');
    setActiveStageIndex(null);
    setErrorMsg('Research cancelled.');
  };

  const handleStartResearch = async (forceRefresh = false) => {
    setErrorMsg('');
    setImportError('');
    setGeneratedSite(null);
    setPhase('researching');
    setCompletedStageCount(0);
    setActiveStageIndex(1);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const resp = await fetch('/api/max/deep-research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          collegeName: input.collegeName,
          collegeCode: input.collegeCode,
          location: input.location,
          university: input.affiliation,
          institutionType: input.institutionType,
          studentCount: input.studentCount,
          facultyCount: input.facultyCount,
          email: input.officialEmail,
          phone: input.contactNumber,
          slug: input.slug,
          planName: input.planName,
          url: input.websiteUrl,
          manualNotes,
          maxPages,
          forceRefresh,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Deep research failed.');
      const payload = data as MaxResearchPayload;
      setResearch(payload);
      setEditablePrompt(payload.maxResearch.generatedPrompt || '');
      setStudioOpen(true);
      setCompletedStageCount(6);
      setActiveStageIndex(6);
      setPhase('ready');
      // Automatically run stages 7 & 8 so the live preview populates with real info and photos
      await handleGenerateLiveSite(payload, payload.maxResearch.generatedPrompt || '');
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete deep research.');
      setActiveStageIndex(null);
      setPhase('error');
    } finally {
      abortRef.current = null;
    }
  };

  const activePrompt = editablePrompt || research?.maxResearch.generatedPrompt || '';

  const handleCopyPrompt = async () => {
    if (!activePrompt) return;
    try {
      await navigator.clipboard.writeText(activePrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setErrorMsg('Clipboard access was blocked by the browser. Use Download Prompt (.md) or select the text below.');
    }
  };

  const handleOpenInternalStudio = async (tab: 'prompt' | 'data' | 'preview' = 'prompt') => {
    if (activePrompt) {
      try {
        await navigator.clipboard.writeText(activePrompt);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2600);
      } catch {
        // Clipboard permission is optional inside embedded studio
      }
    }
    setStudioOpen(true);
    setStudioTab(tab);
    window.setTimeout(() => {
      studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleDownloadPrompt = () => {
    if (!activePrompt) return;
    const blob = new Blob([activePrompt], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${input.slug}-ai-studio-prompt.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportBusy(true);
    try {
      const content = await file.text();
      const resp = await fetch('/api/max/validate-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, content }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Validation failed.');
      setImportResult(data);
      setStudioOpen(true);
      setStudioTab('preview');
      setCompletedStageCount(8);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Unable to validate imported bundle.');
    } finally {
      setImportBusy(false);
    }
  };

  const handleGenerateLiveSite = async (
    overrideResearch?: MaxResearchPayload,
    overridePrompt?: string
  ): Promise<{
    html: string;
    sources: Array<{ url: string; title?: string }>;
    generatedAt: string;
    blockedItems: string[];
    warnings: string[];
    modelUsed?: string;
  } | null> => {
    const activeResearch = overrideResearch || research;
    if (!activeResearch) return null;
    const promptToUse = overridePrompt ?? (editablePrompt || activeResearch.maxResearch.generatedPrompt || '');
    setErrorMsg('');
    setGeneratingHtml(true);
    setStudioOpen(true);
    setStudioTab('preview');
    setCompletedStageCount((prev) => Math.max(prev, 6));
    setActiveStageIndex(6);
    window.setTimeout(() => {
      studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    try {
      // Stage 7 complete: Direct CampusOS Composer workflow selected
      setCompletedStageCount((prev) => Math.max(prev, 7));
      setActiveStageIndex(7);
      const resp = await fetch('/api/max/generate-site-html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collegeName: input.collegeName,
          location: input.location,
          affiliation: activeResearch.accreditation || input.affiliation,
          officialUrl: activeResearch.sourceUrl || input.websiteUrl,
          primaryColor: activeResearch.brandTheme.primaryColor,
          secondaryColor: activeResearch.brandTheme.secondaryColor,
          prompt: promptToUse,
          photos: activeResearch.photos.slice(0, 16),
          searchSources: activeResearch.searchSources || [],
          researchSummary: {
            overview: activeResearch.overview,
            googleSearchSummary: activeResearch.googleSearchSummary || '',
            history: activeResearch.history,
            vision: activeResearch.vision,
            mission: activeResearch.mission,
            chairmanName: activeResearch.chairmanName,
            principalName: activeResearch.principalName,
            accreditation: activeResearch.accreditation,
            departments: activeResearch.departments,
            programs: activeResearch.programs,
            facilities: activeResearch.facilities,
            feesOverview: activeResearch.feesOverview,
            scholarshipsInfo: activeResearch.scholarshipsInfo,
            placementsSummary: activeResearch.placementsSummary,
            placementsHighlights: activeResearch.placementsHighlights,
            achievements: activeResearch.achievements,
            events: activeResearch.events,
            contactEmails: activeResearch.contactEmails,
            contactPhones: activeResearch.contactPhones,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Unable to generate custom website.');
      if (!data.html || String(data.html).length < 200) {
        throw new Error('Generated website HTML was empty. Please click Regenerate.');
      }
      const nextSite = {
        html: String(data.html),
        sources: Array.isArray(data.sources) ? data.sources : [],
        generatedAt: data.generatedAt || new Date().toISOString(),
        blockedItems: Array.isArray(data.blockedItems) ? data.blockedItems : [],
        warnings: Array.isArray(data.warnings) ? data.warnings : [],
        modelUsed: typeof data.modelUsed === 'string' ? data.modelUsed : undefined,
      };
      setGeneratedSite(nextSite);
      // Stage 8 complete: layout, content & assets validated
      setCompletedStageCount((prev) => Math.max(prev, 8));
      setActiveStageIndex(null);
      return nextSite;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate custom website.');
      setActiveStageIndex(null);
      return null;
    } finally {
      setGeneratingHtml(false);
    }
  };

  const buildAndLaunchPreview = async (track: 'direct-composer' | 'ai-studio-import') => {
    if (!research) return;
    setErrorMsg('');
    setPhase('building');
    setCompletedStageCount((prev) => Math.max(prev, 6));
    setActiveStageIndex(6);

    try {
      let blueprint: CustomLayoutBlueprint | undefined;
      let activeGeneratedSite = generatedSite;

      // Stage 7: workflow confirmed
      setCompletedStageCount((prev) => Math.max(prev, 7));
      setActiveStageIndex(7);

      // Stage 8: ensure generated site HTML + validated layout blueprint exist
      if (track === 'direct-composer') {
        const [compResult, siteResult] = await Promise.all([
          fetch('/api/max/compose-layout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              collegeName: input.collegeName,
              institutionType: input.institutionType,
              photosByCategory: research.maxResearch.photosByCategory,
              departmentsCount: research.departments.length,
              facilitiesCount: research.facilities.length,
              eventsCount: research.events.length,
              photosTotal: research.photos.length,
            }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
          activeGeneratedSite?.html
            ? Promise.resolve(activeGeneratedSite)
            : handleGenerateLiveSite(research, activePrompt),
        ]);

        if (compResult?.blueprint) {
          blueprint = compResult.blueprint as CustomLayoutBlueprint;
        }
        if (siteResult?.html) {
          activeGeneratedSite = siteResult;
        }
      } else {
        blueprint = {
          layoutName: `${input.collegeName.split(/\s+/)[0]} Imported AI Studio Bundle`,
          generatorLabel: 'ai-studio-import',
          heroStyle: 'editorial-split',
          cardStyle: 'bordered',
          sectionOrder: ['stats', 'about', 'departments', 'facilities', 'placements', 'research', 'leadership', 'gallery', 'events'],
          visualDensity: 'balanced',
          headlineTag: input.institutionType || 'Official Digital Campus',
          designRationale: `Imported and security-validated from ${importResult?.fileName || 'Google AI Studio export'}.`,
          verifiedStats: [
            research.departments.length ? { label: 'Departments', value: String(research.departments.length) } : null,
            research.facilities.length ? { label: 'Facilities', value: String(research.facilities.length) } : null,
            research.photos.length ? { label: 'Official Photos', value: String(research.photos.length) } : null,
          ].filter(Boolean) as { label: string; value: string }[],
          generatedAt: new Date().toISOString(),
        };
      }

      // Stage 8 done -> Stage 9: Connecting CampusOS Login & tenant isolation
      setCompletedStageCount(8);
      setActiveStageIndex(8);

      const now = new Date().toISOString();
      const collegeId = `${input.slug}-${Date.now().toString(36).slice(-4)}`;
      const selectedModules = Array.from(
        new Set([...getSuggestedModules(input.institutionType), ...input.requiredModules])
      );
      const safeDepts =
        research.departments.length > 0
          ? research.departments
          : getSuggestedDepartments(input.institutionType);

      const patchObj = (importResult?.sanitizedPatch || {}) as Partial<CollegeSiteConfig>;
      const theme = ensureAccessibleTheme(
        (patchObj.brandTheme as CollegeBrandTheme | undefined) || research.brandTheme
      );

      const initials =
        input.collegeName
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase() || 'CO';

      const college: CollegeSummary = {
        collegeId,
        name: input.collegeName,
        slug: input.slug,
        type: input.institutionType,
        location: input.location,
        officialEmail: input.officialEmail || research.contactEmails[0] || '',
        affiliation: research.accreditation || input.affiliation || 'Pending Verification',
        status: 'pending',
        plan: toLegacyFirestorePlan(input.planTierId),
        primaryColor: theme.primaryColor,
        templateId: theme.appearance === 'dark' ? 'neon-modern' : 'academic-classic',
        studentCount: Math.max(0, Number(input.studentCount || 0)),
        facultyCount: Math.max(1, Number(input.facultyCount || 1)),
        departmentCount: safeDepts.length,
        attendanceAvg: 0,
        isDemo: input.demoPaymentReceipt ? true : authMode !== 'real',
        createdByUid: 'onboarding_admin',
        createdAt: now,
        updatedAt: now,
        modules: selectedModules,
      };

      const discoveryMeta: CollegeDiscoveryMeta = {
        sourceUrl: research.sourceUrl,
        crawledPagesCount: research.maxResearch.pagesInspected,
        retrievedAt: research.retrievedAt,
        sourceMode:
          track === 'ai-studio-import' ? 'max-ai-studio-import' : 'max-direct-composer',
        modelUsed: research.maxResearch.modelUsed,
        fetchWarnings: research.maxResearch.warnings,
      };

      const importedBundle: ImportedBundleMeta | undefined =
        track === 'ai-studio-import' && importResult
          ? {
              fileName: importResult.fileName,
              importedAt: importResult.importedAt,
              validationStatus: importResult.validationStatus,
              validatedFiles: importResult.validatedFiles,
              warnings: importResult.warnings,
              blockedItems: importResult.blockedItems,
              sanitizedHtmlPreview: importResult.sanitizedHtmlPreview,
            }
          : activeGeneratedSite?.html
            ? {
                fileName: `${input.slug}-verified-site.html`,
                importedAt: activeGeneratedSite.generatedAt,
                validationStatus: activeGeneratedSite.warnings.length > 0 ? 'validated-with-warnings' : 'validated',
                validatedFiles: [`${input.slug}-verified-site.html`],
                warnings: activeGeneratedSite.warnings,
                blockedItems: activeGeneratedSite.blockedItems,
                sanitizedHtmlPreview: activeGeneratedSite.html,
              }
            : undefined;

      const site: CollegeSiteConfig = {
        collegeId,
        slug: input.slug,
        name: input.collegeName,
        tagline:
          (typeof patchObj.tagline === 'string' && patchObj.tagline) ||
          `Official Digital Campus of ${input.collegeName}`,
        location: input.location,
        phone: input.contactNumber || research.contactPhones[0] || '',
        email: college.officialEmail,
        affiliation: college.affiliation,
        primaryColor: theme.primaryColor,
        secondaryColor: theme.secondaryColor,
        templateId: college.templateId,
        logoInitials: initials,
        logoUrl: research.logoUrl || undefined,
        heroImage: research.heroImage || undefined,
        aboutText:
          (typeof patchObj.aboutText === 'string' && patchObj.aboutText) ||
          research.overview ||
          `${input.collegeName} is located in ${input.location}.`,
        historyText: research.history || undefined,
        visionText:
          (typeof patchObj.visionText === 'string' && patchObj.visionText) || research.vision || '',
        missionText:
          (typeof patchObj.missionText === 'string' && patchObj.missionText) || research.mission || '',
        chairmanName: research.chairmanName || '',
        chairmanMessage: research.chairmanMessage || '',
        principalName: research.principalName || input.adminName,
        principalMessage: research.principalMessage || '',
        facilitiesSummary:
          (Array.isArray(patchObj.facilitiesSummary) && patchObj.facilitiesSummary) ||
          (research.facilities.length ? research.facilities : undefined),
        placementsSummary:
          (typeof patchObj.placementsSummary === 'string' && patchObj.placementsSummary) ||
          research.placementsSummary ||
          undefined,
        placementsHighlights:
          (Array.isArray(patchObj.placementsHighlights) && patchObj.placementsHighlights) ||
          (research.placementsHighlights.length ? research.placementsHighlights : undefined),
        achievements: research.achievements.length ? research.achievements : undefined,
        socialLinks: research.socialLinks.length ? research.socialLinks : undefined,
        brochureLinks: research.brochureLinks.length ? research.brochureLinks : undefined,
        programList: research.programs.length ? research.programs : undefined,
        publicFacultyList: research.publicFaculty.length ? research.publicFaculty : undefined,
        feesOverview: research.feesOverview || undefined,
        scholarshipsInfo: research.scholarshipsInfo || undefined,
        researchHighlights: research.researchHighlights.length ? research.researchHighlights : undefined,
        sportsInfo: research.sportsInfo || undefined,
        cafeteriaInfo: research.cafeteriaInfo || undefined,
        alumniHighlights: research.alumniHighlights.length ? research.alumniHighlights : undefined,
        discoveredPhotos: research.photos.length ? research.photos : undefined,
        brandTheme: theme,
        detectedBrandBaseline: ensureAccessibleTheme(research.brandTheme),
        sectionProvenance: research.sectionProvenance,
        discoveryMeta,
        generationMode: 'max',
        customLayout: (patchObj.customLayout as CustomLayoutBlueprint | undefined) || blueprint,
        maxResearch: research.maxResearch,
        importedBundle,
        draftVersions: [
          {
            versionId: `v_${Date.now().toString(36)}`,
            label: track === 'ai-studio-import' ? 'Initial AI Studio Import' : 'Initial Max Mode Build',
            createdAt: now,
            reason: 'Initial generated draft snapshot',
            tagline: `Official Digital Campus of ${input.collegeName}`,
            aboutText: research.overview || `${input.collegeName} is located in ${input.location}.`,
            visionText: research.vision || '',
            missionText: research.mission || '',
            primaryColor: theme.primaryColor,
            secondaryColor: theme.secondaryColor,
            brandTheme: theme,
            customLayout: blueprint,
            facilitiesSummary: research.facilities,
            placementsSummary: research.placementsSummary,
          },
        ],
        enabledPages: WEBSITE_PAGES_CATALOG.map((p) => p.id),
        departments: safeDepts.map((d, idx) => ({
          id: `${collegeId}_dept_${idx}`,
          name: d,
          code: d.replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase() || `D${idx + 1}`,
          hod: 'To be assigned',
          facultyCount: 0,
          studentCount: 0,
          summary: `Department of ${d} at ${input.collegeName}.`,
        })),
        events: research.events.map((ev, idx) => ({
          id: `${collegeId}_ev_${idx}`,
          title: ev,
          date: 'Verified Update',
          category: 'Announcement',
          location: input.location,
          description: `Source: ${research.sourceUrl || 'Verified public research'}.`,
        })),
        showPoweredBy: false,
        isPublished: false,
        representativeVerified: false,
        updatedAt: now,
      };

      saveTenantSubscription({
        collegeId,
        tierId: input.planTierId,
        billingCycle: input.billingCycle,
        status: input.planTierId === 'trial' ? 'trial' : 'active',
        renewalDate: new Date(
          Date.now() + (input.billingCycle === 'annual' ? 365 : 30) * 86400 * 1000
        )
          .toISOString()
          .slice(0, 10),
        studentLimit: input.planMaxStudents,
        aiDailyLimit: input.planAiDaily,
        isSimulatedDemo: true,
        paymentMethod: input.demoPaymentReceipt?.method,
        transactionId: input.demoPaymentReceipt?.transactionId,
        billingHistory: [
          {
            invoiceNo:
              input.demoPaymentReceipt?.receiptNo ||
              `DEMO-${input.slug.slice(0, 4).toUpperCase()}-2026-001`,
            date: now.slice(0, 10),
            planName: input.planName,
            cycle: input.billingCycle,
            amount: input.demoPaymentReceipt?.amount ?? input.planAmount,
            status:
              (input.demoPaymentReceipt?.amount ?? input.planAmount) === 0
                ? 'free'
                : 'simulated_paid',
            transactionId: input.demoPaymentReceipt?.transactionId,
            paymentMethod: input.demoPaymentReceipt?.methodLabel,
          },
        ],
        updatedAt: now,
      });

      // Stage 9 complete: Tenant isolation & CampusOS Login linked -> Stage 10: Preparing private preview
      setCompletedStageCount(9);
      setActiveStageIndex(9);
      await onCompleteWizard(college, site, []);
      setCompletedStageCount(10);
      setActiveStageIndex(null);
      onOpenGeneratedSite(college.slug);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to launch preview.');
      setActiveStageIndex(null);
      setPhase('ready');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-card)] pb-5">
          <div className="flex items-center gap-4">
            <CampusLogo />
            <div className="border-l border-[var(--border-card)] pl-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Sparkles className="h-4 w-4 text-[#C084FC]" />
                Max Mode — Deep Research &amp; Custom Generation Workspace
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {input.collegeName} · /campus/{input.slug} · {input.planName}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Mode Selection
          </button>
        </header>

        {/* Honest Embedded Studio Notice */}
        <div className="mt-5 rounded-2xl border border-purple-400/35 bg-purple-500/10 p-4 text-xs text-purple-100">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C084FC]" />
            <div className="space-y-1">
              <div className="font-bold text-white">
                Built-In CampusOS Studio Workspace (No External Redirect)
              </div>
              <p className="leading-relaxed text-purple-100/90">
                Google blocks embedding <code className="rounded bg-white/10 px-1">aistudio.google.com</code> inside iframes, so clicking Max Mode stays completely inside CampusOS and runs the built-in Studio workspace right on this screen. Your prompt, collected college data, photos, preview, and Solutions-page publishing all happen here without leaving CampusOS.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left: Real 10-Stage Progress & Research Controls */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="campus-card space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Research Pipeline</h2>
                <span className="font-mono-num text-[11px] text-[#C084FC]">
                  {completedStageCount}/10 stages
                </span>
              </div>

              <ol className="space-y-2 text-xs">
                {MAX_STAGES.map((label, idx) => {
                  const done = completedStageCount > idx;
                  const active = !done && activeStageIndex === idx;
                  return (
                    <li
                      key={label}
                      className={`flex items-start gap-2 ${
                        done ? 'text-emerald-300' : active ? 'font-semibold text-white' : 'text-slate-500'
                      }`}
                    >
                      {done ? (
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : active ? (
                        <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[#C084FC]" />
                      ) : (
                        <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full border border-slate-600" />
                      )}
                      <span>{label}</span>
                    </li>
                  );
                })}
              </ol>

              <div className="space-y-2 border-t border-white/10 pt-3 text-xs">
                <label className="flex items-center justify-between text-slate-300">
                  <span>Max Pages to Inspect</span>
                  <span className="font-mono-num font-bold text-[#C084FC]">{maxPages}</span>
                </label>
                <input
                  type="range"
                  min={8}
                  max={24}
                  step={2}
                  value={maxPages}
                  onChange={(e) => setMaxPages(Number(e.target.value))}
                  disabled={phase === 'researching'}
                  className="w-full accent-[#7C3AED]"
                />
                <label className="block space-y-1 pt-1">
                  <span className="text-[11px] text-slate-400">
                    Optional Brochure / Official Text Fallback
                  </span>
                  <textarea
                    rows={2}
                    value={manualNotes}
                    onChange={(e) => setManualNotes(e.target.value)}
                    placeholder="Paste verified public details if the college website blocks automated requests..."
                    className="campus-input w-full px-3 py-2 text-[11px]"
                  />
                </label>
              </div>

              <div className="flex gap-2">
                {phase === 'researching' ? (
                  <button
                    type="button"
                    onClick={handleCancelResearch}
                    className="w-full rounded-xl border border-rose-400/40 bg-rose-500/15 py-2.5 text-xs font-bold text-rose-200"
                  >
                    Cancel Research
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleStartResearch(Boolean(research))}
                    className="campus-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold"
                  >
                    {research ? <RefreshCw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                    {research ? 'Re-Run Deep Research' : 'Start Deep Research'}
                  </button>
                )}
              </div>
            </div>

            {research && (
              <div className="campus-card space-y-2.5 p-5 text-xs">
                <div className="font-bold text-white">Verified Research Summary</div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-white/5 p-2.5">
                    <div className="text-[10px] text-slate-400">Pages Inspected</div>
                    <div className="font-mono-num text-lg font-extrabold text-white">
                      {research.maxResearch.pagesInspected}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/5 p-2.5">
                    <div className="text-[10px] text-slate-400">Unique Photos</div>
                    <div className="font-mono-num text-lg font-extrabold text-[#A7F3D0]">
                      {research.maxResearch.totalPhotosDiscovered}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/5 p-2.5">
                    <div className="text-[10px] text-slate-400">Duplicates Removed</div>
                    <div className="font-mono-num text-base font-bold text-slate-200">
                      {research.maxResearch.duplicatesRemoved}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/5 p-2.5">
                    <div className="text-[10px] text-slate-400">Google Sources</div>
                    <div className="font-mono-num text-base font-bold text-[#C084FC]">
                      {(research.searchSources || []).length}
                    </div>
                  </div>
                </div>
                <div className="pt-1 text-[11px] text-slate-400">
                  <strong className="text-slate-200">Photo Categories:</strong>{' '}
                  {Object.entries(research.maxResearch.photosByCategory)
                    .map(([k, v]) => `${k} (${v})`)
                    .join(', ') || 'None yet'}
                </div>
                {research.maxResearch.warnings.map((w) => (
                  <div key={w} className="text-[11px] text-amber-200">• {w}</div>
                ))}
              </div>
            )}
          </aside>

          {/* Right: Two Honestly Labeled Generation Paths */}
          <section className="space-y-5 lg:col-span-8">
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-xs text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {!research ? (
              <div className="campus-card flex min-h-[340px] flex-col items-center justify-center space-y-4 p-8 text-center">
                <Layers className="h-12 w-12 text-[#C084FC]" />
                <div className="max-w-lg space-y-2">
                  <h2 className="text-xl font-extrabold text-white">
                    Ready for Deep Institutional Research
                  </h2>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    Click <strong>Start Deep Research</strong> on the left to inspect up to {maxPages} public pages from{' '}
                    <span className="font-mono-num text-[#C084FC]">
                      {input.websiteUrl || input.collegeName}
                    </span>
                    , deduplicate and classify official photographs across 22 categories, extract brand colors, and auto-generate a hardened website-generation prompt.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Embedded Internal CampusOS Studio Workspace (Zero External Redirect) */}
                <div ref={studioRef} className="campus-card-glow overflow-hidden">
                  {/* Studio Window Chrome */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0A1022] px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                      <span className="inline-flex h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                      <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                      <span className="ml-2 flex items-center gap-1.5 text-xs font-bold text-white">
                        <Sparkles className="h-3.5 w-3.5 text-[#C084FC]" />
                        CampusOS Internal Studio — {input.collegeName}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStudioTab('prompt')}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                          studioTab === 'prompt'
                            ? 'bg-[#7C3AED] text-white'
                            : 'bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <FileCode2 className="h-3.5 w-3.5" /> Prompt &amp; Build
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudioTab('data')}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                          studioTab === 'data'
                            ? 'bg-[#7C3AED] text-white'
                            : 'bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <ImageIcon className="h-3.5 w-3.5" /> Collected Data ({research.photos.length})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStudioTab('preview')}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                          studioTab === 'preview'
                            ? 'bg-[#7C3AED] text-white'
                            : 'bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5" /> Live Preview
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Primary Action Bar — generates a unique Google Search website inside CampusOS */}
                  <div className="space-y-4 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="text-lg font-extrabold text-white">
                          Build Unique Website from Google Search
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)]">
                          Generates a bespoke standalone website for <strong>{input.collegeName}</strong> using live Google Search facts ({(research.searchSources || []).length} sources), color ({research.brandTheme.primaryColor}), and {research.photos.length} official photos — not a pre-built template.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={generatingHtml || phase === 'building'}
                          onClick={() => void handleGenerateLiveSite()}
                          className="campus-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-50"
                        >
                          {generatingHtml ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="h-4 w-4 text-[#C084FC]" />
                          )}
                          {generatingHtml ? 'Building Website…' : generatedSite ? 'Regenerate Website' : 'Build Website'}
                        </button>
                        <button
                          type="button"
                          disabled={generatingHtml || phase === 'building'}
                          onClick={() => void buildAndLaunchPreview('direct-composer')}
                          className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-50"
                        >
                          {phase === 'building' ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                          {phase === 'building' ? 'Preparing Preview…' : 'Open Private Preview →'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                      <button
                        type="button"
                        onClick={() => void handleOpenInternalStudio('prompt')}
                        className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                      >
                        <Copy className="h-3.5 w-3.5 text-[#C084FC]" />
                        {copied ? 'Prompt Copied (In Studio)' : 'Copy Prompt & Focus Studio'}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadPrompt}
                        className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                      >
                        <Download className="h-3.5 w-3.5" /> Download Prompt (.md)
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleOpenInternalStudio('data')}
                        className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                      >
                        <ImageIcon className="h-3.5 w-3.5" /> Inspect Photos ({research.photos.length})
                      </button>
                      <span className="ml-auto text-[11px] text-slate-400">
                        Engine: {feasibility?.directGeminiLayoutComposer.modelConfigured || 'CampusOS Studio Composer'}
                      </span>
                    </div>

                    {studioOpen && studioTab === 'prompt' && (
                      <div className="space-y-3 pt-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-200">
                            Editable Studio Prompt (prefilled with college URL, info &amp; collected image URLs)
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyPrompt()}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C084FC] hover:underline"
                          >
                            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                            {copied ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <textarea
                          rows={12}
                          value={activePrompt}
                          onChange={(e) => setEditablePrompt(e.target.value)}
                          className="campus-input w-full font-mono text-[11px] leading-relaxed text-slate-100"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                          <span>
                            Staying inside CampusOS — click <strong>Build Website</strong> or <strong>Open Private Preview →</strong> above to generate &amp; validate your complete private preview with CampusOS Login connected.
                          </span>
                          <a
                            href={feasibility?.googleAiStudioBuildMode.launchUrl || 'https://aistudio.google.com/apps'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-400 underline hover:text-slate-200"
                          >
                            Open external tab instead <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    )}

                    {studioOpen && studioTab === 'data' && (
                      <div className="space-y-4 pt-1 text-xs">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-xl border border-white/10 bg-[#080D1C] p-3.5 space-y-1">
                            <div className="font-bold text-white">Institutional Profile</div>
                            <p className="text-slate-300 leading-relaxed line-clamp-4">
                              {research.overview || `${input.collegeName} located in ${input.location}.`}
                            </p>
                            <div className="pt-1 text-[11px] text-slate-400">
                              Accreditation: <span className="text-slate-200">{research.accreditation || 'Pending'}</span>
                            </div>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-[#080D1C] p-3.5 space-y-1">
                            <div className="font-bold text-white">Departments &amp; Facilities</div>
                            <div className="text-[11px] text-slate-300">
                              {research.departments.length} departments · {research.facilities.length} facilities · {research.events.length} events
                            </div>
                            <div className="flex flex-wrap gap-1 pt-1">
                              {research.departments.slice(0, 8).map((dept) => (
                                <span
                                  key={dept}
                                  className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] text-slate-200"
                                >
                                  {dept}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {research.googleSearchSummary && (
                          <div className="rounded-xl border border-purple-400/30 bg-purple-500/10 p-3.5 space-y-2">
                            <div className="font-bold text-white">Live Google Search Summary</div>
                            <p className="whitespace-pre-line text-[11px] leading-relaxed text-purple-50/90 max-h-48 overflow-y-auto">
                              {research.googleSearchSummary}
                            </p>
                            {(research.searchSources || []).length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-1 border-t border-white/10">
                                {(research.searchSources || []).slice(0, 8).map((src) => (
                                  <a
                                    key={src.url}
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-purple-100 underline hover:bg-white/20"
                                  >
                                    {src.title || new URL(src.url).hostname}
                                    <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="space-y-2">
                          <div className="font-bold text-white">
                            Collected Official Images ({research.photos.length})
                          </div>
                          {research.photos.length === 0 ? (
                            <div className="rounded-xl border border-white/10 bg-[#080D1C] p-4 text-slate-400">
                              No external photos discovered yet. Add an official URL or let the Google Search builder craft clean editorial visuals.
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                              {research.photos.slice(0, 12).map((photo, idx) => (
                                <div
                                  key={`${photo.url}_${idx}`}
                                  className="overflow-hidden rounded-lg border border-white/10 bg-[#080D1C]"
                                >
                                  <ResilientImage
                                    src={photo.url}
                                    alt={photo.alt || `${input.collegeName} campus photo ${idx + 1}`}
                                    proxyFallback={true}
                                    className="h-24 w-full object-cover"
                                    fallbackTitle={photo.category || 'campus'}
                                  />
                                  <div className="truncate px-2 py-1 text-[10px] text-slate-300">
                                    {photo.category || 'campus'}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {studioOpen && studioTab === 'preview' && (
                      <div className="space-y-3 pt-1">
                        {generatingHtml ? (
                          <div className="flex h-[420px] flex-col items-center justify-center gap-3 rounded-xl border border-purple-400/30 bg-[#080D1C] text-center">
                            <Loader2 className="h-9 w-9 animate-spin text-[#C084FC]" />
                            <div className="text-sm font-bold text-white">
                              Searching Google &amp; Building Bespoke Website for {input.collegeName}…
                            </div>
                            <p className="max-w-md text-xs text-slate-400">
                              Writing a custom layout directly from real Google Search facts and your discovered images instead of loading a pre-built template.
                            </p>
                          </div>
                        ) : importResult?.sanitizedHtmlPreview ? (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-bold text-emerald-300">
                                Live Embedded Preview — {importResult.fileName}
                              </span>
                              <button
                                type="button"
                                onClick={() => void buildAndLaunchPreview('ai-studio-import')}
                                className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-[#052e16]"
                              >
                                Publish to Solutions Page →
                              </button>
                            </div>
                            <iframe
                              title="CampusOS Studio Live Preview"
                              sandbox=""
                              referrerPolicy="no-referrer"
                              srcDoc={prepareSandboxedPreviewHtml(importResult.sanitizedHtmlPreview, useProxyImages)}
                              className="h-[520px] w-full rounded-xl border border-white/15 bg-white"
                            />
                          </div>
                        ) : generatedSite?.html ? (
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-bold text-emerald-300">
                                Custom Website Ready ({generatedSite.sources.length} verified sources · {research.photos.length} photos)
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setUseProxyImages((p) => !p)}
                                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                                >
                                  {useProxyImages ? 'Using Image Proxy' : 'Proxy Photos'}
                                </button>
                                <button
                                  type="button"
                                  disabled={generatingHtml}
                                  onClick={() => void handleGenerateLiveSite()}
                                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                                >
                                  Regenerate
                                </button>
                                <button
                                  type="button"
                                  disabled={phase === 'building'}
                                  onClick={() => void buildAndLaunchPreview('direct-composer')}
                                  className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-[#052e16] disabled:opacity-50"
                                >
                                  {phase === 'building' ? 'Saving…' : 'Open Full Private Preview →'}
                                </button>
                              </div>
                            </div>
                            {generatedSite.warnings.length > 0 && (
                              <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100">
                                {generatedSite.warnings.join(' · ')}
                              </div>
                            )}
                            <iframe
                              title="Custom College Website Preview"
                              sandbox=""
                              referrerPolicy="no-referrer"
                              srcDoc={prepareSandboxedPreviewHtml(generatedSite.html, useProxyImages)}
                              className="h-[560px] w-full rounded-xl border border-white/15 bg-white"
                            />
                            {generatedSite.sources.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                                <span className="font-semibold text-slate-300">Google Search Sources:</span>
                                {generatedSite.sources.slice(0, 8).map((src) => (
                                  <a
                                    key={src.url}
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded bg-white/5 px-2 py-0.5 text-purple-200 underline hover:bg-white/15"
                                  >
                                    {src.title || src.url}
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-white/10 bg-[#080D1C] p-6 text-center space-y-3">
                            <Eye className="mx-auto h-9 w-9 text-[#C084FC]" />
                            <div className="space-y-1">
                              <div className="text-sm font-bold text-white">
                                Ready to Build Unique Website from Google Search
                              </div>
                              <p className="mx-auto max-w-md text-xs text-slate-400">
                                Click below to generate a brand-new standalone website tailored specifically to <strong>{input.collegeName}</strong> using live Google Search information instead of a pre-built template.
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={generatingHtml}
                              onClick={() => void handleGenerateLiveSite()}
                              className="campus-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-50"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Build Custom Website with Google Search
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Security-Validated Bundle Import inside Studio */}
                    <div className="rounded-xl border border-white/10 bg-[#080D1C] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-white">
                          <ShieldCheck className="h-4 w-4 text-emerald-400" />
                          Optional: Import &amp; Preview Saved Bundle (.json or .html)
                        </div>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1.5 text-[11px] font-bold text-white hover:brightness-110">
                          {importBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          Upload Exported File
                          <input
                            type="file"
                            accept=".json,.html,.htm"
                            onChange={(e) => void handleImportFile(e)}
                            className="hidden"
                          />
                        </label>
                      </div>
                      {importError && (
                        <div className="text-xs text-rose-300">{importError}</div>
                      )}
                      {importResult && (
                        <div className="space-y-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-100">
                          <div className="flex items-center gap-1.5 font-bold">
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                            Validated {importResult.fileName} ({importResult.bundleType})
                          </div>
                          {importResult.blockedItems.map((b) => (
                            <div key={b} className="text-[11px] text-amber-200">• Blocked: {b}</div>
                          ))}
                          {importResult.warnings.map((w) => (
                            <div key={w} className="text-[11px] text-amber-100/90">• {w}</div>
                          ))}
                          <button
                            type="button"
                            onClick={() => void buildAndLaunchPreview('ai-studio-import')}
                            className="mt-2 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-[#052e16]"
                          >
                            Preview &amp; Ready for Solutions Page →
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
