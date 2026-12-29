import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { AuthMode, CommonScreenId, GenerationMode, PortalRole } from '../types/campus';
import { db, handleFirestoreError, OperationType } from './firebase';

// ============================================================================
// Pure Mode Visibility & Calculation Helpers (Unit-Testable)
// ============================================================================

export const MAX_MODE_COMMON_TOOLS: ReadonlySet<CommonScreenId> = new Set([
  'ai_docs',
  'search_hub',
  'voice_studio',
  'ai_intelligence',
  'simulators_hub',
]);

export const MAX_MODE_ROLE_SCREENS = new Set(['Campus Intelligence']);

export const ADMIN_ONLY_COMMON_TOOLS: ReadonlySet<CommonScreenId> = new Set([
  'ai_settings',
  'security_proof',
  'simulators_hub',
]);

export const STAFF_COMMON_TOOLS: ReadonlySet<CommonScreenId> = new Set([
  'ai_docs',
  'search_hub',
  'ai_intelligence',
  'campus_maps',
]);

export function getEffectiveGenerationMode(
  siteMode: GenerationMode | undefined,
  overrideMode?: GenerationMode | null
): GenerationMode {
  return overrideMode || siteMode || 'default';
}

export function isCommonToolAllowed(
  toolId: CommonScreenId,
  role: PortalRole,
  mode: GenerationMode
): boolean {
  const isAdminTier = ['admin', 'principal', 'management', 'vice_principal', 'hod', 'super_admin'].includes(role);
  const isStaffTier = isAdminTier || ['faculty', 'accountant', 'librarian', 'hostel_warden', 'transport_manager', 'placement_officer', 'admission_officer', 'exam_controller', 'hr_manager', 'staff'].includes(role);

  if (ADMIN_ONLY_COMMON_TOOLS.has(toolId) && !isAdminTier) {
    return false;
  }
  if (STAFF_COMMON_TOOLS.has(toolId) && !isStaffTier && toolId !== 'campus_maps') {
    return false;
  }
  if (mode === 'default' && MAX_MODE_COMMON_TOOLS.has(toolId)) {
    return false;
  }
  return true;
}

export function getVisibleCommonToolsList(
  role: PortalRole,
  mode: GenerationMode
): { id: CommonScreenId; label: string; isMaxOnly?: boolean }[] {
  const all: { id: CommonScreenId; label: string; isMaxOnly?: boolean }[] = [
    { id: 'profile', label: 'My Profile' },
    { id: 'notifications', label: 'Notifications' },
    { id: 'messages', label: 'Messages' },
    { id: 'calendar', label: 'Calendar' },
    { id: 'ai_assistant', label: 'AI Assistant' },
    { id: 'ai_docs', label: 'Doc Studio (PDF/DOCX)', isMaxOnly: true },
    { id: 'search_hub', label: 'Search Hub', isMaxOnly: true },
    { id: 'voice_studio', label: 'Live Voice', isMaxOnly: true },
    { id: 'campus_maps', label: 'Campus Maps' },
    { id: 'ai_intelligence', label: 'AI Intelligence', isMaxOnly: true },
    { id: 'simulators_hub', label: 'Preview Simulators', isMaxOnly: true },
    { id: 'security_proof', label: 'Security Proof Lab' },
    { id: 'ai_settings', label: 'AI Settings' },
    { id: 'security_settings', label: 'Security Settings' },
    { id: 'activity_history', label: 'Activity History' },
    { id: 'settings', label: 'Settings' },
    { id: 'help_support', label: 'Help & Support' },
  ];
  return all.filter((item) => isCommonToolAllowed(item.id, role, mode));
}

export function calculateLibraryFine(
  dueDateIso: string,
  returnDateIso: string = new Date().toISOString().slice(0, 10),
  ratePerDay = 5
): { overdueDays: number; fineAmount: number } {
  const dueMs = Date.parse(dueDateIso.slice(0, 10));
  const retMs = Date.parse(returnDateIso.slice(0, 10));
  if (Number.isNaN(dueMs) || Number.isNaN(retMs) || retMs <= dueMs) {
    return { overdueDays: 0, fineAmount: 0 };
  }
  const overdueDays = Math.floor((retMs - dueMs) / 86_400_000);
  return { overdueDays, fineAmount: overdueDays * Math.max(0, ratePerDay) };
}

export function calculateExamGrade(
  marks: number,
  maxMarks: number
): { percentage: number; grade: string; gradePoint: number; passed: boolean } {
  const safeMax = maxMarks > 0 ? maxMarks : 100;
  const pct = Math.max(0, Math.min(100, Math.round((marks / safeMax) * 100)));
  if (pct >= 90) return { percentage: pct, grade: 'O', gradePoint: 10, passed: true };
  if (pct >= 80) return { percentage: pct, grade: 'A+', gradePoint: 9, passed: true };
  if (pct >= 70) return { percentage: pct, grade: 'A', gradePoint: 8, passed: true };
  if (pct >= 60) return { percentage: pct, grade: 'B+', gradePoint: 7, passed: true };
  if (pct >= 50) return { percentage: pct, grade: 'B', gradePoint: 6, passed: true };
  if (pct >= 40) return { percentage: pct, grade: 'C', gradePoint: 5, passed: true };
  return { percentage: pct, grade: 'F', gradePoint: 0, passed: false };
}

export function calculateSgpa(entries: { marks: number; maxMarks: number; credits?: number }[]): number {
  if (entries.length === 0) return 0;
  let totalWeight = 0;
  let weightedPoints = 0;
  for (const e of entries) {
    const credits = e.credits && e.credits > 0 ? e.credits : 3;
    const { gradePoint } = calculateExamGrade(e.marks, e.maxMarks);
    totalWeight += credits;
    weightedPoints += gradePoint * credits;
  }
  return totalWeight > 0 ? Number((weightedPoints / totalWeight).toFixed(2)) : 0;
}

export function computePlacementStats(
  drives: PlacementDriveRecord[],
  applications: PlacementApplicationRecord[]
): {
  activeDrives: number;
  totalOffers: number;
  shortlisted: number;
  highestPackageLpa: number;
  avgPackageLpa: number;
  placementRatePct: number;
} {
  const activeDrives = drives.filter((d) => d.status === 'open').length;
  const selectedApps = applications.filter((a) => a.status === 'selected');
  const shortlisted = applications.filter((a) => a.status === 'shortlisted').length;
  const packages = selectedApps
    .map((a) => {
      const drive = drives.find((d) => d.id === a.driveId);
      return drive ? drive.packageLpa : 0;
    })
    .filter((p) => p > 0);
  const fallbackPkgs = drives.map((d) => d.packageLpa).filter((p) => p > 0);
  const pool = packages.length > 0 ? packages : fallbackPkgs;
  const highestPackageLpa = pool.length > 0 ? Math.max(...pool) : 0;
  const avgPackageLpa =
    pool.length > 0 ? Number((pool.reduce((s, n) => s + n, 0) / pool.length).toFixed(1)) : 0;
  const placementRatePct =
    applications.length > 0 ? Math.round((selectedApps.length / applications.length) * 100) : 0;
  return {
    activeDrives,
    totalOffers: selectedApps.length,
    shortlisted,
    highestPackageLpa,
    avgPackageLpa,
    placementRatePct,
  };
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const escape = (val: unknown) => {
    const str = String(val ?? '');
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ============================================================================
// Entity Types for Complete Institutional Modules
// ============================================================================

export interface LibraryBookRecord {
  id: string;
  isbn: string;
  title: string;
  author: string;
  category: string;
  shelfLocation: string;
  totalCopies: number;
  availableCopies: number;
  updatedAt: string;
}

export interface LibraryLoanRecord {
  id: string;
  bookId: string;
  bookTitle: string;
  borrowerId: string;
  borrowerName: string;
  borrowerRole: 'student' | 'faculty';
  issuedDate: string;
  dueDate: string;
  returnedDate?: string;
  status: 'issued' | 'returned' | 'renewed';
  renewals: number;
  finePaid: number;
  updatedAt: string;
}

export interface TransportVehicleRecord {
  id: string;
  busNumber: string;
  registrationNo: string;
  driverName: string;
  driverPhone: string;
  capacity: number;
  status: 'active' | 'maintenance' | 'standby';
  updatedAt: string;
}

export interface TransportRouteRecord {
  id: string;
  routeCode: string;
  routeName: string;
  vehicleId: string;
  stops: string[];
  departureTime: string;
  monthlyFee: number;
  status: 'active' | 'paused';
  updatedAt: string;
}

export interface TransportAssignmentRecord {
  id: string;
  routeId: string;
  routeCode: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  stopName: string;
  feeStatus: 'paid' | 'pending';
  lastAttendanceStatus: 'present' | 'absent';
  updatedAt: string;
}

export interface HostelRoomRecord {
  id: string;
  block: string;
  roomNo: string;
  roomType: '2-Sharing' | '3-Sharing' | '4-Sharing' | 'Single';
  capacity: number;
  occupied: number;
  monthlyFee: number;
  occupants: { studentId: string; name: string; rollNo: string; feeStatus: 'paid' | 'pending' }[];
  status: 'available' | 'full' | 'maintenance';
  updatedAt: string;
}

export interface HostelComplaintRecord {
  id: string;
  roomNo: string;
  residentName: string;
  category: 'Electrical' | 'Plumbing' | 'Wi-Fi' | 'Housekeeping' | 'Mess' | 'Security';
  description: string;
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: string;
  updatedAt: string;
}

export interface ExamScheduleRecord {
  id: string;
  examName: string;
  subject: string;
  department: string;
  semester: number;
  date: string;
  timeSlot: string;
  hall: string;
  maxMarks: number;
  updatedAt: string;
}

export interface ExamMarkRecord {
  id: string;
  scheduleId: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  department: string;
  subject: string;
  semester: number;
  marksObtained: number;
  maxMarks: number;
  credits: number;
  updatedAt: string;
}

export interface RevaluationRecord {
  id: string;
  studentName: string;
  rollNo: string;
  subject: string;
  previousMarks: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  updatedAt: string;
}

export interface PlacementCompanyRecord {
  id: string;
  name: string;
  industry: string;
  website: string;
  contactName: string;
  contactEmail: string;
  status: 'active' | 'inactive';
  updatedAt: string;
}

export interface PlacementDriveRecord {
  id: string;
  companyId: string;
  companyName: string;
  roleTitle: string;
  opportunityType: 'full_time' | 'internship';
  packageLpa: number;
  minCgpa: number;
  eligibleDepartments: string[];
  driveDate: string;
  status: 'open' | 'closed';
  updatedAt: string;
}

export interface PlacementApplicationRecord {
  id: string;
  driveId: string;
  companyName: string;
  roleTitle: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  department: string;
  cgpa: number;
  status: 'applied' | 'shortlisted' | 'selected' | 'rejected';
  appliedAt: string;
  updatedAt: string;
}

export interface FinanceReceiptRecord {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  department: string;
  category: 'tuition' | 'hostel' | 'transport' | 'exam' | 'library' | 'misc';
  amount: number;
  mode: 'UPI' | 'NEFT' | 'Card' | 'Cash';
  date: string;
  status: 'paid' | 'pending' | 'refunded';
  updatedAt: string;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: 'Salaries' | 'Infrastructure' | 'Labs' | 'Utilities' | 'Events' | 'Vendor';
  amount: number;
  date: string;
  status: 'pending' | 'approved' | 'rejected';
  updatedAt: string;
}

export interface LeaveRequestRecord {
  id: string;
  applicantName: string;
  applicantRole: string;
  department: string;
  leaveType: 'Casual' | 'Medical' | 'Academic' | 'Earned';
  fromDate: string;
  toDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  updatedAt: string;
}

export interface CertificateRequestRecord {
  id: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  type: 'Bonafide' | 'Transfer Certificate' | 'Conduct' | 'Study Certificate' | 'Course Completion';
  purpose: string;
  requestedOn: string;
  status: 'pending' | 'approved' | 'issued' | 'rejected';
  updatedAt: string;
}

export interface InventoryItemRecord {
  id: string;
  sku: string;
  name: string;
  category: 'IT Hardware' | 'Lab Equipment' | 'Furniture' | 'Stationery' | 'Sports';
  location: string;
  quantity: number;
  condition: 'good' | 'needs_repair' | 'low_stock';
  updatedAt: string;
}

export interface CollegeErpBundle {
  libraryBooks: LibraryBookRecord[];
  libraryLoans: LibraryLoanRecord[];
  transportVehicles: TransportVehicleRecord[];
  transportRoutes: TransportRouteRecord[];
  transportAssignments: TransportAssignmentRecord[];
  hostelRooms: HostelRoomRecord[];
  hostelComplaints: HostelComplaintRecord[];
  examSchedules: ExamScheduleRecord[];
  examMarks: ExamMarkRecord[];
  revaluations: RevaluationRecord[];
  placementCompanies: PlacementCompanyRecord[];
  placementDrives: PlacementDriveRecord[];
  placementApplications: PlacementApplicationRecord[];
  financeReceipts: FinanceReceiptRecord[];
  expenses: ExpenseRecord[];
  leaveRequests: LeaveRequestRecord[];
  certificateRequests: CertificateRequestRecord[];
  inventory: InventoryItemRecord[];
}

export function createEmptyErpBundle(): CollegeErpBundle {
  return {
    libraryBooks: [],
    libraryLoans: [],
    transportVehicles: [],
    transportRoutes: [],
    transportAssignments: [],
    hostelRooms: [],
    hostelComplaints: [],
    examSchedules: [],
    examMarks: [],
    revaluations: [],
    placementCompanies: [],
    placementDrives: [],
    placementApplications: [],
    financeReceipts: [],
    expenses: [],
    leaveRequests: [],
    certificateRequests: [],
    inventory: [],
  };
}

export function createDemoSeedErpBundle(): CollegeErpBundle {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const addDays = (days: number) => {
    const d = new Date(Date.now() + days * 86_400_000);
    return d.toISOString().slice(0, 10);
  };
  return {
    libraryBooks: [
      { id: 'bk-1', isbn: '978-0262033848', title: 'Introduction to Algorithms', author: 'Cormen et al.', category: 'Computer Science', shelfLocation: 'A-12', totalCopies: 18, availableCopies: 11, updatedAt: now },
      { id: 'bk-2', isbn: '978-0134685991', title: 'Effective Java', author: 'Joshua Bloch', category: 'Software Eng.', shelfLocation: 'A-18', totalCopies: 10, availableCopies: 7, updatedAt: now },
      { id: 'bk-3', isbn: '978-0073380421', title: 'Digital Logic & Computer Design', author: 'M. Morris Mano', category: 'ECE', shelfLocation: 'B-04', totalCopies: 14, availableCopies: 9, updatedAt: now },
      { id: 'bk-4', isbn: '978-0132143011', title: 'Database System Concepts', author: 'Silberschatz et al.', category: 'Computer Science', shelfLocation: 'A-22', totalCopies: 16, availableCopies: 12, updatedAt: now },
      { id: 'bk-5', isbn: '978-1118539712', title: 'Engineering Mechanics: Statics', author: 'J.L. Meriam', category: 'Mechanical', shelfLocation: 'C-07', totalCopies: 12, availableCopies: 10, updatedAt: now },
    ],
    libraryLoans: [
      { id: 'ln-1', bookId: 'bk-1', bookTitle: 'Introduction to Algorithms', borrowerId: 'stu-1', borrowerName: 'Aarav Nair', borrowerRole: 'student', issuedDate: addDays(-21), dueDate: addDays(-7), status: 'issued', renewals: 0, finePaid: 0, updatedAt: now },
      { id: 'ln-2', bookId: 'bk-3', bookTitle: 'Digital Logic & Computer Design', borrowerId: 'fac-1', borrowerName: 'Dr. Kavitha Rao', borrowerRole: 'faculty', issuedDate: addDays(-5), dueDate: addDays(9), status: 'issued', renewals: 0, finePaid: 0, updatedAt: now },
    ],
    transportVehicles: [
      { id: 'veh-1', busNumber: 'BUS-01', registrationNo: 'TS-07-UB-2104', driverName: 'Ramesh Naik', driverPhone: '9848011223', capacity: 52, status: 'active', updatedAt: now },
      { id: 'veh-2', busNumber: 'BUS-02', registrationNo: 'TS-07-UB-2198', driverName: 'Suresh Yadav', driverPhone: '9848022334', capacity: 48, status: 'active', updatedAt: now },
      { id: 'veh-3', busNumber: 'BUS-03', registrationNo: 'TS-07-UB-3310', driverName: 'Prakash Reddy', driverPhone: '9848033445', capacity: 50, status: 'maintenance', updatedAt: now },
    ],
    transportRoutes: [
      { id: 'rt-1', routeCode: 'R-01', routeName: 'City Central → Main Campus', vehicleId: 'veh-1', stops: ['City Center', 'Station Road', 'Tech Park', 'Main Campus'], departureTime: '07:35 AM', monthlyFee: 1800, status: 'active', updatedAt: now },
      { id: 'rt-2', routeCode: 'R-02', routeName: 'East Ring → Main Campus', vehicleId: 'veh-2', stops: ['East Circle', 'Metro Plaza', 'Hospital Stop', 'Main Campus'], departureTime: '07:45 AM', monthlyFee: 1650, status: 'active', updatedAt: now },
    ],
    transportAssignments: [
      { id: 'ta-1', routeId: 'rt-1', routeCode: 'R-01', studentId: 'stu-1', studentName: 'Aarav Nair', rollNo: 'SREC24101', stopName: 'Tech Park', feeStatus: 'paid', lastAttendanceStatus: 'present', updatedAt: now },
      { id: 'ta-2', routeId: 'rt-2', routeCode: 'R-02', studentId: 'stu-2', studentName: 'Diya Reddy', rollNo: 'SREC24102', stopName: 'Metro Plaza', feeStatus: 'pending', lastAttendanceStatus: 'present', updatedAt: now },
    ],
    hostelRooms: [
      { id: 'rm-1', block: 'Boys Block A', roomNo: 'A-101', roomType: '3-Sharing', capacity: 3, occupied: 2, monthlyFee: 6500, occupants: [{ studentId: 'stu-1', name: 'Aarav Nair', rollNo: 'SREC24101', feeStatus: 'paid' }, { studentId: 'stu-3', name: 'Vikram Sai', rollNo: 'SREC24103', feeStatus: 'pending' }], status: 'available', updatedAt: now },
      { id: 'rm-2', block: 'Girls Block B', roomNo: 'B-204', roomType: '2-Sharing', capacity: 2, occupied: 2, monthlyFee: 7800, occupants: [{ studentId: 'stu-2', name: 'Diya Reddy', rollNo: 'SREC24102', feeStatus: 'paid' }, { studentId: 'stu-4', name: 'Sneha Verma', rollNo: 'SREC24104', feeStatus: 'paid' }], status: 'full', updatedAt: now },
      { id: 'rm-3', block: 'Boys Block A', roomNo: 'A-108', roomType: '4-Sharing', capacity: 4, occupied: 1, monthlyFee: 5400, occupants: [{ studentId: 'stu-5', name: 'Karan Mehta', rollNo: 'SREC24105', feeStatus: 'paid' }], status: 'available', updatedAt: now },
    ],
    hostelComplaints: [
      { id: 'hc-1', roomNo: 'A-101', residentName: 'Vikram Sai', category: 'Wi-Fi', description: 'Router signal drops on first floor corridor after 9 PM.', priority: 'medium', status: 'in_progress', createdAt: addDays(-2), updatedAt: now },
      { id: 'hc-2', roomNo: 'B-204', residentName: 'Diya Reddy', category: 'Plumbing', description: 'Low water pressure in washbasin tap.', priority: 'high', status: 'open', createdAt: addDays(-1), updatedAt: now },
    ],
    examSchedules: [
      { id: 'ex-1', examName: 'Mid-Semester II', subject: 'Data Structures & Algorithms', department: 'CSE', semester: 3, date: addDays(5), timeSlot: '10:00 AM – 12:00 PM', hall: 'Hall A-1', maxMarks: 100, updatedAt: now },
      { id: 'ex-2', examName: 'Mid-Semester II', subject: 'Database Management Systems', department: 'CSE', semester: 3, date: addDays(7), timeSlot: '10:00 AM – 12:00 PM', hall: 'Hall A-2', maxMarks: 100, updatedAt: now },
      { id: 'ex-3', examName: 'Mid-Semester II', subject: 'Signals & Systems', department: 'ECE', semester: 3, date: addDays(6), timeSlot: '02:00 PM – 04:00 PM', hall: 'Hall B-1', maxMarks: 100, updatedAt: now },
    ],
    examMarks: [
      { id: 'mk-1', scheduleId: 'ex-1', studentId: 'stu-1', studentName: 'Aarav Nair', rollNo: 'SREC24101', department: 'CSE', subject: 'Data Structures & Algorithms', semester: 3, marksObtained: 86, maxMarks: 100, credits: 4, updatedAt: now },
      { id: 'mk-2', scheduleId: 'ex-2', studentId: 'stu-1', studentName: 'Aarav Nair', rollNo: 'SREC24101', department: 'CSE', subject: 'Database Management Systems', semester: 3, marksObtained: 78, maxMarks: 100, credits: 3, updatedAt: now },
      { id: 'mk-3', scheduleId: 'ex-1', studentId: 'stu-2', studentName: 'Diya Reddy', rollNo: 'SREC24102', department: 'ECE', subject: 'Signals & Systems', semester: 3, marksObtained: 91, maxMarks: 100, credits: 4, updatedAt: now },
    ],
    revaluations: [
      { id: 'rv-1', studentName: 'Vikram Sai', rollNo: 'SREC24103', subject: 'Operating Systems', previousMarks: 41, reason: 'Requesting re-totalling of Part B Q5 & Q6.', status: 'pending', updatedAt: now },
    ],
    placementCompanies: [
      { id: 'co-1', name: 'Infosys Digital', industry: 'IT Services', website: 'https://infosys.com', contactName: 'HR Campus Team', contactEmail: 'campus@infosys.demo', status: 'active', updatedAt: now },
      { id: 'co-2', name: 'TCS Ninja & Prime', industry: 'Software & Consulting', website: 'https://tcs.com', contactName: 'Talent Desk', contactEmail: 'careers@tcs.demo', status: 'active', updatedAt: now },
      { id: 'co-3', name: 'Qualcomm India', industry: 'Semiconductors', website: 'https://qualcomm.com', contactName: 'University Relations', contactEmail: 'ur@qualcomm.demo', status: 'active', updatedAt: now },
    ],
    placementDrives: [
      { id: 'dr-1', companyId: 'co-1', companyName: 'Infosys Digital', roleTitle: 'Systems Engineer Specialist', opportunityType: 'full_time', packageLpa: 6.5, minCgpa: 7.0, eligibleDepartments: ['CSE', 'IT', 'ECE'], driveDate: addDays(10), status: 'open', updatedAt: now },
      { id: 'dr-2', companyId: 'co-3', companyName: 'Qualcomm India', roleTitle: 'Embedded Intern', opportunityType: 'internship', packageLpa: 9.2, minCgpa: 7.8, eligibleDepartments: ['ECE', 'CSE'], driveDate: addDays(15), status: 'open', updatedAt: now },
    ],
    placementApplications: [
      { id: 'pa-1', driveId: 'dr-1', companyName: 'Infosys Digital', roleTitle: 'Systems Engineer Specialist', studentId: 'stu-1', studentName: 'Aarav Nair', rollNo: 'SREC24101', department: 'CSE', cgpa: 8.6, status: 'shortlisted', appliedAt: addDays(-3), updatedAt: now },
      { id: 'pa-2', driveId: 'dr-2', companyName: 'Qualcomm India', roleTitle: 'Embedded Intern', studentId: 'stu-2', studentName: 'Diya Reddy', rollNo: 'SREC24102', department: 'ECE', cgpa: 9.1, status: 'selected', appliedAt: addDays(-6), updatedAt: now },
    ],
    financeReceipts: [
      { id: 'rc-1', receiptNo: 'RCP-2026-101', studentId: 'stu-1', studentName: 'Aarav Nair', rollNo: 'SREC24101', department: 'CSE', category: 'tuition', amount: 42500, mode: 'UPI', date: today, status: 'paid', updatedAt: now },
      { id: 'rc-2', receiptNo: 'RCP-2026-102', studentId: 'stu-2', studentName: 'Diya Reddy', rollNo: 'SREC24102', department: 'ECE', category: 'hostel', amount: 7800, mode: 'NEFT', date: addDays(-2), status: 'paid', updatedAt: now },
    ],
    expenses: [
      { id: 'exp-1', title: 'High-Speed Campus Fiber Renewal', category: 'Utilities', amount: 64000, date: addDays(-4), status: 'approved', updatedAt: now },
      { id: 'exp-2', title: 'IoT Lab Microcontroller Kits (40 sets)', category: 'Labs', amount: 98500, date: addDays(-1), status: 'pending', updatedAt: now },
    ],
    leaveRequests: [
      { id: 'lv-1', applicantName: 'Dr. Kavitha Rao', applicantRole: 'faculty', department: 'CSE', leaveType: 'Academic', fromDate: addDays(4), toDate: addDays(6), reason: 'Attending IEEE conference paper presentation.', status: 'pending', updatedAt: now },
    ],
    certificateRequests: [
      { id: 'ct-1', studentId: 'stu-1', studentName: 'Aarav Nair', rollNo: 'SREC24101', type: 'Bonafide', purpose: 'Education loan renewal documentation.', requestedOn: today, status: 'pending', updatedAt: now },
    ],
    inventory: [
      { id: 'inv-1', sku: 'IT-DSK-01', name: 'Desktop Workstation (i7, 16GB)', category: 'IT Hardware', location: 'CS Lab 2', quantity: 42, condition: 'good', updatedAt: now },
      { id: 'inv-2', sku: 'LAB-OSC-09', name: 'Digital Storage Oscilloscope', category: 'Lab Equipment', location: 'ECE Lab 1', quantity: 14, condition: 'needs_repair', updatedAt: now },
      { id: 'inv-3', sku: 'STN-A4-500', name: 'A4 Exam Answer Sheets (Bundle)', category: 'Stationery', location: 'Exam Store', quantity: 8, condition: 'low_stock', updatedAt: now },
    ],
  };
}

// ============================================================================
// Persistence Adapter (Real Firestore vs Isolated Demo localStorage)
// ============================================================================

const DEMO_STORAGE_PREFIX = 'campusos_erp_modules_v1_';

const COLLECTION_NAMES: (keyof CollegeErpBundle)[] = [
  'libraryBooks',
  'libraryLoans',
  'transportVehicles',
  'transportRoutes',
  'transportAssignments',
  'hostelRooms',
  'hostelComplaints',
  'examSchedules',
  'examMarks',
  'revaluations',
  'placementCompanies',
  'placementDrives',
  'placementApplications',
  'financeReceipts',
  'expenses',
  'leaveRequests',
  'certificateRequests',
  'inventory',
];

function demoKey(collegeId: string): string {
  return `${DEMO_STORAGE_PREFIX}${collegeId}`;
}

export function loadDemoErpBundle(collegeId: string): CollegeErpBundle {
  try {
    const raw = window.localStorage.getItem(demoKey(collegeId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CollegeErpBundle>;
      return { ...createDemoSeedErpBundle(), ...parsed };
    }
  } catch {
    // Ignore storage read errors
  }
  const seeded = createDemoSeedErpBundle();
  saveDemoErpBundle(collegeId, seeded);
  return seeded;
}

export function saveDemoErpBundle(collegeId: string, bundle: CollegeErpBundle): void {
  try {
    window.localStorage.setItem(demoKey(collegeId), JSON.stringify(bundle));
  } catch {
    // Ignore quota errors
  }
}

export async function loadCollegeErpBundle(
  collegeId: string,
  authMode: AuthMode,
  isDemoCollege: boolean,
  collectionsSubset?: (keyof CollegeErpBundle)[]
): Promise<{ bundle: CollegeErpBundle; source: 'firestore' | 'demo_sandbox'; error?: string }> {
  if (authMode !== 'real' || isDemoCollege) {
    return { bundle: loadDemoErpBundle(collegeId), source: 'demo_sandbox' };
  }

  const bundle = createEmptyErpBundle();
  const keys = collectionsSubset && collectionsSubset.length > 0 ? collectionsSubset : COLLECTION_NAMES;
  let firstError = '';

  await Promise.all(
    keys.map(async (key) => {
      const colPath = `colleges/${collegeId}/${key}`;
      try {
        const snap = await getDocs(query(collection(db, colPath), limit(100)));
        (bundle as unknown as Record<string, unknown[]>)[key] = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
      } catch (err) {
        if (!firstError) {
          firstError = err instanceof Error ? err.message : `Unable to load ${key}.`;
        }
      }
    })
  );

  return {
    bundle,
    source: 'firestore',
    error: firstError || undefined,
  };
}

export async function upsertErpRecord<T extends { id: string }>(
  collegeId: string,
  collectionName: keyof CollegeErpBundle,
  record: T,
  authMode: AuthMode,
  isDemoCollege: boolean
): Promise<void> {
  if (authMode !== 'real' || isDemoCollege) {
    const current = loadDemoErpBundle(collegeId);
    const list = ((current[collectionName] as unknown as T[]) || []).filter((x) => x.id !== record.id);
    const next = { ...current, [collectionName]: [record, ...list] };
    saveDemoErpBundle(collegeId, next);
    return;
  }

  const path = `colleges/${collegeId}/${collectionName}/${record.id}`;
  try {
    await setDoc(doc(db, path), {
      ...record,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function patchErpRecord(
  collegeId: string,
  collectionName: keyof CollegeErpBundle,
  id: string,
  patch: Record<string, unknown>,
  authMode: AuthMode,
  isDemoCollege: boolean
): Promise<void> {
  if (authMode !== 'real' || isDemoCollege) {
    const current = loadDemoErpBundle(collegeId);
    const list = ((current[collectionName] as unknown as Record<string, unknown>[]) || []).map((x) =>
      x.id === id ? { ...x, ...patch, updatedAt: new Date().toISOString() } : x
    );
    saveDemoErpBundle(collegeId, { ...current, [collectionName]: list });
    return;
  }

  const path = `colleges/${collegeId}/${collectionName}/${id}`;
  try {
    await updateDoc(doc(db, path), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteErpRecord(
  collegeId: string,
  collectionName: keyof CollegeErpBundle,
  id: string,
  authMode: AuthMode,
  isDemoCollege: boolean
): Promise<void> {
  if (authMode !== 'real' || isDemoCollege) {
    const current = loadDemoErpBundle(collegeId);
    const list = ((current[collectionName] as unknown as { id: string }[]) || []).filter((x) => x.id !== id);
    saveDemoErpBundle(collegeId, { ...current, [collectionName]: list });
    return;
  }

  const path = `colleges/${collegeId}/${collectionName}/${id}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
