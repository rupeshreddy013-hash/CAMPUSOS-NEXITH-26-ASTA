import assert from 'node:assert/strict';
import {
  autoMapCsvColumns,
  buildAttendanceRecordId,
  calculateAttendanceShortage,
  checkDuplicateCollege,
  computeCampusIntelligence,
  parseCsvRaw,
  sanitizeSlug,
  validateAndDedupeCsvRows,
  validateCanSubmitOnboarding,
  validateEmail,
  validatePhone,
  validateQuickStage,
  validateUniqueSlug,
  type OnboardingDraft,
} from '../src/lib/campusLogic';
import type { StudentRecord } from '../src/types/campus';
import {
  buildDemoPaymentIdempotencyKey,
  formatDemoReceiptText,
  generateDemoTransactionId,
  recordSimulatedSubscriptionPayment,
  type SimulatedSubscriptionReceipt,
} from '../src/lib/subscriptionEngine';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL  ${name}`);
    console.error(`      ${err instanceof Error ? err.message : String(err)}`);
  }
}

const existingColleges = [
  { name: 'SREC Demo Campus', slug: 'srec', officialEmail: 'admin@srec.demo.campusos.invalid' },
  { name: 'Deccan Institute of Technology', slug: 'deccan', officialEmail: 'admin@deccan.demo.campusos.invalid' },
];

const validDraft: OnboardingDraft = {
  name: 'Horizon Institute of Science',
  slug: 'horizon-science',
  type: 'Engineering & Technology',
  establishedYear: '2018',
  affiliation: 'Autonomous State Board',
  address: '12 Campus Road',
  cityState: 'Pune, Maharashtra',
  websiteDomain: 'horizon.edu.invalid',
  officialEmail: 'registrar@horizon.edu.invalid',
  phone: '+91 9876543210',
  repName: 'Dr. Meera Nair',
  repDesignation: 'Registrar',
  repEmail: 'meera@horizon.edu.invalid',
  logoInitials: 'HI',
  primaryColor: '#7C3AED',
  secondaryColor: '#2563EB',
  tagline: 'Excellence in Science and Innovation',
  templateId: 'neon-modern',
  departments: ['Computer Science', 'ECE'],
  courseLevel: 'UG & PG',
  academicYear: '2026-27',
  semestersPerYear: 2,
  selectedModules: ['website', 'erp', 'attendance'],
  plan: 'standard',
  principalEmail: 'principal@horizon.edu.invalid',
  authorityConfirmed: true,
  emailVerifiedChecked: true,
  termsAccepted: true,
};

test('validateEmail accepts valid emails and rejects malformed ones', () => {
  assert.equal(validateEmail('dean@college.edu'), true);
  assert.equal(validateEmail('bad-email'), false);
  assert.equal(validateEmail('a@b'), false);
  assert.equal(validateEmail(''), false);
});

test('validatePhone enforces 7–15 digit bounds', () => {
  assert.equal(validatePhone('+91 98765 43210'), true);
  assert.equal(validatePhone('12345'), false);
});

test('sanitizeSlug normalizes spacing, casing, and symbols', () => {
  assert.equal(sanitizeSlug('  Sree Rama  College! (2026) '), 'sree-rama-college-2026');
});

test('validateUniqueSlug blocks reserved, short, and duplicate slugs', () => {
  assert.equal(validateUniqueSlug('srec', existingColleges).valid, false);
  assert.equal(validateUniqueSlug('admin', existingColleges).valid, false);
  assert.equal(validateUniqueSlug('ab', existingColleges).valid, false);
  assert.equal(validateUniqueSlug('horizon-science', existingColleges).valid, true);
});

test('checkDuplicateCollege detects normalized name, slug, and email collisions', () => {
  const dup = checkDuplicateCollege('  srec   demo campus ', 'srec', existingColleges, 'ADMIN@srec.demo.campusos.invalid');
  assert.equal(dup.duplicateName, true);
  assert.equal(dup.duplicateSlug, true);
  assert.equal(dup.duplicateEmail, true);
});

test('onboarding stage gates block incomplete or unverified submissions', () => {
  assert.equal(validateCanSubmitOnboarding(validDraft, existingColleges).valid, true);

  const incomplete: OnboardingDraft = { ...validDraft, name: 'A', officialEmail: 'nope', authorityConfirmed: false, termsAccepted: false };
  assert.equal(validateQuickStage(1, incomplete, existingColleges).valid, false);
  assert.equal(validateQuickStage(5, incomplete, existingColleges).valid, false);
  assert.equal(validateCanSubmitOnboarding(incomplete, existingColleges).valid, false);
});

test('CSV parser handles quoted commas and autoMapCsvColumns maps headers', () => {
  const raw = `Roll No,Full Name,Email,Department,Semester,Attendance,CGPA,Fee Status\nCS101,"Aarav, R.",aarav@uni.edu,CSE,3,92,8.6,paid\nCS102,Diya Nair,diya@uni.edu,ECE,3,68,7.9,pending`;
  const parsed = parseCsvRaw(raw);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0]['Full Name'], 'Aarav, R.');
  const map = autoMapCsvColumns(parsed.headers);
  assert.equal(map.rollNo, 'Roll No');
  assert.equal(map.fullName, 'Full Name');
  assert.equal(map.email, 'Email');
  assert.equal(map.department, 'Department');
  assert.equal(map.semester, 'Semester');
});

test('CSV validator detects duplicates against roster and within batch plus invalid rows', () => {
  const existing: StudentRecord[] = [
    {
      studentId: 's1',
      rollNo: 'CS100',
      ownerUid: 'u1',
      fullName: 'Existing Student',
      email: 'existing@uni.edu',
      department: 'CSE',
      semester: 2,
      attendancePct: 85,
      cgpa: 8.1,
      feeStatus: 'paid',
      parentContact: '9000000000',
      isDemo: true,
    },
  ];
  const raw = [
    'rollNo,fullName,email,department,semester,attendancePct,cgpa',
    'CS100,Dup Roster,dup@uni.edu,CSE,2,80,8.0',
    'CS101,Valid Student,valid@uni.edu,CSE,4,90,8.8',
    'CS102,Dup Batch,valid@uni.edu,CSE,4,90,8.8',
    'CS103,Bad Email,not-an-email,CSE,4,90,8.8',
    'CS104,Bad Sem,badsem@uni.edu,CSE,15,90,8.8',
  ].join('\n');
  const parsed = parseCsvRaw(raw);
  const res = validateAndDedupeCsvRows('c1', parsed.rows, autoMapCsvColumns(parsed.headers), existing, true);
  assert.equal(res.validStudents.length, 1);
  assert.equal(res.duplicates.length, 2);
  assert.equal(res.errors.length, 2);
});

test('buildAttendanceRecordId produces deterministic collision-free session keys', () => {
  const id1 = buildAttendanceRecordId({
    collegeId: 'srec-demo',
    date: '2026-12-26',
    department: 'Computer Science',
    semester: 3,
    section: 'A',
    subject: 'Data Structures',
    classSession: 'Morning 1',
    studentId: 'stu_001',
  });
  const id2 = buildAttendanceRecordId({
    collegeId: 'srec-demo',
    date: '2026-12-26',
    department: 'Computer Science',
    semester: 3,
    section: 'A',
    subject: 'Data Structures',
    classSession: 'Morning 1',
    studentId: 'stu_001',
  });
  const id3 = buildAttendanceRecordId({
    collegeId: 'srec-demo',
    date: '2026-12-26',
    department: 'Computer Science',
    semester: 3,
    section: 'A',
    subject: 'Data Structures',
    classSession: 'Morning 2',
    studentId: 'stu_001',
  });
  assert.equal(id1, id2);
  assert.notEqual(id1, id3);
});

test('calculateAttendanceShortage computes exact classes needed and safe margin', () => {
  const short = calculateAttendanceShortage(12, 20, 75); // 60%
  assert.equal(short.isShort, true);
  assert.equal(short.classesNeededToReachTarget, 12); // (12+12)/(20+12) = 24/32 = 75%
  assert.equal(short.status, 'critical');

  const safe = calculateAttendanceShortage(18, 20, 75); // 90%
  assert.equal(safe.isShort, false);
  assert.equal(safe.safeClassesCanMiss, 4); // 18/(20+4) = 75%
  assert.equal(safe.status, 'safe');
});

test('computeCampusIntelligence computes risk cohorts and department averages accurately', () => {
  const students: StudentRecord[] = [
    { studentId: '1', rollNo: '1', ownerUid: 'u1', fullName: 'A', email: 'a@x.edu', department: 'CSE', semester: 1, attendancePct: 70, cgpa: 7.5, feeStatus: 'pending', parentContact: '1', isDemo: true },
    { studentId: '2', rollNo: '2', ownerUid: 'u2', fullName: 'B', email: 'b@x.edu', department: 'CSE', semester: 1, attendancePct: 80, cgpa: 8.5, feeStatus: 'paid', parentContact: '1', isDemo: true },
    { studentId: '3', rollNo: '3', ownerUid: 'u3', fullName: 'C', email: 'c@x.edu', department: 'ECE', semester: 2, attendancePct: 90, cgpa: 9.0, feeStatus: 'paid', parentContact: '1', isDemo: true },
  ];
  const report = computeCampusIntelligence(students, []);
  assert.equal(report.atRiskCount, 1);
  assert.equal(report.warningCount, 1);
  assert.equal(report.strongCount, 1);
  assert.equal(report.pendingFeeCount, 1);
  assert.equal(report.overallAttendanceAvg, 80);
  assert.equal(report.departments[0].department, 'CSE');
  assert.equal(report.departments[0].avgAttendance, 75);
  assert.ok(report.recommendations.length >= 1);
});

test('simulated subscription payment prevents duplicate transactions for identical plan and cycle', () => {
  const key = buildDemoPaymentIdempotencyKey('SVCE Tirupati', 'standard', 'annual');
  const keyOther = buildDemoPaymentIdempotencyKey('SVCE Tirupati', 'starter', 'annual');
  assert.notEqual(key, keyOther);

  const mem = new Map<string, SimulatedSubscriptionReceipt>();
  const first: SimulatedSubscriptionReceipt = {
    transactionId: generateDemoTransactionId('svce'),
    idempotencyKey: key,
    receiptNo: 'DEMO-RCPT-SVCE-0001',
    collegeName: 'SVCE',
    collegeSlug: 'svce',
    tierId: 'standard',
    planName: 'Professional',
    billingCycle: 'annual',
    simulatedAmount: 25490,
    realAmountDeducted: 0,
    method: 'upi',
    methodLabel: 'UPI (Demo)',
    methodDetail: 'campusos.demo@okaxis-sim',
    status: 'simulated_paid',
    simulationStatusLabel: 'SIMULATED ACTIVE — DEMO WORKSPACE ONLY',
    enabledModules: ['website', 'attendance'],
    createdAt: '2026-12-27T12:00:00.000Z',
    disclaimer: 'SIMULATED PAYMENT — NOT A REAL TAX INVOICE',
  };
  const second: SimulatedSubscriptionReceipt = {
    ...first,
    transactionId: generateDemoTransactionId('svce'),
    receiptNo: 'DEMO-RCPT-SVCE-0002',
  };

  const r1 = recordSimulatedSubscriptionPayment(first, mem);
  const r2 = recordSimulatedSubscriptionPayment(second, mem);
  assert.equal(r1.duplicatePrevented, false);
  assert.equal(r2.duplicatePrevented, true);
  assert.equal(r2.receipt.transactionId, first.transactionId);
  assert.ok(first.transactionId.startsWith('DEMO-TXN-SVCE-'));
});

test('formatDemoReceiptText includes mandatory simulated disclaimer and zero real charge', () => {
  const text = formatDemoReceiptText({
    transactionId: 'DEMO-TXN-CBIT-ABC123-XYZ9',
    idempotencyKey: 'cbit::starter::monthly',
    receiptNo: 'DEMO-RCPT-CBIT-99',
    collegeName: 'CBIT Hyderabad',
    collegeSlug: 'cbit',
    tierId: 'starter',
    planName: 'Starter',
    billingCycle: 'monthly',
    simulatedAmount: 999,
    realAmountDeducted: 0,
    method: 'net_banking',
    methodLabel: 'Net Banking (Demo)',
    methodDetail: 'Campus State Demo Bank',
    status: 'simulated_paid',
    simulationStatusLabel: 'SIMULATED ACTIVE — DEMO WORKSPACE ONLY',
    enabledModules: ['website', 'attendance'],
    createdAt: '2026-12-27T12:00:00.000Z',
    disclaimer: 'SIMULATED PAYMENT — NOT A REAL TAX INVOICE',
  });
  assert.ok(text.includes('SIMULATED PAYMENT — NOT A REAL TAX INVOICE'));
  assert.ok(text.includes('Real Charge:      ₹0'));
  assert.ok(text.includes('DEMO-TXN-CBIT-ABC123-XYZ9'));
});

console.log(`\nUnit Test Summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
