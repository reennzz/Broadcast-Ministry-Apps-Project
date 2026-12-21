import { ForbiddenException } from '@nestjs/common';
import { Location, Site } from '@prisma/client';

export const AUTH_ROLES = {
  ADMIN: 'ADMIN',
  PIC_BARAT: 'PIC Barat',
  PIC_UTARA: 'PIC Utara',
} as const;

export const MAINTENANCE_ALLOWED_USERNAMES = ['admin', 'darren'] as const;

export type AuthRole = (typeof AUTH_ROLES)[keyof typeof AUTH_ROLES];

/**
 * Returns whether the given username is allowed to toggle maintenance mode
 * and bypass the maintenance lock.
 */
export function canManageMaintenance(username?: string | null): boolean {
  if (!username) return false;
  return MAINTENANCE_ALLOWED_USERNAMES.includes(
    username.trim().toLowerCase() as (typeof MAINTENANCE_ALLOWED_USERNAMES)[number],
  );
}

/**
 * Returns the member locations visible on the dashboard for the given auth role,
 * or `null` when all locations should be shown.
 */
export function allowedLocationsForAuthRole(role?: string): Location[] | null {
  if (role === AUTH_ROLES.PIC_BARAT) return [Location.BARAT, Location.BOTH];
  if (role === AUTH_ROLES.PIC_UTARA) return [Location.UTARA, Location.BOTH];
  return null;
}

/**
 * Returns whether the given auth role is allowed to manage schedule assignments for `site`.
 */
export function canManageSiteForAuthRole(
  role: string | undefined,
  site: Site,
): boolean {
  if (role === AUTH_ROLES.ADMIN) return true;
  if (role === AUTH_ROLES.PIC_BARAT) return site === Site.BARAT;
  if (role === AUTH_ROLES.PIC_UTARA) return site === Site.UTARA;
  return false;
}

/**
 * Throws ForbiddenException if the given auth role cannot manage schedule slots for `site`.
 */
export function assertCanManageSite(role: string | undefined, site: Site) {
  if (!canManageSiteForAuthRole(role, site)) {
    const siteLabel = site === Site.BARAT ? 'Barat' : 'Utara';
    throw new ForbiddenException(
      `Peran ${role ?? 'ini'} hanya dapat mengatur jadwal lokasi ${site === Site.BARAT ? 'Utara' : 'Barat'} dan tidak dapat mengubah lokasi ${siteLabel}`,
    );
  }
}

export const TICKET_ALLOWED_ROLES: readonly string[] = [
  AUTH_ROLES.ADMIN,
  AUTH_ROLES.PIC_BARAT,
  AUTH_ROLES.PIC_UTARA,
];

/**
 * Returns whether the given auth role is allowed to access the Ticket feature.
 */
export function canAccessTickets(role?: string): boolean {
  if (!role) return false;
  return TICKET_ALLOWED_ROLES.includes(role);
}

/**
 * Returns the ticket site accessible by the given auth role,
 * or `null` when all sites are accessible (e.g. ADMIN).
 */
export function allowedTicketSiteForAuthRole(role?: string): Site | null {
  if (role === AUTH_ROLES.PIC_BARAT) return Site.BARAT;
  if (role === AUTH_ROLES.PIC_UTARA) return Site.UTARA;
  return null;
}

/**
 * Throws ForbiddenException if the given auth role cannot access tickets for `site`.
 */
export function assertCanAccessTicketSite(
  role: string | undefined,
  site: Site,
) {
  const allowedSite = allowedTicketSiteForAuthRole(role);
  if (allowedSite && allowedSite !== site) {
    const allowedLabel = allowedSite === Site.BARAT ? 'Barat' : 'Utara';
    const siteLabel = site === Site.BARAT ? 'Barat' : 'Utara';
    throw new ForbiddenException(
      `Peran ${role ?? 'ini'} hanya dapat mengakses ticket lokasi ${allowedLabel} dan tidak dapat mengakses lokasi ${siteLabel}`,
    );
  }
}

/**
 * Throws ForbiddenException if the given auth role cannot access the Ticket feature.
 */
export function assertCanAccessTickets(role?: string) {
  if (!canAccessTickets(role)) {
    throw new ForbiddenException(
      'Hanya Admin dan PIC yang dapat mengakses menu Ticket',
    );
  }
}
