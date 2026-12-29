import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import {
  AdmissionRecord,
  AppTopRoute,
  AttendanceRecord,
  AuthMode,
  AuthScreenId,
  CampusStateData,
  CollegeSiteConfig,
  CollegeSummary,
  FacultyRecord,
  GrievanceRecord,
  NoticeRecord,
  PortalRole,
  StudentRecord,
  SupportAccessScope,
} from './types/campus';
import {
  auth,
  db,
  signOutUser,
  SUPER_ADMIN_EMAIL,
  testFirestoreConnection,
} from './lib/firebase';
import {
  buildCollegeLoginPath,
  buildCollegePortalPath,
  buildCollegeSitePath,
  parseAppPathname,
  PLATFORM_ADMIN_LOGIN_PATH,
  PLATFORM_ADMIN_PATH,
} from './lib/routing';
import { findAuthorizedAssignmentByEmail } from './lib/tenantAuth';
import {
  approveCollegeInFirestore,
  clearWizardDraft,
  fetchPublishedSiteBySlug,
  fetchRealCollegesList,
  loadDemoStateFromStorage,
  publishSiteInFirestore,
  registerCollegeInFirestore,
  resetDemoStateStorage,
  saveDemoStateToStorage,
  seedDemoCampusesToFirestore,
  syncAttendanceInFirestore,
} from './lib/store';
import { fetchBackendState, saveBackendState } from './lib/backendDb';
import { buildAttendanceRecordId } from './lib/campusLogic';
import { ErrorBoundary } from './components/shared/CampusBrand';
import { PublicNavbar } from './components/public/PublicNavbar';
import { PublicSite } from './components/public/PublicSite';
import { GuidedDemoBar, GUIDED_DEMO_STAGES } from './components/demo/GuidedDemo';

// Route-based code splitting for fast initial load and smaller main bundle
const GeneratedCollegeWebsite = lazy(() =>
  import('./components/website/GeneratedCollegeWebsite').then((m) => ({
    default: m.GeneratedCollegeWebsite,
  }))
);
const AuthSuite = lazy(() =>
  import('./components/auth/AuthSuite').then((m) => ({ default: m.AuthSuite }))
);
const SetupWizard = lazy(() =>
  import('./components/wizard/SetupWizard').then((m) => ({ default: m.SetupWizard }))
);
const SuperAdminPortal = lazy(() =>
  import('./components/portals/SuperAdminPortal').then((m) => ({
    default: m.SuperAdminPortal,
  }))
);
const ErpPortalWorkspace = lazy(() =>
  import('./components/portals/ErpPortalWorkspace').then((m) => ({
    default: m.ErpPortalWorkspace,
  }))
);
const GuidedDemoOverview = lazy(() =>
  import('./components/demo/GuidedDemo').then((m) => ({
    default: m.GuidedDemoOverview,
  }))
);
const PlatformAdminLogin = lazy(() =>
  import('./components/auth/PlatformAdminLogin').then((m) => ({
    default: m.PlatformAdminLogin,
  }))
);
const CollegeRoleLogin = lazy(() =>
  import('./components/auth/CollegeRoleLogin').then((m) => ({
    default: m.CollegeRoleLogin,
  }))
);

function RouteSkeleton() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#080D1C] px-6 text-center">
      <div className="h-11 w-11 animate-spin rounded-full border-2 border-purple-500/30 border-t-purple-400" />
      <p className="mt-4 text-sm font-medium text-slate-300">Loading workspace...</p>
      <p className="mt-1 text-xs text-slate-500">CampusOS Multi-Tenant Platform</p>
    </div>
  );
}

function CampusNotFound({
  slug,
  onGoHome,
  onStartWizard,
}: {
  slug: string;
  onGoHome: () => void;
  onStartWizard: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#080D1C] px-6 text-center text-slate-100">
      <div className="max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#11162B] p-8 shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-purple-500/30 bg-purple-500/15 text-lg font-bold text-purple-300">
          404
        </div>
        <h1 className="text-xl font-bold text-white">Published Campus Not Found</h1>
        <p className="text-sm text-slate-400">
          We could not find a published website at{' '}
          <code className="rounded bg-white/10 px-1.5 py-0.5 text-purple-200">/campus/{slug}</code>.
          The institution may still be awaiting approval or its site has not been published yet.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            onClick={onGoHome}
            className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            CampusOS Home
          </button>
          <button
            onClick={onStartWizard}
            className="rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
          >
            Create Digital Campus
          </button>
        </div>
      </div>
    </div>
  );
}

const PUBLIC_ROUTES: AppTopRoute[] = [
  'home',
  'features',
  'solutions',
  'pricing',
  'resources',
  'about',
];

export default function App() {
  const [isDark, setIsDark] = useState(true);
  const [route, setRoute] = useState<AppTopRoute>('home');
  const [authScreen, setAuthScreen] = useState<AuthScreenId>('login');

  // Strict separation between Guest / Isolated Demo Sandbox / Real Firebase Auth
  const [authMode, setAuthMode] = useState<AuthMode>('guest');
  const [sandboxActive, setSandboxActive] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [activeRole, setActiveRole] = useState<PortalRole>('principal');
  const [activeCollegeId, setActiveCollegeId] = useState<string>('srec-demo');
  const [siteSlug, setSiteSlug] = useState<string>('srec');
  const [loginRole, setLoginRole] = useState<PortalRole | null>(null);
  const [isDraftPreview, setIsDraftPreview] = useState(false);
  const [remoteSite, setRemoteSite] = useState<CollegeSiteConfig | null>(null);
  const [remoteSiteLoading, setRemoteSiteLoading] = useState(false);
  const [remoteSiteCheckedSlug, setRemoteSiteCheckedSlug] = useState<string | null>(null);
  const [reverifyingSite, setReverifyingSite] = useState(false);
  const [toast, setToast] = useState<string>('');
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // NEXITH ’26 Guided Demo state (isolated strictly to Guided Demo mode)
  const [guidedDemoActive, setGuidedDemoActive] = useState(false);
  const [guidedDemoStage, setGuidedDemoStage] = useState(0);

  // Multi-college workspace state (hydrated from persistent backend database with localStorage offline mirror)
  const [demoState, setDemoState] = useState<CampusStateData>(() => loadDemoStateFromStorage());
  const [realColleges, setRealColleges] = useState<CollegeSummary[]>([]);
  const [realTenantData, setRealTenantData] = useState<{
    collegeId: string;
    students: StudentRecord[];
    faculty: FacultyRecord[];
    attendance: AttendanceRecord[];
    notices: NoticeRecord[];
    admissions: AdmissionRecord[];
    grievances: GrievanceRecord[];
  } | null>(null);
  const dbHydratedRef = useRef(false);
  const dbSkipNextSaveRef = useRef(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? '' : t)), 4200);
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Hydrate once from persistent backend DB (/api/db/state) respecting auth scope
  useEffect(() => {
    let active = true;
    void (async () => {
      const remote = await fetchBackendState();
      if (!active) return;
      if (remote && remote.initialized && remote.state && Array.isArray(remote.state.colleges) && remote.state.colleges.length > 0) {
        if (remote.scope === 'admin') {
          dbSkipNextSaveRef.current = true;
          setDemoState(remote.state);
          saveDemoStateToStorage(remote.state);
        } else {
          // Public scope: merge only published websites and non-PII college summaries;
          // never overwrite local sandbox arrays with empty public-view maps.
          dbSkipNextSaveRef.current = true;
          setDemoState((prev) => {
            const existingIds = new Set(prev.colleges.map((c) => c.collegeId));
            const extraColleges = remote.state!.colleges.filter((c) => !existingIds.has(c.collegeId));
            return {
              ...prev,
              colleges: extraColleges.length > 0 ? [...prev.colleges, ...extraColleges] : prev.colleges,
              publishedSites: {
                ...prev.publishedSites,
                ...(remote.state!.publishedSites || {}),
              },
            };
          });
        }
      }
      dbHydratedRef.current = true;
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist every change to localStorage immediately and to backend DB (debounced 400ms)
  useEffect(() => {
    saveDemoStateToStorage(demoState);
    if (!dbHydratedRef.current) return;
    if (dbSkipNextSaveRef.current) {
      dbSkipNextSaveRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void saveBackendState(demoState);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [demoState]);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    const onMapsQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    window.addEventListener('gmp-quota-exceeded', onMapsQuota);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('gmp-quota-exceeded', onMapsQuota);
    };
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        // Real authenticated session — role never restored from client storage or URL
        setAuthMode('real');
        if (user.email?.toLowerCase() === SUPER_ADMIN_EMAIL && user.emailVerified) {
          try {
            const list = await fetchRealCollegesList(25);
            setRealColleges(list);
          } catch {
            // Keep UI functional even if rules deny before initial seed
          }
        }
      }
    });
    return unsub;
  }, []);

  // Hydrate real institutional subcollections from Firestore (bounded queries, strict tenant isolation)
  useEffect(() => {
    const targetCollege = realColleges.find((c) => c.collegeId === activeCollegeId);
    if (authMode !== 'real' || !firebaseUser || !targetCollege || targetCollege.isDemo) {
      return;
    }
    let cancelled = false;
    void (async () => {
      const loadCol = async <T,>(sub: string): Promise<T[]> => {
        try {
          const snap = await getDocs(query(collection(db, `colleges/${activeCollegeId}/${sub}`), limit(100)));
          return snap.docs.map((d) => ({ ...(d.data() as T) }));
        } catch {
          return [];
        }
      };
      const [students, faculty, attendance, notices, admissions, grievances] = await Promise.all([
        loadCol<StudentRecord>('students'),
        loadCol<FacultyRecord>('faculty'),
        loadCol<AttendanceRecord>('attendance'),
        loadCol<NoticeRecord>('notices'),
        loadCol<AdmissionRecord>('admissions'),
        loadCol<GrievanceRecord>('grievances'),
      ]);
      if (!cancelled) {
        setRealTenantData({
          collegeId: activeCollegeId,
          students,
          faculty,
          attendance,
          notices,
          admissions,
          grievances,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authMode, firebaseUser, activeCollegeId, realColleges]);

  // Support dynamic SaaS URLs safely (URL NEVER grants permissions on its own!)
  useEffect(() => {
    const applyParsedRoute = (pathname: string) => {
      const parsed = parseAppPathname(pathname);
      if (!parsed) return false;
      if (parsed.route === 'platform_admin_login') {
        setRoute('platform_admin_login');
        return true;
      }
      if (parsed.route === 'super_admin') {
        // Never allow direct URL bypass to /platform/admin without real verified auth
        if (auth.currentUser?.email?.toLowerCase() === SUPER_ADMIN_EMAIL && auth.currentUser.emailVerified) {
          setAuthMode('real');
          setActiveRole('super_admin');
          setRoute('super_admin');
        } else {
          setRoute('platform_admin_login');
        }
        return true;
      }
      if (parsed.route === 'college_site' && parsed.slug) {
        setSiteSlug(parsed.slug);
        setIsDraftPreview(false);
        setRoute('college_site');
        return true;
      }
      if (parsed.route === 'college_login' && parsed.slug) {
        setSiteSlug(parsed.slug);
        setLoginRole(parsed.loginRole ?? null);
        setIsDraftPreview(false);
        setRoute('college_login');
        return true;
      }
      if (parsed.route === 'portal' && parsed.slug && parsed.portalRole) {
        // Direct navigation to /campus/{slug}/portal/{role} requires auth verification
        const userEmail = auth.currentUser?.email?.toLowerCase();
        const assigned = findAuthorizedAssignmentByEmail(userEmail);
        if (
          auth.currentUser &&
          assigned &&
          assigned.slug === parsed.slug &&
          assigned.role === parsed.portalRole
        ) {
          setAuthMode('real');
          setSandboxActive(false);
          setActiveCollegeId(assigned.collegeId);
          setActiveRole(assigned.role);
          setSiteSlug(assigned.slug);
          setRoute('portal');
        } else {
          setSiteSlug(parsed.slug);
          setLoginRole(parsed.portalRole);
          setRoute('college_login');
        }
        return true;
      }
      if (parsed.route === 'guided_demo') {
        setRoute('guided_demo');
        return true;
      }
      if (parsed.route === 'wizard') {
        setRoute('wizard');
        return true;
      }
      return false;
    };

    applyParsedRoute(window.location.pathname);

    const onPopState = () => {
      if (!applyParsedRoute(window.location.pathname)) {
        setRoute('home');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Resolve real published sites from Firestore when slug isn't in local demo seeds
  useEffect(() => {
    if (route !== 'college_site' || isDraftPreview) return;
    const localMatch = demoState.colleges.find((c) => c.slug === siteSlug);
    if (localMatch) {
      setRemoteSite(null);
      setRemoteSiteCheckedSlug(siteSlug);
      return;
    }
    let cancelled = false;
    setRemoteSiteLoading(true);
    fetchPublishedSiteBySlug(siteSlug)
      .then((found) => {
        if (cancelled) return;
        setRemoteSite(found);
        setRemoteSiteCheckedSlug(siteSlug);
      })
      .finally(() => {
        if (!cancelled) setRemoteSiteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [route, siteSlug, isDraftPreview, demoState.colleges]);

  const pushPathIfNeeded = (nextPath: string) => {
    try {
      if (window.location.pathname !== nextPath) {
        window.history.pushState({}, '', nextPath);
      }
    } catch {
      // Ignore History API restrictions in sandboxed iframes
    }
  };

  const pushAudit = (actor: string, action: string, target: string) => {
    setDemoState((prev) => ({
      ...prev,
      auditLogs: [
        {
          logId: `aud_${Date.now()}`,
          actor,
          action,
          target,
          createdAt: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ].slice(0, 40),
    }));
  };

  const navigatePublic = (next: AppTopRoute, sub?: string) => {
    if (next === 'auth' && sub) {
      setAuthScreen(sub as AuthScreenId);
    }
    setIsDraftPreview(false);
    setRoute(next);
    if (next === 'platform_admin_login') {
      pushPathIfNeeded(PLATFORM_ADMIN_LOGIN_PATH);
    } else if (next === 'guided_demo') {
      pushPathIfNeeded('/demo');
    } else if (next === 'wizard') {
      pushPathIfNeeded('/wizard');
    } else if (
      next !== 'college_site' &&
      next !== 'college_login' &&
      next !== 'portal' &&
      next !== 'super_admin'
    ) {
      pushPathIfNeeded('/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCollegeSite = (slug: string, draft = false) => {
    const clean = slug.trim().toLowerCase();
    setSiteSlug(clean);
    setIsDraftPreview(draft);
    setRoute('college_site');
    if (!draft) {
      pushPathIfNeeded(buildCollegeSitePath(clean));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCollegeLogin = (slug: string, role: PortalRole | null = null) => {
    const clean = slug.trim().toLowerCase();
    setSiteSlug(clean);
    setLoginRole(role);
    setIsDraftPreview(false);
    setSandboxActive(false);
    setRoute('college_login');
    pushPathIfNeeded(buildCollegeLoginPath(clean, role));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const enterDemoSandbox = (role: PortalRole = 'principal', collegeId = 'srec-demo') => {
    setAuthMode('demo');
    setSandboxActive(true);
    setActiveRole(role);
    setActiveCollegeId(collegeId);
    setIsDraftPreview(false);
    if (window.location.pathname.startsWith('/campus/') || window.location.pathname.startsWith('/platform/')) {
      pushPathIfNeeded('/');
    }
    setRoute(role === 'super_admin' ? 'super_admin' : 'portal');
    showToast(`Entered isolated Demo Sandbox (${role.replace('_', ' ')}). Fictional data only.`);
  };

  const handleSignOut = async (redirectTarget: 'platform' | 'college' = 'college') => {
    const currentSlug = activeCollege?.slug || siteSlug || 'srec';
    const currentRole = activeRole;
    try {
      await signOutUser();
    } catch {
      // Ignore if already signed out
    }
    setAuthMode('guest');
    setSandboxActive(false);
    setFirebaseUser(null);
    if (redirectTarget === 'platform') {
      setRoute('platform_admin_login');
      pushPathIfNeeded(PLATFORM_ADMIN_LOGIN_PATH);
      showToast('Signed out from Platform Super Admin console.');
    } else {
      openCollegeLogin(currentSlug, currentRole === 'super_admin' ? null : currentRole);
      showToast('Signed out securely.');
    }
  };

  const handleResetSandbox = () => {
    const fresh = resetDemoStateStorage();
    clearWizardDraft();
    setDemoState(fresh);
    void saveBackendState(fresh);
    setActiveCollegeId('srec-demo');
    showToast('Workspace records and onboarding draft refreshed.');
  };

  const handleJumpGuidedStage = (stageIdx: number) => {
    const bounded = Math.max(0, Math.min(GUIDED_DEMO_STAGES.length - 1, stageIdx));
    setGuidedDemoActive(true);
    setGuidedDemoStage(bounded);
    switch (bounded) {
      case 0:
        navigatePublic('home');
        break;
      case 1:
        navigatePublic('wizard');
        break;
      case 2:
        openCollegeSite('srec', false);
        break;
      case 3:
        enterDemoSandbox('principal', 'srec-demo');
        break;
      case 4:
        enterDemoSandbox('faculty', 'srec-demo');
        showToast('Open Mark Attendance to test session-aware sync & duplicate protection.');
        break;
      case 5:
        enterDemoSandbox('principal', 'srec-demo');
        showToast('Select Campus Intelligence or Ask AI to inspect role-scoped insights.');
        break;
      case 6:
        enterDemoSandbox('super_admin', 'srec-demo');
        showToast('Open Security Center to verify restricted Super Admin boundaries.');
        break;
      case 7:
      default:
        navigatePublic('guided_demo');
        break;
    }
  };

  const handleRealAuthSuccess = async (displayName: string, email: string) => {
    setAuthMode('real');
    setSandboxActive(false);
    const normalized = email.trim().toLowerCase();
    if (normalized === SUPER_ADMIN_EMAIL) {
      setActiveRole('super_admin');
      setRoute('super_admin');
      pushPathIfNeeded(PLATFORM_ADMIN_PATH);
      try {
        const list = await fetchRealCollegesList(25);
        setRealColleges(list);
      } catch {
        // Ignore if empty
      }
      showToast(`Signed in as verified CampusOS Super Admin (${displayName}).`);
      return;
    }
    // Check authorized institutional principal mapping (e.g. SREC / Deccan)
    const assigned = findAuthorizedAssignmentByEmail(normalized);
    if (assigned) {
      setActiveCollegeId(assigned.collegeId);
      setSiteSlug(assigned.slug);
      setActiveRole(assigned.role);
      setRoute('portal');
      pushPathIfNeeded(buildCollegePortalPath(assigned.slug, assigned.role));
      showToast(`Signed in as ${assigned.displayName}.`);
      return;
    }
    setActiveRole('student');
    setRoute('portal');
    showToast(`Signed in via Firebase Auth (${email}).`);
  };

  const handleCompleteWizard = async (
    college: CollegeSummary,
    site: CollegeSiteConfig,
    importedStudents: StudentRecord[]
  ) => {
    // Real authenticated submission uses atomic runTransaction in store.ts
    if (authMode === 'real' && firebaseUser) {
      await registerCollegeInFirestore(college, firebaseUser.uid);
      setRealColleges((prev) => [college, ...prev]);
      setDemoState((prev) => ({
        ...prev,
        colleges: [
          { ...college, status: 'pending' },
          ...prev.colleges.filter((c) => c.collegeId !== college.collegeId),
        ],
        draftSites: { ...prev.draftSites, [college.collegeId]: site },
      }));
      showToast(`Submitted ${college.name} to Firestore as pending approval.`);
      return;
    }

    // Isolated Demo Sandbox submission (strictly starts as 'pending', never writes to Firestore)
    const pendingCollege: CollegeSummary = { ...college, status: 'pending' };
    setDemoState((prev) => ({
      ...prev,
      colleges: [pendingCollege, ...prev.colleges],
      draftSites: { ...prev.draftSites, [pendingCollege.collegeId]: site },
      publishedSites: { ...prev.publishedSites, [pendingCollege.collegeId]: site },
      studentsByCollege: { ...prev.studentsByCollege, [pendingCollege.collegeId]: importedStudents },
      facultyByCollege: { ...prev.facultyByCollege, [pendingCollege.collegeId]: [] },
      attendanceByCollege: { ...prev.attendanceByCollege, [pendingCollege.collegeId]: [] },
      noticesByCollege: { ...prev.noticesByCollege, [pendingCollege.collegeId]: [] },
      admissionsByCollege: { ...prev.admissionsByCollege, [pendingCollege.collegeId]: [] },
      grievancesByCollege: { ...prev.grievancesByCollege, [pendingCollege.collegeId]: [] },
    }));
    pushAudit(
      'Setup Wizard',
      `Registered pending college /campus/${pendingCollege.slug}`,
      pendingCollege.collegeId
    );
    showToast(`${pendingCollege.name} submitted in PENDING status inside isolated sandbox.`);
  };

  const handleApproveCollege = async (
    collegeId: string,
    status: 'active' | 'rejected' | 'suspended'
  ) => {
    if (authMode === 'real' && firebaseUser) {
      await approveCollegeInFirestore(collegeId, status, firebaseUser.uid);
      setRealColleges((prev) =>
        prev.map((c) => (c.collegeId === collegeId ? { ...c, status } : c))
      );
      showToast(`Updated college ${collegeId} to ${status} in Firestore.`);
      return;
    }
    setDemoState((prev) => ({
      ...prev,
      colleges: prev.colleges.map((c) => (c.collegeId === collegeId ? { ...c, status } : c)),
    }));
    pushAudit('Super Admin', `Set college status to ${status}`, collegeId);
    showToast(`College ${status.toUpperCase()} in isolated sandbox!`);
  };

  const handleRunProtectedSeed = async (): Promise<string> => {
    if (!firebaseUser || firebaseUser.email?.toLowerCase() !== SUPER_ADMIN_EMAIL) {
      return 'Only the verified Super Admin account may execute the one-time seed.';
    }
    const res = await seedDemoCampusesToFirestore(demoState, firebaseUser.uid);
    const updated = await fetchRealCollegesList(25);
    setRealColleges(updated);
    return res.status === 'already_seeded'
      ? 'Sample campuses were already seeded (idempotency sentinel prevented duplicates).'
      : 'Successfully seeded 3 fictional demo campuses into Firestore!';
  };

  const handleUpdateDraftSite = (updated: CollegeSiteConfig) => {
    setDemoState((prev) => ({
      ...prev,
      colleges: prev.colleges.map((c) =>
        c.collegeId === updated.collegeId
          ? {
              ...c,
              name: updated.name,
              primaryColor: updated.brandTheme?.primaryColor || updated.primaryColor,
            }
          : c
      ),
      draftSites: { ...prev.draftSites, [updated.collegeId]: updated },
    }));
  };

  const handleReverifySources = async (site: CollegeSiteConfig) => {
    setReverifyingSite(true);
    try {
      const resp = await fetch('/api/discovery/full-crawl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collegeName: site.name,
          location: site.location,
          university: site.affiliation,
          url: site.discoveryMeta?.sourceUrl || '',
          forceRefresh: true,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Unable to re-verify sources.');

      const updated: CollegeSiteConfig = {
        ...site,
        aboutText: data.overview || site.aboutText,
        historyText: data.history || site.historyText,
        visionText: data.vision || site.visionText,
        missionText: data.mission || site.missionText,
        chairmanName: data.chairmanName || site.chairmanName,
        chairmanMessage: data.chairmanMessage || site.chairmanMessage,
        principalName: data.principalName || site.principalName,
        principalMessage: data.principalMessage || site.principalMessage,
        facilitiesSummary:
          Array.isArray(data.facilities) && data.facilities.length > 0
            ? data.facilities
            : site.facilitiesSummary,
        placementsSummary: data.placementsSummary || site.placementsSummary,
        placementsHighlights:
          Array.isArray(data.placementsHighlights) && data.placementsHighlights.length > 0
            ? data.placementsHighlights
            : site.placementsHighlights,
        achievements:
          Array.isArray(data.achievements) && data.achievements.length > 0
            ? data.achievements
            : site.achievements,
        socialLinks:
          Array.isArray(data.socialLinks) && data.socialLinks.length > 0
            ? data.socialLinks
            : site.socialLinks,
        brochureLinks:
          Array.isArray(data.brochureLinks) && data.brochureLinks.length > 0
            ? data.brochureLinks
            : site.brochureLinks,
        discoveredPhotos:
          Array.isArray(data.photos) && data.photos.length > 0
            ? data.photos
            : site.discoveredPhotos,
        logoUrl: site.logoUrl || data.logoUrl || undefined,
        heroImage: site.heroImage || data.heroImage || undefined,
        detectedBrandBaseline: data.brandTheme || site.detectedBrandBaseline,
        sectionProvenance: data.sectionProvenance || site.sectionProvenance,
        discoveryMeta: {
          sourceUrl: data.sourceUrl || site.discoveryMeta?.sourceUrl || null,
          crawledPagesCount: data.crawledPagesCount ?? site.discoveryMeta?.crawledPagesCount ?? 0,
          retrievedAt: data.retrievedAt || new Date().toISOString(),
          sourceMode: data.sourceMode || site.discoveryMeta?.sourceMode || 'manual',
          modelUsed: data.modelUsed || site.discoveryMeta?.modelUsed || 'gemini-helium',
          fetchWarnings: Array.isArray(data.fetchWarnings) ? data.fetchWarnings : [],
          cacheHit: Boolean(data.cacheHit),
        },
        updatedAt: new Date().toISOString(),
      };
      handleUpdateDraftSite(updated);
      pushAudit(displayName, 'Re-verified institutional discovery sources', `/campus/${site.slug}`);
      showToast(`Sources refreshed for ${site.name} (${updated.discoveryMeta?.crawledPagesCount || 0} pages scanned).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to refresh sources right now.');
    } finally {
      setReverifyingSite(false);
    }
  };

  const handlePublishSite = async (site: CollegeSiteConfig) => {
    if (authMode === 'real' && firebaseUser) {
      try {
        await publishSiteInFirestore(
          { ...site, isPublished: true, representativeVerified: true },
          authMode
        );
      } catch {
        showToast('Firestore publish requires verified College Admin membership.');
        return;
      }
    }
    const published: CollegeSiteConfig = {
      ...site,
      isPublished: true,
      representativeVerified: true,
      updatedAt: new Date().toISOString(),
    };
    setDemoState((prev) => {
      const nextState: CampusStateData = {
        ...prev,
        colleges: prev.colleges.map((c) =>
          c.collegeId === site.collegeId
            ? {
                ...c,
                status: 'active',
                primaryColor: published.brandTheme?.primaryColor || published.primaryColor,
              }
            : c
        ),
        draftSites: { ...prev.draftSites, [site.collegeId]: published },
        publishedSites: { ...prev.publishedSites, [site.collegeId]: published },
      };
      void saveBackendState(nextState);
      return nextState;
    });
    pushAudit(displayName, 'Published digital campus website', `/campus/${site.slug}`);
    showToast(`Published /campus/${site.slug} live and added it to the Solutions page!`);
  };

  const activeCollegesList =
    authMode === 'real' && realColleges.length > 0 ? realColleges : demoState.colleges;
  const activeCollege =
    activeCollegesList.find((c) => c.collegeId === activeCollegeId) || demoState.colleges[0];

  const targetSiteCollege = demoState.colleges.find((c) => c.slug === siteSlug) || null;
  const resolvedSiteConfig: CollegeSiteConfig | null = targetSiteCollege
    ? isDraftPreview
      ? demoState.draftSites[targetSiteCollege.collegeId] ||
        demoState.publishedSites[targetSiteCollege.collegeId]
      : targetSiteCollege.status === 'active'
        ? demoState.publishedSites[targetSiteCollege.collegeId] || null
        : null
    : remoteSite;

  const displayName =
    authMode === 'real'
      ? firebaseUser?.displayName || firebaseUser?.email?.split('@')[0] || 'Verified User'
      : `Demo ${activeRole.replace('_', ' ')}`;
  const displayEmail =
    authMode === 'real' ? firebaseUser?.email || '' : `demo.${activeRole}@campusos.invalid`;

  return (
    <ErrorBoundary>
      <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        {/* Case A Google Maps Demo Key Quota Banner */}
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm flex items-center justify-center gap-3">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
            <button
              onClick={() => setMapsQuotaExceeded(false)}
              className="rounded px-2 py-0.5 text-[11px] font-bold text-amber-900 hover:bg-amber-200/70"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Toast feedback */}
        {toast && (
          <div className="fixed right-5 bottom-5 z-[60] max-w-sm rounded-xl border border-[#A855F7]/50 bg-[#11162B]/95 px-4 py-3 text-xs font-semibold text-white shadow-2xl backdrop-blur-md">
            {toast}
          </div>
        )}

        {/* PUBLIC MARKETING SITE */}
        {PUBLIC_ROUTES.includes(route) && (
          <>
            <PublicNavbar
              activeRoute={route}
              isDark={isDark}
              onToggleTheme={() => setIsDark((d) => !d)}
              onNavigate={navigatePublic}
              onOpenCollegeSite={(slug) => openCollegeSite(slug, false)}
              onEnterDemoSandbox={(r) => enterDemoSandbox(r || 'principal', 'srec-demo')}
            />
            <PublicSite
              activeRoute={route}
              colleges={demoState.colleges}
              onNavigate={navigatePublic}
              onOpenCollegeSite={(slug) => openCollegeSite(slug, false)}
              onEnterDemoSandbox={(r, cid) => enterDemoSandbox(r || 'principal', cid || 'srec-demo')}
            />
          </>
        )}

        <Suspense fallback={<RouteSkeleton />}>
          {/* NEXITH ’26 GUIDED DEMO OVERVIEW */}
          {route === 'guided_demo' && (
            <GuidedDemoOverview
              active={guidedDemoActive}
              currentStage={guidedDemoStage}
              isOffline={isOffline}
              onStartWalkthrough={(idx = 0) => handleJumpGuidedStage(idx)}
              onExitDemo={() => setGuidedDemoActive(false)}
              onResetSandbox={handleResetSandbox}
              onOpenRoute={(r) => navigatePublic(r as AppTopRoute)}
            />
          )}

          {/* AUTH SUITE */}
          {route === 'auth' && (
            <AuthSuite
              initialScreen={authScreen}
              colleges={demoState.colleges}
              invitations={demoState.invitations}
              onBackHome={() => navigatePublic('home')}
              onStartWizard={() => navigatePublic('wizard')}
              onOpenCollegeSite={(slug) => openCollegeSite(slug, false)}
              onRealAuthSuccess={handleRealAuthSuccess}
              onEnterDemoSandbox={enterDemoSandbox}
              onAcceptInvite={(inviteId) => {
                const target = demoState.invitations.find((i) => i.inviteId === inviteId);
                if (!target) return;
                setDemoState((prev) => ({
                  ...prev,
                  invitations: prev.invitations.map((i) =>
                    i.inviteId === inviteId ? { ...i, status: 'accepted' } : i
                  ),
                }));
                enterDemoSandbox(target.role, target.collegeId);
              }}
            />
          )}

          {/* DUAL ONBOARDING WIZARD (6-Stage Quick Launch + 12-Step Advanced) */}
          {route === 'wizard' && (
            <SetupWizard
              existingColleges={activeCollegesList}
              existingSlugs={activeCollegesList.map((c) => c.slug)}
              authMode={authMode}
              onCancel={() => navigatePublic('home')}
              onCompleteWizard={handleCompleteWizard}
              onOpenGeneratedSite={(slug) => openCollegeSite(slug, true)}
              onOpenAdminPortal={(collegeId) => enterDemoSandbox('admin', collegeId)}
            />
          )}

          {/* INDEPENDENT PUBLISHED COLLEGE WEBSITE (/campus/{slug}) */}
          {route === 'college_site' &&
            (remoteSiteLoading && !resolvedSiteConfig ? (
              <RouteSkeleton />
            ) : resolvedSiteConfig ? (
              <GeneratedCollegeWebsite
                site={resolvedSiteConfig}
                allPublishedSlugs={demoState.colleges
                  .filter((c) => c.status === 'active')
                  .map((c) => ({ slug: c.slug, name: c.name, color: c.primaryColor }))}
                faculty={
                  targetSiteCollege ? demoState.facultyByCollege[targetSiteCollege.collegeId] || [] : []
                }
                isDraftPreview={isDraftPreview}
                onBackToPlatform={() => {
                  setIsDraftPreview(false);
                  navigatePublic('home');
                }}
                onBackToEditor={() => {
                  setIsDraftPreview(false);
                  if (authMode === 'real' && firebaseUser) {
                    setRoute('portal');
                    pushPathIfNeeded(buildCollegePortalPath(resolvedSiteConfig.slug, activeRole));
                  } else {
                    enterDemoSandbox('admin', resolvedSiteConfig.collegeId);
                  }
                }}
                onSaveDraft={() => {
                  setDemoState((prev) => ({
                    ...prev,
                    draftSites: { ...prev.draftSites, [resolvedSiteConfig.collegeId]: resolvedSiteConfig },
                  }));
                  pushAudit(displayName, 'Saved website draft', resolvedSiteConfig.slug);
                  showToast('Website draft saved.');
                }}
                onUpdateDraftSite={handleUpdateDraftSite}
                onReverifySources={() => handleReverifySources(resolvedSiteConfig)}
                reverifying={reverifyingSite}
                onPublishSite={() => {
                  void handlePublishSite(resolvedSiteConfig);
                  setIsDraftPreview(false);
                  pushPathIfNeeded(`/campus/${resolvedSiteConfig.slug}`);
                }}
                onSwitchSlug={(slug) => openCollegeSite(slug, false)}
                onOpenPortalLogin={() => openCollegeLogin(resolvedSiteConfig.slug, null)}
                onSubmitAdmission={(app) => {
                  const rec: AdmissionRecord = {
                    ...app,
                    applicationId: `adm_${Date.now()}`,
                    status: 'submitted',
                    createdAt: new Date().toISOString(),
                  };
                  setDemoState((prev) => ({
                    ...prev,
                    admissionsByCollege: {
                      ...prev.admissionsByCollege,
                      [app.collegeId]: [rec, ...(prev.admissionsByCollege[app.collegeId] || [])],
                    },
                  }));
                  pushAudit('Public Visitor', `Submitted admission inquiry`, app.collegeId);
                }}
                onSubmitGrievance={(g) => {
                  const rec: GrievanceRecord = {
                    ...g,
                    grievanceId: `grv_${Date.now()}`,
                    status: 'open',
                    createdAt: new Date().toISOString(),
                  };
                  setDemoState((prev) => ({
                    ...prev,
                    grievancesByCollege: {
                      ...prev.grievancesByCollege,
                      [g.collegeId]: [rec, ...(prev.grievancesByCollege[g.collegeId] || [])],
                    },
                  }));
                  pushAudit('Public Visitor', `Filed private grievance`, g.collegeId);
                }}
              />
            ) : remoteSiteCheckedSlug === siteSlug ? (
              <CampusNotFound
                slug={siteSlug}
                onGoHome={() => navigatePublic('home')}
                onStartWizard={() => navigatePublic('wizard')}
              />
            ) : (
              <RouteSkeleton />
            ))}

          {/* RESTRICTED PLATFORM SUPER ADMIN LOGIN (/platform/admin/login) */}
          {route === 'platform_admin_login' && (
            <PlatformAdminLogin
              onBackHome={() => navigatePublic('home')}
              onVerifiedSuperAdmin={(name, email) => void handleRealAuthSuccess(name, email)}
            />
          )}

          {/* INDEPENDENT COLLEGE ROLE LOGIN (/campus/{slug}/login & /campus/{slug}/login/{role}) */}
          {route === 'college_login' && (() => {
            const targetCollege =
              activeCollegesList.find((c) => c.slug === siteSlug) ||
              demoState.colleges.find((c) => c.slug === siteSlug) ||
              null;
            if (!targetCollege) {
              return (
                <CampusNotFound
                  slug={siteSlug}
                  onGoHome={() => navigatePublic('home')}
                  onStartWizard={() => navigatePublic('wizard')}
                />
              );
            }
            const targetSite =
              demoState.publishedSites[targetCollege.collegeId] ||
              demoState.draftSites[targetCollege.collegeId] ||
              null;
            return (
              <CollegeRoleLogin
                college={targetCollege}
                site={targetSite}
                selectedRole={loginRole}
                invitations={demoState.invitations}
                onBackToSite={(slug) => openCollegeSite(slug, false)}
                onSelectRoleLogin={(slug, role) => openCollegeLogin(slug, role)}
                onAuthenticated={({ collegeId, slug, role, displayName: authName }) => {
                  setAuthMode('real');
                  setSandboxActive(false);
                  setActiveCollegeId(collegeId);
                  setSiteSlug(slug);
                  setActiveRole(role);
                  setRoute('portal');
                  pushPathIfNeeded(buildCollegePortalPath(slug, role));
                  showToast(`Verified ${role.replace('_', ' ')} access for ${targetCollege.name} (${authName}).`);
                }}
                onQuickEnterPortal={(collegeId, role) => enterDemoSandbox(role, collegeId)}
              />
            );
          })()}

          {/* SUPER ADMIN PORTAL (/platform/admin) */}
          {route === 'super_admin' && (
            <SuperAdminPortal
              authMode={authMode}
              userName={displayName}
              userEmail={displayEmail}
              isDark={isDark}
              colleges={activeCollegesList}
              tickets={demoState.supportTickets}
              accessRequests={demoState.supportAccessRequests}
              auditLogs={demoState.auditLogs}
              showSandboxSwitcher={sandboxActive}
              onSignOut={authMode === 'real' ? () => void handleSignOut('platform') : undefined}
              onToggleTheme={() => setIsDark((d) => !d)}
              onExitToHome={() => navigatePublic('home')}
              onSwitchDemoRole={(r) => enterDemoSandbox(r, activeCollegeId)}
              onApproveCollege={handleApproveCollege}
              onOpenCollegeSite={(slug) => openCollegeSite(slug, false)}
              onCreateAccessRequest={(collegeId, scope: SupportAccessScope, reason) => {
                const targetCollege = activeCollegesList.find((c) => c.collegeId === collegeId);
                setDemoState((prev) => ({
                  ...prev,
                  supportAccessRequests: [
                    {
                      requestId: `${collegeId}_${scope}_${Date.now()}`,
                      collegeId,
                      collegeName: targetCollege?.name || collegeId,
                      requestedByUid: firebaseUser?.uid || 'demo_super_admin',
                      requestedByName: displayName,
                      scope,
                      reason,
                      status: 'pending',
                      expiresAt: new Date(Date.now() + 86400_000).toISOString(),
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                    },
                    ...prev.supportAccessRequests,
                  ],
                }));
                pushAudit('Super Admin', `Requested ${scope} temporary access`, collegeId);
                showToast('Support access request submitted as PENDING — college must approve.');
              }}
              onResolveTicket={(ticketId) => {
                setDemoState((prev) => ({
                  ...prev,
                  supportTickets: prev.supportTickets.map((t) =>
                    t.ticketId === ticketId ? { ...t, status: 'resolved' } : t
                  ),
                }));
                showToast(`Ticket ${ticketId} resolved.`);
              }}
              onRunProtectedSeed={authMode === 'real' ? handleRunProtectedSeed : undefined}
            />
          )}

          {/* 18 ROLE-BASED ERP PORTALS */}
          {route === 'portal' && (() => {
            const isRealNonDemo = authMode === 'real' && !activeCollege.isDemo;
            const liveReal =
              isRealNonDemo && realTenantData?.collegeId === activeCollege.collegeId
                ? realTenantData
                : null;
            const emptySite: CollegeSiteConfig = {
              collegeId: activeCollege.collegeId,
              slug: activeCollege.slug,
              name: activeCollege.name,
              tagline: '',
              location: activeCollege.location || '',
              phone: '',
              email: activeCollege.officialEmail || '',
              affiliation: activeCollege.affiliation || '',
              primaryColor: activeCollege.primaryColor || '#7C3AED',
              secondaryColor: '#2563EB',
              templateId: activeCollege.templateId || 'neon-modern',
              logoInitials: activeCollege.slug.slice(0, 2).toUpperCase(),
              aboutText: '',
              visionText: '',
              missionText: '',
              chairmanName: '',
              chairmanMessage: '',
              principalName: '',
              principalMessage: '',
              enabledPages: [],
              departments: [],
              events: [],
              generationMode: 'default',
              isPublished: activeCollege.status === 'active',
              updatedAt: activeCollege.updatedAt || new Date().toISOString(),
            };
            return (
            <ErpPortalWorkspace
              authMode={authMode}
              activeRole={activeRole}
              userName={displayName}
              userEmail={displayEmail}
              userUid={firebaseUser?.uid || ''}
              isDark={isDark}
              activeCollege={activeCollege}
              allColleges={isRealNonDemo ? realColleges : demoState.colleges}
              draftSite={
                isRealNonDemo
                  ? demoState.draftSites[activeCollege.collegeId] ||
                    demoState.publishedSites[activeCollege.collegeId] ||
                    emptySite
                  : demoState.draftSites[activeCollege.collegeId] ||
                    demoState.publishedSites[activeCollege.collegeId] ||
                    demoState.publishedSites['srec-demo']
              }
              publishedSite={
                isRealNonDemo
                  ? demoState.publishedSites[activeCollege.collegeId] || emptySite
                  : demoState.publishedSites[activeCollege.collegeId] ||
                    demoState.publishedSites['srec-demo']
              }
              students={isRealNonDemo ? (liveReal?.students || []) : (demoState.studentsByCollege[activeCollege.collegeId] || [])}
              faculty={isRealNonDemo ? (liveReal?.faculty || []) : (demoState.facultyByCollege[activeCollege.collegeId] || [])}
              attendance={isRealNonDemo ? (liveReal?.attendance || []) : (demoState.attendanceByCollege[activeCollege.collegeId] || [])}
              notices={isRealNonDemo ? (liveReal?.notices || []) : (demoState.noticesByCollege[activeCollege.collegeId] || [])}
              admissions={isRealNonDemo ? (liveReal?.admissions || []) : (demoState.admissionsByCollege[activeCollege.collegeId] || [])}
              grievances={isRealNonDemo ? (liveReal?.grievances || []) : (demoState.grievancesByCollege[activeCollege.collegeId] || [])}
              invitations={
                isRealNonDemo
                  ? []
                  : demoState.invitations.filter((i) => i.collegeId === activeCollege.collegeId)
              }
              accessRequests={isRealNonDemo ? [] : demoState.supportAccessRequests}
              auditLogs={isRealNonDemo ? [] : demoState.auditLogs}
              onToggleTheme={() => setIsDark((d) => !d)}
              showSandboxSwitcher={sandboxActive}
              onSignOut={authMode === 'real' ? () => void handleSignOut('college') : undefined}
              onExitHome={() =>
                authMode === 'real'
                  ? openCollegeSite(activeCollege.slug, false)
                  : navigatePublic('home')
              }
              onSwitchCollegeDemo={(cid) => {
                if (authMode !== 'demo' || !sandboxActive) return;
                setActiveCollegeId(cid);
              }}
              onSwitchRoleDemo={(r) => {
                if (authMode !== 'demo' || !sandboxActive || r === 'super_admin') return;
                setActiveRole(r);
              }}
              onOpenWebsite={openCollegeSite}
              onSaveDraftSite={(site) => {
                setDemoState((prev) => ({
                  ...prev,
                  draftSites: { ...prev.draftSites, [site.collegeId]: site },
                }));
                pushAudit(displayName, 'Saved website draft', site.slug);
              }}
              onPublishSite={(site) => void handlePublishSite(site)}
              onMarkAttendance={(records) => {
                const nowIso = new Date().toISOString();
                const stamped: AttendanceRecord[] = records.map((r) => ({
                  ...r,
                  recordId: buildAttendanceRecordId({
                    collegeId: r.collegeId,
                    date: r.date,
                    department: r.department,
                    semester: r.semester ?? 1,
                    section: r.section ?? 'A',
                    subject: r.subject,
                    classSession: r.classSession ?? 'Morning 1',
                    studentId: r.studentId,
                  }),
                  updatedAt: nowIso,
                }));

                let updatedStudentsCount = 0;
                let parentAlertsIssued = 0;

                // Upsert attendance, recalculate student attendancePct live, and emit parent alerts
                setDemoState((prev) => {
                  const cid = activeCollege.collegeId;
                  const existingAtt = prev.attendanceByCollege[cid] || [];
                  const incomingIds = new Set(stamped.map((s) => s.recordId));
                  const mergedAtt = [
                    ...stamped,
                    ...existingAtt.filter((e) => !incomingIds.has(e.recordId)),
                  ].slice(0, 400);

                  const existingStudents = prev.studentsByCollege[cid] || [];
                  const affectedIds = new Set(stamped.map((r) => r.studentId));
                  const latestByStudent = new Map<string, AttendanceRecord>();
                  stamped.forEach((r) => latestByStudent.set(r.studentId, r));

                  const nextStudents = existingStudents.map((stu) => {
                    if (!affectedIds.has(stu.studentId)) return stu;
                    const stuRecords = mergedAtt.filter((a) => a.studentId === stu.studentId);
                    if (stuRecords.length === 0) return stu;
                    const presentish = stuRecords.filter(
                      (a) => a.status === 'present' || a.status === 'late'
                    ).length;
                    // Blend recorded live sessions with prior baseline weight so a single absence visibly moves the needle
                    const priorWeight = stuRecords.length >= 6 ? 0 : 4;
                    const priorAttended = (stu.attendancePct / 100) * priorWeight;
                    const nextPct = Math.max(
                      0,
                      Math.min(100, Math.round(((priorAttended + presentish) / (priorWeight + stuRecords.length)) * 100))
                    );
                    updatedStudentsCount += 1;
                    return { ...stu, attendancePct: nextPct };
                  });

                  const existingNotices = prev.noticesByCollege[cid] || [];
                  const newAlerts: NoticeRecord[] = [];
                  for (const stu of nextStudents) {
                    if (!affectedIds.has(stu.studentId)) continue;
                    const rec = latestByStudent.get(stu.studentId);
                    if (!rec) continue;
                    const shouldAlert = rec.status === 'absent' || stu.attendancePct < 75;
                    if (!shouldAlert) continue;
                    const alertId = `alert_${cid}_${rec.date}_${stu.studentId}_${rec.subject.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
                    if (existingNotices.some((n) => n.noticeId === alertId)) continue;
                    newAlerts.push({
                      noticeId: alertId,
                      collegeId: cid,
                      title:
                        stu.attendancePct < 75
                          ? `Attendance Warning (<75%): ${stu.fullName}`
                          : `Absence Alert: ${stu.fullName} (${rec.subject})`,
                      body:
                        rec.status === 'absent'
                          ? `${stu.fullName} (${stu.rollNo}, ${stu.department}) was marked ABSENT for ${rec.subject} (${rec.classSession || 'Class'}) on ${rec.date}. Current standing: ${stu.attendancePct}%. Please coordinate with the department advisor.`
                          : `${stu.fullName} (${stu.rollNo}, ${stu.department}) attendance stands at ${stu.attendancePct}%, which is below the 75% minimum requirement.`,
                      audience: 'parents',
                      category: 'Attendance Alert',
                      authorName: `${displayName} (Auto-Alert)`,
                      createdAt: nowIso,
                    });
                  }
                  parentAlertsIssued = newAlerts.length;

                  return {
                    ...prev,
                    attendanceByCollege: {
                      ...prev.attendanceByCollege,
                      [cid]: mergedAtt,
                    },
                    studentsByCollege: {
                      ...prev.studentsByCollege,
                      [cid]: nextStudents,
                    },
                    noticesByCollege: {
                      ...prev.noticesByCollege,
                      [cid]: [...newAlerts, ...existingNotices].slice(0, 60),
                    },
                  };
                });

                // Strictly guard Firestore writes to authenticated real sessions
                if (authMode === 'real' && firebaseUser) {
                  void Promise.all(
                    stamped.map((rec) => syncAttendanceInFirestore(rec, firebaseUser.uid, authMode))
                  ).catch(() => {
                    showToast('Cloud attendance sync requires verified Faculty or Admin membership.');
                  });
                }

                showToast(
                  `Saved ${stamped.length} attendance records · Updated ${updatedStudentsCount} student profile(s)${parentAlertsIssued > 0 ? ` · Sent ${parentAlertsIssued} parent alert(s)` : ''}.`
                );

                pushAudit(
                  displayName,
                  `Marked attendance (${stamped.length} students, ${parentAlertsIssued} parent alerts)`,
                  activeCollege.slug
                );
              }}
              onPublishNotice={(notice) => {
                const rec: NoticeRecord = {
                  ...notice,
                  noticeId: `not_${Date.now()}`,
                  createdAt: new Date().toISOString(),
                };
                setDemoState((prev) => ({
                  ...prev,
                  noticesByCollege: {
                    ...prev.noticesByCollege,
                    [activeCollege.collegeId]: [
                      rec,
                      ...(prev.noticesByCollege[activeCollege.collegeId] || []),
                    ],
                  },
                }));
                pushAudit(displayName, `Published notice: ${rec.title}`, activeCollege.slug);
                showToast('Notice published across authorized portals!');
              }}
              onUpdateAdmissionStatus={(applicationId, status) => {
                setDemoState((prev) => ({
                  ...prev,
                  admissionsByCollege: {
                    ...prev.admissionsByCollege,
                    [activeCollege.collegeId]: (
                      prev.admissionsByCollege[activeCollege.collegeId] || []
                    ).map((a) => (a.applicationId === applicationId ? { ...a, status } : a)),
                  },
                }));
                showToast(`Admission marked ${status}.`);
              }}
              onUpdateGrievanceStatus={(grievanceId, status) => {
                setDemoState((prev) => ({
                  ...prev,
                  grievancesByCollege: {
                    ...prev.grievancesByCollege,
                    [activeCollege.collegeId]: (
                      prev.grievancesByCollege[activeCollege.collegeId] || []
                    ).map((g) => (g.grievanceId === grievanceId ? { ...g, status } : g)),
                  },
                }));
                showToast(`Grievance updated to ${status}.`);
              }}
              onAddInvitation={(email, role, department) => {
                const inviteId = `INV-${activeCollege.slug.toUpperCase()}-${Date.now()
                  .toString()
                  .slice(-4)}`;
                setDemoState((prev) => ({
                  ...prev,
                  invitations: [
                    {
                      inviteId,
                      collegeId: activeCollege.collegeId,
                      collegeName: activeCollege.name,
                      email,
                      role,
                      department,
                      status: 'pending',
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.invitations,
                  ],
                }));
                pushAudit(displayName, `Issued invite ${inviteId} (${role})`, activeCollege.slug);
                showToast(`Created invitation ${inviteId}`);
              }}
              onImportStudents={(newStudents) => {
                setDemoState((prev) => ({
                  ...prev,
                  studentsByCollege: {
                    ...prev.studentsByCollege,
                    [activeCollege.collegeId]: [
                      ...newStudents,
                      ...(prev.studentsByCollege[activeCollege.collegeId] || []),
                    ],
                  },
                  colleges: prev.colleges.map((c) =>
                    c.collegeId === activeCollege.collegeId
                      ? { ...c, studentCount: c.studentCount + newStudents.length }
                      : c
                  ),
                }));
                showToast(`Imported ${newStudents.length} students!`);
              }}
              onDecideAccessRequest={(requestId, decision) => {
                setDemoState((prev) => ({
                  ...prev,
                  supportAccessRequests: prev.supportAccessRequests.map((r) =>
                    r.requestId === requestId
                      ? { ...r, status: decision, updatedAt: new Date().toISOString() }
                      : r
                  ),
                }));
                pushAudit(displayName, `Support access ${decision}`, requestId);
                showToast(`Support access request ${decision}.`);
              }}
            />
            );
          })()}
        </Suspense>

        {/* Persistent collapsible walkthrough bar (exclusively in Guided Demo mode) */}
        <GuidedDemoBar
          active={guidedDemoActive}
          stageIndex={guidedDemoStage}
          isOffline={isOffline}
          onPrev={() => setGuidedDemoStage((s) => Math.max(0, s - 1))}
          onNext={() =>
            setGuidedDemoStage((s) => Math.min(GUIDED_DEMO_STAGES.length - 1, s + 1))
          }
          onSkipTo={(idx) => setGuidedDemoStage(idx)}
          onRestart={() => handleJumpGuidedStage(0)}
          onExit={() => setGuidedDemoActive(false)}
          onResetSandbox={handleResetSandbox}
          onJumpToStageScreen={handleJumpGuidedStage}
          onOpenOverview={() => navigatePublic('guided_demo')}
        />
      </div>
    </ErrorBoundary>
  );
}
