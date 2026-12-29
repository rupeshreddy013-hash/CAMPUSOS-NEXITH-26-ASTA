import { AppTopRoute, PortalRole, PORTAL_ROLES } from '../types/campus';

/** All 15 institutional roles (strictly excludes Platform Super Admin). */
export const INSTITUTIONAL_ROLES: PortalRole[] = PORTAL_ROLES.map((r) => r.id);

export function isInstitutionalRole(value: string | undefined | null): value is PortalRole {
  if (!value) return false;
  return INSTITUTIONAL_ROLES.includes(value as PortalRole);
}

export interface ParsedRoute {
  route: AppTopRoute;
  slug?: string;
  loginRole?: PortalRole | null;
  portalRole?: PortalRole;
}

export function parseAppPathname(pathname: string): ParsedRoute | null {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/platform/admin/login') {
    return { route: 'platform_admin_login' };
  }
  if (clean === '/platform/admin') {
    return { route: 'super_admin' };
  }
  if (clean === '/demo' || clean === '/guided-demo') {
    return { route: 'guided_demo' };
  }
  if (clean === '/wizard' || clean === '/get-started') {
    return { route: 'wizard' };
  }

  // /campus/{slug}/login/{role}
  const roleLoginMatch = clean.match(/^\/campus\/([a-z0-9-]+)\/login\/([a-z_]+)$/i);
  if (roleLoginMatch) {
    const slug = roleLoginMatch[1].toLowerCase();
    const candidateRole = roleLoginMatch[2].toLowerCase();
    if (isInstitutionalRole(candidateRole)) {
      return { route: 'college_login', slug, loginRole: candidateRole };
    }
    return { route: 'college_login', slug, loginRole: null };
  }

  // /campus/{slug}/login
  const collegeLoginMatch = clean.match(/^\/campus\/([a-z0-9-]+)\/login$/i);
  if (collegeLoginMatch) {
    return { route: 'college_login', slug: collegeLoginMatch[1].toLowerCase(), loginRole: null };
  }

  // /campus/{slug}/portal/{role}
  const portalMatch = clean.match(/^\/campus\/([a-z0-9-]+)\/portal\/([a-z_]+)$/i);
  if (portalMatch) {
    const slug = portalMatch[1].toLowerCase();
    const candidateRole = portalMatch[2].toLowerCase();
    if (isInstitutionalRole(candidateRole)) {
      return { route: 'portal', slug, portalRole: candidateRole };
    }
    return { route: 'college_login', slug, loginRole: null };
  }

  // /campus/{slug}
  const siteMatch = clean.match(/^\/campus\/([a-z0-9-]+)$/i);
  if (siteMatch) {
    return { route: 'college_site', slug: siteMatch[1].toLowerCase() };
  }

  return null;
}

export function buildCollegeSitePath(slug: string): string {
  return `/campus/${encodeURIComponent(slug.toLowerCase())}`;
}

export function buildCollegeLoginPath(slug: string, role?: PortalRole | null): string {
  const base = `/campus/${encodeURIComponent(slug.toLowerCase())}/login`;
  if (role && isInstitutionalRole(role)) {
    return `${base}/${role}`;
  }
  return base;
}

export function buildCollegePortalPath(slug: string, role: PortalRole): string {
  return `/campus/${encodeURIComponent(slug.toLowerCase())}/portal/${role}`;
}

export const PLATFORM_ADMIN_LOGIN_PATH = '/platform/admin/login';
export const PLATFORM_ADMIN_PATH = '/platform/admin';
