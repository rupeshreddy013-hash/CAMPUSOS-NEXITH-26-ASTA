import {
  doc,
  setDoc,
  getDoc,
  collection,
  addDoc,
  updateDoc,
  runTransaction,
  serverTimestamp,
  getDocs,
  query,
  limit,
} from 'firebase/firestore';
import {
  AttendanceRecord,
  AuthMode,
  CampusStateData,
  CollegeSummary,
  CollegeSiteConfig,
  PortalRole,
  StudentRecord,
} from '../types/campus';
import { createFreshDemoState } from '../data/demoSeed';
import { db, handleFirestoreError, OperationType } from './firebase';

const DEMO_STORAGE_KEY = 'campusos_demo_sandbox_v2';
const WIZARD_DRAFT_KEY = 'campusos_onboarding_draft_v2';

export function assertRealWriteMode(mode: AuthMode): void {
  if (mode !== 'real') {
    throw new Error('Blocked write attempt: Demo Sandbox is strictly isolated from Firestore.');
  }
}

export function loadWizardDraft<T>(): T | null {
  try {
    const raw = localStorage.getItem(WIZARD_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function saveWizardDraft<T>(draft: T): void {
  try {
    localStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearWizardDraft(): void {
  try {
    localStorage.removeItem(WIZARD_DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadDemoStateFromStorage(): CampusStateData {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return createFreshDemoState();
    const parsed = JSON.parse(raw) as CampusStateData;
    if (!parsed || !Array.isArray(parsed.colleges) || parsed.colleges.length === 0) {
      return createFreshDemoState();
    }
    return parsed;
  } catch {
    return createFreshDemoState();
  }
}

export function saveDemoStateToStorage(state: CampusStateData): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

export function resetDemoStateStorage(): CampusStateData {
  const fresh = createFreshDemoState();
  saveDemoStateToStorage(fresh);
  return fresh;
}

export function slugifyCollegeName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
}

export function parseCsvRecords(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const rows = lines.slice(1).map((line) => {
    const vals = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    const rec: Record<string, string> = {};
    headers.forEach((h, i) => {
      rec[h] = vals[i] ?? '';
    });
    return rec;
  });
  return { headers, rows };
}

export function csvRowsToStudents(collegeId: string, rows: Record<string, string>[]): StudentRecord[] {
  return rows.slice(0, 50).map((r, idx) => ({
    studentId: `${collegeId}_imp_${Date.now()}_${idx}`,
    rollNo: r.rollNo || r.RollNo || r.id || `IMP26${idx + 101}`,
    ownerUid: `invited_${collegeId}_${idx}`,
    fullName: r.fullName || r.name || r.Name || `Imported Student ${idx + 1}`,
    email: r.email || r.Email || `student${idx + 1}@pending.campusos.invalid`,
    department: r.department || r.Department || 'Computer Science',
    semester: Number(r.semester || r.Semester || 1) || 1,
    attendancePct: Number(r.attendancePct || r.attendance || 88) || 88,
    cgpa: Number(r.cgpa || r.CGPA || 8.0) || 8.0,
    feeStatus: (['paid', 'pending', 'partial'].includes((r.feeStatus || '').toLowerCase())
      ? (r.feeStatus || '').toLowerCase()
      : 'pending') as StudentRecord['feeStatus'],
    parentContact: r.parentContact || r.phone || '+91 90000 00000',
    isDemo: false,
  }));
}

// Guarded one-time cloud seed for verified Super Admin (writes <= 9 docs, checks sentinel first!)
export async function seedDemoCampusesToFirestore(
  demoState: CampusStateData,
  actorUid: string
): Promise<{ status: 'seeded' | 'already_seeded' }> {
  const sentinelRef = doc(db, 'platform_meta', 'seed_status');
  try {
    const existing = await getDoc(sentinelRef);
    if (existing.exists() && existing.data()?.seeded === true) {
      return { status: 'already_seeded' };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'platform_meta/seed_status');
  }

  try {
    const targets = demoState.colleges.slice(0, 3);
    for (const c of targets) {
      const collegeRef = doc(db, 'colleges', c.collegeId);
      await setDoc(collegeRef, {
        collegeId: c.collegeId,
        name: c.name,
        slug: c.slug,
        type: c.type,
        location: c.location,
        officialEmail: c.officialEmail,
        affiliation: c.affiliation,
        status: c.status,
        plan: c.plan,
        primaryColor: c.primaryColor,
        templateId: c.templateId,
        studentCount: c.studentCount,
        facultyCount: c.facultyCount,
        departmentCount: c.departmentCount,
        isDemo: true,
        createdByUid: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const slugRef = doc(db, 'slugs', c.slug);
      await setDoc(slugRef, {
        slug: c.slug,
        collegeId: c.collegeId,
        createdAt: serverTimestamp(),
      });

      const pubSite = demoState.publishedSites[c.collegeId];
      if (pubSite) {
        await setDoc(doc(db, 'colleges', c.collegeId, 'public_site', 'published'), {
          collegeId: pubSite.collegeId,
          slug: pubSite.slug,
          name: pubSite.name,
          tagline: pubSite.tagline,
          primaryColor: pubSite.primaryColor,
          secondaryColor: pubSite.secondaryColor,
          templateId: pubSite.templateId,
          chairmanMessage: pubSite.chairmanMessage,
          principalMessage: pubSite.principalMessage,
          aboutText: pubSite.aboutText,
          visionText: pubSite.visionText,
          missionText: pubSite.missionText,
          enabledPages: pubSite.enabledPages.slice(0, 25),
          isPublished: true,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await setDoc(sentinelRef, {
      logId: 'seed_status',
      actorUid,
      action: 'one_time_demo_seed',
      targetId: 'platform',
      seeded: true,
      createdAt: serverTimestamp(),
    });
    return { status: 'seeded' };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'colleges');
  }
}

export async function registerCollegeInFirestore(
  summary: CollegeSummary,
  actorUid: string,
  authMode: AuthMode = 'real'
): Promise<void> {
  assertRealWriteMode(authMode);
  const collegePath = `colleges/${summary.collegeId}`;
  const normalizedSlug = slugifyCollegeName(summary.slug);
  if (normalizedSlug.length < 2) {
    throw new Error('Campus URL slug must contain at least 2 alphanumeric characters.');
  }

  try {
    await runTransaction(db, async (tx) => {
      const slugRef = doc(db, 'slugs', normalizedSlug);
      const slugSnap = await tx.get(slugRef);
      if (slugSnap.exists()) {
        throw new Error(`Slug "/campus/${normalizedSlug}" is already reserved.`);
      }

      const collegeRef = doc(db, 'colleges', summary.collegeId);
      const collegeSnap = await tx.get(collegeRef);
      if (collegeSnap.exists()) {
        throw new Error('This college ID is already registered.');
      }

      const logId = `reg_${Date.now()}`;
      const auditRef = doc(db, 'auditLogs', logId);

      tx.set(slugRef, {
        slug: normalizedSlug,
        collegeId: summary.collegeId,
        createdAt: serverTimestamp(),
      });

      // Always forced to 'pending' — self-activation is forbidden in security rules
      tx.set(collegeRef, {
        collegeId: summary.collegeId,
        name: summary.name.trim().slice(0, 140),
        slug: normalizedSlug,
        type: summary.type,
        location: summary.location.trim().slice(0, 140),
        officialEmail: summary.officialEmail.trim().slice(0, 200),
        affiliation: summary.affiliation.trim().slice(0, 160),
        status: 'pending',
        plan: summary.plan,
        primaryColor: /^#[0-9a-fA-F]{6}$/.test(summary.primaryColor) ? summary.primaryColor : '#7C3AED',
        templateId: summary.templateId,
        studentCount: 0,
        facultyCount: 0,
        departmentCount: summary.departmentCount,
        isDemo: false,
        createdByUid: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(auditRef, {
        logId,
        actorUid,
        action: `college_registered:${normalizedSlug}`,
        targetId: summary.collegeId,
        createdAt: serverTimestamp(),
      });

      const founderMemberRef = doc(db, 'colleges', summary.collegeId, 'members', actorUid);
      tx.set(founderMemberRef, {
        uid: actorUid,
        collegeId: summary.collegeId,
        role: 'admin',
        status: 'active',
        displayName: summary.name.trim().slice(0, 80) + ' Admin',
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (err instanceof Error && (err.message.includes('already reserved') || err.message.includes('already registered') || err.message.includes('slug'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, collegePath);
  }
}

export async function fetchPublishedSiteBySlug(slug: string): Promise<CollegeSiteConfig | null> {
  const cleanSlug = slugifyCollegeName(slug);
  if (cleanSlug.length < 2) return null;
  try {
    const slugSnap = await getDoc(doc(db, 'slugs', cleanSlug));
    if (!slugSnap.exists()) return null;
    const collegeId = String(slugSnap.data()?.collegeId || '');
    if (!collegeId) return null;
    const siteSnap = await getDoc(doc(db, 'colleges', collegeId, 'public_site', 'published'));
    if (!siteSnap.exists()) return null;
    const d = siteSnap.data();
    if (!d?.isPublished) return null;
    return {
      collegeId,
      slug: String(d.slug || cleanSlug),
      name: String(d.name || 'Campus'),
      tagline: String(d.tagline || ''),
      location: '',
      phone: '',
      email: '',
      affiliation: '',
      primaryColor: String(d.primaryColor || '#7C3AED'),
      secondaryColor: String(d.secondaryColor || '#2563EB'),
      templateId: (d.templateId || 'neon-modern') as CollegeSiteConfig['templateId'],
      logoInitials: String(d.name || 'CO').slice(0, 2).toUpperCase(),
      aboutText: String(d.aboutText || ''),
      visionText: String(d.visionText || ''),
      missionText: String(d.missionText || ''),
      chairmanName: 'Office of the Chairman',
      chairmanMessage: String(d.chairmanMessage || ''),
      principalName: 'Office of the Principal',
      principalMessage: String(d.principalMessage || ''),
      enabledPages: Array.isArray(d.enabledPages) ? d.enabledPages : ['home', 'about', 'departments', 'admissions', 'contact', 'login'],
      departments: Array.isArray(d.departments) ? d.departments : [],
      events: Array.isArray(d.events) ? d.events : [],
      showPoweredBy: d.showPoweredBy !== false,
      isPublished: true,
      updatedAt: String(d.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export async function syncAttendanceInFirestore(
  record: AttendanceRecord,
  markedByUid: string,
  authMode: AuthMode
): Promise<void> {
  assertRealWriteMode(authMode);
  const path = `colleges/${record.collegeId}/attendance/${record.recordId}`;
  try {
    await setDoc(doc(db, 'colleges', record.collegeId, 'attendance', record.recordId), {
      recordId: record.recordId,
      studentId: record.studentId,
      studentUid: record.studentUid,
      department: record.department,
      semester: record.semester ?? 1,
      section: record.section ?? 'A',
      classSession: record.classSession ?? 'Morning 1',
      subject: record.subject,
      date: record.date,
      status: record.status,
      markedByUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function approveCollegeInFirestore(
  collegeId: string,
  status: 'active' | 'rejected' | 'suspended',
  actorUid: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'colleges', collegeId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await addDoc(collection(db, 'auditLogs'), {
      logId: `app_${Date.now()}`,
      actorUid,
      action: `college_status_${status}`,
      targetId: collegeId,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `colleges/${collegeId}`);
  }
}

export async function publishSiteInFirestore(
  site: CollegeSiteConfig,
  authMode: AuthMode = 'real'
): Promise<void> {
  assertRealWriteMode(authMode);
  const path = `colleges/${site.collegeId}/public_site/published`;
  try {
    await setDoc(doc(db, 'colleges', site.collegeId, 'public_site', 'published'), {
      collegeId: site.collegeId,
      slug: site.slug,
      name: site.name.slice(0, 140),
      tagline: site.tagline.slice(0, 220),
      primaryColor: site.primaryColor,
      secondaryColor: site.secondaryColor,
      templateId: site.templateId,
      chairmanMessage: site.chairmanMessage.slice(0, 2000),
      principalMessage: site.principalMessage.slice(0, 2000),
      aboutText: site.aboutText.slice(0, 2500),
      visionText: site.visionText.slice(0, 1000),
      missionText: site.missionText.slice(0, 1000),
      enabledPages: site.enabledPages.slice(0, 25),
      showPoweredBy: site.showPoweredBy !== false,
      isPublished: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchVerifiedMemberRole(
  collegeId: string,
  uid: string
): Promise<PortalRole | null> {
  try {
    const snap = await getDoc(doc(db, 'colleges', collegeId, 'members', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return data?.status === 'active' ? (data.role as PortalRole) : null;
  } catch {
    return null;
  }
}

export async function fetchRealCollegesList(limitCount = 25): Promise<CollegeSummary[]> {
  try {
    const q = query(collection(db, 'colleges'), limit(limitCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        collegeId: d.id,
        name: String(data.name || 'Unnamed College'),
        slug: String(data.slug || d.id),
        type: String(data.type || 'Higher Education'),
        location: String(data.location || ''),
        officialEmail: String(data.officialEmail || ''),
        affiliation: String(data.affiliation || ''),
        status: (data.status || 'pending') as CollegeSummary['status'],
        plan: (data.plan || 'trial') as CollegeSummary['plan'],
        primaryColor: String(data.primaryColor || '#7C3AED'),
        templateId: (data.templateId || 'neon-modern') as CollegeSummary['templateId'],
        studentCount: Number(data.studentCount || 0),
        facultyCount: Number(data.facultyCount || 0),
        departmentCount: Number(data.departmentCount || 0),
        attendanceAvg: Number(data.attendanceAvg || 0),
        isDemo: Boolean(data.isDemo),
        createdByUid: String(data.createdByUid || ''),
        createdAt: String(data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString()),
        updatedAt: String(data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString()),
        modules: ['website', 'erp', 'attendance', 'exams', 'ai'],
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'colleges');
  }
}
