import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Site, TicketStatus } from '@prisma/client';
import { AUTH_ROLES } from '../common/auth-roles';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateTicketCommentDto,
  CreateTicketDto,
  UpdateTicketDto,
} from './dto/ticket.dto';

const ticketInclude = {
  assignee: {
    select: {
      id: true,
      username: true,
      role: true,
    },
  },
  _count: {
    select: {
      comments: true,
    },
  },
} satisfies Prisma.TicketInclude;

type TicketWithAssignee = Prisma.TicketGetPayload<{
  include: typeof ticketInclude;
}>;

function formatTicket(ticket: TicketWithAssignee) {
  return {
    id: ticket.id,
    number: ticket.number,
    code: `TKT-${ticket.number}`,
    title: ticket.title,
    description: ticket.description,
    status: ticket.status,
    site: ticket.site,
    assigneeId: ticket.assigneeId,
    assignee: ticket.assignee,
    createdBy: ticket.createdBy,
    solvedAt: ticket.solvedAt,
    commentCount: ticket._count.comments,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
  };
}

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  async listAssignees() {
    return this.prisma.auth.findMany({
      where: {
        role: AUTH_ROLES.ADMIN,
        active: true,
      },
      select: {
        id: true,
        username: true,
        role: true,
      },
      orderBy: { username: 'asc' },
    });
  }

  async list(filters?: {
    status?: TicketStatus;
    site?: Site;
    assigneeId?: string;
    search?: string;
  }) {
    const where: Prisma.TicketWhereInput = {};
    if (filters?.status) where.status = filters.status;
    if (filters?.site) where.site = filters.site;
    if (filters?.assigneeId) where.assigneeId = filters.assigneeId;
    if (filters?.search?.trim()) {
      const term = filters.search.trim();
      where.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
        { createdBy: { contains: term, mode: 'insensitive' } },
      ];
    }

    const rows = await this.prisma.ticket.findMany({
      where,
      include: ticketInclude,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
    return rows.map(formatTicket);
  }

  async create(dto: CreateTicketDto, createdBy: string) {
    const assigneeId = await this.resolveAssigneeId(dto.assigneeId);
    const status = dto.status ?? TicketStatus.UNSOLVED;

    const created = await this.prisma.ticket.create({
      data: {
        title: dto.title.trim(),
        description: dto.description?.trim() ?? '',
        site: dto.site,
        status,
        assigneeId,
        createdBy,
        solvedAt: status === TicketStatus.SOLVED ? new Date() : null,
      },
      include: ticketInclude,
    });

    return formatTicket(created);
  }

  async update(id: string, dto: UpdateTicketDto) {
    const existing = await this.prisma.ticket.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Ticket tidak ditemukan');
    }

    const data: Prisma.TicketUpdateInput = {};

    if (dto.title !== undefined) {
      data.title = dto.title.trim();
    }
    if (dto.description !== undefined) {
      data.description = dto.description.trim();
    }
    if (dto.site !== undefined) {
      data.site = dto.site;
    }
    if (dto.assigneeId !== undefined) {
      const resolved = await this.resolveAssigneeId(dto.assigneeId);
      data.assignee = resolved
        ? { connect: { id: resolved } }
        : { disconnect: true };
    }
    if (dto.status !== undefined && dto.status !== existing.status) {
      data.status = dto.status;
      data.solvedAt =
        dto.status === TicketStatus.SOLVED ? new Date() : null;
    }

    const updated = await this.prisma.ticket.update({
      where: { id },
      data,
      include: ticketInclude,
    });

    return formatTicket(updated);
  }

  async remove(id: string) {
    const existing = await this.prisma.ticket.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Ticket tidak ditemukan');
    }
    await this.prisma.ticket.delete({ where: { id } });
    return { ok: true };
  }

  async getOne(id: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      include: {
        ...ticketInclude,
        comments: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!ticket) {
      throw new NotFoundException('Ticket tidak ditemukan');
    }
    return {
      ...formatTicket(ticket),
      comments: ticket.comments,
    };
  }

  async addComment(
    ticketId: string,
    dto: CreateTicketCommentDto,
    author: string,
    authorRole: string,
  ) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      select: { id: true },
    });
    if (!ticket) {
      throw new NotFoundException('Ticket tidak ditemukan');
    }

    const body = dto.body.trim();
    if (!body) {
      throw new BadRequestException('Komentar tidak boleh kosong');
    }

    return this.prisma.ticketComment.create({
      data: {
        ticketId,
        author,
        authorRole,
        body,
      },
    });
  }

  async deleteComment(
    ticketId: string,
    commentId: string,
    username: string,
    role?: string,
  ) {
    const comment = await this.prisma.ticketComment.findFirst({
      where: { id: commentId, ticketId },
    });
    if (!comment) {
      throw new NotFoundException('Komentar tidak ditemukan');
    }
    if (role !== AUTH_ROLES.ADMIN && comment.author !== username) {
      throw new ForbiddenException(
        'Hanya pembuat komentar atau Admin yang dapat menghapus komentar ini',
      );
    }
    await this.prisma.ticketComment.delete({ where: { id: commentId } });
    return { ok: true };
  }

  private async resolveAssigneeId(
    assigneeId?: string | null,
  ): Promise<string | null> {
    if (!assigneeId || !assigneeId.trim()) return null;
    const trimmed = assigneeId.trim();
    const user = await this.prisma.auth.findUnique({
      where: { id: trimmed },
      select: { id: true, role: true, active: true },
    });
    if (!user || !user.active || user.role !== AUTH_ROLES.ADMIN) {
      throw new BadRequestException(
        'Assignee harus merupakan user dengan role ADMIN yang aktif',
      );
    }
    return user.id;
  }
}
