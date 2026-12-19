import { ForbiddenException } from '@nestjs/common';
import { Location, Site } from '@prisma/client';
import {
  AUTH_ROLES,
  allowedLocationsForAuthRole,
  assertCanAccessTickets,
  assertCanManageSite,
  canAccessTickets,
  canManageSiteForAuthRole,
} from './auth-roles';

describe('auth-roles permissions', () => {
  it('filters dashboard locations for PIC Barat and PIC Utara', () => {
    expect(allowedLocationsForAuthRole(AUTH_ROLES.PIC_BARAT)).toEqual([
      Location.BARAT,
      Location.BOTH,
    ]);
    expect(allowedLocationsForAuthRole(AUTH_ROLES.PIC_UTARA)).toEqual([
      Location.UTARA,
      Location.BOTH,
    ]);
    expect(allowedLocationsForAuthRole(AUTH_ROLES.ADMIN)).toBeNull();
    expect(allowedLocationsForAuthRole(undefined)).toBeNull();
  });

  it('restricts schedule site management by role', () => {
    expect(canManageSiteForAuthRole(AUTH_ROLES.ADMIN, Site.BARAT)).toBe(true);
    expect(canManageSiteForAuthRole(AUTH_ROLES.ADMIN, Site.UTARA)).toBe(true);

    expect(canManageSiteForAuthRole(AUTH_ROLES.PIC_BARAT, Site.BARAT)).toBe(
      true,
    );
    expect(canManageSiteForAuthRole(AUTH_ROLES.PIC_BARAT, Site.UTARA)).toBe(
      false,
    );

    expect(canManageSiteForAuthRole(AUTH_ROLES.PIC_UTARA, Site.UTARA)).toBe(
      true,
    );
    expect(canManageSiteForAuthRole(AUTH_ROLES.PIC_UTARA, Site.BARAT)).toBe(
      false,
    );

    expect(() =>
      assertCanManageSite(AUTH_ROLES.PIC_BARAT, Site.UTARA),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertCanManageSite(AUTH_ROLES.PIC_UTARA, Site.BARAT),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertCanManageSite(AUTH_ROLES.PIC_BARAT, Site.BARAT),
    ).not.toThrow();
    expect(() =>
      assertCanManageSite(AUTH_ROLES.PIC_UTARA, Site.UTARA),
    ).not.toThrow();
  });

  it('allows only ADMIN and PIC roles to access tickets', () => {
    expect(canAccessTickets(AUTH_ROLES.ADMIN)).toBe(true);
    expect(canAccessTickets(AUTH_ROLES.PIC_BARAT)).toBe(true);
    expect(canAccessTickets(AUTH_ROLES.PIC_UTARA)).toBe(true);
    expect(canAccessTickets(undefined)).toBe(false);
    expect(canAccessTickets('GUEST')).toBe(false);

    expect(() => assertCanAccessTickets(AUTH_ROLES.ADMIN)).not.toThrow();
    expect(() => assertCanAccessTickets(AUTH_ROLES.PIC_BARAT)).not.toThrow();
    expect(() => assertCanAccessTickets(AUTH_ROLES.PIC_UTARA)).not.toThrow();
    expect(() => assertCanAccessTickets(undefined)).toThrow(ForbiddenException);
    expect(() => assertCanAccessTickets('GUEST')).toThrow(ForbiddenException);
  });
});
