import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AuthMode,
  CampusLocationMarker,
  CollegeAiSettings,
  CourseAssignmentRecord,
  GeneratedDocumentRecord,
  PlatformAiIntegrationState,
  StudentMarkRecord,
  SyllabusUnitRecord,
} from '../types/campus';
import { auth, db } from './firebase';
import { assertRealWriteMode } from './store';
import {
  defaultCollegeAiSettings,
  defaultMarkersForCollege,
  DEFAULT_PLATFORM_AI_STATE,
} from './aiServices';

// Strictly isolated Sandbox storage keys (NEVER mixed with Production Firestore)
const SANDBOX_PREFIX = 'campusos_sandbox_v2_';
const SANDBOX_LEGACY_KEYS = [
  'campusos_demo_sandbox_v1',
  'campusos_platform_ai_settings_v1',
];

function sandboxKey(bucket: string, collegeId?: string): string {
  return collegeId ? `${SANDBOX_PREFIX}${bucket}_${collegeId}` : `${SANDBOX_PREFIX}${bucket}`;
}

function readSandbox<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeSandbox<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Clears ONLY isolated fictional Sandbox data in browser localStorage.
 * NEVER issues any write or delete against Production Firestore.
 */
export function resetAllSandboxData(): number {
  let removed = 0;
  try {
    const toDelete: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k.startsWith(SANDBOX_PREFIX) ||
        k.startsWith('campusos_college_ai_settings_v1_') ||
        k.startsWith('campusos_ai_chat_hist_v1_') ||
        k.startsWith('campusos_campus_markers_v1_') ||
        SANDBOX_LEGACY_KEYS.includes(k)
      ) {
        toDelete.push(k);
      }
    }
    toDelete.forEach((k) => {
      localStorage.removeItem(k);
      removed += 1;
    });
  } catch {
    // ignore
  }
  return removed;
}

// ---------- Platform AI Config ----------
export async function loadPlatformAiConfig(authMode: AuthMode): Promise<PlatformAiIntegrationState> {
  if (authMode === 'real') {
    try {
      const snap = await getDoc(doc(db, 'platform_meta', 'ai_config'));
      if (snap.exists()) {
        return { ...DEFAULT_PLATFORM_AI_STATE, ...(snap.data() as Partial<PlatformAiIntegrationState>) };
      }
    } catch {
      // Fallback to defaults if not created yet or rules restrict
    }
  }
  return readSandbox(sandboxKey('platform_ai_config'), DEFAULT_PLATFORM_AI_STATE);
}

export async function persistPlatformAiConfig(
  authMode: AuthMode,
  state: PlatformAiIntegrationState
): Promise<'firestore' | 'sandbox'> {
  if (authMode === 'real') {
    assertRealWriteMode(authMode);
    await setDoc(doc(db, 'platform_meta', 'ai_config'), {
      ...state,
      updatedAt: serverTimestamp(),
    });
    return 'firestore';
  }
  writeSandbox(sandboxKey('platform_ai_config'), state);
  return 'sandbox';
}

// ---------- College AI Settings ----------
export async function loadTenantAiSettings(
  authMode: AuthMode,
  collegeId: string
): Promise<CollegeAiSettings> {
  if (authMode === 'real') {
    try {
      const snap = await getDoc(doc(db, 'colleges', collegeId, 'aiSettings', 'default'));
      if (snap.exists()) {
        return { ...defaultCollegeAiSettings(collegeId), ...(snap.data() as Partial<CollegeAiSettings>) };
      }
    } catch {
      // fallback cleanly
    }
  }
  return readSandbox(sandboxKey('ai_settings', collegeId), defaultCollegeAiSettings(collegeId));
}

export async function persistTenantAiSettings(
  authMode: AuthMode,
  settings: CollegeAiSettings
): Promise<'firestore' | 'sandbox'> {
  if (authMode === 'real') {
    assertRealWriteMode(authMode);
    await setDoc(doc(db, 'colleges', settings.collegeId, 'aiSettings', 'default'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
    return 'firestore';
  }
  writeSandbox(sandboxKey('ai_settings', settings.collegeId), settings);
  return 'sandbox';
}

// ---------- Campus Map Markers ----------
export async function loadTenantMarkers(
  authMode: AuthMode,
  collegeId: string,
  isSrec: boolean
): Promise<CampusLocationMarker[]> {
  if (authMode === 'real') {
    try {
      const snap = await getDocs(query(collection(db, 'colleges', collegeId, 'campusMarkers'), limit(50)));
      if (!snap.empty) {
        return snap.docs.map((d) => ({ ...(d.data() as CampusLocationMarker), id: d.id }));
      }
    } catch {
      // fallback to defaults
    }
  }
  return readSandbox(sandboxKey('markers', collegeId), defaultMarkersForCollege(collegeId, isSrec));
}

export async function persistTenantMarker(
  authMode: AuthMode,
  marker: CampusLocationMarker
): Promise<'firestore' | 'sandbox'> {
  if (authMode === 'real') {
    assertRealWriteMode(authMode);
    await setDoc(doc(db, 'colleges', marker.collegeId, 'campusMarkers', marker.id), {
      ...marker,
      updatedAt: serverTimestamp(),
    });
    return 'firestore';
  }
  const existing = readSandbox<CampusLocationMarker[]>(sandboxKey('markers', marker.collegeId), []);
  const next = existing.some((m) => m.id === marker.id)
    ? existing.map((m) => (m.id === marker.id ? marker : m))
    : [...existing, marker];
  writeSandbox(sandboxKey('markers', marker.collegeId), next);
  return 'sandbox';
}

export async function removeTenantMarker(
  authMode: AuthMode,
  collegeId: string,
  markerId: string
): Promise<void> {
  if (authMode === 'real') {
    assertRealWriteMode(authMode);
    await deleteDoc(doc(db, 'colleges', collegeId, 'campusMarkers', markerId));
    return;
  }
  const existing = readSandbox<CampusLocationMarker[]>(sandboxKey('markers', collegeId), []);
  writeSandbox(sandboxKey('markers', collegeId), existing.filter((m) => m.id !== markerId));
}

// ---------- AI Generated Documents (Draft -> Approval -> Publish) ----------
export function defaultSandboxDocuments(collegeId: string, collegeName: string): GeneratedDocumentRecord[] {
  return [
    {
      docId: `${collegeId}_doc_welcome`,
      collegeId,
      type: 'notice',
      title: 'Mid-Semester Examination Schedule & Hall Ticket Advisory',
      department: 'All Departments',
      subject: 'Academic Governance',
      language: 'en',
      content: `# ${collegeName}\n## Official Circular: Mid-Semester Examinations\n\nAll students are informed that the upcoming internal mid-semester examinations will commence as scheduled in the academic calendar.\n\n### Key Instructions\n1. Carry your valid college ID card to every exam hall.\n2. Students with attendance below **75%** must meet their HOD before Friday.\n3. Report 15 minutes before the scheduled start time.\n\n*Issued via CampusOS Authorized Approval Workflow.*`,
      status: 'approved',
      createdByRole: 'principal',
      createdByName: 'Principal Office',
      approvedByName: 'Principal Office',
      source: 'local-fallback',
      model: 'template',
      createdAt: '2026-12-20T09:00:00Z',
      updatedAt: '2026-12-20T10:30:00Z',
    },
    {
      docId: `${collegeId}_doc_lesson_draft`,
      collegeId,
      type: 'lesson_plan',
      title: '60-Min Lesson Plan: Graph Traversal (BFS & DFS)',
      department: 'CSE',
      subject: 'Data Structures',
      language: 'en',
      content: `# Lesson Plan — Graph Traversal (BFS & DFS)\n- **Course:** Data Structures (CSE)\n- **Duration:** 60 Minutes\n\n## Learning Objectives\n- Understand adjacency list & matrix representations.\n- Trace Breadth-First Search (BFS) using a queue.\n- Trace Depth-First Search (DFS) using recursion/stack.\n\n## Time Split\n| Phase | Minutes | Activity |\n| --- | --- | --- |\n| Hook & Recap | 10 | Real-world maps & shortest path example |\n| Concept Delivery | 25 | BFS & DFS step-by-step dry run |\n| Guided Practice | 15 | Student groups trace a 6-node graph |\n| Wrap-up Quiz | 10 | 3 quick MCQs + homework prompt |`,
      status: 'pending_approval',
      createdByRole: 'faculty',
      createdByName: 'Faculty Coordinator',
      source: 'local-fallback',
      model: 'gemini-helium',
      createdAt: '2026-12-25T11:00:00Z',
      updatedAt: '2026-12-25T11:00:00Z',
    },
  ];
}

export async function loadTenantDocuments(
  authMode: AuthMode,
  collegeId: string,
  collegeName: string
): Promise<GeneratedDocumentRecord[]> {
  if (authMode === 'real') {
    try {
      const snap = await getDocs(query(collection(db, 'colleges', collegeId, 'generatedDocuments'), limit(40)));
      return snap.docs.map((d) => ({ ...(d.data() as GeneratedDocumentRecord), docId: d.id }));
    } catch {
      return [];
    }
  }
  return readSandbox(sandboxKey('docs', collegeId), defaultSandboxDocuments(collegeId, collegeName));
}

export async function persistTenantDocument(
  authMode: AuthMode,
  record: GeneratedDocumentRecord
): Promise<'firestore' | 'sandbox'> {
  if (authMode === 'real') {
    assertRealWriteMode(authMode);
    await setDoc(doc(db, 'colleges', record.collegeId, 'generatedDocuments', record.docId), {
      ...record,
      updatedAt: new Date().toISOString(),
      serverUpdatedAt: serverTimestamp(),
    });
    return 'firestore';
  }
  const existing = readSandbox<GeneratedDocumentRecord[]>(sandboxKey('docs', record.collegeId), []);
  const next = existing.some((d) => d.docId === record.docId)
    ? existing.map((d) => (d.docId === record.docId ? record : d))
    : [record, ...existing];
  writeSandbox(sandboxKey('docs', record.collegeId), next);
  return 'sandbox';
}

// ---------- Assignments CRUD ----------
export function defaultSandboxAssignments(collegeId: string): CourseAssignmentRecord[] {
  return [
    {
      assignmentId: `${collegeId}_asg_1`,
      collegeId,
      title: 'Binary Trees & Heap Implementation Lab',
      subject: 'Data Structures',
      department: 'CSE',
      semester: 3,
      dueDate: '2027-01-05',
      maxMarks: 20,
      instructions: 'Implement AVL rotation and Min-Heap operations with time complexity analysis.',
      status: 'active',
      createdByName: 'Faculty · CSE',
      createdAt: '2026-12-22T08:30:00Z',
    },
    {
      assignmentId: `${collegeId}_asg_2`,
      collegeId,
      title: 'SQL Normalization Case Study (1NF to BCNF)',
      subject: 'DBMS',
      department: 'CSE',
      semester: 4,
      dueDate: '2027-01-09',
      maxMarks: 15,
      instructions: 'Normalize the sample hospital schema step-by-step and draw the final ER diagram.',
      status: 'active',
      createdByName: 'Faculty · CSE',
      createdAt: '2026-12-24T09:15:00Z',
    },
    {
      assignmentId: `${collegeId}_asg_3`,
      collegeId,
      title: 'Signal Sampling & Nyquist Theorem Sheet',
      subject: 'Signals & Systems',
      department: 'ECE',
      semester: 3,
      dueDate: '2027-01-12',
      maxMarks: 20,
      instructions: 'Solve problems 1–8 from Unit 2 and attach MATLAB/Python plot screenshots.',
      status: 'active',
      createdByName: 'Faculty · ECE',
      createdAt: '2026-12-25T14:00:00Z',
    },
  ];
}

export async function loadTenantAssignments(
  authMode: AuthMode,
  collegeId: string
): Promise<CourseAssignmentRecord[]> {
  if (authMode === 'real') {
    try {
      const snap = await getDocs(query(collection(db, 'colleges', collegeId, 'assignments'), limit(50)));
      return snap.docs.map((d) => ({ ...(d.data() as CourseAssignmentRecord), assignmentId: d.id }));
    } catch {
      return [];
    }
  }
  return readSandbox(sandboxKey('assignments', collegeId), defaultSandboxAssignments(collegeId));
}

export async function persistTenantAssignment(
  authMode: AuthMode,
  item: CourseAssignmentRecord
): Promise<void> {
  if (authMode === 'real') {
    assertRealWriteMode(authMode);
    await setDoc(doc(db, 'colleges', item.collegeId, 'assignments', item.assignmentId), item);
    return;
  }
  const existing = readSandbox<CourseAssignmentRecord[]>(
    sandboxKey('assignments', item.collegeId),
    defaultSandboxAssignments(item.collegeId)
  );
  const next = existing.some((a) => a.assignmentId === item.assignmentId)
    ? existing.map((a) => (a.assignmentId === item.assignmentId ? item : a))
    : [item, ...existing];
  writeSandbox(sandboxKey('assignments', item.collegeId), next);
}

export async function deleteTenantAssignment(
  authMode: AuthMode,
  collegeId: string,
  assignmentId: string
): Promise<void> {
  if (authMode === 'real') {
    assertRealWriteMode(authMode);
    await deleteDoc(doc(db, 'colleges', collegeId, 'assignments', assignmentId));
    return;
  }
  const existing = readSandbox<CourseAssignmentRecord[]>(
    sandboxKey('assignments', collegeId),
    defaultSandboxAssignments(collegeId)
  );
  writeSandbox(sandboxKey('assignments', collegeId), existing.filter((a) => a.assignmentId !== assignmentId));
}

// ---------- Syllabus Tracker CRUD ----------
export function defaultSandboxSyllabus(collegeId: string): SyllabusUnitRecord[] {
  return [
    { unitId: `${collegeId}_syl_1`, collegeId, department: 'CSE', subject: 'Data Structures', unitNumber: 1, topic: 'Arrays, Stacks & Queues', plannedHours: 10, completedHours: 10, status: 'completed', updatedAt: '2026-12-10' },
    { unitId: `${collegeId}_syl_2`, collegeId, department: 'CSE', subject: 'Data Structures', unitNumber: 2, topic: 'Trees, BST & AVL Balancing', plannedHours: 12, completedHours: 9, status: 'in_progress', updatedAt: '2026-12-23' },
    { unitId: `${collegeId}_syl_3`, collegeId, department: 'CSE', subject: 'Data Structures', unitNumber: 3, topic: 'Graphs, BFS/DFS & Shortest Path', plannedHours: 12, completedHours: 3, status: 'in_progress', updatedAt: '2026-12-26' },
    { unitId: `${collegeId}_syl_4`, collegeId, department: 'AIML', subject: 'Machine Learning', unitNumber: 1, topic: 'Regression & Classification', plannedHours: 10, completedHours: 10, status: 'completed', updatedAt: '2026-12-14' },
    { unitId: `${collegeId}_syl_5`, collegeId, department: 'AIML', subject: 'Machine Learning', unitNumber: 2, topic: 'Neural Networks & Regularization', plannedHours: 14, completedHours: 6, status: 'in_progress', updatedAt: '2026-12-25' },
    { unitId: `${collegeId}_syl_6`, collegeId, department: 'ECE', subject: 'Signals & Systems', unitNumber: 2, topic: 'Fourier Transform & Sampling', plannedHours: 12, completedHours: 4, status: 'in_progress', updatedAt: '2026-12-24' },
  ];
}

export async function loadTenantSyllabus(
  authMode: AuthMode,
  collegeId: string
): Promise<SyllabusUnitRecord[]> {
  if (authMode === 'real') {
    try {
      const snap = await getDocs(query(collection(db, 'colleges', collegeId, 'syllabus'), limit(60)));
      return snap.docs.map((d) => ({ ...(d.data() as SyllabusUnitRecord), unitId: d.id }));
    } catch {
      return [];
    }
  }
  return readSandbox(sandboxKey('syllabus', collegeId), defaultSandboxSyllabus(collegeId));
}

export async function persistTenantSyllabusUnit(
  authMode: AuthMode,
  unit: SyllabusUnitRecord
): Promise<void> {
  if (authMode === 'real') {
    assertRealWriteMode(authMode);
    await setDoc(doc(db, 'colleges', unit.collegeId, 'syllabus', unit.unitId), unit);
    return;
  }
  const existing = readSandbox<SyllabusUnitRecord[]>(
    sandboxKey('syllabus', unit.collegeId),
    defaultSandboxSyllabus(unit.collegeId)
  );
  const next = existing.some((u) => u.unitId === unit.unitId)
    ? existing.map((u) => (u.unitId === unit.unitId ? unit : u))
    : [...existing, unit];
  writeSandbox(sandboxKey('syllabus', unit.collegeId), next);
}

// ---------- Internal Marks CRUD ----------
export async function loadTenantMarks(
  authMode: AuthMode,
  collegeId: string
): Promise<StudentMarkRecord[]> {
  if (authMode === 'real') {
    try {
      const snap = await getDocs(query(collection(db, 'colleges', collegeId, 'marks'), limit(100)));
      return snap.docs.map((d) => ({ ...(d.data() as StudentMarkRecord), markId: d.id }));
    } catch {
      return [];
    }
  }
  return readSandbox<StudentMarkRecord[]>(sandboxKey('marks', collegeId), []);
}

export async function persistTenantMark(
  authMode: AuthMode,
  mark: StudentMarkRecord
): Promise<void> {
  if (authMode === 'real') {
    assertRealWriteMode(authMode);
    await setDoc(doc(db, 'colleges', mark.collegeId, 'marks', mark.markId), mark);
    return;
  }
  const existing = readSandbox<StudentMarkRecord[]>(sandboxKey('marks', mark.collegeId), []);
  const next = existing.some((m) => m.markId === mark.markId)
    ? existing.map((m) => (m.markId === mark.markId ? mark : m))
    : [mark, ...existing];
  writeSandbox(sandboxKey('marks', mark.collegeId), next);
}

// ---------- Atomic Invitation Redemption + Membership Provisioning (Real Mode) ----------
export async function acceptInvitationInFirestore(
  authMode: AuthMode,
  inviteId: string
): Promise<{ collegeId: string; role: string }> {
  assertRealWriteMode(authMode);
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified || !currentUser.email) {
    throw new Error('Verified sign-in is required to accept an invitation.');
  }

  return runTransaction(db, async (tx) => {
    const inviteRef = doc(db, 'invitations', inviteId);
    const inviteSnap = await tx.get(inviteRef);
    if (!inviteSnap.exists()) {
      throw new Error('Invitation not found.');
    }
    const inviteData = inviteSnap.data() as {
      status?: string;
      email?: string;
      collegeId?: string;
      role?: string;
      department?: string;
    };
    if (inviteData.status !== 'pending') {
      throw new Error('This invitation is no longer pending.');
    }
    if (String(inviteData.email || '').toLowerCase() !== currentUser.email!.toLowerCase()) {
      throw new Error('This invitation was issued to a different email address.');
    }
    if (!inviteData.collegeId || !inviteData.role) {
      throw new Error('Invitation record is incomplete.');
    }

    const memberRef = doc(db, 'colleges', inviteData.collegeId, 'members', currentUser.uid);
    tx.update(inviteRef, { status: 'accepted' });
    tx.set(memberRef, {
      uid: currentUser.uid,
      collegeId: inviteData.collegeId,
      role: inviteData.role,
      department: inviteData.department || 'General',
      status: 'active',
      displayName: currentUser.displayName || currentUser.email!.split('@')[0],
      inviteId,
      createdAt: serverTimestamp(),
    });

    return { collegeId: inviteData.collegeId, role: inviteData.role };
  });
}
