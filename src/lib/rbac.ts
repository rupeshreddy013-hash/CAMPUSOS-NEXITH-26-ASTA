import { PortalRole } from '../types/campus';

export type CrudAction =
  | 'create'
  | 'view'
  | 'edit'
  | 'approve'
  | 'reject'
  | 'archive'
  | 'restore'
  | 'deactivate'
  | 'export'
  | 'manage_principal';

export type PortalModuleKey =
  | 'dashboard'
  | 'students'
  | 'faculty'
  | 'academics'
  | 'attendance'
  | 'examinations'
  | 'finance'
  | 'library'
  | 'hostel'
  | 'transport'
  | 'placements'
  | 'alumni'
  | 'grievances'
  | 'analytics'
  | 'intelligence'
  | 'approvals'
  | 'privacy'
  | 'settings'
  | 'notices'
  | 'principal_accounts';

/** Historical records must NEVER be permanently deleted — soft archive only. */
export const IMMUTABLE_HISTORY_MODULES: PortalModuleKey[] = [
  'attendance',
  'examinations',
  'finance',
  'approvals',
  'privacy',
];

type PermissionMap = Partial<Record<PortalModuleKey, CrudAction[]>>;

const PRINCIPAL_PERMISSIONS: PermissionMap = {
  dashboard: ['view', 'export'],
  students: ['view', 'create', 'edit', 'archive', 'restore', 'export'],
  faculty: ['view', 'create', 'edit', 'archive', 'restore', 'deactivate', 'export'],
  academics: ['view', 'edit', 'approve', 'reject', 'archive', 'export'],
  attendance: ['view', 'approve', 'reject', 'export'],
  examinations: ['view', 'approve', 'reject', 'export'],
  finance: ['view', 'approve', 'reject', 'export'],
  library: ['view', 'approve', 'reject', 'export'],
  hostel: ['view', 'approve', 'reject', 'export'],
  transport: ['view', 'approve', 'reject', 'export'],
  placements: ['view', 'approve', 'reject', 'export'],
  alumni: ['view', 'create', 'edit', 'archive', 'restore', 'export'],
  grievances: ['view', 'edit', 'approve', 'reject', 'archive', 'export'],
  analytics: ['view', 'export'],
  intelligence: ['view', 'export'],
  approvals: ['view', 'approve', 'reject', 'export'],
  privacy: ['view', 'approve', 'reject', 'export'],
  settings: ['view', 'edit'],
  notices: ['view', 'create', 'edit', 'archive', 'restore'],
  principal_accounts: ['view'], // Principals CANNOT elevate or replace principal accounts
};

const MANAGEMENT_PERMISSIONS: PermissionMap = {
  ...PRINCIPAL_PERMISSIONS,
  principal_accounts: ['view', 'create', 'edit', 'deactivate', 'restore', 'manage_principal'],
  finance: ['view', 'create', 'edit', 'approve', 'reject', 'export'],
  settings: ['view', 'edit', 'approve'],
};

const ADMIN_PERMISSIONS: PermissionMap = {
  dashboard: ['view', 'export'],
  students: ['view', 'create', 'edit', 'archive', 'restore', 'deactivate', 'export'],
  faculty: ['view', 'create', 'edit', 'archive', 'restore', 'deactivate', 'export'],
  academics: ['view', 'create', 'edit', 'archive', 'restore', 'export'],
  attendance: ['view', 'edit', 'export'],
  examinations: ['view', 'edit', 'export'],
  finance: ['view', 'create', 'edit', 'export'],
  library: ['view', 'create', 'edit', 'archive', 'restore', 'export'],
  hostel: ['view', 'create', 'edit', 'archive', 'restore', 'export'],
  transport: ['view', 'create', 'edit', 'archive', 'restore', 'export'],
  placements: ['view', 'create', 'edit', 'archive', 'restore', 'export'],
  alumni: ['view', 'create', 'edit', 'archive', 'restore', 'export'],
  grievances: ['view', 'edit', 'export'],
  analytics: ['view', 'export'],
  intelligence: ['view', 'export'],
  approvals: ['view', 'export'],
  privacy: ['view', 'approve', 'reject', 'export'],
  settings: ['view', 'edit'],
  notices: ['view', 'create', 'edit', 'archive', 'restore'],
  principal_accounts: ['view'],
};

const HOD_PERMISSIONS: PermissionMap = {
  dashboard: ['view'],
  students: ['view', 'edit', 'export'],
  faculty: ['view', 'edit', 'export'],
  academics: ['view', 'create', 'edit', 'export'],
  attendance: ['view', 'edit', 'export'],
  examinations: ['view', 'edit', 'export'],
  grievances: ['view', 'edit'],
  intelligence: ['view'],
  approvals: ['view', 'approve', 'reject'],
  notices: ['view', 'create'],
};

const FACULTY_PERMISSIONS: PermissionMap = {
  dashboard: ['view'],
  students: ['view'],
  academics: ['view'],
  attendance: ['view', 'create', 'edit'],
  examinations: ['view', 'create', 'edit'],
  grievances: ['create', 'view'],
  notices: ['view', 'create'],
};

const STUDENT_PERMISSIONS: PermissionMap = {
  dashboard: ['view'],
  attendance: ['view'],
  examinations: ['view'],
  library: ['view'],
  hostel: ['view'],
  transport: ['view'],
  placements: ['view'],
  grievances: ['create', 'view'],
  notices: ['view'],
};

export const ROLE_PERMISSION_MATRIX: Partial<Record<PortalRole, PermissionMap>> = {
  principal: PRINCIPAL_PERMISSIONS,
  management: MANAGEMENT_PERMISSIONS,
  admin: ADMIN_PERMISSIONS,
  hod: HOD_PERMISSIONS,
  faculty: FACULTY_PERMISSIONS,
  student: STUDENT_PERMISSIONS,
  parent: { dashboard: ['view'], attendance: ['view'], examinations: ['view'], notices: ['view'] },
  accountant: { dashboard: ['view'], finance: ['view', 'create', 'edit', 'export'] },
  librarian: { dashboard: ['view'], library: ['view', 'create', 'edit', 'archive', 'restore', 'export'] },
  hostel_warden: { dashboard: ['view'], hostel: ['view', 'create', 'edit', 'archive', 'restore', 'export'] },
  transport_manager: { dashboard: ['view'], transport: ['view', 'create', 'edit', 'archive', 'restore', 'export'] },
  placement_officer: { dashboard: ['view'], placements: ['view', 'create', 'edit', 'archive', 'restore', 'export'] },
  exam_controller: { dashboard: ['view'], examinations: ['view', 'create', 'edit', 'approve', 'export'] },
  staff: { dashboard: ['view'], grievances: ['view', 'edit'], notices: ['view'] },
  alumni: { dashboard: ['view'], alumni: ['view', 'edit'], notices: ['view'] },
  vice_principal: {
    dashboard: ['view', 'export'],
    students: ['view', 'edit', 'export'],
    faculty: ['view', 'edit', 'export'],
    academics: ['view', 'edit', 'approve', 'export'],
    attendance: ['view', 'approve', 'export'],
    examinations: ['view', 'approve', 'export'],
    grievances: ['view', 'edit'],
    analytics: ['view', 'export'],
    intelligence: ['view', 'export'],
    approvals: ['view', 'approve', 'reject'],
    notices: ['view', 'create', 'edit'],
  },
  admission_officer: {
    dashboard: ['view', 'export'],
    students: ['view', 'create', 'edit', 'export'],
    analytics: ['view'],
    notices: ['view', 'create'],
  },
  hr_manager: {
    dashboard: ['view', 'export'],
    faculty: ['view', 'create', 'edit', 'deactivate', 'export'],
    approvals: ['view', 'approve', 'reject'],
    notices: ['view', 'create'],
    analytics: ['view'],
  },
};

export function canPerform(
  role: PortalRole,
  moduleKey: PortalModuleKey,
  action: CrudAction
): boolean {
  const perms = ROLE_PERMISSION_MATRIX[role]?.[moduleKey];
  if (!perms) return false;
  return perms.includes(action);
}

export function getAllowedActions(role: PortalRole, moduleKey: PortalModuleKey): CrudAction[] {
  return ROLE_PERMISSION_MATRIX[role]?.[moduleKey] || [];
}

export const PERMISSION_MATRIX_ROWS: { module: PortalModuleKey; label: string }[] = [
  { module: 'students', label: 'Student Records' },
  { module: 'faculty', label: 'Faculty & Workload' },
  { module: 'academics', label: 'Academic Config' },
  { module: 'attendance', label: 'Attendance & Corrections' },
  { module: 'examinations', label: 'Exams & Results' },
  { module: 'finance', label: 'Finance & Budgets' },
  { module: 'library', label: 'Library Catalog' },
  { module: 'hostel', label: 'Hostel & Mess' },
  { module: 'transport', label: 'Fleet & Routes' },
  { module: 'placements', label: 'Placement Drives' },
  { module: 'alumni', label: 'Alumni Directory' },
  { module: 'grievances', label: 'Grievances' },
  { module: 'approvals', label: 'Approval Inbox' },
  { module: 'privacy', label: 'Privacy & Support Access' },
  { module: 'principal_accounts', label: 'Principal Appointments' },
];
