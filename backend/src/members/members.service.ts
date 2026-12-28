import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Member, Prisma } from '@prisma/client';
import { yearPrefix } from '../common/dates';
import { DatedDuty, dutyCountsForMembers } from '../common/duty-counts';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMemberDto, UpdateMemberDto } from './dto/member.dto';

@Injectable()
export class MembersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(year: number) {
    const members = await this.prisma.member.findMany({
      orderBy: { nickname: 'asc' },
    });
    const counts = await this.countsForYear(
      members.map((member) => member.id),
      year,
    );
    return members.map((member) => ({
      ...this.present(member),
      yearCount: counts.get(member.id)?.yearCount ?? 0,
    }));
  }

  async create(dto: CreateMemberDto) {
    try {
      const member = await this.prisma.member.create({
        data: {
          fullName: dto.fullName.trim(),
          nickname: dto.nickname.trim(),
          location: dto.location,
          canCamper: dto.canCamper,
          canSwitcher: dto.canSwitcher,
          isPic: dto.isPic,
          active: dto.active ?? true,
        },
      });
      return { ...this.present(member), yearCount: 0 };
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  async update(id: string, dto: UpdateMemberDto) {
    await this.ensure(id);
    try {
      const member = await this.prisma.member.update({
        where: { id },
        data: {
          fullName: dto.fullName?.trim(),
          nickname: dto.nickname?.trim(),
          location: dto.location,
          canCamper: dto.canCamper,
          canSwitcher: dto.canSwitcher,
          isPic: dto.isPic,
          active: dto.active,
        },
      });
      const counts = await this.countsForYear(
        [member.id],
        new Date().getFullYear(),
      );
      return {
        ...this.present(member),
        yearCount: counts.get(member.id)?.yearCount ?? 0,
      };
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  async remove(id: string) {
    await this.ensure(id);
    await this.prisma.member.delete({ where: { id } });
    return { id, deleted: true };
  }

  private async ensure(id: string) {
    const member = await this.prisma.member.findUnique({ where: { id } });
    if (!member) throw new NotFoundException('Anggota tidak ditemukan');
    return member;
  }

  private present(member: Member) {
    return {
      id: member.id,
      fullName: member.fullName,
      nickname: member.nickname,
      location: member.location,
      canCamper: member.canCamper,
      canSwitcher: member.canSwitcher,
      isPic: member.isPic,
      active: member.active,
    };
  }

  private async countsForYear(memberIds: string[], year: number) {
    const prefix = yearPrefix(year);
    const [assignments, historical] = await Promise.all([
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
    return dutyCountsForMembers(memberIds, rows, `${prefix}99`);
  }

  private rethrowUnique(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException('Nama panggilan sudah dipakai');
    }
    throw error;
  }
}
