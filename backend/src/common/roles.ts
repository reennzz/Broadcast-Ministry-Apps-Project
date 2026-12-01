import { BadRequestException } from '@nestjs/common';
import { Role, Site } from '@prisma/client';

export const ROLES_BY_SITE: Record<Site, readonly Role[]> = {
  BARAT: ['PIC', 'MOVING_CAM', 'RIGHT_CAM', 'CENTRE_CAM', 'SWITCHER'],
  UTARA: ['PIC', 'MOVING_CAM', 'WIDE_CAM', 'CENTRE_CAM', 'SWITCHER'],
};

export function assertRoleForSite(site: Site, role: Role) {
  if (!ROLES_BY_SITE[site].includes(role)) {
    throw new BadRequestException(
      `Peran ini tidak dipakai di lokasi ${site === 'BARAT' ? 'Barat' : 'Utara'}`,
    );
  }
}
