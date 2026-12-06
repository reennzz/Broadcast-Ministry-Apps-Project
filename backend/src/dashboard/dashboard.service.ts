import { BadRequestException, Injectable } from '@nestjs/common';
import { Site } from '@prisma/client';
import { allowedLocationsForAuthRole } from '../common/auth-roles';
import { monthPrefix, yearPrefix } from '../common/dates';
import { DatedDuty, dutyCountsForMembers } from '../common/duty-counts';
import { PrismaService } from '../prisma/prisma.service';
import { fetchSpreadsheetData, norm } from './google-sheets';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(year: number, month: number, role?: string) {
    const prefix = yearPrefix(year);
    const monthKey = monthPrefix(year, month);
    const allowedLocations = allowedLocationsForAuthRole(role);
    const [members, services, yearServiceCount, assignments, historical] =
      await Promise.all([
        this.prisma.member.findMany({
          where: {
            active: true,
            ...(allowedLocations ? { location: { in: allowedLocations } } : {}),
          },
          orderBy: { nickname: 'asc' },
        }),
        this.prisma.service.findMany({
          where: { onSchedule: true, date: { startsWith: monthKey } },
          include: { assignments: true },
        }),
        this.prisma.service.count({
          where: { onSchedule: true, date: { startsWith: prefix } },
        }),
        this.prisma.assignment.findMany({
          where: { service: { date: { startsWith: prefix } } },
          select: { memberId: true, service: { select: { date: true } } },
        }),
        this.prisma.historicalDuty.findMany({
          where: { service: { date: { startsWith: prefix } } },
          select: { memberId: true, service: { select: { date: true } } },
        }),
      ]);

    const rows: DatedDuty[] = [...assignments, ...historical].map((row) => ({
      memberId: row.memberId,
      date: row.service.date,
    }));
    const counts = dutyCountsForMembers(
      members.map((member) => member.id),
      rows,
      monthKey,
    );

    const listed = members.map((member) => {
      const count = counts.get(member.id) ?? {
        monthCount: 0,
        yearCount: 0,
        monthDates: [],
      };
      return {
        id: member.id,
        fullName: member.fullName,
        nickname: member.nickname,
        location: member.location,
        canCamper: member.canCamper,
        canSwitcher: member.canSwitcher,
        isPic: member.isPic,
        active: member.active,
        monthCount: count.monthCount,
        monthDates: count.monthDates,
        yearCount: count.yearCount,
      };
    });

    const feastDateSet = new Set<string>(
      services.map((service) => service.date),
    );
    for (const row of rows) {
      if (row.date.startsWith(monthKey)) {
        feastDateSet.add(row.date);
      }
    }
    const feastDates = Array.from(feastDateSet).sort();

    const filledSlots = services.reduce((total, service) => {
      const filledRoles = new Set(
        service.assignments.map((a) => `${a.site}|${a.role}`),
      );
      return total + filledRoles.size;
    }, 0);

    return {
      year,
      month,
      feastDates,
      summary: {
        serviceCount: services.length,
        yearServiceCount,
        filledSlots,
        totalSlots: services.length * 10,
        belumMelayaniBulanIni: listed.filter(
          (member) => member.monthCount === 0,
        ).length,
        belumPernah: listed.filter((member) => member.yearCount === 0).length,
        sampaiLima: listed.filter(
          (member) => member.yearCount >= 1 && member.yearCount <= 5,
        ).length,
        lebihDariLima: listed.filter((member) => member.yearCount > 5).length,
      },
      members: listed,
    };
  }

  async syncFromSpreadsheet(year: number, month: number, role?: string) {
    const parsed = await fetchSpreadsheetData();

    const stats = await this.prisma.$transaction(async (tx) => {
      const existingMembers = await tx.member.findMany();
      const existingByNick = new Map(
        existingMembers.map((member) => [norm(member.nickname), member]),
      );
      const idByNick = new Map<string, string>();

      let membersAdded = 0;
      let membersUpdated = 0;

      for (const incoming of parsed.members) {
        const key = norm(incoming.nickname);
        const current = existingByNick.get(key);
        if (!current) {
          const created = await tx.member.create({
            data: {
              fullName: incoming.fullName,
              nickname: incoming.nickname,
              location: incoming.location,
              canCamper: incoming.canCamper,
              canSwitcher: incoming.canSwitcher,
              isPic: incoming.isPic,
              active: true,
            },
          });
          idByNick.set(key, created.id);
          existingByNick.set(key, created);
          membersAdded += 1;
        } else {
          idByNick.set(key, current.id);
          const changed =
            current.fullName !== incoming.fullName ||
            current.nickname !== incoming.nickname ||
            current.location !== incoming.location ||
            current.canCamper !== incoming.canCamper ||
            current.canSwitcher !== incoming.canSwitcher ||
            current.isPic !== incoming.isPic;
          if (changed) {
            await tx.member.update({
              where: { id: current.id },
              data: {
                fullName: incoming.fullName,
                nickname: incoming.nickname,
                location: incoming.location,
                canCamper: incoming.canCamper,
                canSwitcher: incoming.canSwitcher,
                isPic: incoming.isPic,
              },
            });
            membersUpdated += 1;
          }
        }
      }

      for (const member of existingMembers) {
        const key = norm(member.nickname);
        if (!idByNick.has(key)) {
          idByNick.set(key, member.id);
        }
      }

      const blockDates = parsed.scheduleBlocks.map((block) => block.date);
      const existingBlockServices =
        blockDates.length > 0
          ? await tx.service.findMany({
              where: { date: { in: blockDates } },
            })
          : [];
      const serviceByDate = new Map(
        existingBlockServices.map((service) => [service.date, service]),
      );

      let scheduleDatesSynced = 0;
      let slotsSynced = 0;

      for (const block of parsed.scheduleBlocks) {
        const hasContent =
          block.slots.length > 0 ||
          Boolean(block.links.BARAT || block.links.UTARA) ||
          block.lit.BARAT ||
          block.lit.UTARA;
        const existingService = serviceByDate.get(block.date);
        if (!hasContent && (!existingService || !existingService.onSchedule)) {
          continue;
        }

        const service = await tx.service.upsert({
          where: { date: block.date },
          create: {
            date: block.date,
            onSchedule: true,
            litBarat: block.lit.BARAT,
            litUtara: block.lit.UTARA,
          },
          update: {
            onSchedule: true,
            litBarat: block.lit.BARAT,
            litUtara: block.lit.UTARA,
          },
        });
        serviceByDate.set(block.date, service);
        scheduleDatesSynced += 1;

        await tx.assignment.deleteMany({
          where: { serviceId: service.id },
        });

        const dedupedSlots = new Map<string, (typeof block.slots)[number]>();
        for (const slot of block.slots) {
          const pos = slot.position ?? 1;
          dedupedSlots.set(`${slot.site}|${slot.role}|${pos}`, slot);
        }

        const usedInRole = new Set<string>();
        for (const slot of dedupedSlots.values()) {
          const memberId = idByNick.get(norm(slot.nickname));
          if (!memberId) continue;
          const memberRoleKey = `${slot.site}|${slot.role}|${memberId}`;
          if (usedInRole.has(memberRoleKey)) continue;
          usedInRole.add(memberRoleKey);
          await tx.assignment.create({
            data: {
              serviceId: service.id,
              memberId,
              site: slot.site,
              role: slot.role,
              position: slot.position ?? 1,
            },
          });
          slotsSynced += 1;
        }

        for (const site of ['BARAT', 'UTARA'] as Site[]) {
          const spotifyUrl = block.links[site];
          if (spotifyUrl) {
            await tx.serviceLink.upsert({
              where: { serviceId_site: { serviceId: service.id, site } },
              create: { serviceId: service.id, site, spotifyUrl },
              update: { spotifyUrl },
            });
          }
        }
      }

      const allAssignments = await tx.assignment.findMany({
        select: { memberId: true, service: { select: { date: true } } },
      });
      const servedSet = new Set<string>(
        allAssignments.map((row) => `${row.memberId}|${row.service.date}`),
      );

      await tx.historicalDuty.deleteMany();

      let historicalDutiesSynced = 0;
      const allSheetDuties = [...parsed.duties, ...parsed.extraDuties];
      for (const duty of allSheetDuties) {
        const memberId = idByNick.get(norm(duty.nickname));
        if (!memberId) continue;
        const dutyKey = `${memberId}|${duty.date}`;
        if (servedSet.has(dutyKey)) continue;

        let service = serviceByDate.get(duty.date);
        if (!service) {
          service = await tx.service.upsert({
            where: { date: duty.date },
            create: { date: duty.date, onSchedule: false },
            update: {},
          });
          serviceByDate.set(duty.date, service);
        }

        await tx.historicalDuty.create({
          data: { serviceId: service.id, memberId },
        });
        servedSet.add(dutyKey);
        historicalDutiesSynced += 1;
      }

      await tx.service.deleteMany({
        where: {
          onSchedule: false,
          assignments: { none: {} },
          links: { none: {} },
          historicalDuties: { none: {} },
        },
      });

      const existingGear = await tx.gear.findMany();
      const gearByName = new Map(
        existingGear.map((item) => [norm(item.name), item]),
      );

      let gearAdded = 0;
      let gearUpdated = 0;

      for (const item of parsed.gear) {
        const key = norm(item.name);
        const current = gearByName.get(key);
        if (!current) {
          const created = await tx.gear.create({
            data: {
              name: item.name,
              description: item.description,
              serialNumber: item.serialNumber,
            },
          });
          gearByName.set(key, created);
          gearAdded += 1;
        } else {
          const nextSerial = item.serialNumber || current.serialNumber;
          const nextDescription = current.description || item.description;
          if (
            nextSerial !== current.serialNumber ||
            nextDescription !== current.description
          ) {
            await tx.gear.update({
              where: { id: current.id },
              data: {
                serialNumber: nextSerial,
                description: nextDescription,
              },
            });
            gearUpdated += 1;
          }
        }
      }

      return {
        membersAdded,
        membersUpdated,
        totalMembers: existingByNick.size,
        scheduleDatesSynced,
        slotsSynced,
        historicalDutiesSynced,
        gearAdded,
        gearUpdated,
      };
    }, { maxWait: 10000, timeout: 60000 });

    const dashboard = await this.summary(year, month, role);
    return {
      syncedAt: new Date().toISOString(),
      stats,
      dashboard,
    };
  }
}

export function parseYearMonth(year?: string, month?: string) {
  const now = new Date();
  const parsedYear = year ? Number(year) : now.getFullYear();
  const parsedMonth = month ? Number(month) : now.getMonth() + 1;
  if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 2100) {
    throw new BadRequestException('Tahun tidak valid');
  }
  if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
    throw new BadRequestException('Bulan tidak valid');
  }
  return { year: parsedYear, month: parsedMonth };
}
