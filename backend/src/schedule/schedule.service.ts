import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role, Site } from '@prisma/client';
import { assertIsoDate } from '../common/dates';
import { ROLES_BY_SITE, assertRoleForSite } from '../common/roles';
import { PrismaService } from '../prisma/prisma.service';
import { fetchFeastDatesFromCalendar } from './google-calendar';

export const DEFAULT_SYNC_FROM = '2026-12-01';
export const DEFAULT_SYNC_TO = '2027-12-31';

type Assignee = { id: string; nickname: string; fullName: string } | null;
type SlotAssignees = [Assignee, Assignee];

@Injectable()
export class ScheduleService {
  constructor(private readonly prisma: PrismaService) {}

  async list(from?: string, to?: string) {
    if (from) assertIsoDate(from);
    if (to) assertIsoDate(to);
    const services = await this.prisma.service.findMany({
      where: {
        onSchedule: true,
        date: {
          gte: from,
          lte: to,
        },
      },
      include: {
        assignments: {
          include: { member: true },
          orderBy: { position: 'asc' },
        },
        links: true,
      },
      orderBy: { date: 'asc' },
    });
    return services.map((service) => this.present(service));
  }

  async addDate(date: string) {
    assertIsoDate(date);
    const service = await this.prisma.service.upsert({
      where: { date },
      create: { date, onSchedule: true },
      update: { onSchedule: true },
      include: {
        assignments: {
          include: { member: true },
          orderBy: { position: 'asc' },
        },
        links: true,
      },
    });
    return this.present(service);
  }

  async setSlot(
    date: string,
    site: Site,
    role: Role,
    memberId?: string | null,
    position: 1 | 2 = 1,
  ) {
    assertIsoDate(date);
    assertRoleForSite(site, role);
    if (position !== 1 && position !== 2) {
      throw new BadRequestException('Posisi nama harus 1 atau 2');
    }
    const service = await this.ensureScheduled(date);

    if (!memberId) {
      await this.prisma.assignment.deleteMany({
        where: { serviceId: service.id, site, role, position },
      });
      return this.one(date);
    }

    const member = await this.prisma.member.findUnique({
      where: { id: memberId },
    });
    if (!member || !member.active) {
      throw new BadRequestException('Anggota tidak ditemukan atau tidak aktif');
    }

    const duplicateInRole = await this.prisma.assignment.findFirst({
      where: {
        serviceId: service.id,
        site,
        role,
        memberId: member.id,
        NOT: { position },
      },
    });
    if (duplicateInRole) {
      throw new BadRequestException(
        'Anggota ini sudah dipilih pada kolom yang sama',
      );
    }

    await this.prisma.assignment.upsert({
      where: {
        serviceId_site_role_position: {
          serviceId: service.id,
          site,
          role,
          position,
        },
      },
      create: {
        serviceId: service.id,
        memberId: member.id,
        site,
        role,
        position,
      },
      update: { memberId: member.id },
    });
    await this.prisma.historicalDuty.deleteMany({
      where: { serviceId: service.id, memberId: member.id },
    });
    return this.one(date);
  }

  async setLink(date: string, site: Site, spotifyUrl: string) {
    assertIsoDate(date);
    const service = await this.ensureScheduled(date);
    await this.prisma.serviceLink.upsert({
      where: { serviceId_site: { serviceId: service.id, site } },
      create: { serviceId: service.id, site, spotifyUrl: spotifyUrl.trim() },
      update: { spotifyUrl: spotifyUrl.trim() },
    });
    return this.one(date);
  }

  async setLit(date: string, site: Site, enabled: boolean) {
    assertIsoDate(date);
    await this.prisma.service.upsert({
      where: { date },
      create: {
        date,
        onSchedule: true,
        litBarat: site === 'BARAT' ? enabled : false,
        litUtara: site === 'UTARA' ? enabled : false,
      },
      update: {
        onSchedule: true,
        ...(site === 'BARAT' ? { litBarat: enabled } : { litUtara: enabled }),
      },
    });
    return this.one(date);
  }

  async syncFromCalendar(
    from = DEFAULT_SYNC_FROM,
    to = DEFAULT_SYNC_TO,
  ) {
    assertIsoDate(from);
    assertIsoDate(to);
    if (from > to) {
      throw new BadRequestException('Rentang tanggal tidak valid');
    }

    const feastDates = await fetchFeastDatesFromCalendar(from, to);
    const feastSet = new Set(feastDates);

    const { added, removed } = await this.prisma.$transaction(
      async (tx) => {
        const existingInRange = await tx.service.findMany({
          where: { date: { gte: from, lte: to } },
          include: {
            _count: {
              select: {
                assignments: true,
                links: true,
                historicalDuties: true,
              },
            },
          },
        });
        const existingByDate = new Map(
          existingInRange.map((service) => [service.date, service]),
        );

        const toCreate: string[] = [];
        const toReactivateIds: string[] = [];
        const addedDates: string[] = [];

        for (const date of feastDates) {
          const current = existingByDate.get(date);
          if (!current) {
            toCreate.push(date);
            addedDates.push(date);
          } else if (!current.onSchedule) {
            toReactivateIds.push(current.id);
            addedDates.push(date);
          }
        }

        const toHideIds: string[] = [];
        const toDeleteIds: string[] = [];
        const removedDates: string[] = [];

        for (const service of existingInRange) {
          if (!service.onSchedule || feastSet.has(service.date)) continue;
          const hasData =
            service.litBarat ||
            service.litUtara ||
            service._count.assignments > 0 ||
            service._count.links > 0 ||
            service._count.historicalDuties > 0;
          if (hasData) {
            toHideIds.push(service.id);
          } else {
            toDeleteIds.push(service.id);
          }
          removedDates.push(service.date);
        }

        if (toCreate.length > 0) {
          await tx.service.createMany({
            data: toCreate.map((date) => ({ date, onSchedule: true })),
            skipDuplicates: true,
          });
        }
        if (toReactivateIds.length > 0) {
          await tx.service.updateMany({
            where: { id: { in: toReactivateIds } },
            data: { onSchedule: true },
          });
        }
        if (toHideIds.length > 0) {
          await tx.service.updateMany({
            where: { id: { in: toHideIds } },
            data: { onSchedule: false },
          });
        }
        if (toDeleteIds.length > 0) {
          await tx.service.deleteMany({
            where: { id: { in: toDeleteIds } },
          });
        }

        return { added: addedDates, removed: removedDates };
      },
      { timeout: 15000 },
    );

    const days = await this.list();
    return {
      from,
      to,
      added,
      removed,
      total: feastDates.length,
      days,
    };
  }

  private async ensureScheduled(date: string) {
    return this.prisma.service.upsert({
      where: { date },
      create: { date, onSchedule: true },
      update: { onSchedule: true },
    });
  }

  private async one(date: string) {
    const service = await this.prisma.service.findUnique({
      where: { date },
      include: {
        assignments: {
          include: { member: true },
          orderBy: { position: 'asc' },
        },
        links: true,
      },
    });
    if (!service) throw new NotFoundException('Jadwal tidak ditemukan');
    return this.present(service);
  }

  private present(service: {
    id: string;
    date: string;
    litBarat: boolean;
    litUtara: boolean;
    assignments: {
      site: Site;
      role: Role;
      position: number;
      member: { id: string; nickname: string; fullName: string };
    }[];
    links: { site: Site; spotifyUrl: string }[];
  }) {
    const slots: Record<Site, Record<string, SlotAssignees>> = {
      BARAT: {},
      UTARA: {},
    };
    for (const site of ['BARAT', 'UTARA'] as const) {
      for (const role of ROLES_BY_SITE[site]) {
        slots[site][role] = [null, null];
      }
    }
    const ordered = [...service.assignments].sort(
      (a, b) => a.position - b.position,
    );
    for (const assignment of ordered) {
      const pair = slots[assignment.site][assignment.role];
      if (!pair) continue;
      const idx = assignment.position === 2 ? 1 : 0;
      pair[idx] = {
        id: assignment.member.id,
        nickname: assignment.member.nickname,
        fullName: assignment.member.fullName,
      };
    }
    const links = { BARAT: '', UTARA: '' };
    for (const link of service.links) {
      links[link.site] = link.spotifyUrl;
    }
    return {
      id: service.id,
      date: service.date,
      lit: {
        BARAT: service.litBarat,
        UTARA: service.litUtara,
      },
      slots,
      links,
    };
  }
}
