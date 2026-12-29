export type PortalRole =
  | 'super_admin'
  | 'management'
  | 'principal'
  | 'vice_principal'
  | 'admin'
  | 'hod'
  | 'faculty'
  | 'student'
  | 'parent'
  | 'accountant'
  | 'librarian'
  | 'hostel_warden'
  | 'transport_manager'
  | 'placement_officer'
  | 'admission_officer'
  | 'exam_controller'
  | 'hr_manager'
  | 'staff'
  | 'alumni';

export type AuthMode = 'guest' | 'demo' | 'real';

export type CollegeStatus = 'pending' | 'active' | 'suspended' | 'rejected';
export type SubscriptionPlan = 'trial' | 'standard' | 'enterprise';
export type SupportAccessScope = 'students' | 'attendance' | 'marks' | 'finance' | 'documents';
export type SupportAccessStatus = 'pending' | 'approved' | 'denied' | 'revoked' | 'expired';

export interface RoleMeta {
  id: PortalRole;
  label: string;
  shortLabel: string;
  priority: 'P0' | 'P1' | 'P2';
  description: string;
  screens: string[];
}

export interface DepartmentItem {
  id: string;
  name: string;
  code: string;
  hod: string;
  facultyCount: number;
  studentCount: number;
  summary: string;
}

export interface CampusEventItem {
  id: string;
  title: string;
  date: string;
  category: string;
  location: string;
  description: string;
}

export type DiscoverySectionKey =
  | 'visionMission'
  | 'leadershipMessage'
  | 'departments'
  | 'facilitiesLabs'
  | 'placements'
  | 'officialPhotos'
  | 'eventsNews';

export type GenerationMode = 'default' | 'max';

export type PhotoCategory =
  | 'logo'
  | 'hero'
  | 'entrance'
  | 'buildings'
  | 'infrastructure'
  | 'leadership'
  | 'principal'
  | 'faculty'
  | 'departments'
  | 'labs'
  | 'library'
  | 'hostel'
  | 'transport'
  | 'sports'
  | 'cafeteria'
  | 'placements'
  | 'research'
  | 'events'
  | 'cultural'
  | 'achievements'
  | 'campus_life'
  | 'gallery';

export interface DiscoveredPhoto {
  id: string;
  url: string;
  alt: string;
  category: PhotoCategory;
  sourcePageUrl: string;
  approved: boolean;
  proxyAllowed?: boolean;
  aspectHint?: 'landscape' | 'portrait' | 'square';
  attribution?: string;
}

export interface SectionProvenance {
  status: 'verified' | 'partial' | 'missing' | 'conflict';
  label: string;
  sourceUrls: string[];
  retrievedAt: string;
  note?: string;
}

export interface CollegeBrandTheme {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  appearance: 'light' | 'dark';
  fontPreset: 'modern-institutional' | 'academic-editorial' | 'technical-crisp';
  headerStyle: 'classic' | 'compact' | 'centered';
  footerStyle: 'columns' | 'minimal';
  buttonStyle: 'rounded' | 'sharp' | 'soft';
}

export interface CustomLayoutBlueprint {
  layoutName: string;
  generatorLabel: 'direct-composer' | 'ai-studio-import';
  heroStyle: 'full-bleed-banner' | 'editorial-split' | 'stats-showcase' | 'asymmetric-campus';
  cardStyle: 'elevated' | 'bordered' | 'editorial-flat';
  sectionOrder: (
    | 'stats'
    | 'about'
    | 'leadership'
    | 'departments'
    | 'facilities'
    | 'placements'
    | 'research'
    | 'gallery'
    | 'events'
  )[];
  visualDensity: 'airy' | 'balanced' | 'compact';
  headlineTag: string;
  designRationale: string;
  verifiedStats: { label: string; value: string }[];
  generatedAt: string;
}

export interface MaxResearchReport {
  confirmedUrl: string | null;
  pagesInspected: number;
  maxPagesLimit: number;
  discoveredUrls: string[];
  categoriesCovered: string[];
  photosByCategory: Record<string, number>;
  totalPhotosDiscovered: number;
  duplicatesRemoved: number;
  pdfBrochuresFound: string[];
  generatedPrompt: string;
  promptInjectionGuardApplied: boolean;
  feasibilityNote: string;
  retrievedAt: string;
  warnings: string[];
  modelUsed: string;
}

export interface SiteDraftVersion {
  versionId: string;
  label: string;
  createdAt: string;
  reason: string;
  tagline: string;
  aboutText: string;
  visionText: string;
  missionText: string;
  primaryColor: string;
  secondaryColor: string;
  brandTheme?: CollegeBrandTheme;
  customLayout?: CustomLayoutBlueprint;
  facilitiesSummary?: string[];
  placementsSummary?: string;
}

export interface ImportedBundleMeta {
  fileName: string;
  importedAt: string;
  validationStatus: 'validated' | 'validated-with-warnings';
  validatedFiles: string[];
  warnings: string[];
  blockedItems: string[];
  sanitizedHtmlPreview?: string;
}

export interface CollegeDiscoveryMeta {
  sourceUrl: string | null;
  modelUsed: string;
  crawledPagesCount: number;
  retrievedAt: string;
  cacheHit?: boolean;
  fetchWarnings: string[];
  sourceMode: string;
}

export interface CollegeSiteConfig {
  collegeId: string;
  slug: string;
  name: string;
  tagline: string;
  location: string;
  phone: string;
  email: string;
  affiliation: string;
  primaryColor: string;
  secondaryColor: string;
  templateId: 'neon-modern' | 'academic-classic' | 'minimal-tech';
  logoInitials: string;
  logoUrl?: string;
  heroImage?: string;
  aboutText: string;
  historyText?: string;
  visionText: string;
  missionText: string;
  chairmanName: string;
  chairmanMessage: string;
  principalName: string;
  principalMessage: string;
  enabledPages: string[];
  departments: DepartmentItem[];
  events: CampusEventItem[];
  facilitiesSummary?: string[];
  placementsSummary?: string;
  placementsHighlights?: string[];
  achievements?: string[];
  socialLinks?: string[];
  brochureLinks?: string[];
  programList?: string[];
  publicFacultyList?: string[];
  feesOverview?: string;
  scholarshipsInfo?: string;
  researchHighlights?: string[];
  sportsInfo?: string;
  cafeteriaInfo?: string;
  alumniHighlights?: string[];
  discoveredPhotos?: DiscoveredPhoto[];
  brandTheme?: CollegeBrandTheme;
  detectedBrandBaseline?: CollegeBrandTheme;
  sectionProvenance?: Record<DiscoverySectionKey, SectionProvenance>;
  discoveryMeta?: CollegeDiscoveryMeta;
  generationMode?: GenerationMode;
  customLayout?: CustomLayoutBlueprint;
  maxResearch?: MaxResearchReport;
  draftVersions?: SiteDraftVersion[];
  importedBundle?: ImportedBundleMeta;
  representativeVerified?: boolean;
  showPoweredBy?: boolean;
  isPublished: boolean;
  updatedAt: string;
}

export interface CollegeSummary {
  collegeId: string;
  name: string;
  slug: string;
  type: string;
  location: string;
  officialEmail: string;
  affiliation: string;
  status: CollegeStatus;
  plan: SubscriptionPlan;
  primaryColor: string;
  templateId: 'neon-modern' | 'academic-classic' | 'minimal-tech';
  studentCount: number;
  facultyCount: number;
  departmentCount: number;
  attendanceAvg: number;
  isDemo: boolean;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
  modules: string[];
}

export interface StudentRecord {
  studentId: string;
  rollNo: string;
  ownerUid: string;
  fullName: string;
  email: string;
  department: string;
  semester: number;
  section?: string;
  attendancePct: number;
  cgpa: number;
  feeStatus: 'paid' | 'pending' | 'partial';
  parentContact: string;
  parentUid?: string;
  isDemo: boolean;
}

export interface FacultyRecord {
  facultyId: string;
  fullName: string;
  email: string;
  department: string;
  designation: string;
  experienceYears: number;
  subjects: string[];
  isDemo: boolean;
}

export interface AttendanceRecord {
  recordId: string;
  collegeId: string;
  studentId: string;
  studentName: string;
  studentUid: string;
  department: string;
  semester?: number;
  section?: string;
  classSession?: string;
  subject: string;
  date: string;
  status: 'present' | 'absent' | 'late';
  markedByName: string;
  updatedAt: string;
}

export interface NoticeRecord {
  noticeId: string;
  collegeId: string;
  title: string;
  body: string;
  audience: 'all' | 'faculty' | 'students' | 'parents';
  category: string;
  authorName: string;
  createdAt: string;
}

export interface AdmissionRecord {
  applicationId: string;
  collegeId: string;
  applicantName: string;
  email: string;
  phone: string;
  program: string;
  score: string;
  status: 'submitted' | 'reviewed' | 'accepted' | 'rejected';
  createdAt: string;
}

export interface GrievanceRecord {
  grievanceId: string;
  collegeId: string;
  submittedByName: string;
  category: string;
  subject: string;
  description: string;
  status: 'open' | 'in_review' | 'resolved';
  createdAt: string;
}

export interface SupportTicket {
  ticketId: string;
  collegeId: string;
  collegeName: string;
  subject: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: string;
}

export interface SupportAccessRequest {
  requestId: string;
  collegeId: string;
  collegeName: string;
  requestedByUid: string;
  requestedByName: string;
  scope: SupportAccessScope;
  reason: string;
  status: SupportAccessStatus;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  logId: string;
  actor: string;
  action: string;
  target: string;
  createdAt: string;
}

export interface InvitationRecord {
  inviteId: string;
  collegeId: string;
  collegeName: string;
  email: string;
  role: PortalRole;
  department: string;
  status: 'pending' | 'accepted' | 'revoked';
  createdAt: string;
}

export interface CampusStateData {
  colleges: CollegeSummary[];
  publishedSites: Record<string, CollegeSiteConfig>;
  draftSites: Record<string, CollegeSiteConfig>;
  studentsByCollege: Record<string, StudentRecord[]>;
  facultyByCollege: Record<string, FacultyRecord[]>;
  attendanceByCollege: Record<string, AttendanceRecord[]>;
  noticesByCollege: Record<string, NoticeRecord[]>;
  admissionsByCollege: Record<string, AdmissionRecord[]>;
  grievancesByCollege: Record<string, GrievanceRecord[]>;
  invitations: InvitationRecord[];
  supportTickets: SupportTicket[];
  supportAccessRequests: SupportAccessRequest[];
  auditLogs: AuditLogRecord[];
}

export type AppTopRoute =
  | 'home'
  | 'features'
  | 'solutions'
  | 'pricing'
  | 'resources'
  | 'about'
  | 'auth'
  | 'wizard'
  | 'college_site'
  | 'college_login'
  | 'platform_admin_login'
  | 'super_admin'
  | 'portal'
  | 'guided_demo';

export type AuthScreenId =
  | 'login'
  | 'register'
  | 'email_verification'
  | 'otp_verification'
  | 'forgot_password'
  | 'reset_password'
  | 'two_factor'
  | 'find_college'
  | 'accept_invite'
  | 'access_denied';

export type CommonScreenId =
  | 'profile'
  | 'notifications'
  | 'messages'
  | 'calendar'
  | 'ai_assistant'
  | 'ai_docs'
  | 'search_hub'
  | 'voice_studio'
  | 'campus_maps'
  | 'ai_intelligence'
  | 'ai_settings'
  | 'security_proof'
  | 'simulators_hub'
  | 'settings'
  | 'security_settings'
  | 'help_support'
  | 'activity_history';

export const PORTAL_ROLES: RoleMeta[] = [
  {
    id: 'principal',
    label: 'Principal Portal',
    shortLabel: 'Principal',
    priority: 'P0',
    description: 'Executive campus oversight, live attendance, approvals, analytics & AI assistant.',
    screens: ['Dashboard', 'Students', 'Faculty', 'Academics', 'Attendance', 'Examinations', 'Finance', 'Library', 'Hostel', 'Transport', 'Placements', 'Alumni', 'Grievances', 'Analytics', 'Campus Intelligence', 'Approvals', 'Privacy Center', 'Settings', 'AI Assistant'],
  },
  {
    id: 'admin',
    label: 'College Administrator',
    shortLabel: 'College Admin',
    priority: 'P0',
    description: 'Admissions, user invitations, roles, departments, website editor & CSV import.',
    screens: ['Dashboard', 'Admissions', 'Users & Invites', 'Departments', 'Roles', 'Website Editor', 'Academic Config', 'Data Import', 'Subscription & Billing', 'Campus Intelligence', 'Support Access', 'Privacy Center'],
  },
  {
    id: 'faculty',
    label: 'Faculty Portal',
    shortLabel: 'Faculty',
    priority: 'P0',
    description: 'Mark live attendance, manage classes, timetable, marks, assignments & leave.',
    screens: ['Dashboard', 'Classes', 'Mark Attendance', 'Timetable', 'Assignments', 'Study Materials', 'Examinations', 'Marks', 'Leave'],
  },
  {
    id: 'student',
    label: 'Student Portal',
    shortLabel: 'Student',
    priority: 'P0',
    description: 'Personal attendance, timetable, subjects, results, notices, fees & AI study assistant.',
    screens: ['Dashboard', 'Attendance', 'Timetable', 'Subjects', 'Study Materials', 'Assignments', 'Results', 'Fees', 'Certificates', 'Placements', 'AI Assistant'],
  },
  {
    id: 'management',
    label: 'College Management',
    shortLabel: 'Management',
    priority: 'P1',
    description: 'Board-level strategic performance, approvals & financial summaries.',
    screens: ['Executive Dashboard', 'Finance Overview', 'Institutional Performance', 'Approvals', 'Strategic Reports'],
  },
  {
    id: 'hod',
    label: 'HOD Portal',
    shortLabel: 'HOD',
    priority: 'P1',
    description: 'Department students, faculty allocation, timetable, attendance & approvals.',
    screens: ['Dashboard', 'Department Students', 'Faculty Allocation', 'Timetable', 'Attendance', 'Results', 'Approvals'],
  },
  {
    id: 'parent',
    label: 'Parent Portal',
    shortLabel: 'Parent',
    priority: 'P1',
    description: 'Authorized ward progress, attendance, results, fee status & notices.',
    screens: ['Dashboard', 'Student Progress', 'Attendance', 'Results', 'Fees', 'Notices', 'Communication'],
  },
  {
    id: 'accountant',
    label: 'Accountant Portal',
    shortLabel: 'Accountant',
    priority: 'P2',
    description: 'Fee structure, simulated receipts, expenses, payroll & financial reports (preview).',
    screens: ['Dashboard', 'Fee Structure', 'Collections', 'Receipts', 'Expenses', 'Payroll', 'Financial Reports'],
  },
  {
    id: 'librarian',
    label: 'Librarian Portal',
    shortLabel: 'Librarian',
    priority: 'P2',
    description: 'Catalog management, book issue/return tracking & digital resources (preview).',
    screens: ['Dashboard', 'Book Catalog', 'Issue Books', 'Return Books', 'Fines', 'Digital Resources'],
  },
  {
    id: 'hostel_warden',
    label: 'Hostel Warden Portal',
    shortLabel: 'Hostel Warden',
    priority: 'P2',
    description: 'Room allocation, residents, hostel attendance, complaints & mess (preview).',
    screens: ['Dashboard', 'Room Allocation', 'Residents', 'Hostel Attendance', 'Complaints', 'Mess Management'],
  },
  {
    id: 'transport_manager',
    label: 'Transport Manager Portal',
    shortLabel: 'Transport',
    priority: 'P2',
    description: 'Fleet vehicles, routes, drivers, allocations & transport fees (preview).',
    screens: ['Dashboard', 'Vehicles', 'Routes', 'Drivers', 'Student Allocation', 'Transport Fees'],
  },
  {
    id: 'placement_officer',
    label: 'Placement Officer Portal',
    shortLabel: 'Placement',
    priority: 'P2',
    description: 'Recruiters, campus drives, eligible lists, applications & reports (preview).',
    screens: ['Dashboard', 'Companies', 'Placement Drives', 'Eligible Students', 'Applications', 'Placement Reports'],
  },
  {
    id: 'exam_controller',
    label: 'Examination Controller',
    shortLabel: 'Exam Cell',
    priority: 'P1',
    description: 'Schedules, hall tickets, marks verification, results & revaluation.',
    screens: ['Dashboard', 'Exam Schedules', 'Hall Tickets', 'Marks Entry', 'Results', 'Revaluation'],
  },
  {
    id: 'staff',
    label: 'Non-Teaching Staff',
    shortLabel: 'Staff',
    priority: 'P2',
    description: 'Administrative tasks, certificates, requests & campus inventory (preview).',
    screens: ['Dashboard', 'Administrative Tasks', 'Certificates', 'Requests', 'Inventory'],
  },
  {
    id: 'alumni',
    label: 'Alumni Portal',
    shortLabel: 'Alumni',
    priority: 'P2',
    description: 'Alumni profile, directory, events, mentoring & career opportunities (preview).',
    screens: ['Dashboard', 'Profile', 'Alumni Directory', 'Events', 'Mentoring', 'Opportunities'],
  },
  {
    id: 'vice_principal',
    label: 'Vice Principal Portal',
    shortLabel: 'Vice Principal',
    priority: 'P1',
    description: 'Academic coordination, faculty oversight, attendance reviews & departmental approvals.',
    screens: ['Dashboard', 'Department Oversight', 'Attendance Review', 'Faculty Workload', 'Approvals', 'Campus Intelligence', 'AI Assistant'],
  },
  {
    id: 'admission_officer',
    label: 'Admission Officer Portal',
    shortLabel: 'Admissions',
    priority: 'P1',
    description: 'Lead management, online applications, verification workflow & seat intake reports.',
    screens: ['Dashboard', 'Applications', 'Verification Queue', 'Seat Intake', 'Reports', 'AI Assistant'],
  },
  {
    id: 'hr_manager',
    label: 'HR Manager Portal',
    shortLabel: 'HR Manager',
    priority: 'P1',
    description: 'Staff onboarding, leave approvals, appraisals, compliance records & hiring workflow.',
    screens: ['Dashboard', 'Staff Directory', 'Leave Approvals', 'Hiring', 'Compliance', 'AI Assistant'],
  },
];

export const WEBSITE_PAGES_CATALOG: { id: string; label: string; group: string }[] = [
  { id: 'home', label: 'College Homepage', group: 'Core' },
  { id: 'about', label: 'About the College', group: 'Core' },
  { id: 'vision', label: 'Vision & Mission', group: 'Core' },
  { id: 'chairman', label: "Chairman's Message", group: 'Leadership' },
  { id: 'principal', label: "Principal's Message", group: 'Leadership' },
  { id: 'departments', label: 'Departments', group: 'Academics' },
  { id: 'department_detail', label: 'Department Detail', group: 'Academics' },
  { id: 'faculty', label: 'Faculty Directory', group: 'Academics' },
  { id: 'courses', label: 'Courses & Programs', group: 'Academics' },
  { id: 'admissions', label: 'Admissions', group: 'Admissions' },
  { id: 'apply', label: 'Online Admission Form', group: 'Admissions' },
  { id: 'facilities', label: 'Campus Facilities', group: 'Campus Life' },
  { id: 'library', label: 'Library', group: 'Campus Life' },
  { id: 'hostel', label: 'Hostel', group: 'Campus Life' },
  { id: 'transport', label: 'Transport', group: 'Campus Life' },
  { id: 'placements', label: 'Placements', group: 'Outcomes' },
  { id: 'research', label: 'Research & Innovation', group: 'Outcomes' },
  { id: 'accreditation', label: 'Accreditation & Affiliation', group: 'Compliance' },
  { id: 'events', label: 'Events & News', group: 'Campus Life' },
  { id: 'gallery', label: 'Photo & Video Gallery', group: 'Campus Life' },
  { id: 'alumni', label: 'Alumni', group: 'Outcomes' },
  { id: 'disclosures', label: 'Mandatory Disclosures', group: 'Compliance' },
  { id: 'grievance', label: 'Grievance & Feedback', group: 'Support' },
  { id: 'contact', label: 'Contact & Location', group: 'Support' },
  { id: 'login', label: 'College Portal Login', group: 'Access' },
];

export const SUPER_ADMIN_PAGES: { id: string; label: string; group: string; badge?: string }[] = [
  { id: 'dashboard', label: 'Super Admin Dashboard', group: 'Overview' },
  { id: 'colleges', label: 'Registered Colleges', group: 'Tenants' },
  { id: 'approvals', label: 'Pending Approvals', group: 'Tenants' },
  { id: 'college_profile', label: 'College Profile', group: 'Tenants' },
  { id: 'subscriptions', label: 'Billing & Usage', group: 'Billing & Usage' },
  { id: 'revenue', label: 'Revenue Dashboard', group: 'Billing & Usage' },
  { id: 'templates', label: 'Website Templates', group: 'Platform' },
  { id: 'modules', label: 'Module Management', group: 'Platform' },
  { id: 'analytics', label: 'Platform Analytics', group: 'Platform' },
  { id: 'tickets', label: 'Support Tickets', group: 'Support' },
  { id: 'access_requests', label: 'Support Access Requests', group: 'Security' },
  { id: 'security', label: 'Security Center', group: 'Security' },
  { id: 'audit_logs', label: 'Audit Logs', group: 'Security' },
  { id: 'ai_integration_center', label: 'AI Integration Center', group: 'AI & Cloud', badge: 'LIVE' },
  { id: 'infrastructure', label: 'Infrastructure Monitoring', group: 'Infrastructure' },
  { id: 'backup', label: 'Backup & Recovery', group: 'Operations' },
  { id: 'notifications', label: 'Notifications', group: 'Platform' },
  { id: 'team', label: 'Super Admin Team', group: 'Security' },
  { id: 'settings', label: 'System Settings', group: 'Platform' },
];

export type AiLanguage = 'en' | 'te' | 'hi';

export type AiModelId = 'gemini-helium' | 'gemini-3.5-flash-lite';

export interface GroundedSource {
  title: string;
  url: string;
  domain?: string;
}

export interface GroundedPlace {
  name: string;
  url: string;
  address?: string;
  rating?: number;
  reviewSnippets?: string[];
}

export interface CampusAiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'gemini-live' | 'local-fallback';
  model?: string;
  language?: AiLanguage;
  dataTag?: 'verified-college-data' | 'ai-suggestion' | 'web-grounded' | 'maps-grounded';
  requiresHumanConfirmation?: boolean;
  citations?: GroundedSource[];
  places?: GroundedPlace[];
  feedback?: 'up' | 'down' | null;
  timestamp: string;
}

export interface CampusLocationMarker {
  id: string;
  collegeId: string;
  name: string;
  category:
    | 'Campus'
    | 'Building'
    | 'Library'
    | 'Hostel'
    | 'Transport Stop'
    | 'Exam Center'
    | 'Placement Venue'
    | 'Hospital'
    | 'Bank / ATM';
  lat: number;
  lng: number;
  description: string;
}

export interface CollegeAiSettings {
  collegeId: string;
  enableChatbot: boolean;
  enableSearchGrounding: boolean;
  enableMapsGrounding: boolean;
  enableVoiceLive: boolean;
  defaultLanguage: AiLanguage;
  enabledLanguages: AiLanguage[];
  preferredModel: AiModelId;
  dailyQuotaPerUser: number;
  studentDailyLimit: number;
  allowStudentVoice: boolean;
  requireConsentBeforeVoice: boolean;
  retainChatHistoryDays: number;
  knowledgeBaseNotes: string;
  allowedRoles: PortalRole[];
}

export interface PlatformAiIntegrationState {
  chatbotEnabled: boolean;
  searchGroundingEnabled: boolean;
  mapsPlatformEnabled: boolean;
  mapsGroundingEnabled: boolean;
  liveVoiceEnabled: boolean;
  defaultModel: AiModelId;
  globalDailyRequestCap: number;
  perCollegeDailyCap: number;
}

export type GeneratedDocumentType =
  | 'notice'
  | 'circular'
  | 'lesson_plan'
  | 'question_paper'
  | 'assignment'
  | 'institutional_report'
  | 'study_material';

export type GeneratedDocumentStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected';

export interface GeneratedDocumentRecord {
  docId: string;
  collegeId: string;
  type: GeneratedDocumentType;
  title: string;
  department: string;
  subject?: string;
  language: AiLanguage;
  content: string;
  status: GeneratedDocumentStatus;
  createdByRole: PortalRole;
  createdByName: string;
  createdByUid?: string;
  approvedByName?: string;
  approvalNote?: string;
  source?: 'gemini-live' | 'local-fallback';
  model?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CourseAssignmentRecord {
  assignmentId: string;
  collegeId: string;
  title: string;
  subject: string;
  department: string;
  semester: number;
  dueDate: string;
  maxMarks: number;
  instructions: string;
  status: 'active' | 'closed';
  submittedByStudent?: boolean;
  submissionNote?: string;
  createdByName: string;
  createdAt: string;
}

export interface SyllabusUnitRecord {
  unitId: string;
  collegeId: string;
  department: string;
  subject: string;
  unitNumber: number;
  topic: string;
  plannedHours: number;
  completedHours: number;
  status: 'not_started' | 'in_progress' | 'completed';
  updatedAt: string;
}

export interface StudentMarkRecord {
  markId: string;
  collegeId: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  department: string;
  subject: string;
  internalMarks: number;
  maxMarks: number;
  updatedByName: string;
  updatedAt: string;
}

export interface CrossTenantProbeResult {
  vectorId: string;
  title: string;
  description: string;
  attackPath: string;
  httpStatus: number;
  outcome: 'DENIED' | 'ERROR';
  ruleClause: string;
  decisionTrace: string;
  checkedAt: string;
}

export interface QuotaBucketSummary {
  key: string;
  count: number;
  limit: number;
}

export type FeePaymentMethod = 'upi' | 'card' | 'netbanking' | 'wallet';

export interface FeeItemRecord {
  feeId: string;
  title: string;
  category: 'tuition' | 'exam' | 'library' | 'lab' | 'transport' | 'development';
  semester: number;
  dueDate: string;
  amount: number;
  paidAmount: number;
  mandatory: boolean;
}

export interface FeeReceiptLineItem {
  feeId: string;
  title: string;
  category: FeeItemRecord['category'];
  amountPaid: number;
}

export interface FeePaymentReceipt {
  receiptId: string;
  receiptNo: string;
  transactionRef: string;
  collegeId: string;
  collegeName: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  department: string;
  semester: number;
  method: FeePaymentMethod;
  methodDetail: string;
  items: FeeReceiptLineItem[];
  subtotal: number;
  convenienceFee: number;
  totalPaid: number;
  status: 'success' | 'failed';
  failureReason?: string;
  paidAt: string;
  isSimulated: true;
}

