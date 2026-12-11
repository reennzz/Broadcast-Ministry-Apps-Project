import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthRequest } from '../auth/jwt-auth.guard';
import { AUTH_ROLES, assertCanManageSite } from '../common/auth-roles';
import {
  CreateDateDto,
  SetLinkDto,
  SetLitDto,
  SetSlotDto,
  SyncCalendarDto,
} from './dto/schedule.dto';
import { ScheduleService } from './schedule.service';

@Controller('schedule')
export class ScheduleController {
  constructor(private readonly schedule: ScheduleService) {}

  @Get()
  list(@Query('from') from?: string, @Query('to') to?: string) {
    return this.schedule.list(from, to);
  }

  @Post('dates')
  @UseGuards(JwtAuthGuard)
  addDate(@Body() dto: CreateDateDto) {
    return this.schedule.addDate(dto.date);
  }

  @Post('sync-calendar')
  @UseGuards(JwtAuthGuard)
  syncCalendar(@Req() request: AuthRequest, @Body() dto: SyncCalendarDto) {
    if (request.user?.role !== AUTH_ROLES.ADMIN) {
      throw new ForbiddenException(
        'Hanya admin yang dapat menyinkronkan kalender',
      );
    }
    return this.schedule.syncFromCalendar(dto.from, dto.to);
  }

  @Put('slots')
  @UseGuards(JwtAuthGuard)
  setSlot(@Req() request: AuthRequest, @Body() dto: SetSlotDto) {
    assertCanManageSite(request.user?.role, dto.site);
    return this.schedule.setSlot(
      dto.date,
      dto.site,
      dto.role,
      dto.memberId,
      dto.position,
    );
  }

  @Put('links')
  @UseGuards(JwtAuthGuard)
  setLink(@Req() request: AuthRequest, @Body() dto: SetLinkDto) {
    assertCanManageSite(request.user?.role, dto.site);
    return this.schedule.setLink(dto.date, dto.site, dto.spotifyUrl);
  }

  @Put('lit')
  @UseGuards(JwtAuthGuard)
  setLit(@Req() request: AuthRequest, @Body() dto: SetLitDto) {
    assertCanManageSite(request.user?.role, dto.site);
    return this.schedule.setLit(dto.date, dto.site, dto.enabled);
  }
}
