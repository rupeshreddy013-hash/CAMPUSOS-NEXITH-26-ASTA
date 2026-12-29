import { CampusStateData } from '../types/campus';
import { auth } from './firebase';

export interface PortalOpsData<
  TBook = unknown,
  TRoom = unknown,
  TDrive = unknown,
  TAssignment = unknown,
  TLeave = unknown,
  TCert = unknown,
  TReceipt = unknown,
> {
  books: TBook[];
  rooms: TRoom[];
  drives: TDrive[];
  appliedDriveIds: string[];
  assignments: TAssignment[];
  leaves: TLeave[];
  certs: TCert[];
  receipts: TReceipt[];
  mentoredAlumni: string[];
  revaluations: { id: string; subjectCode: string; requestedOn: string; status: string }[];
}

export interface DbHealthSummary {
  ok: boolean;
  engine: string;
  initialized: boolean;
  collegeCount: number;
  studentCount: number;
  facultyCount: number;
  attendanceCount: number;
  noticeCount: number;
  admissionCount: number;
  grievanceCount: number;
  portalOpsColleges: number;
  lastSavedAt: string | null;
  authEnforced?: boolean;
}

const PORTAL_OPS_CACHE_PREFIX = 'campusos_portal_ops_v1_';
const KNOWN_DEMO_TENANTS = new Set([
  'srec-demo',
  'deccan-demo',
  'kaveri-demo',
  'nalanda-pending',
]);

async function buildAuthHeaders(collegeId?: string): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (auth.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
        return headers;
      }
    } catch {
      // Fallback only for explicit demo tenants below
    }
  }
  if (collegeId && KNOWN_DEMO_TENANTS.has(collegeId)) {
    headers['x-campusos-sandbox'] = '1';
  }
  return headers;
}

export async function fetchDbHealth(): Promise<DbHealthSummary | null> {
  try {
    const resp = await fetch('/api/db/health');
    if (!resp.ok) return null;
    return (await resp.json()) as DbHealthSummary;
  } catch {
    return null;
  }
}

export async function fetchBackendState(): Promise<{
  initialized: boolean;
  scope?: 'admin' | 'public';
  state: CampusStateData | null;
  lastSavedAt: string | null;
} | null> {
  try {
    const headers = await buildAuthHeaders();
    const resp = await fetch('/api/db/state', { headers });
    if (!resp.ok) return null;
    return (await resp.json()) as {
      initialized: boolean;
      scope?: 'admin' | 'public';
      state: CampusStateData | null;
      lastSavedAt: string | null;
    };
  } catch {
    return null;
  }
}

export async function saveBackendState(state: CampusStateData): Promise<boolean> {
  // Only verified signed-in sessions may push global state snapshots to the backend DB.
  // Sandbox demo edits persist safely in browser localStorage without unauthenticated writes.
  if (!auth.currentUser) return false;
  try {
    const headers = await buildAuthHeaders();
    if (!headers.Authorization) return false;
    const resp = await fetch('/api/db/state', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({ state }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export function readCachedPortalOps<T>(collegeId: string): T | null {
  try {
    const raw = localStorage.getItem(PORTAL_OPS_CACHE_PREFIX + collegeId);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeCachedPortalOps<T>(collegeId: string, ops: T): void {
  try {
    localStorage.setItem(PORTAL_OPS_CACHE_PREFIX + collegeId, JSON.stringify(ops));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchPortalOps<T>(collegeId: string): Promise<{
  initialized: boolean;
  ops: T | null;
} | null> {
  try {
    const headers = await buildAuthHeaders(collegeId);
    if (!headers.Authorization && !headers['x-campusos-sandbox']) {
      return null;
    }
    const resp = await fetch(`/api/db/portal-ops/${encodeURIComponent(collegeId)}`, { headers });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { initialized: boolean; ops: T | null };
    if (data.initialized && data.ops) {
      writeCachedPortalOps(collegeId, data.ops);
    }
    return data;
  } catch {
    return null;
  }
}

export async function savePortalOps<T>(collegeId: string, ops: T): Promise<boolean> {
  writeCachedPortalOps(collegeId, ops);
  try {
    const headers = await buildAuthHeaders(collegeId);
    if (!headers.Authorization && !headers['x-campusos-sandbox']) {
      return false;
    }
    const resp = await fetch(`/api/db/portal-ops/${encodeURIComponent(collegeId)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({ ops }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}
