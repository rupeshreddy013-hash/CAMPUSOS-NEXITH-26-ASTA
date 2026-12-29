import { auth } from './firebase';
import {
  AiLanguage,
  AiModelId,
  AuthMode,
  CampusAiMessage,
  CampusLocationMarker,
  CollegeAiSettings,
  GroundedPlace,
  GroundedSource,
  PlatformAiIntegrationState,
  PORTAL_ROLES,
  PortalRole,
} from '../types/campus';

async function buildHeaders(authMode: AuthMode): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authMode === 'real' && auth.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Let server return 401 cleanly
    }
  }
  return headers;
}

export interface AiChatRequest {
  prompt: string;
  authMode: AuthMode;
  role: PortalRole;
  model: AiModelId;
  language: AiLanguage;
  tenantId?: string;
  collegeLabel: string;
  department?: string;
  currentPage?: string;
  knowledgeBaseNotes?: string;
  attachmentSummary?: string;
  history?: { role: 'user' | 'assistant'; text: string }[];
  anonymizedMetrics?: {
    studentCount: number;
    facultyCount: number;
    attendanceAvg: number;
    pendingApprovals: number;
    atRiskCount?: number;
  };
}

export async function sendCampusAiChat(req: AiChatRequest): Promise<{
  reply: string;
  source: 'gemini-live' | 'local-fallback';
  model: string;
  reason?: string;
  requiresHumanConfirmation?: boolean;
}> {
  const headers = await buildHeaders(req.authMode);
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt: req.prompt,
      mode: req.authMode === 'real' ? 'real' : 'demo',
      role: req.role,
      model: req.model,
      language: req.language,
      tenantId: req.tenantId,
      collegeLabel: req.collegeLabel,
      department: req.department,
      currentPage: req.currentPage,
      knowledgeBaseNotes: req.knowledgeBaseNotes,
      attachmentSummary: req.attachmentSummary,
      history: req.history,
      anonymizedMetrics: req.anonymizedMetrics,
    }),
  });
  const data = await res.json();
  if (!res.ok && res.status !== 429) {
    throw new Error(data?.error || 'Unable to contact CampusOS AI service.');
  }
  return {
    reply: data.reply || 'No response received.',
    source: data.source === 'gemini-live' ? 'gemini-live' : 'local-fallback',
    model: data.model || req.model,
    reason: data.reason,
    requiresHumanConfirmation: Boolean(data.requiresHumanConfirmation),
  };
}

export async function runGroundedSearch(params: {
  query: string;
  category: string;
  location?: string;
  eligibility?: string;
  deadlineWindow?: string;
  language: AiLanguage;
  authMode: AuthMode;
  role: PortalRole;
}): Promise<{
  reply: string;
  citations: GroundedSource[];
  verifiedAt: string;
  cached: boolean;
  model: string;
  latencyMs?: number;
}> {
  const headers = await buildHeaders(params.authMode);
  const res = await fetch('/api/ai/search', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query: params.query,
      category: params.category,
      location: params.location || undefined,
      eligibility: params.eligibility || undefined,
      deadlineWindow: params.deadlineWindow || undefined,
      language: params.language,
      mode: params.authMode === 'real' ? 'real' : 'demo',
      role: params.role,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Search grounding request failed.');
  }
  return {
    reply: data.reply || '',
    citations: Array.isArray(data.citations) ? data.citations : [],
    verifiedAt: data.verifiedAt || new Date().toISOString(),
    cached: Boolean(data.cached),
    model: data.model || 'gemini-helium',
    latencyMs: data.latencyMs,
  };
}

export async function runMapsGroundingQuery(params: {
  query: string;
  locationLabel?: string;
  latitude?: number;
  longitude?: number;
  authMode: AuthMode;
  role: PortalRole;
}): Promise<{
  reply: string;
  places: GroundedPlace[];
  verifiedAt: string;
  model: string;
  latencyMs?: number;
}> {
  const headers = await buildHeaders(params.authMode);
  const res = await fetch('/api/ai/maps-grounding', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query: params.query,
      locationLabel: params.locationLabel || undefined,
      latitude: params.latitude,
      longitude: params.longitude,
      mode: params.authMode === 'real' ? 'real' : 'demo',
      role: params.role,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Google Maps Grounding request failed.');
  }
  return {
    reply: data.reply || '',
    places: Array.isArray(data.places) ? data.places : [],
    verifiedAt: data.verifiedAt || new Date().toISOString(),
    model: data.model || 'gemini-helium',
    latencyMs: data.latencyMs,
  };
}

export async function fetchAiSystemStatus(): Promise<{
  services: Record<string, { configured?: boolean; defaultModel?: string; model?: string; tool?: string; cacheEntries?: number; apiVersion?: string; active?: string; postgresqlNote?: string }>;
  paidModelsNote: string;
  usage: {
    chatRequests: number;
    searchRequests: number;
    searchCacheHits: number;
    mapsGroundingRequests: number;
    liveVoiceSessions: number;
    fallbackCount: number;
    errorCount: number;
    lastLatencyMs: number;
    documentRequests?: number;
    quotaBlocks?: number;
    quotaDayKey?: string;
    collegeDailyCap?: number;
    userDailyCap?: number;
    collegeUsage?: { key: string; count: number; limit: number }[];
    activeUsersToday?: number;
    estimatedCostNote: string;
    recentEvents: { ts: string; service: string; model: string; status: string; latencyMs: number }[];
  };
}> {
  const res = await fetch('/api/ai/status');
  if (!res.ok) throw new Error('Unable to fetch AI status.');
  return res.json();
}

export async function testAiServiceConnection(service: 'gemini' | 'maps'): Promise<{
  ok: boolean;
  message: string;
  latencyMs: number;
  model?: string;
}> {
  const res = await fetch('/api/ai/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service }),
  });
  return res.json();
}

// ---------- LocalStorage Persistence Helpers (UI Preferences, History, Tenant Settings) ----------
const PLATFORM_AI_KEY = 'campusos_platform_ai_settings_v1';
const COLLEGE_AI_PREFIX = 'campusos_college_ai_settings_v1_';
const CHAT_HIST_PREFIX = 'campusos_ai_chat_hist_v1_';
const MARKERS_PREFIX = 'campusos_campus_markers_v1_';

export const DEFAULT_PLATFORM_AI_STATE: PlatformAiIntegrationState = {
  chatbotEnabled: true,
  searchGroundingEnabled: true,
  mapsPlatformEnabled: true,
  mapsGroundingEnabled: true,
  liveVoiceEnabled: true,
  defaultModel: 'gemini-helium',
  globalDailyRequestCap: 5000,
  perCollegeDailyCap: 500,
};

export function loadPlatformAiState(): PlatformAiIntegrationState {
  try {
    const raw = localStorage.getItem(PLATFORM_AI_KEY);
    if (!raw) return DEFAULT_PLATFORM_AI_STATE;
    return { ...DEFAULT_PLATFORM_AI_STATE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PLATFORM_AI_STATE;
  }
}

export function savePlatformAiState(state: PlatformAiIntegrationState) {
  try {
    localStorage.setItem(PLATFORM_AI_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function defaultCollegeAiSettings(collegeId: string): CollegeAiSettings {
  return {
    collegeId,
    enableChatbot: true,
    enableSearchGrounding: true,
    enableMapsGrounding: true,
    enableVoiceLive: true,
    defaultLanguage: 'en',
    enabledLanguages: ['en', 'te', 'hi'],
    preferredModel: 'gemini-helium',
    dailyQuotaPerUser: 40,
    studentDailyLimit: 25,
    allowStudentVoice: true,
    requireConsentBeforeVoice: true,
    retainChatHistoryDays: 30,
    knowledgeBaseNotes: '',
    allowedRoles: PORTAL_ROLES.map((r) => r.id),
  };
}

export function loadCollegeAiSettings(collegeId: string): CollegeAiSettings {
  try {
    const raw = localStorage.getItem(COLLEGE_AI_PREFIX + collegeId);
    if (!raw) return defaultCollegeAiSettings(collegeId);
    return { ...defaultCollegeAiSettings(collegeId), ...JSON.parse(raw) };
  } catch {
    return defaultCollegeAiSettings(collegeId);
  }
}

export function saveCollegeAiSettings(settings: CollegeAiSettings) {
  try {
    localStorage.setItem(COLLEGE_AI_PREFIX + settings.collegeId, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadChatHistory(collegeId: string, role: PortalRole): CampusAiMessage[] {
  try {
    const raw = localStorage.getItem(`${CHAT_HIST_PREFIX}${collegeId}_${role}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

export function saveChatHistory(collegeId: string, role: PortalRole, messages: CampusAiMessage[]) {
  try {
    localStorage.setItem(
      `${CHAT_HIST_PREFIX}${collegeId}_${role}`,
      JSON.stringify(messages.slice(-30))
    );
  } catch {
    // ignore
  }
}

export function defaultMarkersForCollege(collegeId: string, isSrec: boolean): CampusLocationMarker[] {
  if (isSrec) {
    return [
      {
        id: 'srec-main',
        collegeId,
        name: 'Sree Rama Engineering College (Main Campus)',
        category: 'Campus',
        lat: 13.6512,
        lng: 79.4547,
        description: 'Rami Reddy Nagar, Karakambadi Road, Mangalam, Tirupati, AP 517507.',
      },
      {
        id: 'srec-corp',
        collegeId,
        name: 'Sree Rama Educational Society (Corporate Office)',
        category: 'Building',
        lat: 13.6288,
        lng: 79.4192,
        description: 'Tirupati administrative office for admissions and society inquiries.',
      },
      {
        id: 'srec-lib',
        collegeId,
        name: 'Central & Digital Library Block',
        category: 'Library',
        lat: 13.6517,
        lng: 79.4552,
        description: '28,032 volumes, 140,862 e-books, DELNET & IEEE digital access.',
      },
      {
        id: 'srec-hostel',
        collegeId,
        name: 'On-Campus Girls Hostel',
        category: 'Hostel',
        lat: 13.6506,
        lng: 79.4539,
        description: 'Residential self-contained rooms with telecom and welfare supervision.',
      },
      {
        id: 'srec-stop-rtc',
        collegeId,
        name: 'Tirupati RTC Bus Stand Pickup Stop',
        category: 'Transport Stop',
        lat: 13.6282,
        lng: 79.4254,
        description: 'Primary morning college bus boarding hub.',
      },
    ];
  }
  return [
    {
      id: `${collegeId}-main`,
      collegeId,
      name: 'Main Academic Campus',
      category: 'Campus',
      lat: 17.385,
      lng: 78.4867,
      description: 'Primary institutional campus location (update coordinates in Campus Maps admin panel).',
    },
  ];
}

export function loadCampusMarkers(collegeId: string, isSrec: boolean): CampusLocationMarker[] {
  try {
    const raw = localStorage.getItem(MARKERS_PREFIX + collegeId);
    if (!raw) return defaultMarkersForCollege(collegeId, isSrec);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : defaultMarkersForCollege(collegeId, isSrec);
  } catch {
    return defaultMarkersForCollege(collegeId, isSrec);
  }
}

export function saveCampusMarkers(collegeId: string, markers: CampusLocationMarker[]) {
  try {
    localStorage.setItem(MARKERS_PREFIX + collegeId, JSON.stringify(markers));
  } catch {
    // ignore
  }
}

export const ROLE_SUGGESTED_PROMPTS: Partial<Record<PortalRole, string[]>> = {
  super_admin: [
    'Summarize platform health and Zero-Trust boundaries',
    'Draft a college onboarding readiness checklist',
    'Suggest subscription optimization tips for Indian colleges',
    'Create a support ticket triage rubric',
  ],
  principal: [
    'Summarize attendance risks and department priorities',
    'Draft a faculty review circular on internal assessments',
    'Suggest accreditation readiness checkpoints (NAAC/NBA)',
    'Create an agenda for the monthly HOD review meeting',
  ],
  management: [
    'Summarize institutional performance & strategic risks',
    'Prepare a board-level academic governance checklist',
    'Draft a policy summary for student scholarship review',
    'Explain how CampusOS isolates college financial records',
  ],
  vice_principal: [
    'Suggest ways to improve below-80% section attendance',
    'Draft a balanced faculty workload review framework',
    'Create a mid-semester academic audit checklist',
    'Draft an exam preparedness notice for HODs',
  ],
  admin: [
    'Generate an admission document verification checklist',
    'Draft a welcome notice for newly admitted students',
    'Summarize website publishing governance steps',
    'Explain how to invite principals, faculty, and students safely',
  ],
  hod: [
    'Outline a weekly department review checklist',
    'Suggest remediation steps for low-attendance labs',
    'Draft an internal seminar announcement',
    'Create a syllabus completion tracking table',
  ],
  faculty: [
    'Create a 60-minute lesson plan for Data Structures',
    'Draft a 5-question mid-semester rubric',
    'Write an assignment submission reminder notice',
    'Suggest active-learning activities for large classes',
  ],
  student: [
    'Create a 5-day exam study plan',
    'Explain DBMS normalization with a simple table',
    'Suggest 3 final-year AI/ML project ideas',
    'Help me prepare for a campus placement HR interview',
  ],
  parent: [
    'Explain how to monitor attendance and internal marks',
    'What questions should I ask during a parent-teacher meeting?',
    'Draft a polite leave request note for a student',
    'Explain how CampusOS protects my ward’s privacy',
  ],
  accountant: [
    'Create a semester fee reconciliation checklist',
    'Draft a polite pending fee reminder notice',
    'Summarize audit-ready financial documentation practices',
    'Explain why finance records are hidden from Platform Super Admins',
  ],
  librarian: [
    'Draft an overdue book return reminder notice',
    'Suggest ways to boost e-journal adoption among students',
    'Create a semester library inventory checklist',
    'Suggest IEEE/NPTEL study resources by department',
  ],
  hostel_warden: [
    'Draft a hostel safety and quiet-hours notice',
    'Create a weekly room maintenance inspection checklist',
    'Suggest balanced vegetarian hostel mess rotation ideas',
    'Outline emergency escalation steps for hostel residents',
  ],
  transport_manager: [
    'Create a daily bus safety pre-departure checklist',
    'Draft a route timing update notice for students',
    'Suggest fuel & maintenance log tracking fields',
    'Explain how real GPS feeds integrate with CampusOS Maps',
  ],
  placement_officer: [
    'Draft a campus placement drive circular for students',
    'Create a pre-placement aptitude & coding readiness plan',
    'Write a professional recruiter invitation email template',
    'Suggest mock interview evaluation rubric criteria',
  ],
  admission_officer: [
    'Create an engineering counseling document checklist',
    'Draft an admission inquiry follow-up message',
    'Outline seat-intake verification steps for new batches',
    'Suggest FAQ answers for prospective parents',
  ],
  exam_controller: [
    'Create an end-semester exam invigilation checklist',
    'Draft a hall ticket verification announcement',
    'Outline revaluation workflow verification steps',
    'Suggest a table template for exam seating allocation',
  ],
  hr_manager: [
    'Create a new faculty onboarding checklist',
    'Draft a leave policy communication note',
    'Suggest annual faculty appraisal review criteria',
    'Outline compliance documents to verify during hiring',
  ],
  staff: [
    'Create a bonafide certificate issuance checklist',
    'Draft an office timing update announcement',
    'Organize an inventory audit tracker template',
    'Summarize visitor desk guidance steps',
  ],
  alumni: [
    'Draft a mentoring program welcome post for juniors',
    'Suggest alumni networking meetup agenda ideas',
    'Outline how alumni can share internship referrals',
    'Write a career talk session proposal for faculty',
  ],
};
