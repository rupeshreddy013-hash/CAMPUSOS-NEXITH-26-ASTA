/**
 * CampusOS Automated Firestore Security Rules Test Suite (Firebase Emulator)
 *
 * Run locally (₹0 Spark / zero billing):
 *   npm i -D @firebase/rules-unit-testing vitest firebase-tools
 *   npx firebase emulators:exec --only firestore "npx vitest run tests/firestore.rules.test.ts"
 */
import fs from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, Timestamp } from 'firebase/firestore';

const PROJECT_ID = 'campusos-security-emulator';
let testEnv: RulesTestEnvironment;

async function setup() {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = Timestamp.now();
    await setDoc(doc(db, 'colleges/college-a'), {
      collegeId: 'college-a',
      name: 'College A Demo',
      slug: 'college-a',
      officialEmail: 'a@demo.invalid',
      status: 'active',
      plan: 'trial',
      primaryColor: '#7C3AED',
      createdByUid: 'admin-a',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'colleges/college-a/members/admin-a'), {
      uid: 'admin-a',
      collegeId: 'college-a',
      role: 'admin',
      status: 'active',
      displayName: 'Admin A',
      createdAt: now,
    });
    await setDoc(doc(db, 'colleges/college-a/members/student-1'), {
      uid: 'student-1',
      collegeId: 'college-a',
      role: 'student',
      status: 'active',
      displayName: 'Student One',
      createdAt: now,
    });
    await setDoc(doc(db, 'colleges/college-a/members/faculty-1'), {
      uid: 'faculty-1',
      collegeId: 'college-a',
      role: 'faculty',
      status: 'active',
      displayName: 'Faculty One',
      createdAt: now,
    });
    await setDoc(doc(db, 'colleges/college-a/students/s1'), {
      studentId: 's1',
      ownerUid: 'student-1',
      fullName: 'Student One',
      department: 'CSE',
      semester: 3,
      updatedAt: now,
    });
    await setDoc(doc(db, 'colleges/college-a/students/s2'), {
      studentId: 's2',
      ownerUid: 'student-2',
      fullName: 'Student Two',
      department: 'CSE',
      semester: 3,
      updatedAt: now,
    });
    await setDoc(doc(db, 'colleges/college-a/confidential_marks/m1'), {
      studentUid: 'student-1',
      score: 92,
    });
    await setDoc(doc(db, 'colleges/college-a/confidential_payroll/p1'), {
      facultyUid: 'faculty-1',
      salary: 75000,
    });
    await setDoc(doc(db, 'colleges/college-a/site_drafts/current'), {
      collegeId: 'college-a',
      slug: 'college-a',
      name: 'Unpublished Draft',
      primaryColor: '#7C3AED',
      isPublished: false,
      updatedAt: now,
    });
    await setDoc(doc(db, 'colleges/college-a/public_site/published'), {
      collegeId: 'college-a',
      slug: 'college-a',
      name: 'Published Public Site',
      primaryColor: '#7C3AED',
      isPublished: true,
      updatedAt: now,
    });
    await setDoc(doc(db, 'colleges/college-b/students/sb1'), {
      studentId: 'sb1',
      ownerUid: 'student-b1',
      fullName: 'College B Student',
      department: 'ECE',
      semester: 2,
      updatedAt: now,
    });
  });
}

async function runTests() {
  await setup();
  try {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const superDb = testEnv
      .authenticatedContext('super-uid', { email: 'rupeshreddy013@gmail.com', email_verified: true })
      .firestore();
    const adminADb = testEnv
      .authenticatedContext('admin-a', { email: 'admin-a@demo.invalid', email_verified: true })
      .firestore();
    const student1Db = testEnv
      .authenticatedContext('student-1', { email: 's1@demo.invalid', email_verified: true })
      .firestore();
    const faculty1Db = testEnv
      .authenticatedContext('faculty-1', { email: 'f1@demo.invalid', email_verified: true })
      .firestore();

    // 1. Public site readable, unpublished draft denied
    await assertSucceeds(getDoc(doc(anonDb, 'colleges/college-a/public_site/published')));
    await assertFails(getDoc(doc(anonDb, 'colleges/college-a/site_drafts/current')));

    // 2. College A cannot read College B private records
    await assertFails(getDoc(doc(adminADb, 'colleges/college-b/students/sb1')));

    // 3. College A cannot modify College B records
    await assertFails(updateDoc(doc(adminADb, 'colleges/college-b/students/sb1'), { fullName: 'Hacked' }));

    // 4. Student 1 reads own record, denied Student 2
    await assertSucceeds(getDoc(doc(student1Db, 'colleges/college-a/students/s1')));
    await assertFails(getDoc(doc(student1Db, 'colleges/college-a/students/s2')));

    // 5. Student cannot promote themselves to Principal
    await assertFails(updateDoc(doc(student1Db, 'colleges/college-a/members/student-1'), { role: 'principal' }));

    // 6. College Admin cannot promote themselves to Super Admin
    await assertFails(setDoc(doc(adminADb, 'superAdmins/admin-a'), { uid: 'admin-a' }));

    // 7. Super Admin reads operational summary, DENIED students, marks, payroll
    await assertSucceeds(getDoc(doc(superDb, 'colleges/college-a')));
    await assertFails(getDoc(doc(superDb, 'colleges/college-a/students/s1')));
    await assertFails(getDoc(doc(superDb, 'colleges/college-a/confidential_marks/m1')));
    await assertFails(getDoc(doc(superDb, 'colleges/college-a/confidential_payroll/p1')));

    // 8. Super Admin cannot self-approve a support access request
    const reqId = 'college-a_students_super-uid';
    await assertSucceeds(
      setDoc(doc(superDb, `supportAccessRequests/${reqId}`), {
        requestId: reqId,
        collegeId: 'college-a',
        requestedByUid: 'super-uid',
        scope: 'students',
        reason: 'Investigate reported sync ticket #101',
        status: 'pending',
        expiresAt: Timestamp.fromMillis(Date.now() + 3600_000),
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      })
    );
    await assertFails(
      updateDoc(doc(superDb, `supportAccessRequests/${reqId}`), {
        status: 'approved',
        updatedAt: Timestamp.now(),
      })
    );

    // 9. College Admin approves request -> Super Admin gains temporary scoped access
    await assertSucceeds(
      updateDoc(doc(adminADb, `supportAccessRequests/${reqId}`), {
        status: 'approved',
        approvedByUid: 'admin-a',
        expiresAt: Timestamp.fromMillis(Date.now() + 3600_000),
        updatedAt: Timestamp.now(),
      })
    );
    await assertSucceeds(getDoc(doc(superDb, 'colleges/college-a/students/s1')));

    // 10. Revoked access immediately blocks Super Admin again
    await assertSucceeds(
      updateDoc(doc(adminADb, `supportAccessRequests/${reqId}`), {
        status: 'revoked',
        approvedByUid: 'admin-a',
        expiresAt: Timestamp.fromMillis(Date.now() - 1000),
        updatedAt: Timestamp.now(),
      })
    );
    await assertFails(getDoc(doc(superDb, 'colleges/college-a/students/s1')));

    // 11. College cannot self-activate during registration
    await assertFails(
      setDoc(doc(adminADb, 'colleges/fake-college'), {
        collegeId: 'fake-college',
        name: 'Self Active College',
        slug: 'fake-college',
        officialEmail: 'fake@demo.invalid',
        status: 'active',
        plan: 'trial',
        primaryColor: '#7C3AED',
        createdByUid: 'admin-a',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      })
    );

    // 12. Faculty can mark attendance; Student cannot mark attendance
    await assertSucceeds(
      setDoc(doc(faculty1Db, 'colleges/college-a/attendance/att-1'), {
        recordId: 'att-1',
        studentId: 's1',
        studentUid: 'student-1',
        subject: 'Data Structures',
        date: '2026-12-26',
        status: 'present',
        markedByUid: 'faculty-1',
        updatedAt: Timestamp.now(),
      })
    );
    await assertFails(
      setDoc(doc(student1Db, 'colleges/college-a/attendance/att-2'), {
        recordId: 'att-2',
        studentId: 's1',
        studentUid: 'student-1',
        subject: 'Data Structures',
        date: '2026-12-26',
        status: 'present',
        markedByUid: 'student-1',
        updatedAt: Timestamp.now(),
      })
    );

    console.log('ALL 12 CAMPUSOS FIRESTORE SECURITY ASSERTIONS PASSED.');
  } finally {
    await testEnv.cleanup();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
