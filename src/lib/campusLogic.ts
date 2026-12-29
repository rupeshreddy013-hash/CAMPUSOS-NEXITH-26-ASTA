import { AttendanceRecord, CollegeSummary, StudentRecord } from '../types/campus';

export interface OnboardingDraft {
  name: string;
  slug: string;
  type: string;
  establishedYear: string;
  affiliation: string;
  address: string;
  cityState: string;
  websiteDomain: string;
  officialEmail: string;
  phone: string;
  repName: string;
  repDesignation: string;
  repEmail: string;
  logoInitials: string;
  primaryColor: string;
  secondaryColor: string;
  tagline: string;
  templateId: 'neon-modern' | 'academic-classic' | 'minimal-tech';
  departments: string[];
  courseLevel: string;
  academicYear: string;
  semestersPerYear: number;
  selectedModules: string[];
  plan: 'trial' | 'standard' | 'enterprise';
  principalEmail: string;
  authorityConfirmed: boolean;
  emailVerifiedChecked: boolean;
  termsAccepted: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const RESERVED_SLUGS = new Set([
  'admin',
  'super-admin',
  'superadmin',
  'api',
  'login',
  'register',
  'campus',
  'campusos',
  'dashboard',
  'features',
  'solutions',
  'pricing',
  'resources',
  'about',
  'security',
  'auth',
  'wizard',
  'portal',
  'demo',
  'guided-demo',
  'support',
  'help',
  'billing',
  'settings',
]);

export function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

export function validateEmail(email: string): boolean {
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed) && trimmed.length <= 200;
}

export function validatePhone(phone: string): boolean {
  const digits = phone.replace(/[^\d]/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function validateHexColor(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

export function checkDuplicateCollege(
  name: string,
  slug: string,
  existingColleges: Pick<CollegeSummary, 'name' | 'slug' | 'officialEmail'>[],
  officialEmail?: string
): { duplicateName: boolean; duplicateSlug: boolean; duplicateEmail: boolean } {
  const normName = name.trim().toLowerCase().replace(/\s+/g, ' ');
  const normSlug = sanitizeSlug(slug);
  const normEmail = (officialEmail || '').trim().toLowerCase();

  return {
    duplicateName: normName.length > 0 && existingColleges.some((c) => c.name.trim().toLowerCase().replace(/\s+/g, ' ') === normName),
    duplicateSlug: normSlug.length > 0 && existingColleges.some((c) => c.slug.toLowerCase() === normSlug),
    duplicateEmail: normEmail.length > 0 && existingColleges.some((c) => c.officialEmail.trim().toLowerCase() === normEmail),
  };
}

export function validateUniqueSlug(
  slug: string,
  existingColleges: Pick<CollegeSummary, 'slug'>[]
): { valid: boolean; slug: string; error?: string } {
  const clean = sanitizeSlug(slug);
  if (clean.length < 3) {
    return { valid: false, slug: clean, error: 'Campus URL slug must be at least 3 characters.' };
  }
  if (!/^[a-z0-9-]+$/.test(clean)) {
    return { valid: false, slug: clean, error: 'Use only lowercase letters, numbers, and hyphens.' };
  }
  if (RESERVED_SLUGS.has(clean)) {
    return { valid: false, slug: clean, error: `"/campus/${clean}" is a reserved platform path.` };
  }
  if (existingColleges.some((c) => c.slug.toLowerCase() === clean)) {
    return { valid: false, slug: clean, error: `"/campus/${clean}" is already taken.` };
  }
  return { valid: true, slug: clean };
}

export function getSuggestedDepartments(institutionType: string): string[] {
  const t = institutionType.toLowerCase();
  if (t.includes('management') || t.includes('business') || t.includes('commerce')) {
    return ['MBA Finance', 'Marketing', 'HR Analytics', 'Operations'];
  }
  if (t.includes('medical') || t.includes('health') || t.includes('pharmacy')) {
    return ['General Medicine', 'Pharmacology', 'Clinical Pathology', 'Community Health'];
  }
  if (t.includes('arts') || t.includes('science')) {
    return ['Computer Applications', 'Mathematics', 'Physics', 'Economics', 'English Literature'];
  }
  if (t.includes('polytechnic') || t.includes('diploma')) {
    return ['Computer Engineering', 'Electrical Engineering', 'Mechanical Engineering', 'Civil Engineering'];
  }
  return ['Computer Science', 'ECE', 'AI & Data Science', 'Mechanical', 'Civil'];
}

export function getSuggestedModules(institutionType: string): string[] {
  const base = ['website', 'erp', 'attendance', 'exams', 'admissions', 'notices'];
  const t = institutionType.toLowerCase();
  if (t.includes('engineering') || t.includes('technology') || t.includes('management')) {
    return [...base, 'placements', 'library', 'ai'];
  }
  return [...base, 'library', 'ai'];
}

export function validateQuickStage(
  stage: number,
  draft: OnboardingDraft,
  existingColleges: Pick<CollegeSummary, 'name' | 'slug' | 'officialEmail'>[]
): ValidationResult {
  const errors: Record<string, string> = {};
  const dups = checkDuplicateCollege(draft.name, draft.slug, existingColleges, draft.officialEmail);

  if (stage === 1) {
    if (draft.name.trim().length < 3) errors.name = 'Enter the official institution name (min 3 characters).';
    if (dups.duplicateName) errors.name = 'An institution with this name is already registered.';
    if (!draft.type.trim()) errors.type = 'Select an institution type.';
    if (draft.cityState.trim().length < 2) errors.cityState = 'Enter city and state.';
    if (!validateEmail(draft.officialEmail)) errors.officialEmail = 'Enter a valid official institutional email.';
    if (dups.duplicateEmail) errors.officialEmail = 'This official email is already registered.';
    if (!validatePhone(draft.phone)) errors.phone = 'Enter a valid contact phone number (7–15 digits).';
    if (draft.repName.trim().length < 2) errors.repName = 'Enter the authorized representative name.';
    if (!validateEmail(draft.repEmail || draft.officialEmail)) errors.repEmail = 'Enter a valid representative email.';
  }

  if (stage === 2) {
    const slugCheck = validateUniqueSlug(draft.slug, existingColleges);
    if (!slugCheck.valid && slugCheck.error) errors.slug = slugCheck.error;
    if (!validateHexColor(draft.primaryColor)) errors.primaryColor = 'Use a valid 6-digit hex color (e.g., #7C3AED).';
    if (!validateHexColor(draft.secondaryColor)) errors.secondaryColor = 'Use a valid 6-digit hex color.';
    if (draft.tagline.trim().length < 5) errors.tagline = 'Enter a brief tagline for your campus homepage.';
    if (!draft.logoInitials.trim() || draft.logoInitials.trim().length > 4) errors.logoInitials = 'Use 1–4 characters for logo initials.';
  }

  if (stage === 3) {
    if (draft.departments.length === 0) errors.departments = 'Add at least one academic department.';
    if (!draft.academicYear.trim()) errors.academicYear = 'Enter the current academic year (e.g., 2026-27).';
    if (draft.semestersPerYear < 1 || draft.semestersPerYear > 4) errors.semestersPerYear = 'Semesters per year must be between 1 and 4.';
  }

  if (stage === 4) {
    if (draft.selectedModules.length === 0) errors.selectedModules = 'Select at least one CampusOS module.';
  }

  if (stage === 5) {
    if (!draft.authorityConfirmed) errors.authorityConfirmed = 'Confirm you are authorized to register this institution.';
    if (!draft.emailVerifiedChecked) errors.emailVerifiedChecked = 'Acknowledge official email verification requirement.';
    if (!draft.termsAccepted) errors.termsAccepted = 'Accept the institutional onboarding and privacy terms.';
    if (!validateEmail(draft.principalEmail || draft.officialEmail)) errors.principalEmail = 'Provide a valid administrator/principal email.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateCanSubmitOnboarding(
  draft: OnboardingDraft,
  existingColleges: Pick<CollegeSummary, 'name' | 'slug' | 'officialEmail'>[]
): ValidationResult {
  const combined: Record<string, string> = {};
  for (let s = 1; s <= 5; s++) {
    const res = validateQuickStage(s, draft, existingColleges);
    Object.assign(combined, res.errors);
  }
  return { valid: Object.keys(combined).length === 0, errors: combined };
}

// ---------- CSV Import Engine (Column Mapping, Validation & Deduplication) ----------
export type StudentCsvField = 'rollNo' | 'fullName' | 'email' | 'department' | 'semester' | 'section' | 'attendancePct' | 'cgpa' | 'feeStatus' | 'parentContact';

export const STUDENT_CSV_FIELDS: { key: StudentCsvField; label: string; required: boolean }[] = [
  { key: 'rollNo', label: 'Roll Number', required: true },
  { key: 'fullName', label: 'Full Name', required: true },
  { key: 'email', label: 'Email Address', required: true },
  { key: 'department', label: 'Department', required: true },
  { key: 'semester', label: 'Semester (1–12)', required: false },
  { key: 'section', label: 'Section', required: false },
  { key: 'attendancePct', label: 'Attendance %', required: false },
  { key: 'cgpa', label: 'CGPA (0–10)', required: false },
  { key: 'feeStatus', label: 'Fee Status', required: false },
  { key: 'parentContact', label: 'Parent Contact', required: false },
];

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvRaw(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = parseCsvLine(lines[0]).map((h) => h.replace(/^"|"$/g, '').trim());
  const rows = lines.slice(1).map((line) => {
    const vals = parseCsvLine(line);
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rec[h] = (vals[idx] ?? '').trim();
    });
    return rec;
  });
  return { headers, rows };
}

export function autoMapCsvColumns(headers: string[]): Partial<Record<StudentCsvField, string>> {
  const map: Partial<Record<StudentCsvField, string>> = {};
  const matchers: Record<StudentCsvField, RegExp> = {
    rollNo: /^(roll|roll[_\s-]?no|reg|registration|student[_\s-]?id|id)$/i,
    fullName: /^(name|full[_\s-]?name|student[_\s-]?name)$/i,
    email: /^(email|e-mail|mail|student[_\s-]?email)$/i,
    department: /^(dept|department|branch|program)$/i,
    semester: /^(sem|semester|term)$/i,
    section: /^(sec|section|batch)$/i,
    attendancePct: /^(attendance|attendance[_\s-]?pct|att|att%)$/i,
    cgpa: /^(cgpa|gpa|grade)$/i,
    feeStatus: /^(fee|fee[_\s-]?status|fees|payment)$/i,
    parentContact: /^(parent|parent[_\s-]?contact|phone|mobile|guardian)$/i,
  };
  for (const field of Object.keys(matchers) as StudentCsvField[]) {
    const found = headers.find((h) => matchers[field].test(h.trim()));
    if (found) map[field] = found;
  }
  return map;
}

export interface CsvImportRowError {
  rowIndex: number; // 1-based data row number
  rollNo: string;
  reason: string;
  type: 'duplicate' | 'invalid';
}

export interface CsvImportResult {
  validStudents: StudentRecord[];
  duplicates: CsvImportRowError[];
  errors: CsvImportRowError[];
  totalRows: number;
}

export function validateAndDedupeCsvRows(
  collegeId: string,
  rows: Record<string, string>[],
  mapping: Partial<Record<StudentCsvField, string>>,
  existingStudents: StudentRecord[],
  isDemoRecord = false
): CsvImportResult {
  const seenRolls = new Set(existingStudents.map((s) => s.rollNo.trim().toLowerCase()));
  const seenEmails = new Set(existingStudents.map((s) => s.email.trim().toLowerCase()));
  const validStudents: StudentRecord[] = [];
  const duplicates: CsvImportRowError[] = [];
  const errors: CsvImportRowError[] = [];

  rows.forEach((raw, idx) => {
    const rowNum = idx + 1;
    const getVal = (field: StudentCsvField) => (mapping[field] ? (raw[mapping[field]!] ?? '').trim() : '');

    const rollNo = getVal('rollNo');
    const fullName = getVal('fullName');
    const email = getVal('email').toLowerCase();
    const department = getVal('department');

    if (!rollNo || !fullName || !email || !department) {
      errors.push({ rowIndex: rowNum, rollNo: rollNo || '-', reason: 'Missing required field (Roll No, Name, Email, or Department).', type: 'invalid' });
      return;
    }
    if (!validateEmail(email)) {
      errors.push({ rowIndex: rowNum, rollNo, reason: `Invalid email format "${email}".`, type: 'invalid' });
      return;
    }
    if (seenRolls.has(rollNo.toLowerCase())) {
      duplicates.push({ rowIndex: rowNum, rollNo, reason: `Duplicate roll number "${rollNo}".`, type: 'duplicate' });
      return;
    }
    if (seenEmails.has(email)) {
      duplicates.push({ rowIndex: rowNum, rollNo, reason: `Duplicate email "${email}".`, type: 'duplicate' });
      return;
    }

    const semRaw = getVal('semester');
    const semester = semRaw ? Number(semRaw) : 1;
    if (!Number.isInteger(semester) || semester < 1 || semester > 12) {
      errors.push({ rowIndex: rowNum, rollNo, reason: `Semester must be an integer between 1 and 12 (got "${semRaw}").`, type: 'invalid' });
      return;
    }

    const attRaw = getVal('attendancePct');
    const attendancePct = attRaw ? Number(attRaw) : 88;
    if (Number.isNaN(attendancePct) || attendancePct < 0 || attendancePct > 100) {
      errors.push({ rowIndex: rowNum, rollNo, reason: `Attendance % must be between 0 and 100 (got "${attRaw}").`, type: 'invalid' });
      return;
    }

    const cgpaRaw = getVal('cgpa');
    const cgpa = cgpaRaw ? Number(cgpaRaw) : 8.0;
    if (Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
      errors.push({ rowIndex: rowNum, rollNo, reason: `CGPA must be between 0 and 10 (got "${cgpaRaw}").`, type: 'invalid' });
      return;
    }

    const feeRaw = getVal('feeStatus').toLowerCase();
    const feeStatus: StudentRecord['feeStatus'] =
      feeRaw === 'paid' || feeRaw === 'partial' || feeRaw === 'pending' ? feeRaw : 'pending';

    seenRolls.add(rollNo.toLowerCase());
    seenEmails.add(email);

    validStudents.push({
      studentId: `${collegeId}_imp_${Date.now()}_${idx}`,
      rollNo,
      ownerUid: `invited_${collegeId}_${rollNo.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`,
      fullName,
      email,
      department,
      semester,
      section: (getVal('section') || 'A').slice(0, 8).toUpperCase(),
      attendancePct: Math.round(attendancePct * 10) / 10,
      cgpa: Math.round(cgpa * 100) / 100,
      feeStatus,
      parentContact: getVal('parentContact') || '+91 90000 00000',
      isDemo: isDemoRecord,
    });
  });

  return { validStudents, duplicates, errors, totalRows: rows.length };
}

// ---------- Attendance Deduplication & Shortage Calculator ----------
function safeKeySegment(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
}

export function buildAttendanceRecordId(params: {
  collegeId: string;
  date: string;
  department: string;
  semester: number;
  section: string;
  subject: string;
  classSession: string;
  studentId: string;
}): string {
  return [
    safeKeySegment(params.collegeId),
    safeKeySegment(params.date),
    safeKeySegment(params.department),
    `s${params.semester}`,
    safeKeySegment(params.section || 'a'),
    safeKeySegment(params.subject),
    safeKeySegment(params.classSession),
    safeKeySegment(params.studentId),
  ]
    .join('_')
    .slice(0, 128);
}

export interface AttendanceShortageResult {
  currentPct: number;
  targetPct: number;
  isShort: boolean;
  classesNeededToReachTarget: number;
  safeClassesCanMiss: number;
  status: 'safe' | 'warning' | 'critical';
}

export function calculateAttendanceShortage(
  attended: number,
  total: number,
  targetPct = 75
): AttendanceShortageResult {
  const safeAtt = Math.max(0, Math.floor(attended));
  const safeTotal = Math.max(1, Math.floor(total));
  const clampedAtt = Math.min(safeAtt, safeTotal);
  const clampedTarget = Math.min(99, Math.max(1, targetPct));
  const currentPct = Math.round((clampedAtt / safeTotal) * 1000) / 10;
  const targetRatio = clampedTarget / 100;

  let classesNeeded = 0;
  let safeCanMiss = 0;

  if (clampedAtt / safeTotal < targetRatio) {
    // Solve (attended + x) / (total + x) >= targetRatio  =>  x >= (targetRatio*total - attended) / (1 - targetRatio)
    classesNeeded = Math.max(0, Math.ceil((targetRatio * safeTotal - clampedAtt) / (1 - targetRatio)));
  } else {
    // Solve attended / (total + y) >= targetRatio  =>  y <= (attended - targetRatio*total) / targetRatio
    safeCanMiss = Math.max(0, Math.floor((clampedAtt - targetRatio * safeTotal) / targetRatio));
  }

  const status: AttendanceShortageResult['status'] =
    currentPct < clampedTarget ? 'critical' : currentPct < clampedTarget + 7 ? 'warning' : 'safe';

  return {
    currentPct,
    targetPct: clampedTarget,
    isShort: currentPct < clampedTarget,
    classesNeededToReachTarget: classesNeeded,
    safeClassesCanMiss: safeCanMiss,
    status,
  };
}

// ---------- Data-Driven Campus Intelligence ----------
export interface DepartmentInsight {
  department: string;
  studentCount: number;
  avgAttendance: number;
  avgCgpa: number;
  atRiskCount: number;
  pendingFeesCount: number;
}

export interface CampusIntelligenceReport {
  overallAttendanceAvg: number;
  overallCgpaAvg: number;
  atRiskCount: number; // < 75%
  warningCount: number; // 75% - 82%
  strongCount: number; // > 82%
  pendingFeeCount: number;
  recentAbsentCount: number;
  departments: DepartmentInsight[];
  recommendations: { priority: 'high' | 'medium' | 'low'; title: string; detail: string }[];
}

export function computeCampusIntelligence(
  students: StudentRecord[],
  attendanceRecords: AttendanceRecord[]
): CampusIntelligenceReport {
  if (students.length === 0) {
    return {
      overallAttendanceAvg: 0,
      overallCgpaAvg: 0,
      atRiskCount: 0,
      warningCount: 0,
      strongCount: 0,
      pendingFeeCount: 0,
      recentAbsentCount: 0,
      departments: [],
      recommendations: [
        { priority: 'low', title: 'Import Student Roster', detail: 'Upload a verified CSV roster to unlock attendance risk cohorts and department insights.' },
      ],
    };
  }

  let attSum = 0;
  let cgpaSum = 0;
  let atRiskCount = 0;
  let warningCount = 0;
  let strongCount = 0;
  let pendingFeeCount = 0;

  const deptMap = new Map<string, StudentRecord[]>();

  for (const s of students) {
    attSum += s.attendancePct;
    cgpaSum += s.cgpa;
    if (s.attendancePct < 75) atRiskCount++;
    else if (s.attendancePct <= 82) warningCount++;
    else strongCount++;
    if (s.feeStatus !== 'paid') pendingFeeCount++;

    const list = deptMap.get(s.department) || [];
    list.push(s);
    deptMap.set(s.department, list);
  }

  const departments: DepartmentInsight[] = Array.from(deptMap.entries())
    .map(([department, list]) => {
      const avgAtt = list.reduce((a, s) => a + s.attendancePct, 0) / list.length;
      const avgCgpa = list.reduce((a, s) => a + s.cgpa, 0) / list.length;
      return {
        department,
        studentCount: list.length,
        avgAttendance: Math.round(avgAtt * 10) / 10,
        avgCgpa: Math.round(avgCgpa * 100) / 100,
        atRiskCount: list.filter((s) => s.attendancePct < 75).length,
        pendingFeesCount: list.filter((s) => s.feeStatus !== 'paid').length,
      };
    })
    .sort((a, b) => a.avgAttendance - b.avgAttendance);

  const recentAbsentCount = attendanceRecords.filter((r) => r.status === 'absent').length;
  const recommendations: CampusIntelligenceReport['recommendations'] = [];

  if (atRiskCount > 0) {
    recommendations.push({
      priority: 'high',
      title: `Prioritize ${atRiskCount} Student${atRiskCount === 1 ? '' : 's'} Below 75% Attendance`,
      detail: 'Trigger mentor outreach and share the Attendance Shortage Calculator so students know exact classes needed before exams.',
    });
  }
  if (departments[0] && departments[0].avgAttendance < 85) {
    recommendations.push({
      priority: 'medium',
      title: `Review ${departments[0].department} Weekly Register`,
      detail: `Lowest average attendance (${departments[0].avgAttendance}%). Coordinate with the HOD to verify morning session attendance trends.`,
    });
  }
  if (warningCount > 0) {
    recommendations.push({
      priority: 'medium',
      title: `Early Warning: ${warningCount} Student${warningCount === 1 ? '' : 's'} in 75–82% Band`,
      detail: 'Automated reminder notices can prevent borderline cohorts from dropping below mandatory exam eligibility.',
    });
  }
  if (pendingFeeCount > 0) {
    recommendations.push({
      priority: 'low',
      title: `${pendingFeeCount} Pending or Partial Fee Account${pendingFeeCount === 1 ? '' : 's'}`,
      detail: 'Coordinate with the Accounts office to issue installment reminders prior to hall-ticket generation.',
    });
  }
  if (recommendations.length === 0) {
    recommendations.push({
      priority: 'low',
      title: 'Healthy Academic Trajectory',
      detail: 'All departments are currently above target attendance thresholds. Continue weekly monitoring.',
    });
  }

  return {
    overallAttendanceAvg: Math.round((attSum / students.length) * 10) / 10,
    overallCgpaAvg: Math.round((cgpaSum / students.length) * 100) / 100,
    atRiskCount,
    warningCount,
    strongCount,
    pendingFeeCount,
    recentAbsentCount,
    departments,
    recommendations,
  };
}
