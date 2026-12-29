import assert from 'node:assert/strict';
import {
  calculateExamGrade,
  calculateLibraryFine,
  calculateSgpa,
  computePlacementStats,
  getEffectiveGenerationMode,
  getVisibleCommonToolsList,
  isCommonToolAllowed,
} from '../src/lib/erpModulesStore';
import { resolveOperationalModule } from '../src/components/portals/OperationalModules';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('Library fine is zero when returned on or before due date', () => {
  assert.deepEqual(calculateLibraryFine('2026-12-20', '2026-12-20', 5), { overdueDays: 0, fineAmount: 0 });
  assert.deepEqual(calculateLibraryFine('2026-12-25', '2026-12-20', 5), { overdueDays: 0, fineAmount: 0 });
});

test('Library fine calculates exact overdue days and fee', () => {
  assert.deepEqual(calculateLibraryFine('2026-12-10', '2026-12-17', 5), { overdueDays: 7, fineAmount: 35 });
  assert.deepEqual(calculateLibraryFine('2026-12-01', '2026-12-11', 10), { overdueDays: 10, fineAmount: 100 });
});

test('Exam grade maps percentages to standard grades and pass status', () => {
  assert.equal(calculateExamGrade(92, 100).grade, 'O');
  assert.equal(calculateExamGrade(82, 100).grade, 'A+');
  assert.equal(calculateExamGrade(71, 100).grade, 'A');
  assert.equal(calculateExamGrade(45, 100).passed, true);
  assert.equal(calculateExamGrade(32, 100).passed, false);
  assert.equal(calculateExamGrade(32, 100).grade, 'F');
});

test('SGPA calculates credit-weighted average correctly', () => {
  const sgpa = calculateSgpa([
    { marks: 95, maxMarks: 100, credits: 4 }, // 10 * 4 = 40
    { marks: 82, maxMarks: 100, credits: 3 }, // 9 * 3 = 27
    { marks: 74, maxMarks: 100, credits: 3 }, // 8 * 3 = 24
  ]);
  // (40 + 27 + 24) / 10 = 9.1
  assert.equal(sgpa, 9.1);
  assert.equal(calculateSgpa([]), 0);
});

test('Placement stats compute real offers, highest/avg package, and rate', () => {
  const now = new Date().toISOString();
  const stats = computePlacementStats(
    [
      { id: 'd1', companyId: 'c1', companyName: 'Acme', roleTitle: 'SDE', opportunityType: 'full_time', packageLpa: 8, minCgpa: 7, eligibleDepartments: ['CSE'], driveDate: '2027-01-10', status: 'open', updatedAt: now },
      { id: 'd2', companyId: 'c2', companyName: 'Beta', roleTitle: 'Intern', opportunityType: 'internship', packageLpa: 12, minCgpa: 8, eligibleDepartments: ['CSE'], driveDate: '2027-01-12', status: 'closed', updatedAt: now },
    ],
    [
      { id: 'a1', driveId: 'd1', companyName: 'Acme', roleTitle: 'SDE', studentId: 's1', studentName: 'A', rollNo: '1', department: 'CSE', cgpa: 8.5, status: 'selected', appliedAt: '2026-12-20', updatedAt: now },
      { id: 'a2', driveId: 'd2', companyName: 'Beta', roleTitle: 'Intern', studentId: 's2', studentName: 'B', rollNo: '2', department: 'CSE', cgpa: 9.0, status: 'selected', appliedAt: '2026-12-20', updatedAt: now },
      { id: 'a3', driveId: 'd1', companyName: 'Acme', roleTitle: 'SDE', studentId: 's3', studentName: 'C', rollNo: '3', department: 'CSE', cgpa: 7.4, status: 'shortlisted', appliedAt: '2026-12-20', updatedAt: now },
      { id: 'a4', driveId: 'd1', companyName: 'Acme', roleTitle: 'SDE', studentId: 's4', studentName: 'D', rollNo: '4', department: 'CSE', cgpa: 7.1, status: 'rejected', appliedAt: '2026-12-20', updatedAt: now },
    ]
  );
  assert.equal(stats.activeDrives, 1);
  assert.equal(stats.totalOffers, 2);
  assert.equal(stats.shortlisted, 1);
  assert.equal(stats.highestPackageLpa, 12);
  assert.equal(stats.avgPackageLpa, 10);
  assert.equal(stats.placementRatePct, 50);
});

test('Default mode hides Max-only AI tools and restricts admin tools from students', () => {
  assert.equal(getEffectiveGenerationMode(undefined, null), 'default');
  assert.equal(getEffectiveGenerationMode('max', null), 'max');
  assert.equal(getEffectiveGenerationMode('default', 'max'), 'max');

  assert.equal(isCommonToolAllowed('ai_docs', 'principal', 'default'), false);
  assert.equal(isCommonToolAllowed('voice_studio', 'principal', 'default'), false);
  assert.equal(isCommonToolAllowed('ai_docs', 'principal', 'max'), true);
  assert.equal(isCommonToolAllowed('voice_studio', 'principal', 'max'), true);
  assert.equal(isCommonToolAllowed('security_proof', 'student', 'max'), false);
  assert.equal(isCommonToolAllowed('simulators_hub', 'student', 'max'), false);
  assert.equal(isCommonToolAllowed('ai_settings', 'student', 'max'), false);

  const studentMaxTools = getVisibleCommonToolsList('student', 'max').map((t) => t.id);
  assert.ok(!studentMaxTools.includes('security_proof'));
  assert.ok(!studentMaxTools.includes('simulators_hub'));
});

test('Operational module resolver maps all core ERP screens cleanly', () => {
  assert.equal(resolveOperationalModule('Book Catalog'), 'library');
  assert.equal(resolveOperationalModule('Return Books'), 'library');
  assert.equal(resolveOperationalModule('Fines'), 'library');
  assert.equal(resolveOperationalModule('Vehicles'), 'transport');
  assert.equal(resolveOperationalModule('Routes'), 'transport');
  assert.equal(resolveOperationalModule('Room Allocation'), 'hostel');
  assert.equal(resolveOperationalModule('Complaints'), 'hostel');
  assert.equal(resolveOperationalModule('Exam Schedules'), 'exams');
  assert.equal(resolveOperationalModule('Hall Tickets'), 'exams');
  assert.equal(resolveOperationalModule('Placement Drives'), 'placements');
  assert.equal(resolveOperationalModule('Applications'), 'placements');
  assert.equal(resolveOperationalModule('Fee Structure'), 'finance');
  assert.equal(resolveOperationalModule('Receipts'), 'finance');
  assert.equal(resolveOperationalModule('Leave Approvals'), 'leaves');
  assert.equal(resolveOperationalModule('Certificates'), 'certificates');
  assert.equal(resolveOperationalModule('Inventory'), 'inventory');
});

console.log(`\nALL ${passed} AUDIT MODULE UNIT TESTS PASSED.`);
