import { doc, getDoc } from 'firebase/firestore';
import { InvitationRecord, PortalRole } from '../types/campus';
import { db, SUPER_ADMIN_EMAIL } from './firebase';

/**
 * Authorized institutional principal email directory.
 * SECURITY: No passwords are ever stored in source code.
 * Authentication MUST succeed through Firebase Authentication first;
 * this map only validates which college & role an authenticated email belongs to.
 */
export interface AuthorizedAccountAssignment {
  email: string;
  collegeId: string;
  slug: string;
  role: PortalRole;
  displayName: string;
}

export const AUTHORIZED_INSTITUTIONAL_ASSIGNMENTS: AuthorizedAccountAssignment[] = [
  // Sree Rama Engineering College (srec)
  { email: 'rupeshreddy0100@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'principal', displayName: 'Dr. M. Rami Reddy · Principal' },
  { email: '264ca39lo6@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'student', displayName: 'Student · 264CA39LO6' },
  { email: 'srec.admin@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'admin', displayName: 'SREC College Admin' },
  { email: 'srec.hod.cse@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'hod', displayName: 'Dr. Srinivas Rao · HOD CSE' },
  { email: 'srec.faculty@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'faculty', displayName: 'Dr. Kavitha Nair · Faculty' },
  { email: 'srec.parent@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'parent', displayName: 'Ramesh Kumar · Parent' },
  { email: 'srec.exams@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'exam_controller', displayName: 'Dr. Venkat Reddy · Exam Cell' },
  { email: 'srec.accounts@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'accountant', displayName: 'Priya Sharma · Accounts' },
  { email: 'srec.library@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'librarian', displayName: 'Lakshmi Devi · Librarian' },
  { email: 'srec.hostel@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'hostel_warden', displayName: 'Anitha Rao · Hostel Warden' },
  { email: 'srec.transport@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'transport_manager', displayName: 'Suresh Babu · Transport' },
  { email: 'srec.placements@gmail.com', collegeId: 'srec-demo', slug: 'srec', role: 'placement_officer', displayName: 'Harish Varma · Placements' },

  // Deccan Institute of Technology (deccan)
  { email: 'ruprupee5@gmail.com', collegeId: 'deccan-demo', slug: 'deccan', role: 'principal', displayName: 'Dr. Kavitha Rao · Principal' },
  { email: 'deccan.admin@gmail.com', collegeId: 'deccan-demo', slug: 'deccan', role: 'admin', displayName: 'Deccan Administrator' },
  { email: 'deccan.hod@gmail.com', collegeId: 'deccan-demo', slug: 'deccan', role: 'hod', displayName: 'Dr. Vikram Desai · HOD' },
  { email: 'deccan.faculty@gmail.com', collegeId: 'deccan-demo', slug: 'deccan', role: 'faculty', displayName: 'Dr. Arjun Menon · Faculty' },
  { email: 'deccan.student@gmail.com', collegeId: 'deccan-demo', slug: 'deccan', role: 'student', displayName: 'Rohan Sharma · Student' },
  { email: 'deccan.parent@gmail.com', collegeId: 'deccan-demo', slug: 'deccan', role: 'parent', displayName: 'Mahesh Sharma · Parent' },
  { email: 'deccan.exams@gmail.com', collegeId: 'deccan-demo', slug: 'deccan', role: 'exam_controller', displayName: 'Dr. Neha Kulkarni · Exam Cell' },
  { email: 'deccan.accounts@gmail.com', collegeId: 'deccan-demo', slug: 'deccan', role: 'accountant', displayName: 'Deepak Joshi · Accounts' },

  // Kaveri School of Management (kaveri)
  { email: 'kaveri.principal@gmail.com', collegeId: 'kaveri-demo', slug: 'kaveri', role: 'principal', displayName: 'Prof. M. Srinivasan · Principal' },
  { email: 'kaveri.admin@gmail.com', collegeId: 'kaveri-demo', slug: 'kaveri', role: 'admin', displayName: 'Kaveri Administrator' },
  { email: 'kaveri.hod@gmail.com', collegeId: 'kaveri-demo', slug: 'kaveri', role: 'hod', displayName: 'Prof. Meera Iyer · HOD MBA' },
  { email: 'kaveri.faculty@gmail.com', collegeId: 'kaveri-demo', slug: 'kaveri', role: 'faculty', displayName: 'Dr. Karthik Shetty · Faculty' },
  { email: 'kaveri.student@gmail.com', collegeId: 'kaveri-demo', slug: 'kaveri', role: 'student', displayName: 'Ananya Patel · Student' },
  { email: 'kaveri.parent@gmail.com', collegeId: 'kaveri-demo', slug: 'kaveri', role: 'parent', displayName: 'Nitin Patel · Parent' },
  { email: 'kaveri.placements@gmail.com', collegeId: 'kaveri-demo', slug: 'kaveri', role: 'placement_officer', displayName: 'Shreya Gupta · Placements' },
  { email: 'kaveri.accounts@gmail.com', collegeId: 'kaveri-demo', slug: 'kaveri', role: 'accountant', displayName: 'Sandeep Varma · Accounts' },

  // Nalanda Horizon College (nalanda-horizon)
  { email: 'nalanda.principal@gmail.com', collegeId: 'nalanda-pending', slug: 'nalanda-horizon', role: 'principal', displayName: 'Dr. Padma Narayan · Principal' },
  { email: 'nalanda.admin@gmail.com', collegeId: 'nalanda-pending', slug: 'nalanda-horizon', role: 'admin', displayName: 'Nalanda Registrar' },
  { email: 'nalanda.hod@gmail.com', collegeId: 'nalanda-pending', slug: 'nalanda-horizon', role: 'hod', displayName: 'Dr. Rajeshwar Bhat · HOD' },
  { email: 'nalanda.faculty@gmail.com', collegeId: 'nalanda-pending', slug: 'nalanda-horizon', role: 'faculty', displayName: 'Prof. Divya Krishnan · Faculty' },
  { email: 'nalanda.student@gmail.com', collegeId: 'nalanda-pending', slug: 'nalanda-horizon', role: 'student', displayName: 'Aditya Gowda · Student' },
  { email: 'nalanda.parent@gmail.com', collegeId: 'nalanda-pending', slug: 'nalanda-horizon', role: 'parent', displayName: 'Prakash Gowda · Parent' },
];

export function getAssignmentsByCollegeSlug(slug: string): AuthorizedAccountAssignment[] {
  const normalized = slug.trim().toLowerCase();
  return AUTHORIZED_INSTITUTIONAL_ASSIGNMENTS.filter((item) => item.slug === normalized);
}

export function findAuthorizedAssignmentByEmail(
  email: string | null | undefined
): AuthorizedAccountAssignment | null {
  if (!email) return null;
  const normalized = email.trim().toLowerCase();
  return (
    AUTHORIZED_INSTITUTIONAL_ASSIGNMENTS.find((item) => item.email === normalized) || null
  );
}

export function isAuthorizedSuperAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
}

export interface MembershipVerificationResult {
  allowed: boolean;
  role?: PortalRole;
  collegeId?: string;
  slug?: string;
  displayName?: string;
  source?: 'firestore-member' | 'authorized-directory' | 'invitation';
  errorCode?: 'not_member' | 'tenant_mismatch' | 'role_mismatch' | 'inactive' | 'unverified';
  errorMessage?: string;
  suggestedSlug?: string;
  suggestedRole?: PortalRole;
}

/**
 * Verify an authenticated user's actual tenant membership & role.
 * Selecting a login URL NEVER grants permissions on its own.
 */
export async function verifyInstitutionalMembership(params: {
  uid: string;
  email: string;
  targetCollegeId: string;
  targetSlug: string;
  requestedRole: PortalRole | null;
  invitations: InvitationRecord[];
}): Promise<MembershipVerificationResult> {
  const cleanEmail = params.email.trim().toLowerCase();

  // 1. Check authoritative Firestore membership record first (production tenants)
  try {
    const memberSnap = await getDoc(
      doc(db, 'colleges', params.targetCollegeId, 'members', params.uid)
    );
    if (memberSnap.exists()) {
      const data = memberSnap.data();
      const status = String(data?.status || 'active');
      const role = String(data?.role || '') as PortalRole;
      if (status !== 'active') {
        return {
          allowed: false,
          errorCode: 'inactive',
          errorMessage: 'Your membership for this institution is inactive or suspended.',
        };
      }
      if (params.requestedRole && role !== params.requestedRole) {
        return {
          allowed: false,
          errorCode: 'role_mismatch',
          errorMessage: `Your verified account holds the "${role.replace('_', ' ')}" role, not "${params.requestedRole.replace('_', ' ')}".`,
          suggestedSlug: params.targetSlug,
          suggestedRole: role,
        };
      }
      return {
        allowed: true,
        role,
        collegeId: params.targetCollegeId,
        slug: params.targetSlug,
        displayName: String(data?.displayName || cleanEmail.split('@')[0]),
        source: 'firestore-member',
      };
    }
  } catch {
    // Fall through cleanly if Firestore rules deny or document is not yet provisioned
  }

  // 2. Check authorized institutional principal directory (no passwords stored here)
  const assignment = findAuthorizedAssignmentByEmail(cleanEmail);
  if (assignment) {
    if (
      assignment.collegeId !== params.targetCollegeId &&
      assignment.slug !== params.targetSlug.toLowerCase()
    ) {
      return {
        allowed: false,
        errorCode: 'tenant_mismatch',
        errorMessage: `This account is authorized for /campus/${assignment.slug}, not /campus/${params.targetSlug}.`,
        suggestedSlug: assignment.slug,
        suggestedRole: assignment.role,
      };
    }
    if (params.requestedRole && assignment.role !== params.requestedRole) {
      return {
        allowed: false,
        errorCode: 'role_mismatch',
        errorMessage: `This account is authorized as "${assignment.role.replace('_', ' ')}", not "${params.requestedRole.replace('_', ' ')}".`,
        suggestedSlug: assignment.slug,
        suggestedRole: assignment.role,
      };
    }
    return {
      allowed: true,
      role: assignment.role,
      collegeId: assignment.collegeId,
      slug: assignment.slug,
      displayName: assignment.displayName,
      source: 'authorized-directory',
    };
  }

  // 3. Check accepted invitations for this specific college & email
  const invite = params.invitations.find(
    (inv) =>
      inv.email.trim().toLowerCase() === cleanEmail &&
      inv.collegeId === params.targetCollegeId &&
      inv.status === 'accepted'
  );
  if (invite) {
    if (params.requestedRole && invite.role !== params.requestedRole) {
      return {
        allowed: false,
        errorCode: 'role_mismatch',
        errorMessage: `Your accepted invitation grants "${invite.role.replace('_', ' ')}", not "${params.requestedRole.replace('_', ' ')}".`,
        suggestedSlug: params.targetSlug,
        suggestedRole: invite.role,
      };
    }
    return {
      allowed: true,
      role: invite.role,
      collegeId: invite.collegeId,
      slug: params.targetSlug,
      displayName: cleanEmail.split('@')[0],
      source: 'invitation',
    };
  }

  // Default deny: selecting a login portal never assigns privileges
  return {
    allowed: false,
    errorCode: 'not_member',
    errorMessage:
      'Access denied. No active institutional membership or accepted invitation was found for this email at this college.',
  };
}
