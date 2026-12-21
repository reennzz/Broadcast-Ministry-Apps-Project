import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Site, TicketStatus } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthRequest } from '../auth/jwt-auth.guard';
import {
  allowedTicketSiteForAuthRole,
  assertCanAccessTicketSite,
  assertCanAccessTickets,
} from '../common/auth-roles';
import {
  CreateTicketCommentDto,
  CreateTicketDto,
  UpdateTicketDto,
} from './dto/ticket.dto';
import { TicketsService } from './tickets.service';

@Controller('tickets')
@UseGuards(JwtAuthGuard)
export class TicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Get('assignees')
  listAssignees(@Req() request: AuthRequest) {
    assertCanAccessTickets(request.user?.role);
    return this.tickets.listAssignees();
  }

  @Get()
  list(
    @Req() request: AuthRequest,
    @Query('status') status?: string,
    @Query('site') site?: string,
    @Query('assigneeId') assigneeId?: string,
    @Query('search') search?: string,
  ) {
    assertCanAccessTickets(request.user?.role);
    const parsedSite = this.parseSite(site);
    const allowedSite = allowedTicketSiteForAuthRole(request.user?.role);
    if (allowedSite && parsedSite && parsedSite !== allowedSite) {
      assertCanAccessTicketSite(request.user?.role, parsedSite);
    }
    return this.tickets.list({
      status: this.parseStatus(status),
      site: allowedSite ?? parsedSite,
      assigneeId: assigneeId?.trim() || undefined,
      search,
    });
  }

  @Get(':id')
  getOne(@Req() request: AuthRequest, @Param('id') id: string) {
    assertCanAccessTickets(request.user?.role);
    if (!id) throw new BadRequestException('Ticket tidak ditemukan');
    return this.tickets.getOne(id, request.user?.role);
  }

  @Post()
  create(@Req() request: AuthRequest, @Body() dto: CreateTicketDto) {
    assertCanAccessTickets(request.user?.role);
    assertCanAccessTicketSite(request.user?.role, dto.site);
    return this.tickets.create(dto, request.user?.username ?? 'admin');
  }

  @Post(':id/comments')
  addComment(
    @Req() request: AuthRequest,
    @Param('id') id: string,
    @Body() dto: CreateTicketCommentDto,
  ) {
    assertCanAccessTickets(request.user?.role);
    if (!id) throw new BadRequestException('Ticket tidak ditemukan');
    return this.tickets.addComment(
      id,
      dto,
      request.user?.username ?? 'admin',
      request.user?.role ?? 'ADMIN',
    );
  }

  @Delete(':id/comments/:commentId')
  deleteComment(
    @Req() request: AuthRequest,
    @Param('id') id: string,
    @Param('commentId') commentId: string,
  ) {
    assertCanAccessTickets(request.user?.role);
    if (!id || !commentId) {
      throw new BadRequestException('Komentar tidak ditemukan');
    }
    return this.tickets.deleteComment(
      id,
      commentId,
      request.user?.username ?? '',
      request.user?.role,
    );
  }

  @Patch(':id')
  update(
    @Req() request: AuthRequest,
    @Param('id') id: string,
    @Body() dto: UpdateTicketDto,
  ) {
    assertCanAccessTickets(request.user?.role);
    if (!id) throw new BadRequestException('Ticket tidak ditemukan');
    return this.tickets.update(id, dto, request.user?.role);
  }

  @Delete(':id')
  remove(@Req() request: AuthRequest, @Param('id') id: string) {
    assertCanAccessTickets(request.user?.role);
    if (!id) throw new BadRequestException('Ticket tidak ditemukan');
    return this.tickets.remove(id, request.user?.role);
  }

  private parseStatus(status?: string): TicketStatus | undefined {
    if (!status) return undefined;
    if (status === TicketStatus.UNSOLVED || status === TicketStatus.SOLVED) {
      return status;
    }
    throw new BadRequestException('Status ticket tidak valid');
  }

  private parseSite(site?: string): Site | undefined {
    if (!site) return undefined;
    if (site === Site.BARAT || site === Site.UTARA) {
      return site;
    }
    throw new BadRequestException('Lokasi Feast tidak valid');
  }
}
